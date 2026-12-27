"use strict";
let segment=null, traySleeping=false, skipTimes=[],obsUrl="",obsArtUrl="",obsImage="",obsTimer;
function loopButton(){
 const b=$("segment"),mark=$("segmentMark")
 b.textContent=segment?"Отключить A–B":"Отрезок"
 b.title=segment?"Повтор "+fmt(segment.a)+" — "+fmt(segment.b)+" · нажми, чтобы выключить":"Повторять часть трека"
 b.setAttribute("aria-pressed",!!segment)
 mark.hidden=!segment
 if(segment){
  mark.style.left=100*segment.a/current.duration+"%"
  mark.style.width=100*(segment.b-segment.a)/current.duration+"%"
 }
}
function stopSegment(){
 if(!segment)return
 segment=null;loopButton()
}
function segmentPanel(){
 if(segment){stopSegment();notify("Повтор отрезка выключен");return}
 if(!ready||!current?.duration||current.duration<1100){notify("Сначала загрузи трек длиннее секунды");return}
 const track=current, dur=Math.floor(current.duration),box=dlg("Повтор отрезка")
 elem(box,"p","1. Выбери начало A и конец B ползунками. Можно взять время прямо из плеера.")
 let a=Math.min(Math.floor(pos),dur-1000),b=Math.min(dur,a+15000)
 function handle(name,x,edit){
  const r=rangeRow(box,name,0,dur,x,v=>{edit(v);paint()})
  r.step=1
  btn(box,"Поставить "+name[0]+" здесь",()=>{r.value=Math.floor(pos);r.oninput()})
  return r
 }
 const left=handle("A · начало",a,v=>a=v),right=handle("B · конец",b,v=>b=v)
 const tip=elem(box,"p")
 const start=btn(box,"Повторять",()=>{
  if(current!==track||!ready||b-a<1000||b>current.duration)return notify("Открой отрезок заново")
  stopBlend();segment={a,b};loopButton();dismiss();seek(a);if(!playing)play()
 },"primary")
 function paint(){
  for(const r of [left,right])r.nextElementSibling.textContent=fmt(+r.value)
  start.disabled=b-a<1000
  tip.textContent=start.disabled?"Конец должен быть хотя бы на секунду позже начала.":"2. Нажми «Повторять». Под шкалой трека появится «Отключить A–B»."
  start.textContent=start.disabled?"Повторять":"Повторять · "+fmt(a)+" — "+fmt(b)
 }
 paint()
}
function skipReaction(){
 if(!current||state.gaming||state.appearance.pet===false)return
 const now=performance.now()
 skipTimes=skipTimes.filter(t=>now-t<12000);skipTimes.push(now)
 const mood=skipTimes.length>=5?"dizzy":skipTimes.length>=3?"annoyed":"skip"
 lumiEvent(mood)
 if(mood!=="skip"&&!traySleeping){
  const note=$("skipNote")
  note.textContent=mood==="dizzy"?"Луми · Голова кругом…":"Луми · Опять скипаем?"
  clearTimeout(note.timer);note.hidden=false;note.timer=setTimeout(()=>note.hidden=true,1700)
 }
}
window.sleepUi=hidden=>{
 if(traySleeping===hidden)return
 traySleeping=hidden;document.body.classList.toggle("traySleep",hidden)
 if(hidden)syncStudio();
 if(!hidden){progress(pos);controls();renderWash()}
}
const inkDefaults={shade:"#181729",blur:29,radius:24,font:"Segoe UI Variable"}
const fontChoices=["Segoe UI Variable","Segoe UI","Arial","Trebuchet MS","Georgia","Consolas"]
function themeApply(){
 const t=state.customGlass
 const root=document.documentElement
 root.classList.toggle("customGlass",!!t)
 if(!t)return
 const css=root.style
 css.setProperty("--plate",/^#[0-9a-f]{6}$/i.test(t.shade)?t.shade:inkDefaults.shade)
 css.setProperty("--frost",Math.min(50,Math.max(0,+t.blur||0))+"px")
 css.setProperty("--round",Math.min(38,Math.max(0,+t.radius||0))+"px")
 css.setProperty("--typeface",JSON.stringify(fontChoices.includes(t.font)?t.font:fontChoices[0]))
}
function glassEditor(){
 closeSettings()
 const box=dlg("Редактор темы"),t={...inkDefaults,...state.customGlass}
 const sample=elem(box,"div","Luneko  ·  Пример оформления","themeSample")
 const apply=()=>{state.customGlass=t;themeApply();save()}
 for(const [name,value,fn] of [["Акцент",state.appearance.color,c=>styleChange("color",c)],["Цвет стекла",t.shade,c=>{t.shade=c;apply()}]]){
  const line=elem(box,"label","","nkRow");elem(line,"span",name)
  const input=elem(line,"input");input.type="color";input.value=value
  input.oninput=()=>fn(input.value)
 }
 rangeRow(box,"Непрозрачность",0,100,state.opacity,v=>{setOpacity(v);save()},"%")
 rangeRow(box,"Размытие",0,50,t.blur,v=>{t.blur=v;apply()}," px")
 rangeRow(box,"Скругление",0,38,t.radius,v=>{t.radius=v;apply()}," px")
 const fonts=elem(box,"label","","nkRow");elem(fonts,"span","Шрифт")
 const pick=elem(fonts,"select");for(const name of fontChoices)pick.add(new Option(name,name))
 pick.value=t.font;pick.onchange=()=>{t.font=pick.value;apply()}
 btn(box,"Сбросить тему",()=>{delete state.customGlass;themeApply();setOpacity(75);styleChange("color",defaults.color);save();glassEditor()})
 btn(box,"Готово",dismiss,"primary")
}
async function clearCovers(){
 const b=$("clearCovers");b.disabled=true
 try{
  if(!window.caches)throw Error()
  const removed=await caches.delete("luma-covers-2")
  notify(removed?"Кэш обложек очищен":"Кэш уже пуст")
 }catch{notify("Кэш обложек сейчас недоступен")}
 finally{b.disabled=false}
}
const obsDefaults={width:410,height:54,transparency:20,opacity:100}
function obsDesign(){
 const settings=state.obsDesign||{}
 function read(k,min,max){return Number.isFinite(settings[k])?Math.round(Math.max(min,Math.min(max,settings[k]))):obsDefaults[k]}
 return {width:read("width",250,640),height:read("height",42,96),transparency:read("transparency",0,100),opacity:read("opacity",10,100)}
}
let streamReaction=null,tintSrc=null,obsTint=null
function streamPrefs(){
 return {skin:"glass",animation:"slide",fromArt:false,autoHide:false,artist:true,cover:true,progress:true,lumi:true,...state.streamPrefs}
}
function obsTintFor(track){
 const src=track?.art||""
 if(src!==tintSrc){
  tintSrc=src;obsTint=null
  if(src){
   const image=new Image()
   image.crossOrigin="anonymous"
   image.onload=()=>{
    if(tintSrc!==src)return
    try{
     const c=document.createElement("canvas");c.width=c.height=20
     const ctx=c.getContext("2d");ctx.drawImage(image,0,0,20,20)
     const px=ctx.getImageData(0,0,20,20).data
     let best=-1
     for(let i=0;i<px.length;i+=4){
      const parts=[px[i],px[i+1],px[i+2]],hi=Math.max(...parts),score=hi-Math.min(...parts)+hi*.15
      if(px[i+3]<160||score<=best)continue
      best=score;obsTint="#"+parts.map(v=>Math.round(75+.70*v).toString(16).padStart(2,"0")).join("")
     }
     if($("obsScene"))$("obsScene").redraw()
    }catch{}
   }
   image.src=src
  }
 }
 return obsTint
}
function obsEditor(box){
 const settings=obsDesign(),opts=streamPrefs()
 const scene=elem(box,"div","","obsScene")
 scene.id="obsScene"
 const panel=elem(scene,"div","","obsSample")
 const art=elem(panel,"span","♫","obsCover")
 const track=state.privateMode?null:current
 if(track?.art){const img=elem(art,"img");img.alt="";img.onerror=()=>img.remove();img.src=track.art}
 const label=elem(panel,"div","","obsLabel")
 elem(label,"b",track?.title||"Вечерний плейлист")
 elem(label,"small",track?.artist||"Luneko")
 {
  const face=$("careFace").cloneNode(true),pet=petStyle()
  face.removeAttribute("id");face.classList.add("lookFace");face.style.color=pet.fur
  face.dataset.look=pet.look;dressLumi(face,pet.details);panel.append(face)
 }
 const line=elem(panel,"i")
 line.style.width=(track?.duration?Math.min(1,pos/track.duration):.43)*84+"%"
 const head=elem(box,"div","","obsCaption")
 const size=elem(head,"b")
 const reset=btn(head,"Сбросить",()=>{state.obsDesign={...obsDefaults};delete state.streamPrefs;save();sendObs();obsPanel()})
 reset.title="Вернуть 410 × 54 и стандартную прозрачность"
 function redraw(){
  const {width,height,transparency,opacity}=settings
  size.textContent="Размер в OBS · "+width+" × "+height+" px"
  const zoom=height/54
  panel.style.width=width/zoom+"px"
  panel.style.transform="translate(-50%,-50%) scale("+Math.min(zoom*.81,(scene.clientWidth-24)*zoom/width)+")"
  panel.style.setProperty("--glassAlpha",100-transparency+"%")
  panel.style.opacity=opacity/100
  streamStyle(panel,{...settings,...opts,tint:opts.fromArt?obsTintFor(track):null},state.appearance.color)
 }
 scene.redraw=redraw
 const observer=new ResizeObserver(()=>{if(scene.isConnected)redraw();else observer.disconnect()})
 observer.observe(scene)
 function slider(k,label,min,max,unit){
  const input=rangeRow(details,label,min,max,settings[k],v=>{settings[k]=v;state.obsDesign=settings;redraw()},unit)
  input.id="obs-"+k;input.setAttribute("aria-label",label)
  input.onchange=()=>{save();sendObs()}
 }
 function update(){
  state.streamPrefs=opts;save();redraw();sendObs()
 }
 function choose(key,title,values){
  const row=elem(box,"label","","nkRow")
  elem(row,"span",title)
  const select=elem(row,"select");select.id="obs-"+key
  for(const [k,v] of Object.entries(values))select.add(new Option(v,k))
  select.value=opts[key];select.onchange=()=>{opts[key]=select.value;update();streamChange(panel,opts.animation)}
 }
 choose("skin","Стиль",{glass:"Liquid Glass",black:"AMOLED",neon:"Неон",clean:"Минимализм",green:"Зелёный"})
 choose("animation","Смена трека",{slide:"Выезд",fade:"Растворение",flip:"Переворот",none:"Без анимации"})
 option(box,"obs-autoHide","Скрыть через 10 секунд",opts.autoHide,v=>{opts.autoHide=v;update()})
 option(box,"obs-fromArt","Цвет по обложке",opts.fromArt,v=>{opts.fromArt=v;update()})
 const details=elem(box,"details","","obsBuild");elem(details,"summary","Элементы и размер")
 for(const [key,name] of [["cover","Обложка"],["artist","Исполнитель"],["progress","Прогресс"],["lumi","Луми"]]){
  option(details,"obs-"+key,name,opts[key],v=>{opts[key]=v;update()})
 }
 slider("width","Ширина",250,640," px")
 slider("height","Высота",42,96," px")
 slider("transparency","Прозрачность фона",0,100,"%")
 slider("opacity","Непрозрачность",10,100,"%")
 redraw()
}
function obsPanel(){
 closeSettings()
 const box=dlg("Режим стримера")
 obsEditor(box)
 btn(box,"Чат Twitch · !song, !pet, !feed",twitchChat.panel,"chatLaunch")
 elem(box,"p","В OBS добавь источник «Браузер» и вставь адрес. Укажи размер сверху или задай 640 × 96 px с запасом. В меньшем окне виджет уменьшится.")
 if(state.privateMode)elem(box,"p","Включена невидимка. В OBS виджет скрыт.")
 if(!obsUrl){
  const b=btn(box,"Включить виджет",()=>{
   if(!window.ipc)return notify("Открой Luneko для Windows")
   b.disabled=true
   window.ipc.postMessage("obs:start:"+crypto.randomUUID().replaceAll("-",""))
  },"primary")
 }else{
  const link=elem(box,"input");link.id="obsLink";link.readOnly=true;link.value=obsUrl;link.onclick=()=>link.select()
  btn(box,"Скопировать адрес",async()=>{try{await navigator.clipboard.writeText(obsUrl);notify("Адрес скопирован")}catch{link.select();notify("Нажми Ctrl+C")}},"primary")
  btn(box,"Выключить",()=>{window.ipc?.postMessage("obs:off");obsUrl=obsImage=obsArtUrl="";clearInterval(obsTimer);obsPanel()})
  elem(box,"p","Адрес действует до выключения виджета или выхода из Luneko.")
 }
}
function obsReady(url){
 obsUrl=url;clearInterval(obsTimer)
 if(url){sendObs();obsTimer=setInterval(sendObs,550)}
 if($("libraryDialog").open&&$("dlgTitle").textContent==="Режим стримера")obsPanel()
 if(!url)notify("Не удалось запустить виджет OBS")
}
function sendObs(){
 if(!obsUrl)return
 const t=state.privateMode?null:current
 const src=t?.art||""
 if(obsArtUrl!==src){
  obsImage="";obsArtUrl=src
  if(/^https:\/\/[\w.-]+\.sndcdn\.com\//i.test(src))obsImage=src
  else if(src){
   const img=new Image()
   img.onload=()=>{
    if(obsArtUrl!==src)return
    try{const c=document.createElement("canvas");c.width=c.height=124;c.getContext("2d").drawImage(img,0,0,124,124);obsImage=c.toDataURL("image/jpeg",.85)}catch{}
   }
   img.src=src
  }
 }
 const design=obsDesign(),opts=streamPrefs()
 if(state.privateMode)streamReaction=null
 const stream={...opts,tint:t&&opts.fromArt?obsTintFor(t):null,reaction:streamReaction&&Date.now()-streamReaction.at<3000?streamReaction:null}
 const data=t?{design,stream,layout:{skin:"glass",transparency:design.transparency},title:t.title||"Luneko",artist:t.artist||"",art:obsImage,trackId:epoch,pos,duration:t.duration,playing,waiting,volume:0,accent:state.appearance.color,pet:!opts.lumi?null:{...petInfo(),...petStyle()}}:{empty:true}
 window.ipc?.postMessage("obs:data:"+JSON.stringify(data))
}
function initTools(){
 $("segment").onclick=segmentPanel
 $("editGlass").onclick=glassEditor
 $("obsPanel").onclick=obsPanel
 $("clearCovers").onclick=clearCovers
 themeApply();loopButton()
 if(window.islandLaunch)sleepUi(true)
}


