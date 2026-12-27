"use strict";
const $ = (id) => document.getElementById(id);
const paths = {
  mark: "M6 4Q6 3 7 3H17Q18 3 18 4V21L12 17L6 21Z",
  expand: "M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5",
  shrink: "M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5",
  sliders:
    "M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0",
  moon: "M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z",
  back: "M20 12H4m7-7-7 7 7 7",
  minus: "M5 12h14",
  refresh:
    "M21 4v6h-6M3 20v-6h6M4 9a8.5 8.5 0 0 1 16-1l1 2M3 14l1 2a8.5 8.5 0 0 0 16-1",
  edit: "M4 16L16 4a2.8 2.8 0 0 1 4 4L8 20l-5 1zM14 6l4 4",
  unlink:
    "M14 5l1-1a4 4 0 0 1 6 6l-3 3a4 4 0 0 1-3 1M10 19l-1 1a4 4 0 0 1-6-6l3-3a4 4 0 0 1 3-1M3 3l18 18",
  search: "M20.5 20.5 16 16 M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0",
  folder:
    "M2 9V6a2 2 0 0 1 2-2h5l2 2h8a2 2 0 0 1 2 2v2M2 10h20l-2 9a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2z",
  arrow: "M4 12h16m-7-7 7 7-7 7",
  heart: "M12 21S2 15 2 8.5C2 3 9 1 12 6c3-5 10-3 10 2.5C22 15 12 21 12 21Z",
  play: "M7 4.7Q7 3 8.7 4L20 11q1.6 1 0 2L8.7 20Q7 21 7 19Z",
  pause: "M6 4h3.5v16H6zM14.5 4H18v16h-3.5z",
  next: "M4 5L15 12 4 19ZM18 5h1.5v14H18z",
  prev: "M20 5L9 12l11 7ZM6 5H4.5v14H6z",
  shuffle:
    "M3 6h2q3 0 5 3.5M14 15q2 3 4 3h3m-3-3 3 3-3 3M3 18h2c6 0 7-12 13-12h3m-3-3 3 3-3 3",
  repeat:
    "M17 2l3.5 3.5L17 9M3 11V9a3.5 3.5 0 0 1 3.5-3.5H20M7 22l-3.5-3.5L7 15M21 13v2a3.5 3.5 0 0 1-3.5 3.5H4",
  volume: "M3 9h4l5-4v14l-5-4H3ZM16 8.5q3 3.5 0 7M19 5q6 7 0 14",
  silent: "M3 9h4l5-4v14l-5-4H3ZM16 10l5 5M21 10l-5 5",
  note: "M9 17V5l12-3v13M9 9l12-3M9 17a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0M21 15a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0",
  close: "M6 6l12 12M6 18 18 6",
  external: "M10 5H5v14h14v-5M13 3h8v8M21 3 10 14",
  more: "M5 12h.1M12 12h.1M19 12h.1",
  remove: "M3 6h18M9 6V3h6v3m-9 0 1 15h10l1-15M10 10v7m4-7v7",
  load: "M21 12a9 9 0 1 1-9-9",
  plus: "M12 4v16M4 12h16",
  up: "M12 20V4m-7 7 7-7 7 7",
  down: "M12 4v16m-7-7 7 7 7-7",
  radio:
    "M12 10a2 2 0 1 1 0 4 2 2 0 1 1 0-4M7 7Q2 12 7 17M17 7Q22 12 17 17M4 4Q-4 12 4 20M20 4Q28 12 20 20",
  ban: "M12 2a10 10 0 1 1 0 20 10 10 0 1 1 0-20M5 5l14 14",
};
function icon(k) {
  if (k === "cloud")
    return '<svg viewBox="0 0 40 22"><path stroke-width="1.8" d="M2 13v4M5 10v9M8 7v13M11 8v12M14 6v14M17 4v16"/><path stroke="none" fill="currentColor" d="M19 3a10 10 0 0 1 14 7 5.6 5.6 0 1 1 1 11H19Z"/></svg>';
  return (
    '<svg viewBox="0 0 24 24" aria-hidden="true" class="' +
    (k === "load" ? "spin" : "") +
    '"><path ' +
    (["play", "prev", "next", "pause"].includes(k)
      ? 'fill="currentColor" stroke-width="1.2"'
      : k === "more"
        ? 'stroke-width="3.3"'
        : "") +
    ' d="' +
    paths[k] +
    '"/></svg>'
  );
}
document
  .querySelectorAll("[data-icon]")
  .forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
const seed = [
  [
    341471474,
    "A Moment Apart",
    "ODESZA",
    "odesza/a-moment-apart",
    "nU2mhziz3vmX-0",
    234267,
  ],
  [
    192408098,
    "Sunset Lover",
    "PETIT BISCUIT",
    "petitbiscuit/sunset-lover",
    "000170468566-mxkvzo",
    237865,
  ],
  [298851207, "Awake", "Tycho", "tycho/awake", "VEsr8icpGzsm-0", 283659],
  [
    294276971,
    "Light",
    "San Holo",
    "sanholobeats/light",
    "000194831948-421rj4",
    240608,
  ],
  [291313240, "Kerala", "bonobo", "bonobo/kerala", "nd5do3eR82sw-0", 237569],
  [
    296089690,
    "Chill Day",
    "LAKEY INSPIRED",
    "lakeyinspired/chill-day",
    "000196743536-97ge46",
    186116,
  ],
  [302928053, "Wait", "NoMBe", "nombe/wait", "000325821280-mmqag8", 214379],
  [
    319468188,
    "Late Night",
    "ODESZA",
    "odesza/late-night",
    "xRvpPyhl4prw-0",
    228613,
  ],
].map(([id, title, artist, path, img, duration]) => ({
  id: "sc-" + id,
  title,
  artist,
  url: "https://soundcloud.com/" + path,
  art: "https://i1.sndcdn.com/artworks-" + img + "-t500x500.jpg",
  duration,
}));
let state;
try {
  state = JSON.parse(localStorage.getItem("luma_v1"));
} catch {}
if (!Array.isArray(state?.tracks))
  state = { tracks: seed.slice(), volume: 25, shuffle: false, repeat: 0 };
// Migrate the old linear control only once. Never increase a quiet or muted setting.
if (!state.softVolume) {
  state.volume = Math.min(25, state.volume ?? 25);
  state.last = Math.min(25, state.last || 25);
  state.softVolume = true;
}
let tracks = state.tracks,
  current = tracks.find((t) => t.id === state.current) || tracks[0],
  favorites = false,
  playing = false,
  waiting = false,
  want = false,
  widget = null,
  ready = false,
  audio = null,
  pos = 0,
  epoch = 0,
  loadTimeout,
  toastTimeout,
  scriptPromise;
