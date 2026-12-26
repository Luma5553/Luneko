"use strict";
// Both windows render the same optional markings over the base face.
function dressLumi(svg, details = {}) {
  const eyes = ["#211935", "#125e60", "#894311"][details.eyes] || "#211935";
  svg.querySelector(".openEyes").style.fill = eyes;
  svg.querySelector(".closedEyes").style.stroke = eyes;
  const signature = [details.mark, details.neck, details.pin].join("/");
  if (svg.dataset.details === signature) return;
  svg.dataset.details = signature;
  svg.querySelector(".marking")?.remove();
  svg.querySelector(".neckwear")?.remove();
  svg.querySelector(".hairpin")?.remove();
  const mark = [
    "",
    '<path d="M16 10.1l1 4M20 9.5v5M24 10.1l-1 4" stroke="#48335c" opacity=".6" stroke-width="2.1" stroke-linecap="round"/>',
    '<path d="M20 9.5h3.8l-3.1 3.6h2.5l-5.8 5.2 1.6-4h-2.2Z" fill="#ffe478" stroke="#854f38" stroke-width=".65" stroke-linejoin="round"/>',
  ][Number(details.mark)];
  const neck = [
    "",
    '<path d="M12 32Q8 31 11 39L20 36L29 39Q32 31 28 32L20 35Z" fill="#ff80ae" stroke="#993b67" stroke-width=".7"/><circle cx="20" cy="35.5" r="2.5" fill="#ffd7eb"/>',
    '<path d="M10 31Q20 36 30 31" fill="none" stroke="#5d4477" stroke-width="2.5" stroke-linecap="round"/><circle cx="20" cy="36" r="3.1" fill="#ffce71" stroke="#a26833" stroke-width=".6"/><path d="M19 37h2" stroke="#633733" stroke-width="1"/>',
    '<path fill="#e65368" d="M9 30Q20 35 31 30L30 35L26 36L29 40H23L21 36Q14 37 9 34Z"/><path stroke="#ffce99" stroke-width="1.6" d="M14 32v4m5-3v3m6-4v4"/>',
    '<path fill="#32c9ae" stroke="#126672" stroke-width=".7" d="M9 30Q20 35 31 30L20 40Z"/><path fill="#fff8cd" d="M20 33l2 2-2 2-2-2Z"/>',
    '<path fill="#3967c5" stroke="#e2faff" d="M9 30L20 36L31 30L29 37L20 39L11 37Z"/><path fill="#ff7882" d="M15 34l5 2 5-2v5l-5-2-5 2Z"/>',
    '<path fill="#9d83fa" stroke="#5646af" d="M7 29Q20 36 33 29L31 35L35 40H5L9 35Z"/><path stroke="white" stroke-width="1.3" d="M17 34v5m6-5v5"/>',
    '<path fill="#fff4e5" stroke="#c696aa" d="M9 30Q20 35 31 30Q34 37 27 36Q25 41 20 38Q15 41 13 36Q6 37 9 30Z"/><circle cx="20" cy="35" r="2.6" fill="#de6fa0"/>',
  ][Number(details.neck)];
  const pin = [
    "",
    '<path d="M0 -3V3M-3 0H3" stroke="#ff87bc" stroke-width="4" stroke-linecap="round"/><circle r="2" fill="#fff5ab"/>',
    '<path d="M0-5L1.5-1.6L5-1L2 1.2L3 5L0 3L-3 5L-2 1.2L-5-1L-1.5-1.6Z" fill="#ffe279" stroke="#ac6834" stroke-width=".6"/>',
    '<path d="M0 4C-10-2-3-7 0-3C3-7 10-2 0 4" fill="#fa6096" stroke="#b63065" stroke-width=".6"/>',
  ][Number(details.pin)];
  if (mark)
    svg
      .querySelector(".face")
      .insertAdjacentHTML("afterend", '<g class="marking">' + mark + "</g>");
  if (neck)
    svg.insertAdjacentHTML("beforeend", '<g class="neckwear">' + neck + "</g>");
  if (pin)
    svg.insertAdjacentHTML("beforeend", '<g class="hairpin" transform="translate(30 11)">' + pin + "</g>");
}

