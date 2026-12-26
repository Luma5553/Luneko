(() => {
 if(location.origin!=='https://w.soundcloud.com'||!location.pathname.startsWith('/player/'))return
 let rate=1
 let confirmed=null
 const tracked=new Set(), host='https://widget.luneko.invalid'
 const graphs=new WeakMap()
 let context, bands=[0,0,0,0,0]
 function report(ok){parent.postMessage({kind:'eq',ok},host)}
 function equalize(el){
   let graph=graphs.get(el)
   const src=el.currentSrc||el.src
   if(!graph&&(!bands.some(Boolean)||!src))return
   try{
     if(!graph){
       if(!src.startsWith('blob:')&&!el.crossOrigin&&new URL(src,location.href).origin!==location.origin){
         report(false);return
       }
       if(!context)context=new AudioContext()
       const trim=context.createGain()
       const filters=[80,250,1000,4000,12000].map((hz,i)=>{
         const f=context.createBiquadFilter()
         f.type=i===0?'lowshelf':i===4?'highshelf':'peaking'
         f.frequency.value=hz;return f
       })
       filters.reduce((a,b)=>a.connect(b)).connect(trim).connect(context.destination)
       const input=context.createMediaElementSource(el)
       input.connect(filters[0]);graph={input,filters,trim};graphs.set(el,graph)
     }
     if(context.state==='suspended')context.resume().catch(()=>report(false))
     graph.filters.forEach((f,i)=>f.gain.setTargetAtTime(bands[i],context.currentTime,.025))
     graph.trim.gain.setTargetAtTime(Math.pow(10,-Math.max(0,...bands)/20),context.currentTime,.025)
     report(true)
   }catch(e){report(false)}
 }
 function apply(el){
   try{
     el.preservesPitch=rate===1
     if('webkitPreservesPitch' in el)el.webkitPreservesPitch=rate===1
     if(el.playbackRate!==rate)el.playbackRate=rate
     if(confirmed!==el.playbackRate){
       confirmed=el.playbackRate
       parent.postMessage({kind:'applied',speed:el.playbackRate},host)
     }
   }catch(e){parent.postMessage({kind:'applied',speed:1},host)}
 }
 function watch(el){
   if(!tracked.has(el)){
     tracked.add(el)
     for(const name of ['playing','loadedmetadata'])el.addEventListener(name,()=>{apply(el);equalize(el)})
     el.addEventListener('ended',()=>tracked.delete(el),{once:true})
   }
   apply(el)
 }
 const play=HTMLMediaElement.prototype.play
 HTMLMediaElement.prototype.play=function(...args){watch(this);return play.apply(this,args)}
 addEventListener('message',e=>{
   if(e.origin!==host||e.source!==parent||!e.data)return
   if(e.data.kind==='eq'){
     const v=e.data.bands
     if(Array.isArray(v)&&v.length===5&&v.every(n=>Number.isFinite(n)&&Math.abs(n)<=10)){
       bands=v;document.querySelectorAll('audio,video').forEach(watch);tracked.forEach(equalize)
       if(!bands.some(Boolean))report(true)
     }
     return
   }
   if(e.data.kind!=='tempo')return
   let v=e.data.speed
   if(!Number.isFinite(v)||v<0.5||v>1.5)return
   if(rate!==v)confirmed=null
   rate=v
   document.querySelectorAll('audio,video').forEach(watch)
   tracked.forEach(apply)
 })
})()

