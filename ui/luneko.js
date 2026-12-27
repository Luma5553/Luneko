"use strict";
const defaultKeys=[[3,32],[3,37],[3,39],[3,76],[3,73]];
function setupLuneko(){
 state.islandDesign??={width:394,radius:27};
 if(state.islandDesign.skin==="compact"){
   state.islandDesign.skin="glass";
   state.islandDesign.compact=true;
 }
 if(state.islandDesign.skin==="chameleon")state.islandDesign.skin="aurora";
 state.shortcuts??=defaultKeys;
 sizeIsland();
 const style=elem(document.head,"style",`
 #dlgBody .nkRow{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:12px 0}
 #dlgBody .nkRow input[type=range]{width:46%;flex:1;min-width:60px;accent-color:var(--accent);padding:0}
 .nkRow output{white-space:nowrap;min-width:52px;text-align:right}
 .nkPreview{display:flex;align-items:center;justify-content:space-evenly;gap:7px;padding:13px 10px;margin:20px auto;background:linear-gradient(115deg,#514365,#12121e);color:#eee4ff;font-weight:600;box-shadow:inset 0 1px #ffffff38}
 #dlgBody button[aria-pressed=true],#wavePanel .tuneWave{color:var(--accent);background:#d9bdff21}
 #wavePanel .tuneWave{font-size:12px;padding:5px 12px;border-radius:20px;margin-top:3px}
 #wavePanel .tuneWave::before{content:"";display:inline-block;width:24px;height:13px;margin:0 8px -2px 0;background:currentColor;clip-path:polygon(0 40%,11% 40%,11% 60%,0 60%,0 40%,22% 40%,22% 15%,33% 15%,33% 85%,22% 85%,22% 40%,44% 40%,44% 0,55% 0,55% 100%,44% 100%,44% 40%,66% 40%,66% 20%,77% 20%,77% 80%,66% 80%,66% 40%,89% 40%,89% 30%,100% 30%,100% 70%,89% 70%,89% 40%)}
 #wavePanel .tuneWave:hover{background:#d9bdff3a}
 #dlgBody .nkCard{display:block;width:min(230px,68%);margin:14px auto;border-radius:16px}
 #brand{letter-spacing:-.7px} #brand #meter{overflow:visible}
 `);
}
function sizeIsland(){
 const {width,radius}=state.islandDesign;
 window.ipc?.postMessage("layout:"+JSON.stringify([width,radius]));
 window.ipc?.postMessage("island:"+state.appearance.place);
}
function rangeRow(root,name,min,max,value,action,unit=""){
 const row=elem(root,"label","","nkRow");
 elem(row,"span",name);
 const r=elem(row,"input");r.type="range";r.min=min;r.max=max;r.value=value;
 const val=elem(row,"output",value+unit);
 const fill=()=>r.style.setProperty("--level",((+r.value-min)/(max-min)*100)+"%");
 fill();
 r.oninput=()=>{fill();val.textContent=r.value+unit;action(+r.value)};
 return r
}
function islandStudio(){
 const box=dlg("Конструктор островка"),o=state.islandDesign;
 const preview=elem(box,"div","","nkPreview");
 islandThemes(box,preview,o);
 function draw(){
  preview.style.width=Math.round(o.width/540*99)+"%";
  preview.style.borderRadius=o.radius+"px";
  preview.textContent=[o.cover!==false?"◉":"","Luneko",o.heart!==false?"♥":"",o.prev!==false?"◀":"","Ⅱ",o.next!==false?"▶":""].filter(Boolean).join("   ");
  syncMini();save()
 }
 draw();
 rangeRow(box,"Ширина",352,540,o.width,v=>{o.width=v;draw();sizeIsland()}," px");
 rangeRow(box,"Скругление",8,27,o.radius,v=>{o.radius=v;draw();sizeIsland()}," px");
 elem(box,"h3","Кнопки и обложка");
 for(const [id,title] of Object.entries({cover:"Обложка",heart:"Лайк",prev:"Назад",next:"Вперёд"})){
  const b=btn(box,title,()=>{o[id]=o[id]===false;b.setAttribute("aria-pressed",o[id]);draw()});
  b.setAttribute("aria-pressed",o[id]!==false)
 }
 btn(box,"Сбросить вид",()=>{state.islandDesign={width:394,radius:27};sizeIsland();islandStudio()})
}
const keyLabels=["Пауза","Назад","Вперёд","Лайк","Островок"];
let keyConflicts=0;
function applyKeys(on){window.ipc?.postMessage(on?"keys:"+JSON.stringify(state.shortcuts):"hotkeys:off")}
function keysStudio(){
 const box=dlg("Глобальные клавиши"),draft=structuredClone(state.shortcuts);
 elem(box,"p","Выбери сочетание справа или набор для игр. Сохранение включит управление в фоне. Отключить его можно в настройках → Ещё.");
 const fmt=([m,k])=>[m&2?"Ctrl":"",m&1?"Alt":"",m&4?"Shift":"",({32:"Пробел",37:"←",38:"↑",39:"→",40:"↓"})[k]||(k>=112?"F"+(k-111):String.fromCharCode(k))].filter(Boolean).join(" + ");
 let buttons=[];
 keyLabels.forEach((label,i)=>{
  const row=elem(box,"div","","nkRow");elem(row,"span",label+((keyConflicts & (1<<i))?" · недоступно":""));
  const b=btn(row,fmt(draft[i]),()=>{
   b.textContent="Нажми клавиши…";
   const stop=()=>{window.removeEventListener("keydown",read,true);b.textContent=fmt(draft[i])};
   function read(e){
    e.preventDefault();e.stopImmediatePropagation();
    if(e.key==="Escape")return stop();
    const m=+e.altKey+2*e.ctrlKey+4*e.shiftKey,k=e.keyCode;
    if(!(m&3)||!(k===32||k>=37&&k<=40||k>=48&&k<=57||k>=65&&k<=90||k>=112&&k<=123))return;
    if(draft.some(([a,c],j)=>j!==i&&a===m&&c===k)){b.textContent="Уже занято";return}
    draft[i]=[m,k];stop()
   }
   window.addEventListener("keydown",read,true);b.addEventListener("blur",stop,{once:true})
  });buttons.push(b)
 });
 function preset(keys){keys.forEach((v,i)=>{draft[i]=v;buttons[i].textContent=fmt(v)})}
 btn(box,"Для игр",()=>preset([[6,119],[6,118],[6,120],[6,121],[6,122]]));
 btn(box,"По умолчанию",()=>preset(defaultKeys));
 btn(box,"Сохранить",()=>{state.shortcuts=structuredClone(draft);state.globalKeys=true;$("globalKeys").checked=true;save();applyKeys(true);dismiss()},"primary")
}
function rareLooks(){
 return [["Лунный лёд","#8ce9ff",hearts().length,5,"лайков"],["Сакура","#ffaad1",state.mixes.filter(p=>p.songs.length).length,2,"плейлиста с музыкой"],["Северное сияние","#85ffbd",Math.floor(stats.total/60000),120,"минут музыки"]]
}
function rareColor(){return state.rare && guestReady ? rareLooks().find(([n,c])=>n===state.rare&&state.unlockedCoats?.includes(n))?.[1]:null}
function rareCloset(box){
 elem(box,"h3","Редкие окрасы");
 state.unlockedCoats??=[];
 for(const [name,color] of rareLooks()){
  const b=btn(box,name,()=>{
   state.rare=name;
   selectClosetOption(box,b,"[data-coat]");
  });
  b.dataset.coat=name;
  b.classList.add("rareCoat");
  b.style.borderBottom="3px solid "+color;
 }
}
function updateRareCoats(box){
 const looks=rareLooks();
 for(const b of box.querySelectorAll(".rareCoat")){
  const [name,,have,need,unit]=looks.find(([name])=>name===b.dataset.coat);
  if(have>=need&&!state.unlockedCoats.includes(name)){state.unlockedCoats.push(name);save()}
  b.disabled=!state.unlockedCoats.includes(name);
  b.textContent=name+(b.disabled?" · "+have+"/"+need+" "+unit:"");
  b.setAttribute("aria-pressed",state.rare===name&&!b.disabled);
 }
}
function tuneWave(){
 const box=dlg("Настроить волну");
 elem(box,"p","В режиме «Микс» задавай долю новых треков. Если рекомендаций мало, волна дополнит очередь знакомой музыкой.");
 let value=state.discoverPct??50;
 const r=rangeRow(box,"Открытия",0,100,value,v=>value=v,"%");r.step=5;
 elem(box,"h3","Какие жанры звучат чаще?");
 const genres=new Map();
 for(const song of [...hearts(),...likes,...tracks,...(radio?.pool||[])]){
  if(typeof song.genre==="string"&&song.genre.trim())genres.set(song.genre,(genres.get(song.genre)||0)+1)
 }
 const selected=new Set(state.waveGenres||[]);
 const choices=new Set([...selected,...[...genres].sort((a,b)=>b[1]-a[1]).slice(0,8).map(([v])=>v),"Phonk","Hip-hop","House","Ambient","Rock","Lo-fi","Pop","Techno"]);
 for(const name of choices){
  const b=btn(box,name,()=>{selected.has(name)?selected.delete(name):selected.add(name);b.setAttribute("aria-pressed",selected.has(name))});
  b.setAttribute("aria-pressed",selected.has(name))
 }
 elem(box,"p","Лайки и прослушивания усиливают похожие треки. Пропуски снижают их вес. Антиволна игнорирует выбор жанров.");
 btn(box,"Сбросить",()=>{selected.clear();value=50;commit()});
 btn(box,"Применить к миксу",commit,"primary");
 function commit(){
  state.waveGenres=[...selected];state.discoverPct=value;state.taste.mode="mix";save();dismiss();
  if(radio){radio.mode="mix";radio.seed=null;radio.moment=null;cancelDiscovery();radio.sinceSearch=3;radio.searched.clear();refillWave(true);list();waveUI()}
 }
}
function genreKey(t){return typeof t.genre==="string"?t.genre.trim().toLowerCase():""}
function waveWeights(){
 const weights=new Map();
 for(const t of [...hearts(),...likes]){const k=genreKey(t);if(k)weights.set(k,Math.min(5,(weights.get(k)||0)+1))}
 for(const e of state.taste.history){if(e.genre)weights.set(e.genre,Math.max(-5,Math.min(5,(weights.get(e.genre)||0)+e.score)))}
 return t=>{
  const genres=genreKey(t),info=genres+" "+String(t.title).toLowerCase();
  const match=state.waveGenres?.some(g=>info.includes(g.toLowerCase()));
  return (match?9:1)*Math.pow(1.34,weights.get(genres)||0)
 }
}
function exportData(type,data){
 if(data.length>22000000)return notify("Слишком большой файл");
 if(window.ipc)window.ipc.postMessage("export:"+type+":"+data);
 else notify("Сохранение доступно в приложении Luneko")
}
function exportMix(p){
 const songs=p.songs.filter(t=>wavePath(t)).map(({url,title,artist,duration,art,genre})=>({url,title,artist,duration,art,genre}));
 const box=dlg("Отправить плейлист");
 elem(box,"p",p.title+" · Ссылок SoundCloud: "+songs.length+". Без публичной ссылки: "+(p.songs.length-songs.length)+". Музыка и локальные файлы не передаются.");
 if(songs.length)btn(box,"Сохранить JSON",()=>exportData("list",JSON.stringify({format:"Luneko.mix.1",title:p.title,songs})),"primary")
}
function importMix(doc){
 if(doc?.format!=="Luneko.mix.1"||!Array.isArray(doc.songs)||!doc.songs.length||doc.songs.length>10000)throw Error();
 const library=trackIndex([...state.mixes.flatMap(p=>p.songs),...likes,...tracks,...hearts()]);
 const songs=doc.songs.map(t=>{
  if(!wavePath(t)||typeof t.title!=="string"||typeof t.artist!=="string")throw Error();
  const known=library.find({url:t.url});
  if(known)return known;
  const song={id:"link:"+wavePath(t),title:t.title.slice(0,300),artist:t.artist.slice(0,150),url:t.url,duration:Math.max(0,Number(t.duration)||0),genre:String(t.genre||"").slice(0,60),art:typeof t.art==="string"&&/^https:\/\/i1\.sndcdn\.com\//.test(t.art)?t.art:undefined};
  library.add(song);
  return song;
 });
 const p={id:crypto.randomUUID(),local:true,title:String(doc.title||"Импорт").slice(0,90),songs};
 state.mixes.unshift(p);save();dismiss();openShelf("mine",p)
}
function backupData(){
 save();persistStats();bookmark(true);
 return {format:"Luneko.backup.1",state,stats,point:JSON.parse(localStorage.getItem("luma_position")||"null"),lyrics:Object.fromEntries(Object.keys(localStorage).filter(k=>k.startsWith("luma-lrc:")).map(k=>[k,localStorage.getItem(k)]))}
}
function restoreBackup(doc){
 const s=doc?.state;
 if(doc?.format!=="Luneko.backup.1"||!s?.appearance||!Array.isArray(s.tracks)||!Array.isArray(s.hearts)||!Array.isArray(s.mixes)||!Array.isArray(doc.stats?.events)||!Array.isArray(s.taste?.history)||!Array.isArray(s.taste?.hidden)||!/^#[0-9a-f]{6}$/i.test(s.appearance.color))throw Error();
 const tracks=[...s.tracks,...s.hearts,...s.mixes.flatMap(p=>p.songs),...(s.profile?.items||[]),...doc.stats.events.map(e=>e.track)];
 if(tracks.some(t=>!t||typeof t.title!=="string"||!["string","number"].includes(typeof t.id)))throw Error();
 if(!Array.isArray(s.shortcuts)||s.shortcuts.length!==5||s.shortcuts.some(k=>!Array.isArray(k)||k.length!==2||!k.every(Number.isInteger))||
   !s.islandDesign||!Array.isArray(s.fx?.eq)||s.fx.eq.length!==5||
   !s.mixes.every(p=>Array.isArray(p.songs))||!doc.stats.days||!doc.stats.artists||
   (s.waveGenres&&!s.waveGenres.every(g=>typeof g==="string")))throw Error();
 const box=dlg("Восстановить копию?");
 elem(box,"p",s.hearts.length+" лайков · "+s.mixes.length+" плейлистов. Настройки, история и библиотека будут заменены. Используй только свою копию.");
 btn(box,"Отмена",dismiss);
 btn(box,"Заменить и перезапустить",()=>{
  const keys=["luma_v1","luma_stats","luma_position"];
  const before=Object.fromEntries(Object.keys(localStorage).filter(k=>keys.includes(k)||k.startsWith("luma-lrc:")).map(k=>[k,localStorage.getItem(k)]));
  const set=data=>{
   Object.keys(localStorage).filter(k=>keys.includes(k)||k.startsWith("luma-lrc:")).forEach(k=>localStorage.removeItem(k));
   for(const [k,v] of Object.entries(data))if((keys.includes(k)||k.startsWith("luma-lrc:"))&&typeof v==="string")localStorage.setItem(k,v)
  };
  try{set({...doc.lyrics,luma_v1:JSON.stringify(s),luma_stats:JSON.stringify(doc.stats),luma_position:JSON.stringify(doc.point||null)})}
  catch{set(before);return elem(box,"p","Недостаточно места. Данные не изменены.")}
  window.restoring=true;location.reload()
 },"primary")
}
function readDoc(apply){
 const input=document.createElement("input");input.type="file";input.accept=".json";
 input.onchange=async()=>{
  try{
   const f=input.files[0];if(!f||f.size>32000000)throw Error();
   apply(JSON.parse(await f.text(),(key,val)=>{if(["__proto__","constructor","prototype"].includes(key))throw Error();return val}))
  }catch{elem($("dlgBody"),"p","Проверь формат и размер файла Luneko.")}
 };input.click()
}
function transfers(){
 const box=dlg("Данные и обмен");
 btn(box,"Синхронизация с Android · QR",window.sharePhone,"primary");
 elem(box,"h3","Личная резервная копия");
 elem(box,"p","Настройки плеера, лайки, профиль, плейлисты, тексты и история. Не включает аудиофайлы, сетевое подключение и автозапуск Windows. Храни файл у себя.");
 btn(box,"Создать копию",()=>exportData("backup",JSON.stringify(backupData())),"primary");
 btn(box,"Восстановить",()=>readDoc(restoreBackup));
 elem(box,"h3","Обмен плейлистами");
 btn(box,"Spotify и Яндекс Музыка",importPanel);
 btn(box,"Импортировать JSON",()=>readDoc(importMix));
 for(const p of state.mixes)btn(box,"Экспорт · "+p.title,()=>exportMix(p))
}
async function shareCard(track){
 if(!track)return notify("Сначала выбери трек");
 const box=dlg("Карточка трека"),canvas=elem(box,"canvas","","nkCard");
 canvas.width=1080;canvas.height=1920;
 const ctx=canvas.getContext("2d"),accent=state.appearance.color;
 let grad=ctx.createRadialGradient(330,690,86,530,880,1070);
 grad.addColorStop(0,accent);grad.addColorStop(.59,"#392e52");grad.addColorStop(1,"#100e20");
 ctx.fillStyle=grad;ctx.fillRect(0,0,1080,1920);
 ctx.textAlign="center";
 const line=(s,y,size,color="#fff")=>{ctx.font="700 "+size+"px Segoe UI";ctx.fillStyle=color;ctx.fillText(s,540,y,900)};
 line("Luneko",234,72);
 ctx.save();ctx.beginPath();ctx.roundRect(138,370,804,804,68);ctx.clip();ctx.fillStyle="#1a1428";ctx.fillRect(138,370,804,804);
 line("♫",895,360,accent);
 const button=btn(box,"Сохранить PNG · 1080 × 1920",()=>exportData("card",canvas.toDataURL().split(",")[1]),"primary");button.disabled=true;
 try{
  if(track.art){
   const image=await createImageBitmap(await artBlob(track.art));
   const w=Math.min(image.width,image.height);
   ctx.drawImage(image,(image.width-w)/2,(image.height-w)/2,w,w,138,370,804,804);image.close()
  }
 }catch{}
 ctx.restore();line(track.title,1345,78);line(track.artist||"Luneko",1445,54,accent);
 for(let i=0;i<69;i++){
  const h=12+68*Math.abs(Math.sin(i*3.71)*Math.cos(.17*i));ctx.fillStyle=i<38?accent:"#ffffff54";ctx.beginPath();ctx.roundRect(130+i*12,1630-h/2,7,h,4);ctx.fill()
 }
 button.disabled=false
}

