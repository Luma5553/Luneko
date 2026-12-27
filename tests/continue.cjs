const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path')
;(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']})
 try{
 const errors=[]
 const p=await b.newPage({viewport:{width:980,height:660}})
 p.on('pageerror',e=>{console.log(e.message);errors.push(String(e))})
 p.setDefaultTimeout(4500)
 await p.route('**/*',r=>{
   const u=new URL(r.request().url())
   if(u.host!=='luma.localhost')return r.abort()
   return r.fulfill({path:path.resolve(__dirname,'../ui/'+(u.pathname.slice(1)||'index.html'))})
 })
 await p.addInitScript(()=>{localStorage.setItem('luma_seen','2.1.4');window.calls=[];window.ipc={postMessage:s=>calls.push(s)}})
 await p.goto('https://luma.localhost/')
 await p.evaluate(()=>{current={title:"Now",url:"https://soundcloud.com/test/now"};pos=21000;transfers();document.querySelector('#dlgBody button').click()})
 await p.waitForFunction(()=>calls.some(c=>c.startsWith('phone:share:')))
 await p.evaluate(()=>phoneReady('192.168.1.22',55333))
 await p.addScriptTag({path:process.env.QR_LIB||require.resolve('jsqr')})
 const result=await p.evaluate(async()=>{
   const c=document.querySelector('#dlgBody canvas')
   const qr=jsQR(c.getContext('2d').getImageData(0,0,c.width,c.height).data,c.width,c.height)
   const [id,ip,port,raw]=qr.data.split(':')
   const bytes=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0)),utf=s=>new TextEncoder().encode(s)
   const key=await crypto.subtle.importKey('raw',bytes(raw),'AES-GCM',false,['encrypt','decrypt'])
   const encrypted=bytes(calls.find(c=>c.startsWith('phone:share:')).split(':')[2])
   const doc=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:encrypted.slice(0,12),additionalData:utf('desktop')},key,encrypted.slice(12))))
   const t={uri:'https://soundcloud.com/test/new-track',title:'Тест',artist:'Автор'}
   const iv=crypto.getRandomValues(new Uint8Array(12))
   const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:utf('android')},key,utf(JSON.stringify({version:1,resume:{...t,pos:12000},total:121000,likes:[t,t],lists:[{name:'Демо',items:[t,t]}]})))
   await phoneReply(btoa(String.fromCharCode(...iv,...new Uint8Array(cipher))))
   return [id,ip,port,doc.resume.pos,document.querySelector("#dlgBody").textContent.includes("0:12"),doc.version,doc.eq?.length,hearts().filter(x=>x.url===t.uri).length,state.mixes.at(-1)?.songs.length,stats.total]
 })
 assert.deepEqual(result,['LNK1','192.168.1.22','55333',21000,true,1,5,1,1,121000])
 assert.deepEqual(errors,[])
 console.log('PASS desktop QR encode, decode, encrypted exchange, merge, duplicate removal')
 }finally{await b.close()}
})()

