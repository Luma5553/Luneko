const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('fs')
;(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']})
 try{
 const errors=[]
 const ctx=await b.newContext({viewport:{width:980,height:700}})
 const p=await ctx.newPage()
 ctx.on('page',q=>q.on('pageerror',e=>errors.push(String(e))))
 p.on('pageerror',e=>errors.push(e.stack));p.setDefaultTimeout(4500)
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
 await p.waitForTimeout(1100)
 const result=await p.evaluate(async()=>{
  function check(x,n){if(!x)throw Error(n)}
  const t={id:'a',title:'Вечер',artist:'Автор',duration:60000}
  current=t;ready=playing=true;pos=8200;widget={seekTo:n=>window.jumped=n}
  $('segment').click()
  let r=$('dlgBody').querySelectorAll('input')
  r[1].value=3000;r[1].oninput();check($('dlgBody').querySelector('.primary').disabled,'invalid segment')
  r[1].value=13200;r[1].oninput()
  $('dlgBody').querySelector('.primary').click()
  check(segment.a===8200&&segment.b===13200,'range')
  progress(13700);check(pos===8200&&jumped===8200,'replay')
  widget.play=()=>window.restarted=true;widget.setVolume=()=>{}
  finished();check(window.restarted&&pos===8200,'track end');clearTimeout(loadTimeout);waiting=false
  sleepUi(true);progress(13600);check(pos===8200&&traySleeping,'tray')
  sleepUi(false);check(!traySleeping,'restore')
  userSeek(15300);check(!segment,'outside')
  playing=false;pos=2000;skipReaction();skipReaction();skipReaction();check(!$('skipNote').hidden,'reaction')
  obsReady('http://127.0.0.1:1111/token/')
  const read=()=>JSON.parse(calls.filter(s=>s.startsWith('obs:data:')).at(-1).slice(9))
  const payload=read();check(payload.title==='Вечер'&&!payload.uri,'widget data')
  state.privateMode=true;sendObs();check(read().empty&&!read().title,'private');state.privateMode=false;clearInterval(obsTimer)
  const c=await caches.open("luma-covers-2");await c.put('/sample',new Response("test"))
  await caches.open("independent");await clearCovers();check(!await caches.has('luma-covers-2')&&await caches.has('independent'),'cache')
  oembed=async()=>({html:'available',thumbnail_url:'https://missing.sndcdn.com/fake.png'});testWidget=async()=>true
  await checkNetwork();check($('metaCheck').dataset.ok==='true'&&$('artCheck').dataset.ok==='false','diagnostic')
  glassEditor()
  let inputs=$('dlgBody').querySelectorAll('input[type=range]')
  inputs[2].value=15;inputs[2].oninput();check(state.customGlass.radius===15,'editor')
  return payload
 })
 data=result
 const m=await ctx.newPage()
 await m.setViewportSize({width:410,height:54})
 await m.goto('https://studio.localhost/')
 await m.waitForTimeout(650)
 assert.equal(await m.textContent('#name'),'Вечер',JSON.stringify(errors))
 assert(await m.isVisible('#pet'))
 await m.screenshot({path:'../obs-shot.png',omitBackground:true})
 data={empty:true};await m.waitForTimeout(800);assert(!await m.isVisible('#name'))
 await p.screenshot({path:'../glass-pc.png'})
 await p.reload();assert.equal(await p.evaluate(()=>state.customGlass.radius),15)
 assert.deepEqual(errors,[])
 console.log('PASS segment validation, repeat, sleep, skip reactions, private OBS, cache isolation, diagnostics, theme persistence')
 }finally{await b.close()}
})()

