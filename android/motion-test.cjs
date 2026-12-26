const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path')
;(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']})
 try{
 const errors=[]
 const p=await b.newPage({viewport:{width:360,height:800},hasTouch:true})
 p.on('pageerror',e=>errors.push(String(e)))
 p.setDefaultTimeout(4500)
 await p.route('**/*',r=>{
   const u=new URL(r.request().url())
   if(u.host!=='phone.localhost')return r.abort()
   if(u.pathname==='/thumb')return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><defs><linearGradient id="a" x2="1" y2="1"><stop stop-color="#161330"/><stop offset="1" stop-color="#bf77bc"/></linearGradient></defs><rect width="512" height="512" fill="url(#a)"/><circle cx="210" cy="218" r="115" fill="#ffcbbb"/><path d="M0 300L150 240L420 320L512 240V512H0" fill="#68467e"/><path d="M0 370L390 240L512 340V512H0" fill="#211935"/></svg>'})
   return r.fulfill({path:path.resolve('assets/'+u.pathname.slice(1))})
 })
 await p.addInitScript(()=>{window.calls=[];window.Native={send:(...a)=>calls.push(a)}})
 await p.goto('https://phone.localhost/index.html')
 await p.evaluate(()=>{
   sync({songs:[{uri:'content://music/preview',title:'Тёплый вечер',artist:'Luneko · Демо',liked:true}],i:0,dur:212000,pos:78000,playing:true,minutes:120,volume:55,unplug:true,preload:true,fade:3,motion:true})
   $('rewardToast').hidden=true
 })
 await p.waitForTimeout(720)
 await p.screenshot({path:'../../outputs/Android-Player.png'})
 for(const w of [320,360,412,820]){
   await p.setViewportSize({width:w,height:800})
   await p.tap('#find')
   assert(await p.evaluate(()=>document.activeElement.id==='query'&&$('sheet').getAnimations().length>0))
   await p.setViewportSize({width:w,height:435})
   await p.waitForTimeout(370)
   const metrics=await p.evaluate(()=>{
     const box=$('submitSearch').getBoundingClientRect()
     const query=$('query').getBoundingClientRect()
     return [box.width,box.height,query.right<box.left,box.right<=innerWidth,$('sheet').scrollWidth<=$('sheet').clientWidth,!!$('submitSearch').querySelector('svg')]
   })
   assert.deepEqual(metrics,[48,48,true,true,true,true])
   if(w===360)await p.screenshot({path:'../../outputs/Android-Search.png'})
   await p.fill('#query','Тест '+w)
   if(w===320)await p.keyboard.press('Enter')
   else await p.tap('#submitSearch')
   assert.deepEqual(await p.evaluate(()=>calls.at(-1)),['search','Тест '+w])
   await p.evaluate(()=>searchDone(Array.from({length:18},(_,i)=>({uri:'content://music/'+i,title:'Track '+i,artist:'Test'}))))
   await p.waitForTimeout(320)
   assert(await p.evaluate(()=>$('sheet').scrollWidth<=$('sheet').clientWidth&&$('matches').childElementCount===18))
   await p.evaluate(()=>{backSheet();sheet('settings');sheet('mix')})
   await p.waitForTimeout(370)
   assert(await p.isVisible('#mix'))
   await p.evaluate(()=>backSheet());await p.waitForSelector('#shade',{state:'hidden'})
   assert(await p.evaluate(()=>document.body.style.overflow===''))
   console.log('PASS animated lookup, narrow viewport, submit, rapid navigation',w)
 }
 await p.emulateMedia({reducedMotion:'reduce'})
 assert(await p.evaluate(()=>{sheet('lookup');backSheet();return $('shade').hidden}))
 assert.deepEqual(errors,[])
 }finally{await b.close()}
})()
