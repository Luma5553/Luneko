"use strict";
const twitchChat=(()=>{
 let socket,session=0,timer,heartbeat,reconnect,notice="Чат отключён",live=false,busy=false
 const scopes="chat:read chat:edit",cool=new Map()
 function status(s){
  notice=s
  const p=$("twitchStatus");if(p)p.textContent=s
 }
 function disconnect(message="Чат отключён"){
  session++;clearTimeout(timer);clearTimeout(reconnect);clearInterval(heartbeat)
  if(socket){socket.onclose=socket.onmessage=socket.onopen=null;socket.close();socket=null}
  busy=live=false;status(message)
  const b=$("twitchStart");if(b)b.textContent="Войти через Twitch"
 }
 function command(name,user,reply,testing=false){
  if(state.privateMode||!["song","pet","feed"].includes(name)||state.chatPrefs?.[name]===false)return
  const now=Date.now(),key=name==="song"?"song":"pet"
  if(!testing&&now-(cool.get(key)||0)<(key==="song"?10000:4000))return
  if(!testing)cool.set(key,now)
  if(name==="song"){
   const s=current&&playing?"Сейчас играет ♫ "+(current.artist||"")+" — "+current.title:"Музыка на паузе"
   reply(Array.from(s.replace(/[\x00-\x1f\x7f]/g," ")).slice(0,100).join(""));return
  }
  if(!testing)lookAfter(name==="feed"?"fed":"pat")
  const text=user+(name==="feed"?" · Спасибо за рыбку!":" · Мур-р! ♡")
  streamReaction={name,text,at:now}
  if(!testing)lumiEvent("love")
  sendObs()
  status(text+(testing?" · тест":""))
 }
 async function request(url,body){
  const res=await fetch("https://id.twitch.tv/oauth2/"+url,{method:"POST",body:new URLSearchParams(body),signal:AbortSignal.timeout(12000)})
  return res.json()
 }
 async function connect(id,channel){
  disconnect();busy=true
  const n=session
  $("twitchStart").textContent="Отменить"
  status("Получаем код…")
  try{
   const grant=await request("device",{client_id:id,scopes})
   if(n!==session)return
   if(!grant.device_code||!grant.user_code)throw Error()
   status("Введи код "+grant.user_code+" на twitch.tv/activate. Не показывай код зрителям.")
   window.ipc?.postMessage("https://www.twitch.tv/activate")
   const end=Date.now()+1000*grant.expires_in
   let interval=Math.max(5,grant.interval||5)*1000
   async function poll(){
    if(n!==session)return
    if(Date.now()>end)return disconnect("Код истёк. Войди ещё раз.")
    try{
     const r=await request("token",{client_id:id,scopes,device_code:grant.device_code,grant_type:"urn:ietf:params:oauth:grant-type:device_code"})
     if(n!==session)return
     if(r.message==="slow_down")interval+=5000
     if(["slow_down","authorization_pending"].includes(r.message)){timer=setTimeout(poll,interval);return}
     if(!r.access_token)throw Error()
     const token=r.access_token
     const validate=async()=>{
      const res=await fetch("https://id.twitch.tv/oauth2/validate",{headers:{Authorization:"OAuth "+token},signal:AbortSignal.timeout(10000)})
      const me=await res.json()
      if(!res.ok||me.client_id!==id||!me.login||!scopes.split(" ").every(x=>me.scopes?.includes(x)))throw Error()
      return me.login.toLowerCase()
     }
     const user=await validate()
     if(n!==session)return
     heartbeat=setInterval(()=>validate().catch(()=>{if(n===session)disconnect("Войди в Twitch заново")}),3600000)
     open(n,channel||user,user,token)
    }catch{if(n===session)disconnect("Вход не выполнен. Проверь доступ к Twitch и разрешения чата.")}
   }
   timer=setTimeout(poll,interval)
  }catch{if(n===session)disconnect("Не удалось получить код. Проверь Twitch Client ID публичного приложения и сеть.")}
 }
 function open(n,channel,user,token){
  if(n!==session)return
  status("Подключаемся к #"+channel+"…")
  const ws=socket=new WebSocket("wss://irc-ws.chat.twitch.tv:443")
  const send=s=>{if(ws.readyState===1)ws.send(s+"\r\n")}
  ws.onopen=()=>{send("PASS oauth:"+token);send("NICK "+user);send("JOIN #"+channel)}
  ws.onmessage=e=>{
   if(n!==session||ws!==socket)return
   for(const line of e.data.split(/\r?\n/)){
    if(line.startsWith("PING ")){send("PONG "+line.slice(5));continue}
    if(line.includes(" NOTICE * :Login authentication failed"))return disconnect("Twitch отклонил вход")
    if(/^:\S+ RECONNECT/.test(line)){ws.close();return}
    if(line.startsWith(":"+user+"!")&&line.endsWith(" JOIN #"+channel)){
     live=true;status("Чат подключён · #"+channel)
     const b=$("twitchStart");if(b)b.textContent="Отключиться"
    }
    const match=line.match(/^:([a-z0-9_]+)!\S+ PRIVMSG #([a-z0-9_]+) :!(song|pet|feed)\s*$/i)
    if(match&&match[2]===channel)command(match[3].toLowerCase(),match[1],s=>send("PRIVMSG #"+channel+" :"+s))
   }
  }
  ws.onclose=()=>{if(n===session){live=false;status("Переподключение через 8 секунд…");reconnect=setTimeout(()=>open(n,channel,user,token),8000)}}
 }
 function panel(){
  const box=dlg("Чат Twitch")
  state.chatPrefs??={}
  const prefs=state.chatPrefs
  elem(box,"p","Укажи Client ID публичного приложения Twitch. Авторизация откроется в браузере. Вход действует до закрытия Luneko.")
  const id=elem(box,"input");id.placeholder="Twitch Client ID";id.value=prefs.id||""
  const channel=elem(box,"input");channel.placeholder="Канал · по умолчанию свой";channel.value=prefs.channel||""
  const info=elem(box,"p",notice);info.id="twitchStatus"
  btn(box,live?"Отключиться":busy?"Отменить":"Войти через Twitch",()=>{
   if(busy)return disconnect()
   const login=channel.value.trim().replace(/^#/,"").toLowerCase()
   if(!/^[a-z0-9]{10,64}$/i.test(id.value.trim())||!/^\w{0,25}$/.test(login))return status("Проверь Client ID и логин канала")
   prefs.id=id.value.trim();prefs.channel=login;save();connect(prefs.id,login)
  },"primary").id="twitchStart"
  for(const [k,name] of [["song","!song · ответить в чат названием песни"],["pet","!pet · погладить Луми"],["feed","!feed · покормить Луми"]])
    option(box,"chat-"+k,name,prefs[k]!==false,v=>prefs[k]=v)
  elem(box,"p","Проба без отправки в чат. Для реакций включи Луми в виджете. В невидимке команды отключены.")
  for(const k of ["song","pet","feed"])btn(box,"!"+k,()=>command(k,"Luneko",status,true))
  btn(box,"Назад",obsPanel)
 }
 return {panel}
})()
