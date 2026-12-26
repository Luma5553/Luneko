'use strict'
let browsing=false,opened=null,activeList=null,lists=[]
try{lists=JSON.parse(localStorage.getItem('playlists')||'[]')}catch(e){}
const libraryMap=()=>new Map(state.songs.map((s,i)=>[s.uri,i]))
function cleanLists(){
 if(!lists.length)return
 const known=libraryMap()
 for(const list of lists)list.items=list.items.filter(uri=>known.has(uri))
 saveLists()
}
function idsOf(list){
 const map=libraryMap()
 return list.items.map(u=>map.get(u)).filter(i=>i!=null)
}
function saveLists(changed){
 achievements()
 try{localStorage.setItem('playlists',JSON.stringify(lists))}
 catch(e){$('heading').textContent='Не удалось сохранить плейлист';return}
 if(changed&&activeList===changed){
   const ids=lists.includes(changed)?idsOf(changed):[]
   send('queueEdit',JSON.stringify({ids}))
   if(!ids.length)activeList=null
 }
 if(browsing&&changed)render()
}
function button(parent,text,action,style='soft'){
 const b=document.createElement('button')
 b.type='button';b.className=style;b.textContent=text;b.onclick=action;parent.append(b)
 return b
}
function collections(list=null){
 browsing=true;likes=false;opened=list
 $('playlists').hidden=false
 $('search').hidden=$('importLink').hidden=true
 document.querySelectorAll('.tabs button').forEach((el,i)=>el.classList.toggle('on',i===2))
 render();appear($('playlists'))
}
function renderLists(){
 const panel=$('playlists')
 panel.textContent=''
 if(!opened){
   button(panel,'＋ Создать плейлист',()=>manage(),'soft wide')
   for(const list of lists){
     const b=button(panel,'',()=>collections(list),'source')
     const name=document.createElement('span'),count=document.createElement('small')
     name.textContent=list.name;count.textContent='Треков: '+list.items.length
     name.append(count);b.append(name)
     const end=document.createElement('em');end.textContent='›';b.append(end)
   }
   if(!lists.length)hint(panel,'Создай плейлист, затем нажми ••• у трека и выбери, куда его добавить.')
   return
 }
 const list=opened,ids=idsOf(list)
 const line=document.createElement('div');line.className='line';panel.append(line)
 button(line,'‹ Все',()=>collections())
 button(line,'Изменить',()=>manage(null,list))
 const h=document.createElement('h3');h.textContent=list.name;panel.append(h)
 if(!state.songs.length){hint(panel,'Сначала добавь музыку с устройства или из SoundCloud.');button(panel,'Добавить музыку',()=>sheet('add'));return}
 button(panel,'＋ Добавить треки',()=>{
    sheet('picker');$('filterSongs').value='';pickRows()
 },'soft wide')
 if(!ids.length)return
 const play=i=>{activeList=list;send('queue',JSON.stringify({ids,first:i}))}
 button(panel,'▶  Слушать',()=>play(ids[0]),'primary')
 for(const i of ids){
   const row=document.createElement('div');row.className='row'+(state.i===i?' active':'');row.id='row-'+i
   const song=state.songs[i]
   const b=button(row,'',()=>i===state.i&&state.playing&&activeList===list?togglePlayer():play(i),'track')
   b.innerHTML='<strong></strong><small></small>'
   b.children[0].textContent=song.title;b.children[1].textContent=song.artist;addThumb(row,song)
   heart(button(row,'',()=>send('like',i),'heart'),song)
   button(row,'•••',()=>manage(i),'more')
   $('list').append(row)
 }
}
function pickRows(){
 const box=$('pickRows'),q=$('filterSongs').value.trim().toLowerCase()
 box.replaceChildren()
 let count=0
 for(const song of state.songs){
   if(!(song.title+' '+song.artist).toLowerCase().includes(q))continue
   if(count++===60){hint(box,'Чтобы увидеть другие треки, уточни поиск.');break}
   const row=button(box,'',()=>{
     if(opened.items.includes(song.uri))opened.items=opened.items.filter(u=>u!==song.uri)
     else opened.items.push(song.uri)
     saveLists(opened);mark()
   },'pickRow')
   row.innerHTML='<span><strong></strong><small></small></span><b></b>'
   row.querySelector('strong').textContent=song.title
   row.querySelector('small').textContent=song.artist
   function mark(){
     const selected=opened.items.includes(song.uri)
     row.setAttribute('aria-pressed',selected);row.lastChild.textContent=selected?'✓':'＋'
     $('pickDone').textContent='Готово · '+opened.items.length
   }
   mark()
 }
 if(!count)hint(box,'Ничего не найдено')
}
function hint(parent,msg){let p=document.createElement('p');p.textContent=msg;parent.append(p)}
function manage(i=null,edit=null){
 sheet('manage')
 const song=state.songs[i],box=$('choices'),input=$('listName')
 $('heading').textContent=edit?'Изменить плейлист':song?'Добавить в плейлист':'Новый плейлист'
 input.value=edit?edit.name:''
 $('createList').textContent=edit?'Сохранить':song?'Создать и добавить':'Создать'
 $('removeTrack').hidden=!song;$('deleteList').hidden=!edit
 $('removeTrack').onclick=()=>{backSheet();send('remove',i)}
 $('deleteList').textContent='Удалить плейлист'
 $('deleteList').onclick=()=>{
   $('deleteList').textContent='Подтвердить удаление'
   $('deleteList').onclick=()=>{
     lists=lists.filter(x=>x!==edit);opened=null;saveLists(edit);backSheet()
   }
 }
 function choices(){
   box.textContent=''
   if(!song)return
   hint(box,song.title)
   for(const list of lists){
     const saved=list.items.includes(song.uri)
     const b=button(box,(saved?'✓  ':'＋  ')+list.name,()=>{
       if(saved)list.items=list.items.filter(u=>u!==song.uri)
       else list.items.push(song.uri)
       saveLists(list);choices()
     },'choice wide')
     b.setAttribute('aria-pressed',saved)
   }
 }
 choices()
 $('newList').onsubmit=e=>{
   e.preventDefault()
   const name=input.value.trim()
   if(!name||lists.some(x=>x!==edit&&x.name.toLowerCase()===name.toLowerCase())){
     $('heading').textContent='Выбери другое название';return
   }
   const list=edit||{name,items:song?[song.uri]:[]}
   if(edit)edit.name=name;else lists.push(list)
   saveLists(list);backSheet()
   if(!song)collections(list)
 }
}
const presets={'Ровно':[0,0,0,0,0],'Бас':[5,3,0,-1,0],'Вокал':[-2,-1,3,3,1],'Мягко':[2,1,0,-2,-3]}
let eqValues=[0,0,0,0,0]
const controls=['80 Гц','250 Гц','1 кГц','4 кГц','12 кГц'].map((name,i)=>{
 const label=document.createElement('label')
 label.innerHTML='<span></span><input type="range" min="-10" max="10" step="1"><b></b>'
 label.firstChild.textContent=name
 const input=label.children[1]
 input.oninput=()=>{eqValues[i]=+input.value;showEq(eqValues)}
 input.onchange=()=>send('equalizer',JSON.stringify(eqValues))
 $('filters').append(label)
 return label
})
for(const [name,v] of Object.entries(presets))button($('presetBar'),name,()=>{showEq(v);send('equalizer',JSON.stringify(v))},'choice')
function showEq(v){
 eqValues=v.slice()
 controls.forEach((label,i)=>{
   const n=v[i],input=label.children[1];input.value=n
   input.style.setProperty('--p',(n+10)*5+'%')
   label.lastChild.textContent=(n>0?'+':'')+n+' дБ'
 })
 for(const b of $('presetBar').children)b.setAttribute('aria-pressed',String(presets[b.textContent])===String(v))
}
showEq(eqValues)

