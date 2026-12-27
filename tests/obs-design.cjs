const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('fs')
;(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']})
 try{
 const errors=[]
 const ctx=await b.newContext({viewport:{width:980,height:740}})
 ctx.on('page',q=>q.on('pageerror',e=>errors.push(String(e))))
 const p=await ctx.newPage()
 p.setDefaultTimeout(5000)
 let data=null
 const ui=path.resolve(__dirname,'../ui')
 const html=fs.readFileSync(ui+'/mini.html','utf8').replace('</head>',fs.readFileSync(ui+'/obs.html','utf8'))
 await ctx.route('**/*',r=>{
   const u=new URL(r.request().url())
   if(u.host==='studio.localhost'){
    if(u.pathname==='/')return r.fulfill({contentType:'text/html',body:html})
    if(u.pathname==='/state')return r.fulfill({json:data})
   }else if(u.host!=='luma.localhost')return r.abort()
   return r.fulfill({path:path.resolve(ui,u.pathname.slice(1)||'index.html')})
 })
 await p.addInitScript(()=>{localStorage.setItem('luma_seen','2.1.4');window.calls=[];window.ipc={postMessage:s=>calls.push(s)}})
 await p.goto('https://luma.localhost/')
 await p.waitForTimeout(1200)
 for(const width of [420,980]){
  await p.setViewportSize({width,height:740})
  await p.evaluate(()=>{showSettings();networkPane(false)})
  await p.click('[aria-controls=prefsMore]')
  await p.waitForTimeout(330)
  const [info,a,c,tray]=await p.evaluate(()=>['#autoInfo','#obsPanel','#clearCovers','#toTray'].map(sel=>document.querySelector(sel).getBoundingClientRect().toJSON()))
  assert(a.top-info.bottom>=14&&a.left===c.left&&a.width===c.width&&a.height===c.height&&c.top-a.bottom>=9&&tray.top>c.bottom,JSON.stringify([info,a,c,tray]))
  if(width===980)await p.locator('#settings').screenshot({path:'../obs-buttons.png'})
  await p.click('#obsPanel')
  await p.waitForTimeout(300)
  assert(await p.evaluate(()=>$('dlgBody').scrollWidth<=$('dlgBody').clientWidth))
  if(width===420)await p.evaluate(()=>dismiss())
 }
 await p.locator('#libraryDialog').screenshot({path:'../obs-editor.png'})
 await p.evaluate(()=>{current={title:'Пример очень длинного названия песни',artist:'Автор',id:'A',duration:120000};pos=37000;obsReady('http://127.0.0.1:1234/test/')})
 const m=await ctx.newPage()
 async function setDesign(width,height,transparency,opacity){
  data=await p.evaluate(values=>{
   for(const [k,v] of Object.entries(values)){
    const input=$('obs-'+k);input.value=v;input.oninput();input.onchange()
   }
   return JSON.parse(calls.filter(s=>s.startsWith('obs:data:')).at(-1).slice(9))
  },{width,height,transparency,opacity})
  assert.deepEqual(data.design,{width,height,transparency,opacity})
 }
 await setDesign(250,96,100,70)
 await m.setViewportSize({width:250,height:96})
 await m.goto('https://studio.localhost/')
 await m.waitForTimeout(700)
 const sample=()=>m.evaluate(()=>{let el=document.querySelector('main'),r=el.getBoundingClientRect();return [Math.round(r.width),Math.round(r.height),getComputedStyle(el).opacity,document.body.style.getPropertyValue('--glassAlpha'),el.scrollWidth-el.clientWidth]})
 assert.deepEqual(await sample(),[250,96,'0.7','0%',0])
 await setDesign(640,42,40,90)
 await m.setViewportSize({width:640,height:42})
 await m.waitForTimeout(800)
 assert.deepEqual(await sample(),[640,42,'0.9','60%',0])
 await m.setViewportSize({width:410,height:54})
 await m.waitForTimeout(150)
 assert.equal((await sample())[0],410)
 await p.reload()
 assert.deepEqual(await p.evaluate(()=>obsDesign()),data.design)
 await p.evaluate(()=>{obsPanel();document.querySelector('.obsCaption button').click()})
 assert.equal(await p.evaluate(()=>obsDesign().width),410)
 assert.deepEqual(errors,[])
 console.log('PASS OBS editor, layout, transparency, resize, fallback, reload, reset')
 }finally{await b.close()}
})()
