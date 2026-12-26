const {chromium}=require('playwright'),assert=require('node:assert'),path=require('path')
;(async()=>{
let b=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']})
try{
let p=await b.newPage({viewport:{width:390,height:844},hasTouch:true}),errors=[]
p.setDefaultTimeout(4000)
p.on('pageerror',e=>errors.push(String(e)))
await p.route('**/*',r=>{
 let u=new URL(r.request().url())
 if(u.pathname==='/thumb')return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><defs><linearGradient id="a" x2="1" y2="1"><stop stop-color="#161330"/><stop offset="1" stop-color="#bf77bc"/></linearGradient></defs><rect width="512" height="512" fill="url(#a)"/><circle cx="210" cy="218" r="115" fill="#ffcbbb"/><path d="M0 300L150 240L420 320L512 240V512H0" fill="#68467e"/><path d="M0 370L390 240L512 340V512H0" fill="#211935"/></svg>'})
 if(u.hostname==='w.soundcloud.com'&&u.pathname==='/player/api.js')return r.fulfill({contentType:'application/javascript',body:`
 const events={}
 function Widget(){return {
 bind(e,f){events[e]=f;if(e==='READY')setTimeout(f,20)},
 load(url,opts){window.changed=url;setTimeout(opts.callback,url.endsWith('old')?90:5)},
 setVolume(v){window.volume=v},getDuration(f){f(60000)},play(){events.PLAY()},pause(){events.PAUSE()},seekTo(n){events.PLAY_PROGRESS({currentPosition:n})}
 }}
 Widget.Events=new Proxy({},{get:(_,key)=>key});window.SC={Widget};window.finish=()=>events.FINISH()`})
 if(u.hostname==='w.soundcloud.com')return r.fulfill({body:'test'})
 return r.fulfill({path:path.resolve('assets/'+u.pathname.slice(1))})
})
await p.goto('https://appassets.androidplatform.net/index.html')
await p.evaluate(()=>{
 const ports=new MessageChannel()
 window.calls=[]
 ports.port1.onmessage=e=>calls.push(JSON.parse(e.data))
 window.postMessage('connect',location.origin,[ports.port2])
})
await p.evaluate(()=>sync({i:-1,fade:0,preload:true,unplug:true}))
await p.tap('#gear')
await p.waitForTimeout(330);await p.screenshot({path:'../../outputs/Luneko-Android-settings.png'})
await p.selectOption('#theme','mint')
await p.tap('#motion')
await p.tap('#settings .primary')
await p.tap('#find')
await p.fill('#query','Тест')
await p.tap('#lookup button')
await p.evaluate(()=>searchDone([{title:'Track',artist:'Singer',uri:'https://soundcloud.com/test/demo'}]))
await p.tap('#matches .heart')
await p.tap('#matches .track')
await p.evaluate(()=>{backSheet();sync({songs:[{uri:'https://soundcloud.com/test/demo',artist:'Author',title:'Song'}],i:0,volume:55,playing:true})})
assert.equal(await p.locator('iframe').count(),0)
await p.waitForFunction(()=>document.querySelector('#cover').naturalWidth===512)
assert(await p.locator('#lumi').evaluate(el=>el.offsetWidth<75))
assert.equal(await p.locator('#list .track img').count(),1)
assert(await p.locator('.speed button').first().isEnabled())
await p.waitForTimeout(350);await p.screenshot({path:'../../outputs/Luneko-Android-cover-demo.png',fullPage:true})
await p.evaluate(()=>sync({songs:[...state.songs,{uri:'content://music/42',title:'Second',artist:'Test'}],i:1,cover:''}))
assert((await p.locator('#cover').getAttribute('src')).includes('music%2F42'))
assert.equal(await p.locator('#list .track img').count(),2)
await p.tap('#play')
await p.waitForFunction(()=>calls.length>=6)
assert.deepEqual(await p.evaluate(()=>calls),[['theme','mint'],['motion','false'],['search','Тест'],['saveResult','0'],['result','0'],['toggle','']])
await p.tap('#gear')
await p.selectOption('#theme','cover')
await p.waitForFunction(()=>document.body.style.getPropertyValue('--l')!=='')
await p.selectOption('#theme','custom')
await p.fill('#hex','#ff9933')
await p.locator('#hex').blur()
assert.equal(await p.evaluate(()=>localStorage.getItem('accent')),'#ff9933')
await p.tap('#wardrobe')
assert(await p.getByRole('button',{name:/Комбинезон/}).isDisabled())
await p.evaluate(()=>sync({i:1,minutes:600}))
await p.getByRole('button',{name:'Комбинезон'}).tap()
await p.getByRole('button',{name:'На шее'}).tap()
await p.getByRole('button',{name:'Шарф'}).tap()
await p.getByRole('button',{name:'Аксессуары'}).tap()
await p.getByRole('button',{name:'Корона'}).tap()
await p.getByRole('button',{name:'Звезда',exact:true}).tap()
await p.waitForTimeout(700)
await p.screenshot({path:'../../outputs/Luneko-Android-wardrobe.png'})
await p.tap('#closet .primary')
await p.tap('#mute')
assert.equal(await p.textContent('#level'),'0%')
await p.tap('#mute')
assert.equal(await p.textContent('#level'),'55%')
await p.reload()
await p.evaluate(()=>sync({i:-1,minutes:600}))
assert.equal(await p.getAttribute('#lumi .cat','data-wear'),'3')
assert.equal(await p.getAttribute('#lumi .lookFace','data-look'),'5')
assert.equal(await p.inputValue('#hex'),'#ff9933')
await p.evaluate(()=>sync({songs:Array.from({length:2000},(_,i)=>({uri:'content://music/'+i,title:'Song '+i,artist:'Test'})),i:0,volume:75,theme:'cover',playing:true}))
await p.waitForFunction(()=>document.querySelector('#cover').naturalWidth===512)
await p.waitForTimeout(400)
assert(await p.evaluate(()=>albumColor&&albumColor!=='#b99bf4'))
await p.screenshot({path:'../../outputs/Luneko-Android-adaptive.png'})
assert.equal(await p.locator('#list .track').count(),48)
await p.evaluate(()=>{window.first=document.querySelector('#row-0');sync({i:1,pos:1200});sync({i:1,pos:1700})})
assert(await p.evaluate(()=>window.first===document.querySelector('#row-0')))
await p.evaluate(()=>{
 playbackTick(1,2700);playbackTick(0,8400)
 updateRow(0,{...state.songs[0],liked:true})
})
assert.equal(await p.textContent('#elapsed'),'0:02')
assert(await p.evaluate(()=>window.first===document.querySelector('#row-0')&&first.querySelector('.heart').classList.contains('yes')))
await p.tap('#lumi')
await p.waitForSelector('#closet',{state:'visible'})
await p.tap('#closet .primary')
await p.waitForSelector('#shade',{state:'hidden'})
await p.locator('#row-47').scrollIntoViewIfNeeded()
await p.waitForSelector('#row-48',{state:'attached'})
await p.fill('#search','Song 1999')
assert.equal(await p.locator('#list .track').count(),1)
console.log('PASS outfit persistence, accent, auto palette, volume, 2000 songs and incremental rendering')
await p.goto('https://widget.luneko.invalid/widget.html')
await p.evaluate(()=>{
 const ports=new MessageChannel()
 window.calls=[]
 window.cmd=(op,n=0)=>ports.port1.postMessage(JSON.stringify([op,n]))
 ports.port1.onmessage=e=>calls.push(JSON.parse(e.data))
 window.postMessage(JSON.stringify(['https://soundcloud.com/test/demo',55]),location.origin,[ports.port2])
})
await p.waitForFunction(()=>calls.some(c=>c[0]==='play'))
assert.equal(await p.evaluate(()=>window.volume),55)
await p.evaluate(()=>{cmd('pause');cmd('seek',20000);cmd('play')})
await p.waitForFunction(()=>calls.filter(c=>c[0]==='play').length===2)
await p.evaluate(()=>finish())
await p.waitForFunction(()=>calls.at(-1)[0]==='end')
assert.deepEqual(await p.evaluate(()=>calls),[['duration',60000],['duration',60000],['play',0],['pause',0],['position',20000],['duration',60000],['play',0],['end',0]])
await p.evaluate(()=>{
 cmd('load',{url:'https://soundcloud.com/test/old',id:1,volume:42})
 cmd('load',{url:'https://soundcloud.com/test/new',id:2,volume:22})
})
await p.waitForFunction(()=>calls.some(c=>c[0]==='play'&&c[2]===2))
await p.waitForTimeout(140)
assert.deepEqual(await p.evaluate(()=>[changed,window.volume,calls.filter(c=>c[0]==='play'&&c[2])]),['https://soundcloud.com/test/new',22,[['play',0,2]]])
console.log('PASS reused widget, stale callback ignored, volume retained')
await p.route('https://soundcloud.com/**',r=>r.fulfill({contentType:'text/html',body:'<li class="searchList__item"><a class="soundTitle__title" href="/test/song">Song</a><a class="soundTitle__username">Artist</a></li>'}))
await p.goto('https://soundcloud.com/search/sounds?q=demo')
assert.deepEqual((await p.evaluate(require('fs').readFileSync('assets/scan.js','utf8'))).items,[['/test/song','Song','Artist','']])
await p.addInitScript({path:'assets/tempo.js'})
await p.route('https://w.soundcloud.com/player/test',r=>r.fulfill({contentType:'text/html',body:'<audio></audio>'}))
await p.route('https://widget.luneko.invalid/check',r=>r.fulfill({contentType:'text/html',body:'<iframe src="https://w.soundcloud.com/player/test"></iframe>'}))
await p.goto('https://widget.luneko.invalid/check')
const inner=p.frames()[1]
for(let speed of [0.5,1.5,0.8,1.2,1]){
 await p.evaluate(speed=>document.querySelector('iframe').contentWindow.postMessage({kind:'tempo',speed},'https://w.soundcloud.com'),speed)
 await inner.waitForFunction(speed=>document.querySelector('audio').playbackRate===speed,speed)
 assert.equal(await inner.evaluate(()=>document.querySelector('audio').preservesPitch),speed===1)
}
await inner.evaluate(()=>{
 const create=AudioContext.prototype.createBiquadFilter
 window.filters=[]
 AudioContext.prototype.createBiquadFilter=function(){
   const f=create.call(this);filters.push(f);return f
 }
 const el=document.querySelector('audio')
 el.src=URL.createObjectURL(new Blob([],{type:'audio/wav'}))
})
await p.evaluate(()=>document.querySelector('iframe').contentWindow.postMessage({kind:'eq',bands:[5,3,0,-1,0]},'https://w.soundcloud.com'))
await inner.waitForFunction(()=>filters.length===5)
assert.deepEqual(await inner.evaluate(()=>filters.map(f=>f.frequency.value)),[80,250,1000,4000,12000])
console.log('PASS cover/mini Lumi, tempo 0.5–1.5, pitch, five Web Audio filters')
assert.deepEqual(errors,[]);console.log('PASS settings, search, likes, player channel, single play, pause, seek, resume, finish')
}finally{await b.close()}
})()