const groups=[
 ['Одежда',['wear','Одежда','Нет','Свитер','Пиджак','Комбинезон','Пижама']],
 ['На шее',['neck','На шее','Нет','Бант','Бубенчик','Шарф','Бандана','Матроска','Худи','Жабо']],
 ['Аксессуары',['look','На голове','Нет','Очки','Берет','Наушники','Звёздные очки','Корона'],['pin','Заколка','Нет','Цветок','Звезда','Сердце']],
 ['Окрас',['fur','Шёрстка','В цвет темы','Сирень','Персик','Снег','Мята','Дым','По обложке','Лунный лёд','Сакура','Северное сияние'],['eyes','Глаза','Тёмные','Бирюза','Янтарь'],['mark','Узор','Нет','Полоски','Молния']]
]
let styleLumi={wear:0,neck:0,look:0,pin:0,mark:0,eyes:0,fur:1}
const unlock={wear:[0,10,45,120,240],neck:[0,5,15,30,60,90,150,180],look:[0,0,15,60,180,600]}
let listened=0,activeGroup=0,startedClock=false,rewardTimer
const cost=(key,i)=>unlock[key]?unlock[key][i]:0
const rare=['5 лайков','2 плейлиста с музыкой','2 часа музыки']
let earned=0
try{earned=Number(localStorage.getItem('earned'))||0}catch{}
const available=(key,i)=>key==='fur'&&i>=7?!!(earned&(1<<(i-7))):cost(key,i)<=listened
const unlocked=key=>available(key,styleLumi[key])?styleLumi[key]:0
function achievements(){
 const before=earned
 if(!(earned&1)&&state.songs.filter(t=>t.liked).length>=5)earned|=1
 if(!(earned&2)&&lists.filter(l=>l.items.length).length>=2)earned|=2
 if(listened>=120)earned|=4
 if(before===earned)return
 try{localStorage.setItem('earned',earned)}catch{}
 dress();closetTab(activeGroup)
 const toast=$('rewardToast')
 toast.textContent='Новый окрас · '+groups[3][1][9+Math.floor(Math.log2(earned^before))]
 toast.hidden=false;appear(toast);surprise()
 clearTimeout(rewardTimer);rewardTimer=setTimeout(()=>toast.hidden=true,3200)
}
function timeLabel(n){return n>=60?Math.floor(n/60)+' ч'+(n%60?' '+n%60+' мин':''):n+' мин'}
function rewards(n){
 const changed=listened!==n
 if(startedClock&&changed){
   for(const group of groups)for(const [key,,...labels] of group.slice(1)){
     const index=labels.findIndex((_,i)=>cost(key,i)>listened&&cost(key,i)<=n)
     if(index<0)continue
     const toast=$('rewardToast')
     toast.textContent='Новая вещь для Луми · '+labels[index]
     toast.hidden=false;appear(toast);surprise()
     clearTimeout(rewardTimer);rewardTimer=setTimeout(()=>toast.hidden=true,3200)
   }
 }
 startedClock=true
 listened=n
 const next=Object.values(unlock).flat().filter(x=>x>n).sort((a,b)=>a-b)[0]
 $('progressLumi').textContent='Прослушано '+timeLabel(n)+(next?' · до награды '+timeLabel(next-n):' · всё открыто')
 if(changed){dress();closetTab(activeGroup);achievements()}
}
try{Object.assign(styleLumi,JSON.parse(localStorage.getItem('lumi')))}catch(e){}
$('preview').append($('lumi').firstElementChild.cloneNode(true))
function dress(){
 for(const cat of document.querySelectorAll('#lumi .cat,#preview .cat'))dressOne(cat,styleLumi)
}
function dressOne(cat,s){
   const pick=k=>available(k,s[k])?s[k]:0
   cat.style.color=['var(--l)','#dbc7ff','#ffc699','#fff8f1','#9ae5d1','#aaa9cc','var(--fur, #dbc7ff)','#8ce9ff','#ffaad1','#85ffbd'][pick('fur')]
   cat.dataset.wear=pick('wear')
   const face=cat.querySelector('.lookFace')
   face.dataset.look=pick('look')
   dressLumi(face,{...s,neck:pick('neck')})
}
function surprise(){
 if(noMotion())return
 for(const cat of document.querySelectorAll('.cat')){
   cat.classList.add('happy');clearTimeout(cat.reset)
   cat.reset=setTimeout(()=>cat.classList.remove('happy'),610)
 }
}
function closetTab(index){
 activeGroup=index
 let box=$('closetItems')
 box.textContent=''
 Array.from($('closetTabs').children).forEach((el,i)=>el.setAttribute('aria-pressed',i===index))
 for(const [key,name,...labels] of groups[index].slice(1)){
   if(groups[index].length>2){let title=document.createElement('h3');title.textContent=name;box.append(title)}
   let line=document.createElement('div');line.className='options';box.append(line)
   labels.forEach((text,i)=>{
     let b=document.createElement('button');b.textContent=text;b.className='choice'
     b.disabled=!available(key,i)
     if(b.disabled)b.textContent+=' · '+(key==='fur'?rare[i-7]:timeLabel(cost(key,i)))
     b.setAttribute('aria-pressed',unlocked(key)===i)
     b.onclick=()=>{
       styleLumi[key]=i;dress();surprise()
       for(const item of line.children)item.setAttribute('aria-pressed',item===b)
       try{localStorage.setItem('lumi',JSON.stringify(styleLumi))}catch(e){}
     }
     line.append(b)
   })
 }
 appear(box)
}
groups.forEach(([text],i)=>{
 const btn=document.createElement('button');btn.textContent=text
 btn.onclick=()=>{closetTab(i);btn.scrollIntoView({block:'nearest',inline:'nearest'})}
 $('closetTabs').append(btn)
})
const noMotion=()=>!Element.prototype.animate||document.body.classList.contains('still')||matchMedia('(prefers-reduced-motion: reduce)').matches
const easeOut='cubic-bezier(.22,.75,.22,1)'
function appear(el){
 if(!noMotion()){
   el.reveal?.cancel()
   el.reveal=el.animate([{opacity:.18,transform:'translateY(9px)'},{opacity:1,transform:'none'}],{duration:240,easing:easeOut})
 }
}
let closing=null,panelMotion,veilMotion,sizeMotion,layoutFrame
function resizeSheet(from){
 cancelAnimationFrame(layoutFrame)
 if(noMotion()||!from)return
 layoutFrame=requestAnimationFrame(()=>{
   const panel=$('sheet')
   if(closing||$('shade').hidden)return
   sizeMotion?.cancel()
   const to=panel.offsetHeight
   if(Math.abs(to-from)>2)sizeMotion=panel.animate([{height:from+'px'},{height:to+'px'}],{duration:260,easing:easeOut})
 })
}
function slide(open,previous=0,id){
 const shade=$('shade'),panel=$('sheet')
 const finish=()=>{shade.hidden=true;document.body.style.overflow='';closing=null}
 cancelAnimationFrame(layoutFrame)
 if(closing)closing.onfinish=null
 const opacity=getComputedStyle(shade).opacity,position=getComputedStyle(panel).transform
 const interrupted=!!closing
 closing=null;panelMotion?.cancel();veilMotion?.cancel();sizeMotion?.cancel()
 if(noMotion()){if(!open)finish();return}
 if(previous){resizeSheet(previous);appear($(id));appear($('heading'));return}
 const opts={duration:open?335:195,easing:open?easeOut:'cubic-bezier(.42,0,.78,.55)'}
 veilMotion=shade.animate([{opacity:open&&!interrupted?0:opacity},{opacity:open?1:0}],opts)
 const down='translateY(90px)'
 panelMotion=panel.animate([{transform:open&&!interrupted?down:position},{transform:open?'none':down}],opts)
 if(!open){closing=panelMotion;closing.onfinish=finish}
}
dress();closetTab(0);$('progressLumi').textContent='Первая награда через 5 мин'
let lastVolume=75
$('mute').onclick=()=>{
 let n=+$('volume').value
 if(n)lastVolume=n
 let target=n?0:lastVolume
 options({volume:target});send('volume',target)
}
let customColor='#ba9bff',albumColor=null
try{let c=localStorage.getItem('accent');if(/^#[0-9a-f]{6}$/i.test(c))customColor=c}catch(e){}
function rgb(hex){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))}
function hexColor(rgb){return '#'+rgb.map(x=>Math.max(0,Math.min(255,Math.round(x))).toString(16).padStart(2,'0')).join('')}
function paint(){
 const theme=$('theme').value
 $('custom').hidden=theme!=='custom'
 document.body.dataset.theme=theme
 let c=theme==='custom'?customColor:theme==='cover'?(albumColor||'#b99bf4'):null
 const style=document.body.style
 if(!c){for(const k of ['--l','--glow','--base','--panel'])style.removeProperty(k);return}
 let parts=rgb(c),mix=(a,b)=>hexColor(parts.map(x=>a*x+b))
 const brightness=parts[0]*.299+parts[1]*.587+parts[2]*.114
 const lift=Math.max(0,(158-brightness)/(255-brightness||1))
 style.setProperty('--l',mix(1-lift,255*lift))
 style.setProperty('--glow',mix(.33,15))
 style.setProperty('--base',mix(.045,10))
 style.setProperty('--panel',mix(.09,23))
}
function adapt(img){
 albumColor=null
 if(img)try{
   const c=document.createElement('canvas');c.width=c.height=20
   let ctx=c.getContext('2d');ctx.drawImage(img,0,0,20,20)
   let pixels=ctx.getImageData(0,0,20,20).data,bins=new Map()
   for(let i=0;i<pixels.length;i+=4){
     let r=pixels[i],g=pixels[i+1],b=pixels[i+2],hi=Math.max(r,g,b),lo=Math.min(r,g,b)
     if(hi<38||lo>237||pixels[i+3]<120||hi-lo<12)continue
     let k=(r>>5)*64+(g>>5)*8+(b>>5)
     let t=bins.get(k)||[0,0,0,0,0]
     t[0]+=r;t[1]+=g;t[2]+=b;t[3]++;t[4]+=(hi-lo)*Math.min(1,hi/120);bins.set(k,t)
   }
   let best=null,score=0
   for(const bin of bins.values()){
     const weight=bin[4]/Math.sqrt(bin[3])
     if(weight>score){best=bin;score=weight}
   }
   if(best){
     const avg=best.slice(0,3).map(n=>n/best[3])
     const low=Math.min(...avg),range=Math.max(...avg)-low
     albumColor=hexColor(avg.map(x=>Math.max(53,Math.min(low,115))+((x-low)/range)*Math.max(110,range)))
   }
 }catch(e){}
 document.body.style.setProperty('--fur',albumColor?hexColor(rgb(albumColor).map(c=>c*.72+71)):'#dbc7ff')
 if($('theme').value==='cover')paint()
}
function saveColor(color){
 customColor=color
 const [r,g,b]=rgb(color)
 $('red').value=r;$('green').value=g;$('blue').value=b
 $('hex').value=color;$('sample').style.background=color
 for(const id of ['red','green','blue'])$(id).style.setProperty('--p',$(id).value/2.55+'%')
 paint()
}
function storeColor(){try{localStorage.setItem('accent',customColor)}catch(e){}}
for(const id of ['red','green','blue']){
 $(id).oninput=()=>saveColor(hexColor([+$('red').value,+$('green').value,+$('blue').value]))
 $(id).onchange=storeColor
}
$('hex').onchange=function(){
 let value=this.value.trim().replace(/^#/,'')
 saveColor(/^[0-9a-f]{6}$/i.test(value)?'#'+value:customColor);storeColor()
}
saveColor(customColor)