const recent = [];
function setOpacity(value) {
  const opacity = Math.max(0, Math.min(100, Math.round(value)));
  state.opacity = opacity;
  document.documentElement.style.setProperty(
    "--opacity",
    String(opacity / 100),
  );
  $("opacity").value = opacity;
  $("opacityValue").textContent = opacity + "%";
  $("alpha").value = opacity;
  $("alpha").style.setProperty("--pct", opacity + "%");
  $("alphaValue").textContent = opacity + "%";
  $("opacity").style.setProperty("--fill", opacity + "%");
}
setOpacity(state.opacity ?? 75);
$("brand").oncontextmenu = (e) => {
  e.preventDefault();
  const rect = $("brand").getBoundingClientRect();
  const box = $("opacityBox");
  box.hidden = !box.hidden;
  box.style.top = rect.bottom + 14 + "px";
  box.style.left = rect.left + "px";
  if (!box.hidden) $("opacity").focus();
};
$("opacity").oninput = () => setOpacity(Number($("opacity").value));
$("opacity").onchange = save;
document.addEventListener("pointerdown", (e) => {
  if (!e.target.closest("#opacityBox,#brand")) $("opacityBox").hidden = true;
});
window.addEventListener(
  "wheel",
  (e) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    setOpacity(state.opacity - Math.sign(e.deltaY) * 5);
    save();
    notify("Непрозрачность фона · " + state.opacity + "%");
  },
  { passive: false },
);
let likes = (state.profile?.items || []).map(
  (t) => tracks.find((q) => q.id === t.id) || t,
);
let inLikes = !!state.profile && state.lastTab === "likes",
  editing = false,
  loading = false,
  requestId = 0;
let playingLikes =
  !!state.fromLikes && likes.some((t) => t.id === state.current);
if (playingLikes) current = likes.find((t) => t.id === state.current);
const owner = (t) =>
  results.includes(t) ||
  hearts().includes(t) ||
  localSet?.songs.includes(t) ||
  (radio && (current === t || radio.future.includes(t))) ||
  tracks.includes(t) ||
  likes.includes(t) ||
  openedSet?.songs?.includes(t) ||
  playingSet?.songs.includes(t);
$("minimize").onclick = () => {
  setFull(false);
  window.ipc?.postMessage("window:minimize");
};
document.addEventListener("mousedown", (e) => {
  if (
    e.button === 0 &&
    !document.body.classList.contains("cinema") &&
    (e.target === document.body || e.target.closest(".shell")) &&
    !e.target.closest(
      "form,button,input,label,dialog,aside,.row,.wave,.timeline,.bottom,.controls,#queue,#petRoom,#menu,#widgetBox,#overlay,#opacityBox,#account,#wavePanel,#shelfBar,#setHead,#filterBar",
    ) &&
    !$("libraryDialog").open
  ) {
    e.preventDefault();
    window.ipc?.postMessage("window:drag");
  }
});
function notify(s) {
  clearTimeout(toastTimeout);
  $("toast").textContent = s;
  $("toast").hidden = false;
  toastTimeout = setTimeout(() => ($("toast").hidden = true), 4200);
}
window.storageError = () => notify("Не удалось сохранить изменения на диске");
function save() {
  if (!state.privateMode) {
    state.current = radio ? radio.original.track?.id : current?.id;
    state.fromLikes = radio ? radio.original.likes : playingLikes;
    state.lastTab = inSets ? "sets" : inLikes ? "likes" : "queue";
    state.playingSet = radio ? radio.original.set : playingSet || null;
    if (state.playingSet?.temp)
      state.playingSet = state.playingSet.favorites ? { favorites: true } : null;
    if (state.playingSet?.local)
      state.playingSet = { id: state.playingSet.id, local: true };
  }
  if (state.profile) state.profile.items = likes;
  try {
    localStorage.setItem("luma_v1", JSON.stringify(state));
  } catch {
    // Keep the full live list in memory even when browser storage is full.
    try {
      if (!state.profile || likes.length < 1000) throw new Error();
      const items = likes.slice(0, 1000);
      if (playingLikes && current && !items.includes(current))
        items.push(current);
      localStorage.setItem(
        "luma_v1",
        JSON.stringify({ ...state, profile: { ...state.profile, items } }),
      );
    } catch {
      storageError();
      return false;
    }
  }
  return true;
}
const fmt = (ms) => {
  const s = Math.floor((ms || 0) / 1000);
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
};
function text(el, s) {
  el.textContent = s;
  el.title = s;
}
function link(url) {
  if (window.ipc) window.ipc.postMessage(url);
  else window.open(url, "_blank", "noopener");
}
function cover(t) {
  let el = document.createElement("div");
  el.className = "cover";
  el.innerHTML = icon("note");
  if (t?.art) {
    let img = new Image();
    img.loading = "lazy";
    img.alt = "";
    img.onerror = () => img.remove();
    cacheArt(img, t.art);
    el.append(img);
  }
  return el;
}
// The widget may provide only IDs for later entries. Resolve visible rows two at a time.
const scheduled = new WeakSet(),
  pendingRows = [];
