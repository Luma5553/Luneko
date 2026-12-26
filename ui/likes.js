"use strict";
let feed = null,
  likeTimer,
  likeLimit = 100,
  fromLikedCollection = false,
  upNext = null;
function sameTrack(a, b) {
  return (
    !!a &&
    !!b &&
    ((a.id != null && a.id === b.id) ||
      (a.url &&
        a.url === b.url &&
        !a.pending &&
        !b.pending &&
        !a.url.endsWith("/likes") &&
        !a.url.includes("/sets/")))
  );
}
function cancelLikes() {
  clearTimeout(likeTimer);
  feed = null;
  window.ipc?.postMessage("likes:cancel");
}
function armWatchdog() {
  clearTimeout(likeTimer);
  const token = feed.token;
  likeTimer = setTimeout(() => {
    if (feed?.token === token) {
      window.ipc?.postMessage("likes:cancel");
      receiveLikes(token, [], "stalled");
    }
  }, 28000);
}
function startLikes(slug, token) {
  cancelLikes();
  const cached = new Map();
  for (const t of [...likes, ...(playingSet?.songs || []), ...tracks]) {
    if (
      t.url &&
      !t.pending &&
      !t.url.endsWith("/likes") &&
      !t.url.includes("/sets/")
    )
      cached.set(t.url, t);
  }
  feed = {
    token,
    known: cached,
    old: likes.slice(),
    loaded: [],
    urls: new Set(),
    order: new Map(),
    state: "loading",
    all: false,
  };
  window.ipc?.postMessage("likes:" + token + ":" + slug);
  armWatchdog();
  pagingUI();
}
function loadMoreLikes(all = false) {
  if (!feed || !["more", "loading"].includes(feed.state)) return;
  if (feed.state === "loading" && !all) return;
  feed.state = "loading";
  feed.all = feed.all || all;
  window.ipc?.postMessage(feed.all ? "likes:all" : "likes:more");
  armWatchdog();
  pagingUI();
}
function copySoundCloudLikes(items, partial = false) {
  const index = trackIndex(hearts());
  const additions = [];
  for (const t of items) {
    if (t.collection || index.find(t)) continue;
    additions.push(t);
    index.add(t);
  }
  const added = trackIndex(additions);
  const changed = new Set(additions);
  for (const t of [current,...tracks,...likes,...state.mixes.flatMap(p=>p.songs),
    ...results,...stats.events.map(e=>e.track),...(playingSet?.songs||[]),...(radio?.pool||[])])
    if(t && !t.liked && added.find(t)) changed.add(t);
  const prior = state.hearts;
  const flags = new Map([...changed].map(t=>[t,t.liked]));
  for(const t of changed)t.liked=true;
  state.hearts = prior.concat(additions);
  if(!save()){
    state.hearts=prior;
    for(const [t,value] of flags)t.liked=value;
    return;
  }
  syncHeartOrder();
  if (additions.length && radio && !radio.seed && radio.mode !== "anti")
    refillWave(true);
  persistStats();
  render();
  notify((partial?"Только доступные треки. ":"")+(additions.length
    ? "Добавлено в «Мои лайки» · "+additions.length
    : items.some(t=>!t.collection)?"Все треки уже в лайках":"Нет треков для переноса"));
}
function cachedLikesOnly() {
  return likes.length > 0 && (!feed || (feed.state === "stalled" && !feed.loaded.length));
}
function transferLikes() {
  if(!state.profile || loading || feed?.copy) return;
  if (cachedLikesOnly()) return copySoundCloudLikes(likes, true);
  if(feed && ["loading","more"].includes(feed.state)){
    feed.copy=true;
    loadMoreLikes(true);
  } else if (feed) {
    copySoundCloudLikes(feed.loaded, feed.state !== "done");
  }
};
function pagingUI() {
  const active = inLikes && state.profile && feed && !editing;
  const copy=$("copyLikes");
  copy.hidden=!(inLikes && state.profile && !editing);
  copy.disabled=!!feed?.copy || loading || (!cachedLikesOnly() && !feed?.loaded.length && !["loading","more"].includes(feed?.state));
  copy.textContent=feed?.copy?"Переносим · "+feed.loaded.length:
    cachedLikesOnly() ? "Перенести сохранённые лайки" : "Перенести в «Мои лайки»";
  $("likePaging").hidden = !active || feed.state === "done";
  if (!active) return;
  const count = feed.loaded.length;
  $("loadAll").hidden = feed.all || feed.state === "stalled";
  $("likeProgress").textContent =
    ["stalled", "done"].includes(feed.state)
      ? likes.length
        ? "Показаны доступные записи. Для повтора нажмите ↻."
        : "Лайки не найдены или страница недоступна."
      : feed.state === "more"
        ? "Прокрутите вниз, чтобы загрузить ещё"
        : "Загружаем лайки" + (count ? " · " + count : "…");
}
function receiveLikes(token, rows, status) {
  if (
    !state.profile ||
    !feed ||
    token !== requestId ||
    token !== feed.token ||
    feed.state === "stalled"
  )
    return;
  clearTimeout(likeTimer);
  const f = feed;
  for (const row of rows) {
    if (f.urls.has(row.url)) continue;
    f.urls.add(row.url);
    const item = f.known.get(row.url) || localMatch(row) || row;
    if (!item.genre) item.genre = row.genre;
    if (!item.art && row.art) item.art = row.art;
    if (!item.art && !item.collection) item.needsCover = true;
    const pos = row.position ?? f.loaded.length;
    f.order.set(item, pos);
    const last = f.loaded.at(-1);
    if (last && f.order.get(last) > pos) {
      const index = f.loaded.findIndex((t) => f.order.get(t) > pos);
      f.loaded.splice(index, 0, item);
    } else f.loaded.push(item);
  }
  f.state = status;
  if (status === "loading") armWatchdog();
  if (f.loaded.length) {
    // Keep the unrefreshed tail until the page confirms the end.
    likes =
      status === "done"
        ? f.loaded.slice()
        : f.loaded.concat(
            f.old.filter(
              (t) => !f.urls.has(t.url) && !t.url?.endsWith("/likes"),
            ),
          );
    if (playingLikes && current && !likes.includes(current)) {
      const match = likes.find((t) => sameTrack(t, current));
      if (match) likes[likes.indexOf(match)] = current;
      else if (!likes.includes(current)) likes.push(current);
    }
    if (inLikes) {
      if (
        f.loaded.length <= likeLimit + 40 ||
        $("filter").value.trim() ||
        status !== "loading"
      )
        list();
      else text($("handle"), state.profile.name + " · " + likes.length);
    }
    if (
      status !== "loading" ||
      f.loaded.length < 65 ||
      f.loaded.length % 100 === 0
    )
      save();
  }
  if (status === "done" || status === "stalled") {
    f.old = [];
    f.known.clear();
    f.order.clear();
    // The visible list may still contain cached songs or the playing track.
    // Only copy rows confirmed during this refresh.
    if (!f.loaded.length && !likes.length) fallbackLikes(token);
    else if (!f.loaded.length && f.copy) {
      f.copy = false;
      notify("Лайки не обновились. Можно перенести сохранённые или повторить загрузку.");
    }
    else if(f.copy){
      f.copy=false;
      copySoundCloudLikes(f.loaded,status!=="done");
    }
  }
  pagingUI();
  if (
    status === "more" &&
    (f.all || (inLikes && ($("filter").value.trim() || nearBottom())))
  )
    loadMoreLikes(f.all || !!$("filter").value.trim());
}
async function fallbackLikes(token) {
  const profile = state.profile;
  try {
    const items = await playlist(
      "https://api.soundcloud.com/users/" + profile.id + "/favorites",
      profile.url + "/likes",
      true,
    );
    if (token !== requestId || feed?.token !== token || state.profile !== profile || !items.length) return;
    replaceLikes(items);
    feed.loaded = likes.slice();
    list();
    pagingUI();
  } catch {} finally {
    if(feed?.token===token && feed.copy){
      feed.copy=false;
      copySoundCloudLikes(feed.loaded,true);
      pagingUI();
    }
  }
}
function nearBottom() {
  const q = $("queue");
  return (
    q.clientHeight > 0 && q.scrollTop + q.clientHeight >= q.scrollHeight - 380
  );
}
function maybeMore() {
  if (!inLikes || !nearBottom()) return;
  if (likeLimit < likes.length) {
    likeLimit += 100;
    list();
  }
  if (feed?.state === "more" && likeLimit >= feed.loaded.length)
    loadMoreLikes();
}
function enqueueNext(t) {
  upNext = { track: t, fromLikes: inLikes, fromSet: listContext() };
  notify("Следующим · " + t.title);
  list();
}
function playChosen() {
  if (!upNext) return false;
  const choice = upNext;
  upNext = null;
  if (radio) {
    playWave(1, choice.track);
    return true;
  }
  playingSet = choice.fromSet;
  playingLikes = choice.fromLikes;
  if (playingLikes && !likes.includes(choice.track)) playingLikes = false;
  if (!playingSet && !playingLikes && !tracks.includes(choice.track))
    {const existing=trackIndex(tracks).find(choice.track); if(existing)choice.track=existing;else tracks.push(choice.track);}
  select(choice.track, true);
  return true;
}
function likedSet(t) {
  const row = document.createElement("button");
  row.className = "collection likedSet";
  row.innerHTML =
    '<div class="info"><div class="name"></div><div class="by"></div></div>' +
    icon("arrow");
  row.prepend(cover(t));
  text(row.querySelector(".name"), t.title);
  text(row.querySelector(".by"), "Плейлист · " + t.artist);
  row.onclick = () => {
    fromLikedCollection = true;
    inLikes = false;
    inSets = true;
    $("filter").value = "";
    $("filterBar").hidden = true;
    openCollection(t);
  };
  return row;
}

