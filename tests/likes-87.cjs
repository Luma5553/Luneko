const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path')
;(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']})
 try{
 const errors=[]
 const p=await b.newPage({viewport:{width:1090,height:720}})
 p.on('pageerror',e=>errors.push(String(e)))
 await p.route('**/*',r=>{
   const u=new URL(r.request().url())
   if(u.host!=='luma.localhost')return r.abort()
   return r.fulfill({path:path.resolve(__dirname,'../ui/'+(u.pathname.slice(1)||'index.html'))})
 })
 await p.addInitScript(()=>{localStorage.setItem('luma_seen','2.1.4');window.ipc={postMessage:()=>{}}})
 await p.goto('https://luma.localhost/')
 await p.waitForTimeout(1200)
 await p.evaluate(()=>{
  reset()
  state.hearts=Array.from({length:87},(_,i)=>({id:'s'+i,title:'Track '+i,artist:'Demo',liked:true,duration:245000,url:'https://soundcloud.com/demo/'+i}))
  select=t=>{current=t;playing=true;waiting=false;render()}
 })
 for(const dense of [false,true]){
 await p.evaluate(value=>{state.appearance.dense=value;drawAppearance()},dense)
 for(const wave of [false,true]){
  if(wave)await p.evaluate(()=>startWave(true))
  await p.click('#favTab')
  await p.evaluate(()=>$('queue').scrollTop=0)
  const bounds=await p.locator('#queue').boundingBox()
  const x=bounds.x+96,y=bounds.y+115
  await p.mouse.move(x,y);await p.mouse.wheel(0,1120);await p.waitForTimeout(200)
  const top=await p.evaluate(()=>$('queue').scrollTop)
  assert(top>850,'wheel')
  const target=await p.evaluate(([x,y])=>document.elementFromPoint(x,y).closest('.row').querySelector('.rowHeart').track.id,[x,y])
  await p.mouse.down()
  await p.evaluate(id=>{hearts().find(t=>t.id===id).title+='!';list();render()},target)
  await p.mouse.up()
  await p.waitForTimeout(140)
  assert.equal(await p.evaluate(()=>current?.id),target,'click during list update')
  assert.equal(await p.evaluate(()=>$('queue').scrollTop),top)
  assert(await p.evaluate(()=>!radio&&playingSet?.favorites))
  await p.mouse.wheel(0,-510);await p.waitForTimeout(200)
  assert(await p.evaluate(()=>$('queue').scrollTop)<top-350)
  await p.evaluate(async()=>{
   const q=$('queue'), row=q.children[12], top=q.scrollTop
   for(let i=40;i<60;i++){
    hearts()[i].title+='!'
    hearts()[i].art='data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs='
    list()
    await new Promise(resolve=>requestAnimationFrame(resolve))
   }
   if(row!==q.children[12]||q.scrollTop!==top)throw Error('metadata updates disrupted list')
   if(!q.children[59].textContent.includes(hearts()[59].title))throw Error('stale row')
  })
 }
 }
 await p.evaluate(()=>{$('queue').scrollTop=0})
 await p.waitForTimeout(100)
 const row=await p.locator('#queue .row').first().boundingBox()
 const before=await p.evaluate(()=>hearts()[0].id)
 await p.mouse.move(row.x+90,row.y+15);await p.mouse.down()
 await p.mouse.move(row.x+90,row.y+row.height*3.8);await p.mouse.up()
 assert.equal(await p.evaluate(()=>hearts()[3].id),before)
 await p.mouse.wheel(0,800);await p.waitForTimeout(220)
 assert(await p.evaluate(()=>$('queue').scrollTop)>500)
 assert.deepEqual(errors,[])
 console.log('PASS 87 likes, both densities, wave on/off, wheel, click during refresh, late covers, scroll position, reorder')
 }finally{await b.close()}
})()
