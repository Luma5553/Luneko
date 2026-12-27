(()=>{
let key=null,code='',panel=null,cancel=null
const encode=b=>{let s='';for(let i=0;i<b.length;i+=16000)s+=String.fromCharCode(...b.subarray(i,i+16000));return btoa(s)}
const utf=s=>new TextEncoder().encode(s)
const track=t=>({uri:t.url,title:t.title||'',artist:t.artist||'',art:/^https:\/\/[\w-]+\.sndcdn\.com\//.test(t.art)?t.art:''})
const ok=t=>t&&!t.pending&&typeof t.url==='string'&&!t.url.endsWith('/likes')&&/^https:\/\/soundcloud\.com\/[\w-]+\/(?:sets\/)?[\w-]+$/.test(t.url)
function packet(){
 const unique=new Map([...hearts(),...likes].filter(ok).map(t=>[t.url,t]))
 return {version:1,resume:ok(current)?{...track(current),pos:Math.floor(pos)}:null,likes:Array.from(unique.values(),track),lists:state.mixes.map(p=>({name:p.title,items:p.songs.filter(ok).map(track)})).filter(p=>p.items.length),
 total:stats.total,eq:state.fx?.eq,accent:state.appearance.color,speed:state.rate}
}
function merge(data){
 if(data.version!==1||!Array.isArray(data.likes)||!Array.isArray(data.lists))throw Error()
 const index=new Map([...tracks,...likes,...state.mixes.flatMap(p=>p.songs),...hearts()].filter(ok).map(s=>[s.url,s]))
 function get(t){
   if(!t||!ok({url:t.uri})||typeof t.title!=='string'||typeof t.artist!=='string')return null
   if(!index.has(t.uri))index.set(t.uri,{url:t.uri,id:'link:'+new URL(t.uri).pathname,title:t.title.slice(0,240),artist:t.artist.slice(0,140),duration:0,art:track(t).art,needsCover:!track(t).art})
   return index.get(t.uri)
 }
 const liked=new Set(hearts().map(t=>t.url))
 let count=0
 for(const t of data.likes){const song=get(t);if(song&&!liked.has(song.url)){song.liked=true;state.hearts.push(song);liked.add(song.url);count++}}
 for(const l of data.lists){
   if(!l||!Array.isArray(l.items)||typeof l.name!=='string')continue
   let p=state.mixes.find(p=>p.title===l.name.slice(0,60))
   if(!p){p={id:crypto.randomUUID(),title:l.name.slice(0,60),local:true,songs:[]};state.mixes.push(p)}
   const known=new Set(p.songs.map(t=>t.url))
   for(const t of l.items){const s=get(t);if(s&&!known.has(s.url)){p.songs.push(s);known.add(s.url)}}
 }
 if(Number.isSafeInteger(data.total)&&data.total<=1e12)stats.total=Math.max(stats.total,data.total)
 if(data.resume&&get(data.resume)&&Number.isSafeInteger(data.resume.pos)){
   const r=get(data.resume),ms=Math.max(0,data.resume.pos)
   const box=dlg('Продолжить с телефона?')
   elem(box,'p',r.title+' · '+Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0'))
   btn(box,'Слушать',()=>{dismiss();select(r,true,ms)},'primary')
 }
 persistStats();save();render();notify('Синхронизация завершена · новых лайков '+count)
}
window.sharePhone=async()=>{
 panel=dlg('Синхронизация с Android')
 elem(panel,'p','Подключи устройства к одной сети Wi-Fi. В настройках телефона выбери «Синхронизация с ПК». Код действует 2 минуты. Не показывай его другим.')
 const info=elem(panel,'p','Создаю код…');info.id='phoneNote'
 try{
  const raw=crypto.getRandomValues(new Uint8Array(32));code=encode(raw)
  key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt'])
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const encrypted=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:utf('desktop')},key,utf(JSON.stringify(packet()))))
  const payload=new Uint8Array(12+encrypted.length);payload.set(iv);payload.set(encrypted,12)
  if(payload.length>8900000)throw Error()
  window.ipc.postMessage('phone:share:'+encode(payload))
  clearInterval(cancel)
  cancel=setInterval(()=>{if(!info.isConnected||!info.closest('dialog[open]')){clearInterval(cancel);key=null;code='';window.ipc.postMessage('phone:cancel')}},500)
 }catch{info.textContent='Не удалось создать код. Проверь размер библиотеки.'}
}
window.phoneReady=(ip,port)=>{
 if(!key||!$('phoneNote'))return
 $('phoneNote').textContent='Лайки и плейлисты объединятся. Текущий трек SoundCloud и позиция передаются вместе с ними. Прогресс Луми сохранится по большему времени. Настройки с ПК можно принять отдельно.'
 const qr=qrcode(0,'M');qr.addData('LNK1:'+ip+':'+port+':'+code);qr.make()
 const c=document.createElement('canvas'),n=qr.getModuleCount();c.width=c.height=(n+8)*8
 c.style.cssText='display:block;width: min(100%,290px);margin:10px auto;border-radius:12px'
 const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='black'
 for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(qr.isDark(i,j))ctx.fillRect((j+4)*8,(i+4)*8,8,8)
 panel.append(c)
}
window.phoneReply=async encoded=>{
 clearInterval(cancel)
 try{
   const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
   const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12),additionalData:utf('android')},key,bytes.slice(12))
   merge(JSON.parse(new TextDecoder().decode(plain)))
   if($('phoneNote'))dismiss()
 }catch{if($('phoneNote')){panel.querySelector('canvas')?.remove();$('phoneNote').textContent='Нет связи. Проверь локальную сеть, VPN и доступ через брандмауэр.';btn(panel,'Новый код',sharePhone)}}
 finally{key=null;code=''}
}
})()