const metadataObserver = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      const t = entry.target.track;
      if (
        entry.isIntersecting &&
        (t?.pending || t?.needsCover) &&
        !scheduled.has(t)
      ) {
        scheduled.add(t);
        pendingRows.push(t);
      }
    }
    fetchRows();
  },
  { root: $("queue"), rootMargin: "100px" },
);
let inflight = 0;
function fetchRows() {
  while (pendingRows.length && inflight < 2) {
    const t = pendingRows.shift();
    if ((!t.pending && !t.needsCover) || !owner(t)) continue;
    inflight++;
    oembed(
      t.pending ? "https://api.soundcloud.com/tracks/" + t.id.slice(3) : t.url,
    )
      .then((meta) => {
        if (!meta || (!t.pending && !t.needsCover) || !owner(t)) return;
        if (t.pending) Object.assign(t, details(meta));
        else t.art = meta.thumbnail_url;
        delete t.needsCover;
        delete t.pending;
        if (t === current) render();
        else {
          list();
          save();
        }
      })
      .finally(() => {
        inflight--;
        fetchRows();
      });
  }
}
// Preserve the pressed row through metadata callbacks. A detached row loses
// its click even if a visually identical one is rendered under the pointer.
let pressedLike = null, pendingLikeRefresh = false;
$("queue").addEventListener("pointerdown", (e) => {
  if (!(favorites||inLikes) || !e.isPrimary || e.button !== 0) return;
  pressedLike = e.pointerId;
}, true);
function releaseLike(e) {
  if (pressedLike === null || (e.type !== "blur" && e.pointerId !== pressedLike)) return;
  pressedLike = null;
  if (pendingLikeRefresh) setTimeout(() => {
    if (pendingLikeRefresh && pressedLike === null) list();
  }, 0);
}
window.addEventListener("pointerup", releaseLike, true);
window.addEventListener("pointercancel", releaseLike, true);
window.addEventListener("pointermove", e => {
  // Mouse released outside the WebView before returning to the list.
  if (pressedLike !== null && !e.buttons) releaseLike(e);
}, true);
window.addEventListener("blur", releaseLike);
function list() {
  if (pressedLike !== null && (favorites||inLikes)) {
    pendingLikeRefresh = true;
    return;
  }
  pendingLikeRefresh = false;
  animateLibrary();
  waveUI();
  pagingUI();
  if (!(inLikes||favorites)){
    metadataObserver.disconnect();
    $("queue").likeKeys = $("queue").likeView = $("queue").likeSource = null;
  }
  artObserver.disconnect();
  const q = $("queue"),
    key = $("filter").value.toLowerCase().trim();
  $("count").textContent = tracks.length;
  $("favTab").classList.toggle("selected", favorites);
  $("queueTab").classList.toggle("selected", !favorites && !inLikes && !inSets);
  $("likesTab").classList.toggle("selected", inLikes);
  $("account").hidden = !(inLikes || inSets);
  $("identity").hidden = !state.profile;
  $("profileForm").hidden = !!state.profile && !editing;
  $("filterBtn").disabled =
    (inLikes && !likes.length) || (inSets && !state.profile);
  const setsShown = renderSets(q, key);
  if (shelfUI(q, key) || setsShown) return;
  const showingWave = waveVisible();
  let items = (
    shelfItems() ??
    (showingWave
      ? [current, ...radio.future]
      : inSets
        ? openedSet.songs
        : inLikes
          ? likes
          : tracks)
  ).filter(
    (t) =>
      (!favorites || t.liked) &&
      (t.title + " " + t.artist).toLowerCase().includes(key),
  );
  if (inLikes) {
    if (current && playingLikes)
      likeLimit = Math.max(likeLimit, items.indexOf(current) + 15);
    items = items.slice(0, likeLimit);
  }
  const historyView =
    shelf === "history"
      ? stats.events.filter((e) =>
          (e.track.title + " " + e.track.artist).toLowerCase().includes(key),
        )
      : null;
  // Keep the live scroll surface on background refreshes, including wheel inertia.
  const likedView=favorites||inLikes
  const keepScroll=likedView && q.likeView===(favorites?"guest":"profile")
  const oldTop=keepScroll?q.scrollTop:0
  const likeKeys=likedView?items.map(t=>[t,t.title,t.artist,t.duration,t.art,t.liked,t.pending,t.needsCover,t===current,t===upNext?.track]):null
  // Drag handlers capture the source array. Reuse rows only while it and
  // the displayed track order match, including after a profile import.
  const source = favorites ? hearts() : inLikes ? likes : null;
  const sameList = keepScroll && items.length > 0 && q.likeFilter === key &&
    q.likeSource === source && q.likeKeys?.length === items.length &&
    q.childElementCount === items.length && items.every((t,i) =>
      q.likeKeys[i][0] === t && q.children[i].querySelector(".rowHeart")?.track === t);
  const unchanged = sameList && likeKeys.map((values,i) =>
    values.every((v,k) => q.likeKeys[i][k] === v));
  if (sameList && unchanged.every(Boolean)) return;
  if (likedView && !sameList) metadataObserver.disconnect();
  q.likeSource = source;
  q.likeKeys=likeKeys
  q.likeFilter=key
  q.likeView=favorites?"guest":inLikes?"profile":null
  const rows = items.map((t, i) => {
    if (sameList && unchanged[i]) return q.children[i];
    if (t.collection) return likedSet(t);
    let row = document.createElement("div");
    if (t.pending || t.needsCover) {
      row.track = t;
      metadataObserver.observe(row);
    }
    row.className = "row" + (t === current ? " active" : "");
    row.tabIndex = 0;
    row.innerHTML =
      '<div class="info"><div class="name"></div><div class="by"></div></div><div class="duration"></div><button class="more" title="Действия">' +
      icon("more") +
      "</button>";
    row.prepend(cover(t));
    text(row.querySelector(".name"), t.title);
    text(row.querySelector(".by"), t.artist);
    const time = row.querySelector(".duration");
    time.textContent =
      upNext?.track === t ? "Далее" : t.duration ? fmt(t.duration) : "";
    if (historyView && upNext?.track !== t) {
      const date = new Date(historyView[i].time);
      time.classList.add("historyTime");
      time.textContent =
        dayKey(date) === dayKey()
          ? date.toLocaleTimeString("ru", {
              hour: "2-digit",
              minute: "2-digit",
            })
          : date.toLocaleDateString("ru", { day: "2-digit", month: "2-digit" });
      time.title = date.toLocaleString("ru");
    }
    if (t === current) {
      let status = document.createElement("span");
      status.className = "playing";
      status.innerHTML = "<i></i><i></i><i></i>";
      time.before(status);
    }
    const heart = document.createElement("button");
    heart.className = "rowHeart" + (t.liked ? " liked" : "");
    heart.track = t;
    heart.innerHTML = icon("heart");
    heart.title = t.liked ? "Убрать из лайков" : "В лайки";
    heart.setAttribute("aria-label", heart.title + " · " + t.title);
    heart.setAttribute("aria-pressed", !!t.liked);
    heart.onclick = (e) => {
      e.stopPropagation();
      const y = q.scrollTop;
      favorite(t);
      q.scrollTop = y;
      if (e.detail === 0)
        q.children[Math.min(i, q.children.length - 1)]
          ?.querySelector(".rowHeart")
          ?.focus({ preventScroll: true });
    };
    time.before(heart);
    row.onclick = () => {
      upNext = null;
      if (showingWave) {
        if (t === current) toggle();
        else {
          earlySkip();
          playWave(1, t);
        }
        return;
      }
      const switchToLikes = !!radio && (favorites || inLikes);
      const switchingTrack = !!radio && t !== current;
      leaveWave();
      if (switchingTrack) earlySkip();
      playingSet = listContext();
      playingLikes = inLikes;
      if (t === current) {
        if (switchToLikes) {
          stopBlend();
          controls();
          list();
          save();
          if (!playing && !waiting) play();
          return;
        }
        list();
        save();
        toggle();
      } else select(t, true);
    };
    row.onkeydown = (e) => {
      if (e.target === row && e.key === "Enter") row.click();
    };
    row.querySelector(".more").onclick = (e) => {
      e.stopPropagation();
      menu(t, e.currentTarget);
    };
    if (!key && !inLikes && !inSets) {
      if (favorites) {
        if (items.length > 1) {
          enableReorder(row, t, hearts());
          row.querySelector(".info").title = "Перетащи, чтобы изменить порядок лайков";
        }
      } else if (!shelf && !radio) enableReorder(row, t, tracks);
      else if (localSet) enableReorder(row, t, localSet.songs);
      else if (showingWave && i > 0) enableReorder(row, t, radio.future);
    }
    return row;
  });
  if (!items.length && ((!inLikes && !inSets) || key)) {
    let el = document.createElement("div");
    el.className = "empty";
    el.textContent = key
      ? "Совпадений нет"
      : favorites
        ? "Нажми на сердце рядом с треком. Здесь появятся твои лайки и волна по ним."
        : shelf === "history"
          ? "Здесь появятся прослушанные треки."
          : shelf === "mine"
            ? "Нажми «+ Треки» или добавь музыку через меню «…»."
            : shelf === "search"
              ? searchStatus === "loading"
                ? "Ищем треки…"
                : searchStatus === "stalled"
                  ? "Не удалось получить результаты. Проверь подключение или повтори поиск."
                  : "Треки не найдены."
              : "Вставьте ссылку SoundCloud или откройте аудиофайл.";
    rows.push(el);
  }
  if (sameList) {
    rows.forEach((row,i) => {
      if (unchanged[i]) return;
      const old = q.children[i];
      metadataObserver.unobserve(old);
      old.querySelectorAll("img[data-art]").forEach(img => coverCacheObserver.unobserve(img));
      old.replaceWith(row);
    });
  } else {
    q.replaceChildren(...rows);
  }
  if(keepScroll && q.scrollTop!==oldTop)q.scrollTop=oldTop;
}
let displayedTrack, displayedArt;
function render() {
  const switched = displayedTrack !== current?.id;
  text($("title"), current?.title || "Выберите трек");
  text($("artist"), current?.artist || "Luneko");
  const art = $("art");
  if (!art.firstElementChild || switched || displayedArt !== current?.art) {
    const previous = art.firstElementChild;
    art.replaceChildren(cover(current));
    if (previous && displayedArt !== current?.art) {
      previous.classList.add("outgoing");
      art.append(previous);
      motion.fadeOut(previous);
    }
    if (previous && switched) {
      motion.enter(document.querySelector(".track .info"));
      motion.enter($("bars"));
    }
    lastBar=-1;
    displayedTrack = current?.id;
    displayedArt = current?.art;
  }
  renderWash();
  $("provider").hidden = !current?.url;
  $("like").classList.toggle("on", !!current?.liked);
  $("like").title = current?.liked ? "Убрать из лайков" : "В лайки";
  for (let id of ["like", "prev", "next", "play", "seek"])
    $(id).disabled = !current;
  // Stylized seek bar, with a reproducible pattern per track.
  if(switched || !$("bars").childElementCount){ let n = 1;
  for (let c of String(current?.id ?? "")) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  let bars = [];
  for (let i = 0; i < 83; i++) {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    bars.push(
      '<i style="height:' +
        Math.round(11 + (n / 4294967296) * 75 + 11 * Math.sin(i / 4)) +
        "%;--delay:-" +
        (n % 1750) +
        "ms;--beat:" +
        (760 + (n % 870)) +
        'ms"></i>',
    );
  }
  $("bars").innerHTML = bars.join("");lastBar=-1;}
  renderMoments();
  progress(pos);
  controls();
  list();
  save();
}
let lastBar=-1,lastClock=0;
function progress(ms) {
  pos = Math.max(0, ms || 0);

  countProgress(pos);
  listenProgress(pos);
  if(segment&&ready&&playing&&pos>=segment.b){seek(segment.a);return}
  if(!segment)maybeBlend();
  const d = current?.duration || 0;
  if(!traySleeping)updateMomentMark();
  if(!state.gaming || !playing || performance.now()-lastClock>=900){
    remote.postMessage({ clock: true, trackId: current?.id, pos, duration: d });
    lastClock=performance.now();
  }
  if(traySleeping)return;
  $("time").textContent = fmt(pos);
  $("duration").textContent = d ? fmt(d) : "–:––";
  const ratio = d ? Math.min(1, pos / d) : 0;
  $("bars").style.setProperty("--progress", ratio * 100 + "%");
  $("seek").value = ratio * 1000;
  $("seek").setAttribute("aria-valuetext", fmt(pos));
  const bars=$("bars").children,active=Math.ceil(ratio*bars.length);
  if(lastBar!==active){
    const from=lastBar<0?0:Math.min(active,lastBar);
    const to=lastBar<0?bars.length:Math.max(active,lastBar);
    for(let i=from;i<to;i++)bars[i]?.classList.toggle("past",i<active);
    lastBar=active;
  }
}
function controls() {
  room?.send?.();
  syncStudio();
  syncPresence();
  syncMini();
  const symbol = waiting ? "load" : playing ? "pause" : "play";
  if ($("play").dataset.symbol !== symbol) {
    $("play").dataset.symbol = symbol;
    $("play").innerHTML = icon(symbol);
  }
  $("play").title = playing || waiting ? "Пауза" : "Воспроизвести";
  document.body.classList.toggle("live", playing && !waiting);
  motion.playback(playing && !waiting, state.rate);
  $("shuffle").disabled = $("repeat").disabled = !!radio;
  $("shuffle").classList.toggle("on", !radio && state.shuffle);
  $("repeat").classList.toggle("on", !radio && !!state.repeat);
  $("repeat").classList.toggle("one", !radio && state.repeat === 2);
  $("repeat").title = ["Повтор выключен", "Повтор очереди", "Повтор трека"][
    state.repeat
  ];
  if ("mediaSession" in navigator) {
    navigator.mediaSession.playbackState = playing ? "playing" : "paused";
    navigator.mediaSession.metadata =
      current && !state.privateMode
        ? new MediaMetadata({ title: current.title, artist: current.artist })
        : null;
  }
}
function favorite(t) {
  changeHeart(t);
  if(t.liked) lumiEvent("love");
  bookmark(true);
  if (radio && t.liked && t === current && wavePath(t)) {
    cancelDiscovery();
    radio.sinceSearch = 3;
    radio.first = true;
    refillWave(true);
  }
  render();
  if (sameTrack(current, t)) motion.heart($("like"), t.liked);
  for (const heart of $("queue").querySelectorAll(".rowHeart")) {
    if (heart.track === t) motion.heart(heart, t.liked);
  }
}
function menu(t, b) {
  const box = $("menu");
  box.replaceChildren();
  let index = tracks.indexOf(t);
  function action(label, key, fn) {
    let el = document.createElement("button");
    el.innerHTML = icon(key);
    el.append(label);
    el.onclick = () => {
      box.hidden = true;
      fn();
    };
    box.append(el);
  }
  if (t !== current) {
    if (upNext?.track === t)
      action("Отменить «Далее»", "close", () => {
        upNext = null;
        list();
      });
    else action("Играть следующим", "next", () => enqueueNext(t));
  }
  action(t.liked ? "Убрать из лайков" : "В лайки", "heart", () => favorite(t));
  action("Карточка трека","plus",()=>shareCard(t));
  action("В плейлист", "plus", () => choosePlaylist(t));
  action("Радио по треку", "radio", () => startWave(false, t));
  action(
    blocked(t, "track") ? "Разрешить трек" : "Скрыть трек из волны",
    "ban",
    () => changeBlock(t, "track"),
  );
  if (waveArtist(t))
    action(
      blocked(t, "artist") ? "Вернуть исполнителя" : "Скрыть исполнителя",
      "ban",
      () => changeBlock(t, "artist"),
    );
  if (localSet) {
    const at = localSet.songs.indexOf(t);
    if (at > 0) action("Поднять выше", "up", () => setAction(t, -1));
    if (at < localSet.songs.length - 1)
      action("Опустить ниже", "down", () => setAction(t, 1));
    action("Из плейлиста", "remove", () => setAction(t, 0));
  }
  const plainQueue = !radio && !inSets && !inLikes && !shelf && !favorites;
  function move(to) {
    tracks.splice(index, 1);
    tracks.splice(to, 0, t);
    list();
    save();
  }
  if (!plainQueue && index < 0 && !trackIndex(tracks).find(t))
    action("Добавить в очередь", "plus", () => {
      tracks.push(t);
      render();
      notify("Добавлено в очередь");
    });
  if (plainQueue && index > 0)
    action("Поднять выше", "up", () => move(index - 1));
  if (plainQueue && index >= 0 && index < tracks.length - 1)
    action("Опустить ниже", "down", () => move(index + 1));
  if (t.url) action("На SoundCloud", "external", () => link(t.url));
  if (plainQueue && index >= 0)
    action("Убрать из очереди", "remove", () => {
      if (upNext?.track === t) upNext = null;
      tracks.splice(index, 1);
      if (t === current && !playingLikes && !playingSet)
        select(tracks[index] || tracks[0], playing || waiting);
      else render();
      if (t.file && !keepFile(t)) window.ipc?.postMessage("remove:" + t.file);
    });
  box.hidden = false;
  const r = b.getBoundingClientRect();
  box.style.left = Math.max(8, r.right - box.offsetWidth) + "px";
  box.style.top =
    Math.min(r.bottom, innerHeight - box.offsetHeight - 10) + "px";
}
document.addEventListener("pointerdown", (e) => {
  if (!$("menu").contains(e.target)) $("menu").hidden = true;
});
$("queue").onscroll = () => {
  $("menu").hidden = true;
  maybeMore();
};
$("loadAll").onclick = () => loadMoreLikes(true);
$("copyLikes").onclick = transferLikes;
function filter(open) {
  $("filterBar").hidden = !open;
  $("filter").value = "";
  if (open) $("filter").focus();
  list();
}
$("filterBtn").onclick = () => filter($("filterBar").hidden);
$("closeFilter").onclick = () => filter(false);
$("filter").oninput = () => {
  list();
  if (inLikes && $("filter").value.trim() && feed && !feed.all)
    loadMoreLikes(true);
};
$("favTab").onclick = () => {
  resetShelf();
  inSets = false;
  inLikes = false;
  favorites = true;
  filter(false);
  save();
};
$("queueTab").onclick = () => {
  resetShelf();
  inSets = false;
  inLikes = false;
  favorites = false;
  filter(false);
  save();
};
$("like").onclick = () => favorite(current);

