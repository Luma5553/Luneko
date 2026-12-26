(() => {
 const search=location.pathname==='/search/sounds'
 if (location.origin !== 'https://soundcloud.com' || !search&&!/^\/[\w-]+\/likes\/?$/.test(location.pathname)) return null
 const seen=window.__lunekoSeen||(window.__lunekoSeen=new Set()), items=[]
 for(const row of document.querySelectorAll(search?'li.searchList__item':'li.soundList__item')){
   const link=row.querySelector('a.soundTitle__title[href]')
   if(!link||link.origin!==location.origin)continue
   const path=link.pathname.replace(/\/$/,'')
   const title=link.textContent.trim()
   if(!title||seen.has(path)||!/^\/[\w-]+\/(?:sets\/)?[\w-]+$/.test(path))continue
   seen.add(path)
   const author=row.querySelector('a.soundTitle__username')
   const img=row.querySelector('.sound__coverArt [style*="background-image"], .sound__coverArt img')
   const art=img&&(img.src||(getComputedStyle(img).backgroundImage.match(/https:\/\/[^"')]+/)||[])[0])
   items.push([path,title.slice(0,240),(author&&author.textContent.trim()||path.split('/')[1]).slice(0,140),art||""])
   if(items.length===(search?20:40))break
 }
 if(!search&&items.length<40)window.scrollTo(0,document.documentElement.scrollHeight)
 return {items,busy:!!document.querySelector('.soundList .loading,.soundList .loadingSpinner')}
})()


