const artUrl=(s,full=false)=>'thumb?track='+encodeURIComponent(s.uri)+(full?'&full=1':'')+'&v='+encodeURIComponent(s.art||'')
const observer=new IntersectionObserver(entries=>{
 for(const e of entries)if(e.isIntersecting){
   observer.unobserve(e.target);e.target.src=e.target.dataset.url
 }
},{rootMargin:'120px'})
function addThumb(row,s){
 let img=new Image()
 img.alt='';img.src='logo.png';img.dataset.url=artUrl(s)
 img.onerror=()=>{img.onerror=null;img.src='logo.png'}
 row.children[0].prepend(img)
 if(state.cover&&state.songs[state.i]===s)img.src=state.cover
 else observer.observe(img)
}
function showArtwork(s){
 const img=$('cover'),wash=$('wash')
 $('art').classList.toggle('selected',!!s)
 img.hidden=wash.hidden=!s
 if(!s){adapt(null);img.removeAttribute('src');wash.removeAttribute('src');return}
 // Native playback already loads full artwork for the session and widget.
 // Use the cached list thumbnail until that image arrives.
 let src=state.cover||artUrl(s,!state.loading&&!state.playing)
 if(img.getAttribute('src')===src)return
 img.classList.remove('placeholder')
 img.onerror=()=>{adapt(null);img.onerror=null;img.classList.add('placeholder');img.src='logo.png';wash.hidden=true}
 img.onload=()=>{if(!img.classList.contains('placeholder')){wash.src=img.src;wash.hidden=false;adapt(img);appear(img)}}
 img.src=src
 const small=document.querySelector('.active .track img')
 if(small&&state.cover){observer.unobserve(small);small.src=state.cover}
}
function togglePlayer(){
 if(state.i<0)sheet('add')
 else send('toggle')
}
let searching=false,results=[]
function findCloud(){
 const q=$('query').value.trim()
 if(!q)return
 const previous=$('sheet').offsetHeight
 $('query').blur()
 searching=true;results=[]
 $('matches').querySelectorAll('img').forEach(img=>observer.unobserve(img))
 $('matches').textContent='Ищу в SoundCloud…'
 $('sheet').scrollTop=0;resizeSheet(previous);appear($('matches'))
 send('search',q)
}
function searchDone(rows){
 const previous=$('sheet').offsetHeight
 searching=false;results=rows
 const list=$('matches')
 list.textContent=rows.length?'':'Ничего не найдено. Проверь запрос и доступ к SoundCloud.'
 rows.forEach((s,i)=>{
   let r=document.createElement('div')
   r.className='row'
   r.innerHTML='<button class="track"><strong></strong><small></small></button><button class="heart"></button>'
   addThumb(r,s)
   r.querySelector('strong').textContent=s.title
   r.querySelector('small').textContent=s.artist
   r.children[0].onclick=()=>{activeList=null;send('result',i)}
   r.children[1].onclick=()=>send('saveResult',i)
   list.append(r)
 })
 refreshMatches()
 if(!$('lookup').hidden){resizeSheet(previous);appear(list)}
}
function refreshMatches(){
 if(!results.length)return
 const liked=new Set(state.songs.filter(s=>s.liked).map(s=>s.uri))
 $('matches').querySelectorAll('button.heart').forEach((b,i)=>heart(b,{liked:liked.has(results[i].uri)}))
}
function options(o){
 if(o.volume!=null){
   $('mute').classList.toggle('silent',!o.volume);$('volume').value=o.volume;$('level').textContent=o.volume+'%'
   $('volume').style.setProperty('--p',o.volume+'%')
   
 }
 if(o.advance!=null)$('advance').checked=o.advance
 if(o.motion!=null){$('motion').checked=o.motion;document.body.classList.toggle('still',!o.motion)}
 if(o.theme!=null&&document.body.dataset.theme!==o.theme){$('theme').value=o.theme;paint()}
}
let volumeDrag=false
$('volume').onpointerdown=()=>volumeDrag=true
$('volume').onpointerup=$('volume').onpointercancel=()=>volumeDrag=false
$('volume').oninput=function(){options({volume:+this.value})}
$('volume').onchange=function(){volumeDrag=false;send('volume',this.value)}
for(const k of ['advance','motion','theme'])$(k).onchange=function(){
 if(k==='theme')paint()
 if(k==='motion')document.body.classList.toggle('still',!this.checked)
 send(k,k==='theme'?this.value:this.checked)
}