let cancelApi = null;
function api() {
  if (window.SC?.Widget) return Promise.resolve();
  if (!scriptPromise)
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://w.soundcloud.com/player/api.js";
      const timer = setTimeout(() => fail(), 10500);
      function finish() {
        clearTimeout(timer);
        s.onload = s.onerror = cancelApi = null;
      }
      function fail() {
        finish();
        scriptPromise = null;
        s.remove();
        reject(new Error("Не удалось подключиться к SoundCloud"));
      }
      cancelApi = s.onerror = fail;
      s.onload = () => {
        if (!window.SC?.Widget) return fail();
        finish();
        resolve();
      };
      document.head.append(s);
    });
  return scriptPromise;
}
function frame(url, parent) {
  let f = document.createElement("iframe");
  f.title = "SoundCloud";
  f.allow = "autoplay; encrypted-media";
  f.src =
    "https://w.soundcloud.com/player/?url=" +
    encodeURIComponent(url) +
    "&color=%238f70db&auto_play=false&single_active=false&show_comments=false&show_reposts=false&show_teaser=false";
  parent.append(f);
  return f;
}
function showWidget(open) {
  $("widgetBox").setAttribute("aria-hidden", String(!open));
  $("widgetBox").inert = !open;
  $("overlay").hidden = !open;
  if (open) $("closeWidget").focus();
}
$("provider").onclick = () => showWidget(true);
$("external").onclick = () => link(current.url);
$("overlay").onclick = $("closeWidget").onclick = () => showWidget(false);
function releaseAudio() {
  if (!audio) return;
  const player = audio;
  audio = null;
  window.lumaFX?.drop(player);
  player.pause();
  player.removeAttribute("src");
  player.load();
}
function reset(incoming = null) {
  clearResume();
  stopBlend();
  clearTimeout(streamTimer);
  clearTimeout(rateTimer);
  ++epoch;
  clearTimeout(loadTimeout);
  playing = waiting = ready = want = false;
  pos = 0;
  releaseAudio();
  if (widget) {
    widget.pause();
    widget = null;
  }
  for (const f of [...$("frame").children])
    if (f !== incoming?.frame) f.remove();
  showWidget(false);
}
function failure(message) {
  clearResume();
  stopBlend();
  clearTimeout(streamTimer);
  const requested = want;
  ++epoch;
  clearTimeout(rateTimer);
  releaseAudio();
  if (current?.url) {
    failedStream = requested;
    netIssue(true);
    $("frame").replaceChildren();
    showWidget(false);
  }
  waveFailure();
  clearTimeout(loadTimeout);
  playing = want = waiting = ready = false;
  widget = null;
  controls();
  if (requested || current?.file) notify(message);
}
function watchdog(id) {
  clearTimeout(loadTimeout);
  loadTimeout = setTimeout(() => {
    if (id === epoch && (!ready || waiting))
      failure(
        current.file
          ? "Проверьте доступность аудиофайла"
          : "SoundCloud не отвечает. Открой настройки → Сеть.",
      );
  }, 18000);
}
// A widget can signal PLAY before the first audio segment reaches WebView2.
let streamTimer,
  pendingResume = null;
