const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path')
;(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']})
 try{
 const errors=[]
 const p=await b.newPage()
 p.setDefaultTimeout(4000)
 p.on('pageerror',e=>errors.push(String(e)))
 await p.route('**/*',r=>{
   const u=new URL(r.request().url())
   if(u.host!=='luma.localhost')return r.abort()
   return r.fulfill({path:path.resolve(__dirname,'../ui/'+(u.pathname.slice(1)||'index.html'))})
 })
 await p.addInitScript(()=>{localStorage.setItem('luma_seen','2.1.4');window.ipc={postMessage:()=>{}}})
 for(const width of [980,600,420]){
  await p.setViewportSize({width,height:720})
  await p.goto('https://luma.localhost/')
  await p.waitForTimeout(1100)
  await p.click('#options'); if(await p.isVisible('#network'))await p.click('#netTab')
  await p.click('[aria-controls=prefsLook]')
  await p.waitForTimeout(300)
  const a=await p.locator('#editHome').boundingBox(),c=await p.locator('#editGlass').boundingBox()
  assert(c.y-a.y-a.height>=9&&a.width===c.width,JSON.stringify([a,c]))
  if(width===980)await p.locator('.lookActions').screenshot({path:'../fixed-actions.png'})
  await p.click('#editHome')
  await p.waitForTimeout(300)
  const rows=await p.locator('#dlgBody .setting').evaluateAll(nodes=>nodes.map(el=>{
    const b=el.querySelector('input').getBoundingClientRect(),l=el.querySelector('label').getBoundingClientRect()
    return [b.width,b.height,b.right,l.right<=b.left-10,l.height]
  }))
  assert.equal(rows.length,10)
  assert(rows.every(([w,h,x,space,lh])=>w===36&&h===21&&x===rows[0][2]&&space&&lh<30),JSON.stringify(rows))
  await p.click('label[for=home-waveToggle]')
  assert(!await p.isChecked('#home-waveToggle'))
  await p.waitForTimeout(280);if(width===980)await p.locator('#libraryDialog').screenshot({path:'../fixed-home.png'})
  await p.click('#home-waveToggle')
  assert(await p.isChecked('#home-waveToggle'))
  await p.evaluate(()=>dismiss())
  await p.click('#options'); if(await p.isVisible('#network'))await p.click('#netTab')
  await p.click('[aria-controls=prefsLook]')
  await p.click('#editGlass')
  assert.equal(await p.textContent('#dlgTitle'),'Редактор темы')
  console.log('PASS',width)
 }
 assert.deepEqual(errors,[])
 }finally{await b.close()}
})()