let outfits=[],nap,awake=null
try{outfits=JSON.parse(localStorage.getItem('outfits')||'[]')}catch{}
function showLooks(){
 sheet('looks');$('lookName').value=''
 const box=$('savedLooks');box.replaceChildren()
 if(!outfits.length)hint(box,'Сохрани любимое сочетание, чтобы надеть его одним нажатием.')
 for(const look of outfits){
   const line=document.createElement('div');line.className='lookLine';box.append(line)
   const wear=button(line,look.name,()=>{
     styleLumi={...look.items}
     try{localStorage.setItem('lumi',JSON.stringify(styleLumi))}catch{}
     dress();closetTab(activeGroup);sheet('closet');surprise()
   })
   const cat=$('preview').firstElementChild.cloneNode(true)
   cat.classList.remove('happy');dressOne(cat,look.items);wear.prepend(cat)
   const del=button(line,'×',()=>{
     del.textContent='Удалить?'
     del.onclick=()=>{outfits=outfits.filter(x=>x!==look);persistLooks()}
   })
   del.setAttribute('aria-label','Удалить образ '+look.name)
 }
}
function persistLooks(){
 try{localStorage.setItem('outfits',JSON.stringify(outfits));showLooks()}
 catch{$('heading').textContent='Не удалось сохранить образ'}
}
$('saveLook').onsubmit=e=>{
 e.preventDefault()
 const name=$('lookName').value.trim()||'Образ '+(outfits.length+1)
 if(outfits.some(a=>a.name===name)){$('heading').textContent='Выбери другое название';return}
 outfits.unshift({name,items:{...styleLumi}});persistLooks()
}
function shareMobile(){
 const ok=t=>t&&/^https:\/\/soundcloud\.com\/[\w-]+\/(?:sets\/)?[\w-]+$/.test(t.uri)
 const tracks=new Map(state.songs.filter(ok).map(t=>[t.uri,{uri:t.uri,title:t.title,artist:t.artist,art:t.art||''}]))
 const likes=state.songs.filter(t=>t.liked&&ok(t)).map(t=>tracks.get(t.uri))
 const playlists=lists.map(l=>({name:l.name,items:l.items.map(u=>tracks.get(u)).filter(Boolean)})).filter(l=>l.items.length)
 send('scan',JSON.stringify({version:1,likes,lists:playlists,settings:$('pcSettings').checked}))
}
function mergeDesktop(mixes,accent){
 for(const mix of mixes){
   if(!mix.name||!mix.items.length)continue
   let list=lists.find(l=>l.name===mix.name)
   if(!list){list={name:mix.name,items:[]};lists.push(list)}
   list.items=[...new Set([...list.items,...mix.items])]
 }
 saveLists(activeList);if(browsing&&!activeList)render()
 if(/^#[0-9a-f]{6}$/i.test(accent)){saveColor(accent);storeColor()}
 if(!$('connect').hidden)backSheet()
}
for(const key of ['haptics','unplug','preload'])$(key).onchange=e=>send(key,e.target.checked)
$('fade').oninput=()=>{
 const n=+$('fade').value
 $('fadeText').textContent=n?n+' с':'Выкл.'
 $('fade').style.setProperty('--p',n*100/7+'%')
}
$('fade').onchange=()=>send('fade',$('fade').value)
function wake(){
 clearTimeout(nap)
 document.body.classList.remove('asleep')
 if(!state.playing&&!state.loading)nap=setTimeout(()=>document.body.classList.add('asleep'),60000)
}
document.addEventListener('click',e=>{
 if(e.target.closest('button,input[type=checkbox]')){
    if(state.haptics===true)send('haptic')
    if(!state.playing)wake()
 }
},true)
function extensions(o){
 for(const key of ['haptics','unplug','preload'])if(key in o)$(key).checked=!!o[key]
 if('fade' in o){$('fade').value=o.fade;$('fade').oninput()}
 $('blend').hidden=!state.advance
 if('bg' in o){
   $('clearBg').hidden=!o.bg
   document.body.classList.toggle('wall',!!o.bg)
   document.body.style.setProperty('--photo',o.bg?'url("background?'+Number(o.bg)+'")':'none')
 }
 const live=!!(state.playing||state.loading)
 if(live!==awake){awake=live;wake()}
 document.body.dataset.mood=!state.playing?'idle':state.volume>88?'loud':state.speed>1.08?'dance':state.speed<.93||state.volume<24?'dream':state.songs[state.i]?.liked?'love':'sway'
}