function watchStream() {
  clearTimeout(streamTimer);
  const id = epoch;
  streamTimer = setTimeout(() => {
    if (epoch === id && playing && widget)
      failure("Аудио не загружается. Проверь подключение в настройках → Сеть.");
  }, 25000);
}
function started() {
  if (current?.url) {
    failedStream = false;
    netIssue(false);
    watchStream();
  }
  listen ??= { position: pos, ms: 0, logged: false };
  logStart();
  listen.position = pos;
  if (radio) radio.errors = 0;
  applyTempo();
  clearTimeout(loadTimeout);
  playing = want = true;
  resumeMusic();
  waiting = false;
  controls();
}
function paused() {
  clearResume();pausedTrack=current;
  stopBlend();
  bookmark(true);
  clearTimeout(streamTimer);
  playing = want = waiting = false;
  controls();
}
let playAttempt = 0;
function play() {
  if(jointStart)cancelStart();
  if (!current) return;
  want = waiting = true;
  controls();
  watchdog(epoch);
  if (!ready) {
    if (!widget && !audio) select(current, true);
    return;
  }
  const id = epoch;
  armResume();
  if (audio) window.lumaFX?.connect(audio);
  if (audio) {
    const attempt = ++playAttempt;
    audio.play().catch(() => {
      if (epoch === id && attempt === playAttempt && want)
        failure("Не удалось открыть аудиофайл");
    });
  } else {
    setLevel(null, widget, state.volume);
    if (pendingResume !== null) {
      widget.seekTo(pendingResume);
      pendingResume = null;
    }
    widget.play();
  }
}
function pause() {
  want = waiting = false;
  if (audio) audio.pause();
  if (ready) widget?.pause();
  if (ready) clearTimeout(loadTimeout);
  paused();
}
function toggle() {
  if (playing || waiting) pause();
  else if (!ready && !widget && !audio) select(current, true);
  else play();
}
function select(t, autoplay, resume = 0) {
  stopSegment();
  if(jointStart)cancelStart();
  clearMomentSeek();
  const incoming = takeBlend(t);
  if (current === t && !ready && !resume && !playing && pos > 0) resume = pos;
  failedStream = false;
  listen = null;
  if (current && t !== current) {
    recent.push(current.id);
    if (recent.length > 100) recent.shift();
  }
  reset(incoming);
  if (playingSet?.removedAnchor && t !== playingSet.removedAnchor) {
    const index = playingSet.songs.indexOf(playingSet.removedAnchor);
    if (index >= 0) playingSet.songs.splice(index, 1);
    delete playingSet.removedAnchor;
  }
  if(t && current && !sameTrack(current,t)) lumiEvent("switch");
  current = t;
  pos = incoming
    ? incoming.audio
      ? incoming.audio.currentTime * 1000
      : incoming.pos
    : resume;
  pendingResume = t?.url && resume > 0 ? resume : null;
  bookmark(true);
  want = waiting = !!(autoplay && t);
  render();
  if(!favorites&&!inLikes)$("queue").querySelector(".active")?.scrollIntoView({ block: "nearest" });
  if (!t) return;
  const id = epoch;
  watchdog(id);
  const guard =
    (fn) =>
    (...args) => {
      if (id === epoch) fn(...args);
    };
  if (t.file) {
    const player = (audio = incoming?.audio || new Audio());
    applyTempo();
    setLevel(player, null, state.volume);
    player.onloadedmetadata = guard(() => {
      applyTempo();
      if (Number.isFinite(player.duration)) {
        t.duration = player.duration * 1000;
        renderMoments();
        const offset = resume < t.duration - 1000 ? resume : 0;
        if (offset) player.currentTime = offset / 1000;
        progress(incoming ? player.currentTime * 1000 : offset);
        list();
        save();
      }
      ready = true;
      clearTimeout(loadTimeout);
      if (incoming) started();
      else if (want) play();
    });
    player.onplaying = guard(started);
    player.onpause = guard(() => {
      if (player.paused && !player.ended) paused();
    });
    player.ontimeupdate = guard(() => progress(player.currentTime * 1000));
    player.onended = guard(finished);
    player.onerror = guard(() => {
      failure("Файл недоступен или формат не поддерживается");
    });
    if (incoming) {
      player.oncanplay = null;
      player.onloadedmetadata();
    } else player.src = "/audio/" + t.file;
    return;
  }
  api()
    .then(
      guard(() => {
        const f = incoming?.frame || frame(widgetUrl(t), $("frame"));
        const w = (widget = incoming?.widget || SC.Widget(f)),
          E = SC.Widget.Events;
        widgetFrames.set(w, f);
        const onReady = guard(() => {
          ready = true;
          netIssue(false);
          clearTimeout(loadTimeout);
          setLevel(null, w, state.volume);
          applyTempo();
          w.getDuration(
            guard((ms) => {
              if (ms > 0) {
                t.duration = ms;
                renderMoments();
                progress(pos);
                list();
                save();
              }
            }),
          );
          w.getCurrentSound(
            guard((s) => {
              if (!s) return;
              if (s.genre) {
                t.genre = s.genre;
                syncMini();
              }
              if (s.policy === "SNIP")
                notify("SoundCloud разрешает только фрагмент этого трека");
              if (s.permalink_url) t.url = s.permalink_url;
              if (t.pending || !t.art || !t.artist) {
                delete t.pending;
                t.art = artwork(s);
                t.artist = s.user?.username || t.artist;
                t.title = s.title || t.title;
                render();
              } else save();
            }),
          );
          if (incoming) started();
          else if (want) play();
        });
        if (incoming) onReady();
        else w.bind(E.READY, onReady);
        w.bind(E.PLAY, guard(started));
        w.bind(
          E.PAUSE,
          guard(() => {
            // The widget may emit PAUSE just before FINISH. Keep the second
            // player running instead of restarting it at zero.
            if (
              want &&
              blend?.audible &&
              current.duration - pos < 2600 * state.rate
            )
              finished();
            else paused();
          }),
        );
        w.bind(
          E.PLAY_PROGRESS,
          guard((ev) => {
            if (playing && ev.currentPosition > pos) watchStream();
            progress(ev.currentPosition);
          }),
        );
        w.bind(
          E.SEEK,
          guard((ev) => {
            lastMark = ev.currentPosition;
            progress(ev.currentPosition);
          }),
        );
        w.bind(E.FINISH, guard(finished));
        w.bind(
          E.ERROR,
          guard(() => {
            widget = null;
            failure(
              "Не удалось открыть трек. Попробуй другую запись или проверь настройки → Сеть.",
            );
          }),
        );
      }),
    )
    .catch(
      guard(() => failure("Нет связи с SoundCloud. Открой настройки → Сеть.")),
    );
}
function step(dir, auto = false) {
  if (dir > 0 && !auto) earlySkip();
  if (dir > 0 && playChosen()) return;
  if (radio) return playWave(dir);
  if (!current) return;
  const sequence =
    playingSet?.songs ||
    (playingLikes ? likes.filter((t) => !t.collection) : tracks);
  if (!sequence.length) return;
  let index = sequence.indexOf(current) + dir;
  if (playingLikes && index >= sequence.length - 5) loadMoreLikes();
  if (state.shuffle && sequence.length > 1) {
    let previous = dir < 0 ? recent.pop() : null;
    let last = previous ? sequence.find((t) => t.id === previous) : null;
    if (last) {
      select(last, true);
      recent.pop();
      return;
    }
    index =
      (sequence.indexOf(current) +
        1 +
        Math.floor(Math.random() * (sequence.length - 1))) %
      sequence.length;
  } else if (auto && index === sequence.length && !state.repeat) {
    if (state.infinite && sequence.some((t) => !blocked(t) && !t.collection)) {
      startWave(false);
      if (radio) {
        if (current === sequence[index - 1]) playWave(1);
        return;
      }
    }
    paused();
    progress(0);
    if (audio) audio.currentTime = 0;
    else pendingResume = 0;
    return;
  }
  select(sequence[(index + sequence.length) % sequence.length], true);
}
function finished() {
  if(segment&&ready){seek(segment.a);play();return}
  if(room?.following)return paused();
  if (autoAdvance) return;
  autoAdvance = true;
  try {
    logTaste(2);
    if (radio) return step(1, true);
    if (playChosen()) return;
    if (
      state.shuffle &&
      state.repeat !== 2 &&
      blend?.random &&
      blend.track === blendTarget()
    )
      return select(blend.track, true);
    if (state.repeat === 2) select(current, true);
    else step(1, true);
  } finally {
    autoAdvance = false;
  }
}
function seek(ms) {
  if (!ready) return;
  stopBlend();
  ms = Math.max(0, Math.min(current.duration, ms));
  if (audio) audio.currentTime = ms / 1000;
  else if (!playing) pendingResume = ms;
  else widget?.seekTo(ms);
  lastMark = ms;
  if (listen) listen.position = ms;
  progress(ms);
  syncPresence(true);
  bookmark(true);
}
$("seek").oninput = () =>
  userSeek((current.duration * Number($("seek").value)) / 1000);
