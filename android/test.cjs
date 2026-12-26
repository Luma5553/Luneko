const {chromium}=require('playwright'),assert=require('node:assert'),path=require('path')
;(async()=>{
let b=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']})
try{
for(let [width,height] of [[390,844],[1100,720],[320,568]]){
let p=await b.newPage({viewport:{width,height},hasTouch:true}),errors=[]
p.on('pageerror',e=>errors.push(String(e)))
await p.addInitScript(()=>{window.calls=[];window.Native={send:(...a)=>calls.push(a)}})
await p.goto('file:///'+path.resolve('assets/index.html').replaceAll('\\','/'))
assert.deepEqual(errors,[])
await p.waitForTimeout(320);await p.screenshot({path:'../../outputs/Luneko-'+width+'.png',fullPage:true})
assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
await p.locator('#list .source').first().tap()
await p.locator('#list .source').last().tap()
await p.fill('#url','https://soundcloud.com/user/title')
await p.tap('#cloudGo')
await p.evaluate(()=>{backSheet();sync({songs:[{title:'<b>Song</b>',artist:'Test',uri:'content://a'},{title:'Second',artist:'Test',uri:'content://b',liked:true}],i:0,dur:60000,pos:15000,playing:true})})
assert.equal(await p.textContent('#title'),'<b>Song</b>')
await p.tap('#fav');await p.tap('#next');await p.tap('#rate');await p.tap('#tune button')
await p.locator('.tabs button').nth(1).tap()
assert.equal(await p.locator('.track').count(),1)
await p.tap('.track')
assert.deepEqual(await p.evaluate(()=>calls),[['pick',''],['link','https://soundcloud.com/user/title'],['like','0'],['step','1'],['speed','100'],['liked','1']])
await p.tap('#importLink')
await p.fill('#url','https://soundcloud.com/demo/likes?x=1')
await p.tap('#cloudGo')
assert.deepEqual(await p.evaluate(()=>calls.at(-1)),['profile','https://soundcloud.com/demo/likes?x=1'])
await p.evaluate(()=>importStatus('Найдено 20',true,true))
assert(await p.isVisible('#saveLikes'))
await p.evaluate(()=>importDone())
await p.waitForSelector('#shade',{state:'hidden',timeout:2000})
await p.route('https://soundcloud.com/**',r=>r.fulfill({contentType:'text/html',body:'<ul></ul>'}))
await p.goto('https://soundcloud.com/demo/likes')
const scan=require('fs').readFileSync('assets/scan.js','utf8')
const more=(start,n)=>p.evaluate(([start,n])=>{
 for(let i=start;i<start+n;i++)document.querySelector('ul').insertAdjacentHTML('beforeend','<li class="soundList__item"><a class="soundTitle__title" href="/demo/song-'+i+'">Track '+i+'</a></li>')
},[start,n])
await more(0,20);assert.equal((await p.evaluate(scan)).items.length,20)
await more(18,50);assert.equal((await p.evaluate(scan)).items.length,40)
assert.equal((await p.evaluate(scan)).items.length,8)
assert.equal((await p.evaluate(scan)).items.length,0)
assert.deepEqual(errors,[]);console.log('PASS',width);await p.close()
}
}finally{await b.close()}
})()




