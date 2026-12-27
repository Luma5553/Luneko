"use strict";
// Shared by the preview and the read-only OBS browser source.
function streamStyle(panel,opts,accent){
 const alpha=(100-opts.transparency)/100
 const tint=opts.fromArt&&opts.tint||accent||"#cebaff"
 const themes={
  glass:["#46445c","#100f1c",27],
  black:["#000000","#000000",11],
  neon:["#261937","#100d20",16],
  clean:["#201e29","#201e29",8],
  green:["#202823","#101713",12]
 }
 const [a,b,r]=themes[opts.skin]||themes.glass
 const color=opts.fromArt&&opts.tint?tint:opts.skin==="green"?"#69fca0":tint
 panel.style.setProperty("--accent",color)
 const shade=(base,n)=>"color-mix(in srgb, color-mix(in srgb, "+base+", "+color+" "+n+"%) "+(alpha*100)+"%, transparent)"
 panel.style.background="linear-gradient(130deg,"+shade(a,opts.fromArt?42:0)+","+shade(b,opts.fromArt?9:0)+" 86%)"
 panel.style.borderRadius=r+"px"
 panel.style.boxShadow=opts.skin==="neon"?"inset 0 0 0 1.5px "+shade(color,0)+", inset 0 0 16px "+shade(a,38):opts.skin==="glass"?"inset 0 1px 1px rgba(255,255,255,"+alpha*.4+")":"none"
 for(const [selector,key] of [["#cover,.obsCover","cover"],["#byline,.obsLabel small","artist"],["#obsLine,.obsSample i","progress"],["#pet,.lookFace","lumi"]]){
  const node=panel.querySelector(selector)
  if(node)node.style.display=opts[key]===false?"none":""
 }
 const art=panel.querySelector("#cover,.obsCover")
 if(art)art.style.borderRadius=opts.skin==="glass"?"50%":"7px"
}
function streamChange(el,kind){
 if(!el||kind==="none"||matchMedia("(prefers-reduced-motion: reduce)").matches)return
 const first=kind==="slide"?{opacity:0,translate:"-18px 0"}:kind==="flip"?{opacity:0,rotate:"y 86deg"}:{opacity:0}
 el.animate([first,{opacity:1,translate:"0 0",rotate:"y 0deg"}],{duration:420,easing:"ease-out"})
}