function volume(v) {
  state.volume = Number.isFinite(v)
    ? Math.max(0, Math.min(100, Math.round(v)))
    : 0;
  $("volume").title = "Громкость · " + state.volume + "%";
  $("volume").setAttribute("aria-valuetext", state.volume + "%");
  $("volume").value = state.volume;
  $("volume").style.setProperty("--vol", state.volume + "%");
  $("mute").innerHTML = icon(state.volume ? "volume" : "silent");
  $("mute").title = state.volume ? "Выключить звук" : "Включить звук";
  syncMini();
  if (blend?.audible) mixLevels(blend);
  else setLevel(audio, ready ? widget : null, state.volume);
  save();
}
$("volume").oninput = () => volume(Number($("volume").value));
$("mute").onclick = () => {
  if (state.volume) {
    state.last = state.volume;
    volume(0);
  } else volume(state.last || 25);
};
$("play").onclick = toggle;
$("next").onclick = () => step(1);
$("prev").onclick = () => step(-1);
$("shuffle").onclick = () => {
  state.shuffle = !state.shuffle;
  controls();
  save();
  notify(state.shuffle ? "Случайный порядок" : "По порядку");
};
$("repeat").onclick = () => {
  state.repeat = (state.repeat + 1) % 3;
  controls();
  save();
  notify($("repeat").title);
};
if ("mediaSession" in navigator) {
  for (const [key, fn] of Object.entries({
    play,
    pause,
    nexttrack: () => step(1),
    previoustrack: () => step(-1),
  })) {
    try {
      navigator.mediaSession.setActionHandler(key, fn);
    } catch {}
  }
}
window.addEventListener("keydown", (e) => {
  if ($("libraryDialog").open || e.target.closest?.("#quickRate, #daycore")) return;
  if (e.ctrlKey && e.code === "KeyI") {
    e.preventDefault();
    if (!e.repeat) toggleIsland();
    return;
  }
  if (e.key === "F11") {
    e.preventDefault();
    if (!e.repeat) $("fullscreen").click();
    return;
  }
  if (e.key === "Escape") {
    if (!$("settings").hidden) {
      closeSettings();
      return;
    }
    if (
      document.body.classList.contains("cinema") &&
      $("menu").hidden &&
      $("overlay").hidden
    ) {
      setFull(false);
      return;
    }
    $("opacityBox").hidden = true;
    $("menu").hidden = true;
    showWidget(false);
    filter(false);
    $("query").blur();
    return;
  }
  if (e.ctrlKey && e.code === "KeyK") {
    e.preventDefault();
    setFull(false);
    $("query").focus();
    return;
  }
  if (
    e.target.matches("input") ||
    e.target.closest(".rowHeart") ||
    e.target.closest("#settings") ||
    e.ctrlKey ||
    e.altKey ||
    !$("overlay").hidden
  )
    return;
  if (e.code === "Space") {
    e.preventDefault();
    if (!e.repeat) toggle();
  }
  if (e.code === "KeyM" && !e.repeat) saveMoment();
  if (e.code === "ArrowRight") userSeek(pos + 5000);
  if (e.code === "ArrowLeft") userSeek(pos - 5000);
});
function insert(entries) {
  if (!entries.length) return;
  resetShelf();
  leaveWave();
  upNext = null;
  let n = 0,
    first;
  const index = trackIndex(tracks);
  for (let t of entries) {
    let old = index.find(t);
    if (!old) {
      t = likes.find(x=>sameTrack(x,t)) || localMatch(t) || playingSet?.songs.find(x=>sameTrack(x,t)) || t;
      tracks.push(t);
      index.add(t);
      n++;
    } else if (t.file) Object.assign(old, t);
    first ??= old || t;
  }
  playingSet = null;
  inSets = inLikes = playingLikes = favorites = false;
  filter(false);
  select(first, true);
  notify(n ? "Добавлено в очередь · " + n : "Уже в очереди");
}
$("files").onclick = () => {
  if (!window.ipc) return notify("Откройте Luneko для выбора файлов");
  $("files").disabled = true;
  window.ipc.postMessage("pick");
};
window.addFiles = (entries) => {
  $("files").disabled = false;
  insert(entries);
};
function artwork(s) {
  return (s.artwork_url || s.user?.avatar_url || "").replace(
    "-large.",
    "-t500x500.",
  );
}
async function playlist(url, source, profile = false) {
  await api();
  const el = document.createElement("div");
  el.style.cssText = "position:fixed;left:-2000px;top:0;width:400px";
  document.body.append(el);
  try {
    return await new Promise((resolve, reject) => {
      const w = SC.Widget(frame(url, el)),
        E = SC.Widget.Events;
      const fail = () => {
        clearTimeout(timer);
        reject(
          new Error(
            profile
              ? "Виджет не вернул лайки. Список может быть пуст или недоступен."
              : "Плейлист недоступен в виджете",
          ),
        );
      };
      const timer = setTimeout(fail, 18000);
      w.bind(E.ERROR, fail);
      w.bind(E.READY, () =>
        w.getSounds((sounds) => {
          clearTimeout(timer);
          let entries = sounds
            .filter(
              (s) => s?.id && s.streamable !== false && s.policy !== "BLOCK",
            )
            .map((s, i) => ({
              id: "sc-" + s.id,
              url: s.permalink_url || source,
              pending: !s.title,
              title: s.title || "Трек " + (i + 1),
              artist: s.user?.username || "SoundCloud",
              duration: s.duration || 0,
              art: artwork(s),
            }));
          if (entries.length || profile) resolve(entries);
          else fail();
        }),
      );
    });
  } finally {
    el.remove();
  }
}
async function oembed(url, fresh = false) {
  try {
    const res = await fetch(
      "https://soundcloud.com/oembed?format=json&url=" +
        encodeURIComponent(url),
      {
        signal: AbortSignal.timeout(12000),
        cache: fresh ? "no-store" : "default",
      },
    );
    if (res.ok) return await res.json();
  } catch {}
  return null;
}
function details(meta) {
  const artist = meta.author_name || "",
    suffix = " by " + artist,
    title = meta.title || "SoundCloud";
  return {
    title: title.endsWith(suffix) ? title.slice(0, -suffix.length) : title,
    artist,
    art: meta.thumbnail_url,
  };
}
async function resolve(input) {
  const u = new URL(/^https?:\/\//i.test(input) ? input : "https://" + input);
  if (
    !/^(?:(?:m|www|on)\.)?soundcloud\.com$/.test(u.hostname) ||
    u.username ||
    u.password ||
    u.port
  )
    throw new Error("Вставьте публичную ссылку SoundCloud");
  const url =
    "https://" +
    u.hostname.replace(/^(m|www)\./, "") +
    u.pathname.replace(/\/$/, "");
  const meta = await oembed(url);
  if (!meta)
    throw new Error(
      "Не удалось открыть ссылку. Проверьте сеть и скопируйте полный адрес трека или плейлиста.",
    );
  const match = (meta.html || "")
    .replace(/%2f/gi, "/")
    .match(/\/(tracks|playlists)\/(\d+)/);
  if (!match) throw new Error("Нужна ссылка на трек или плейлист SoundCloud");
  if (match[1] === "playlists")
    return playlist("https://api.soundcloud.com/playlists/" + match[2], url);
  return [{ id: "sc-" + match[2], ...details(meta), url, duration: 0 }];
}
const isLink = (q) => /^(https?:\/\/|(?:[\w-]+\.)*soundcloud\.com\/)/i.test(q);
$("query").oninput = () => {
  const add = isLink($("query").value.trim());
  $("go").innerHTML = icon(add ? "plus" : "arrow");
  $("go").title = add ? "Добавить в очередь" : "Искать на SoundCloud";
};
$("source").onsubmit = async (e) => {
  e.preventDefault();
  const q = $("query").value.trim();
  if (!q) {
    $("query").focus();
    notify(
      "Введите название для поиска на сайте или вставьте ссылку SoundCloud",
    );
    return;
  }
  if (!isLink(q)) {
    runSearch(q);
    $("query").blur();
    return;
  }
  $("go").disabled = $("query").disabled = true;
  $("go").innerHTML = icon("load");
  try {
    if (profileSlug(q)) {
      showLikes(/\/sets\/?(?:[?#].*)?$/i.test(q));
      await connectProfile(q);
    } else insert(await resolve(q));
    $("query").value = "";
  } catch (err) {
    notify(err.message);
  } finally {
    $("go").disabled = $("query").disabled = false;
    $("query").oninput();
  }
};

function profileSlug(raw) {
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : "https://" + raw);
    if (
      !/^(?:(?:m|www)\.)?soundcloud\.com$/.test(url.hostname) ||
      url.username ||
      url.password ||
      url.port
    )
      return null;
    return (
      url.pathname.match(/^\/([a-z0-9_-]+)(?:\/(?:likes|sets))?\/?$/i)?.[1] ||
      null
    );
  } catch {
    return null;
  }
}
function showLikes(sets = false) {
  resetShelf();
  fromLikedCollection = false;
  inLikes = !sets;
  inSets = sets;
  openedSet = null;
  favorites = false;
  editing = false;
  filter(false);
  save();
  if (!state.profile) $("profileUrl").focus();
}
function profileUI(msg = "") {
  $("profileStatus").textContent = msg;
  $("refresh").innerHTML = icon(loading ? "load" : "refresh");
  $("connect").innerHTML = icon(loading ? "load" : "arrow");
  $("connect").disabled =
    $("refresh").disabled =
    $("change").disabled =
      loading;
  if (state.profile) {
    text($("handle"), state.profile.name + " · " + likes.length);
    $("avatar").replaceChildren(cover(state.profile));
  }
  list();
}
function replaceLikes(items) {
  likes = items.map(
    (t) =>
      tracks.find((q) => sameTrack(q, t)) ||
      localMatch(t) ||
      playingSet?.songs.find((x) => x.id === t.id) ||
      openedSet?.songs.find((x) => x.id === t.id) ||
      likes.find((x) => x.id === t.id && !x.pending) ||
      t,
  );
  if (playingLikes && !likes.includes(current)) {
    playingLikes = false;
    if (!tracks.includes(current)) select(tracks[0], false);
  }
  save();
}
async function connectProfile(raw) {
  const slug = profileSlug(raw.trim());
  if (!slug) {
    profileUI("Вставьте ссылку вида soundcloud.com/имя-профиля");
    return;
  }
  const token = ++requestId;
  cancelLikes();
  const url = "https://soundcloud.com/" + slug;
  loading = true;
  profileUI("Обновляем профиль…");
  let message = "";
  try {
    const meta = await oembed(url, true);
    if (token !== requestId) return;
    if (!meta && state.profile?.url === url) {
      netIssue(true);
      message = "Не удалось обновить профиль. Показываем сохранённые данные.";
      return;
    }
    const id = (meta?.html || "")
      .replace(/%2f/gi, "/")
      .match(/\/users\/(\d+)/)?.[1];
    if (!id)
      throw new Error(
        "Профиль не найден. Проверьте ссылку и подключение к сети.",
      );
    const same = state.profile?.id === id;
    if (!same) {
      if (radio && state.profile) exitWave();
      upNext = null;
      likeLimit = 100;
      clearSets();
      state.profile = {
        id,
        url,
        name: meta.title || slug,
        art: meta.thumbnail_url,
        sets: [],
      };
      replaceLikes([]);
    } else
      Object.assign(state.profile, {
        url,
        name: meta.title || slug,
        art: meta.thumbnail_url,
      });
    editing = false;
    profileUI();
    loadSets();
    startLikes(slug, token);
    editing = false;
    $("profileUrl").value = url;
  } catch (err) {
    message = err.message;
  } finally {
    if (token === requestId) {
      loading = false;
      profileUI(message);
    }
  }
}
$("likesTab").onclick = () => showLikes(false);
$("setsTab").onclick = () => showLikes(true);
$("profileForm").onsubmit = (e) => {
  e.preventDefault();
  connectProfile($("profileUrl").value);
};
$("refresh").onclick = () =>
  inSets ? loadSets() : connectProfile(state.profile.url);
$("profileLink").onclick = () =>
  link(state.profile.url + (inSets ? "/sets" : "/likes"));
$("change").onclick = () => {
  editing = !editing;
  profileUI();
  if (editing) {
    $("profileUrl").value = state.profile.url;
    $("profileUrl").select();
  }
};
$("unlink").onclick = () => {
  if (radio) exitWave();
  requestId++;
  cancelLikes();
  upNext = null;
  loading = editing = false;
  clearSets();
  delete state.profile;
  replaceLikes([]);
  $("avatar").replaceChildren();
  $("handle").textContent = "";
  $("profileUrl").value = "";
  profileUI();
  $("profileUrl").focus();
};
const remote = new BroadcastChannel("luma-mini");
function syncMini() {
  if(!traySleeping&&shelf==="lumi")refreshPet();
  remote.postMessage({
    pet:
      state.appearance?.pet !== false ? { ...petInfo(), ...petStyle() } : null,
    layout:state.islandDesign, gaming:!!state.gaming,
    trackId: current?.id,
    duration: current?.duration || 0,
    pos,
    volume: state.volume,
    title: current?.title || "Luneko",
    artist: current?.artist || "Выберите трек",
    art: current?.art,
    playing,
    liked: !!current?.liked,
    waiting,
    empty: !current,
    accent: state.appearance?.color,
    rate: state.rate,
  });
}
remote.onmessage = ({ data }) => {
  if(data==="feed"){
    window.ipc?.postMessage("window:restore");
    if(shelf!=="lumi")openShelf("lumi");
    startCare("fed");
    return;
  }
  if(typeof data?.title==="string" || data?.clock)return;
  if (data === "hide" && state.appearance.place !== "hide") toggleIsland();
  if (Number.isFinite(data?.volume)) volume(data.volume);
  if (current && data?.trackId === current.id && Number.isFinite(data.seek))
    userSeek(current.duration * data.seek);
  if (data === "status") syncMini();
  if (data === "next") step(1);
  if (data === "prev") step(-1);
  if (data === "play") toggle();
  if (data === "heart" && current) favorite(current);
};
initNetwork();
initializeWave();
initializeExtras();
loadGuest();
initGuest();
initFeatures();
initMoments();
initTwo();
initNext();
initCare();
initTools();
volume(state.volume);
select(current, false, restorePoint);
if (state.profile) {
  profileUI();
  connectProfile(state.profile.url);
}


