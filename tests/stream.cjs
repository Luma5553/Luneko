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
 await p.waitForTimeout(1000)
 await p.evaluate(()=>{
   window.tx=[]
   const nativeFetch=window.fetch
   window.fetch=async (url,options)=>{
    if(!String(url).startsWith("https://id.twitch.tv/"))return nativeFetch(url,options)
    return Response.json(url.endsWith('/device')?{device_code:'demo',user_code:'TEST',expires_in:100,interval:5}:url.endsWith('validate')?{client_id:'testclient123',login:'tester',scopes:['chat:read','chat:edit']}:{access_token:'mock'})
   }
   window.WebSocket=class{
    constructor(){this.readyState=1;window.mock=this;setTimeout(()=>this.onopen(),0)}
    send(s){tx.push(s)}
    close(){this.readyState=3}
   }
   const img=document.createElement('canvas'),g=img.getContext('2d');g.fillStyle='#fe0011';g.fillRect(0,0,img.width,img.height)
   current={title:"Песня",artist:"Автор",duration:60000,id:'t',art:img.toDataURL()}
   playing=true;obsReady("http://127.0.0.1:1234/demo/")
   obsPanel()
 })
 await p.selectOption('#obs-skin','neon')
 await p.selectOption('#obs-animation','flip')
 await p.click('#obs-fromArt');await p.click('#obs-autoHide')
 await p.click('.obsBuild summary')
 for(const k of ['cover','artist','progress','lumi'])await p.click('#obs-'+k)
 const packet=()=>p.evaluate(()=>{sendObs();return JSON.parse(calls.filter(s=>s.startsWith("obs:data:")).at(-1).slice(9))})
 data=await packet()
 assert(data.stream.tint&&data.stream.skin==='neon')
 const m=await ctx.newPage();await m.setViewportSize({width:410,height:54})
 await m.goto('https://studio.localhost/');await m.waitForTimeout(760)
 for(const sel of ['#cover','#byline','#obsLine','#pet'])assert(!await m.isVisible(sel),sel)
 assert(await m.isVisible('#name'))
 await m.evaluate(()=>{const time=Date.now();Date.now=()=>time+13000})
 await m.waitForTimeout(740);assert(!await m.isVisible('#name'))
 data.trackId=45;await m.waitForTimeout(700);assert(await m.isVisible('#name'))
 await p.evaluate(()=>{$('obs-autoHide').click();for(const k of ['cover','artist','progress','lumi'])$('obs-'+k).click()})
 data=await packet()
 await m.waitForTimeout(740);assert(await m.isVisible('#pet'))
 await p.click('.chatLaunch')
 await p.fill('input[placeholder="Twitch Client ID"]','testclient123')
 await p.click('#twitchStart')
 await p.waitForFunction(()=>window.mock?.onmessage&&tx.length>=3,null,{timeout:8500})
 await p.evaluate(()=>{
  mock.onmessage({data:':tester!tester@host JOIN #tester\r\nPING :tmi.twitch.tv\r\n:viewer!a@b PRIVMSG #tester :!song\r\n:viewer!a@b PRIVMSG #tester :!pet\r\n'})
 })
 const tx=await p.evaluate(()=>window.tx)
 assert(tx.some(s=>s.includes('PRIVMSG #tester :Сейчас играет')&&s.includes('Песня')))
 assert(tx.includes('PONG :tmi.twitch.tv\r\n'))
 data=await packet();assert(data.stream.reaction.text.includes('viewer'))
 await m.waitForTimeout(700);assert((await m.textContent('#petTip')).includes('viewer'))
 await p.evaluate(()=>{
  const t=Date.now();Date.now=()=>t+5000
  mock.onmessage({data:':sam!a@b PRIVMSG #tester :!feed\r\n:viewer!a@b PRIVMSG #tester :!song\r\n'})
 })
 data=await packet();assert.equal(data.stream.reaction.name,'feed')
 assert.equal(await p.evaluate(()=>tx.filter(s=>s.startsWith('PRIVMSG')).length),1)
 await p.evaluate(()=>{
  sleepUi(true);playing=false
  window.previousMock=mock;mock.close();mock.onclose()
 })
 data=await packet();assert.equal(data.playing,false)
 await p.waitForFunction(()=>window.mock!==previousMock&&tx.filter(s=>s.startsWith('JOIN')).length===2,null,{timeout:11000})
 await p.evaluate(()=>{
  const now=Date.now();Date.now=()=>now+11000
  mock.onmessage({data:':tester!tester@host JOIN #tester\r\n:viewer!a@b PRIVMSG #tester :!song\r\n'})
  sleepUi(false)
 })
 assert(await p.evaluate(()=>tx.at(-1).includes('Музыка на паузе')))
 await p.evaluate(()=>{state.privateMode=true;mock.onmessage({data:':other!a@b PRIVMSG #tester :!pet\r\n'});$('twitchStart').click()})
 data=await packet();assert.deepEqual(data,{empty:true})
 assert.deepEqual(errors,[])
 console.log('PASS mock Twitch device flow, IRC, reconnect, tray sleep, pause, cooldown, privacy, song, pet, feed, cover tint, widget visibility and auto-hide')
 }finally{await b.close()}
})()

