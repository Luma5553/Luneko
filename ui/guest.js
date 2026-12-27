"use strict";
let shelf = "",
  localSet = null,
  results = [],
  searchId = 0,
  searchTimer,
  searchStatus = "",
  searchTerm = "",
  searchRemote = [],
  searchLocal = [],
  lastMark = 0,
  lastSaved = 0,
  stats,
  restorePoint = 0,
  guestReady = false;
const hearts = () => state.hearts || [];
const matches = (array, t) => array.find((x) => sameTrack(x, t));
function loadGuest() {
  state.hearts ??= tracks.filter((t) => t.liked);
  state.mixes ??= [];
  const idMap = new Map(),
    urlMap = new Map();
  function normalize(t) {
    const previous = idMap.get(t.id) || (!t.pending && urlMap.get(t.url));
    if (previous && sameTrack(t, previous)) return previous;
    idMap.set(t.id, t);
    if (t.url && !t.pending) urlMap.set(t.url, t);
    t.liked = false;
    return t;
  }
  tracks.forEach(normalize);
  likes = likes.map(normalize);
  state.hearts = state.hearts.map(normalize);
  for (const t of hearts()) t.liked = true;
  for (const p of state.mixes) p.songs = p.songs.map(normalize);
  try {
    stats = JSON.parse(localStorage.getItem("luma_stats"));
  } catch {}
  stats ??= { events: [], days: {}, artists: {}, total: 0, plays: 0 };
  for (const e of stats.events) e.track = normalize(e.track);
  let point;
  try {
    point = JSON.parse(localStorage.getItem("luma_position"));
  } catch {}
  if (playingSet?.local)
    playingSet = state.mixes.find((p) => p.id === playingSet.id) || null;
  if (playingSet) playingSet.songs = playingSet.songs.map(normalize);
  if (point?.track && point.ms >= 0) {
    current = normalize(point.track);
    if (playingSet && !playingSet.songs.includes(current)) playingSet = null;
    if (playingLikes && !likes.includes(current)) playingLikes = false;
    restorePoint = point.ms;
  } else if (current) current = normalize(current);
  if (state.playingSet?.favorites && current && hearts().includes(current)) {
    playingSet = { temp: true, favorites: true, songs: [...new Set(hearts())] };
    playingLikes = false;
  }
  if (!playingSet && !playingLikes && current && !tracks.includes(current))
    playingSet = { temp: true, songs: [current] };
  guestReady = true;
}
function persistStats() {
  try {
    localStorage.setItem("luma_stats", JSON.stringify(stats));
  } catch {
    storageError();
  }
}
function bookmark(force = false) {
  if (
    state.privateMode ||
    !guestReady ||
    (!force && Date.now() - lastSaved < 2500)
  )
    return;
  lastSaved = Date.now();
  const ms =
    current?.duration && current.duration - pos < 2000 ? 0 : Math.floor(pos);
  try {
    if (current)
      localStorage.setItem(
        "luma_position",
        JSON.stringify({ track: current, ms }),
      );
    else localStorage.removeItem("luma_position");
  } catch {
    storageError();
  }
  persistStats();
}
function dayKey(d = new Date()) {
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].join("-");
}
function logStart() {
  lastMark = pos;
  if (state.privateMode || !current || !listen || listen.recorded) return;
  listen.recorded = true;
  stats.plays++;
  recordWrap(current, 0, true);
  stats.events.unshift({ track: current, time: Date.now() });
  stats.events.length = Math.min(300, stats.events.length);
  bookmark(true);
  if (shelf === "history") list();
}
function countProgress(ms) {
  const delta = ms - lastMark;
  lastMark = ms;
  if (
    state.privateMode ||
    !playing ||
    !current ||
    !listen?.recorded ||
    delta <= 0 ||
    delta > 3500
  )
    return;
  const spent = delta / (state.rate || 1);
  const previousMinute = Math.floor(stats.total / 60000);
  stats.total += spent;
  maybeGift();
  checkPetGrowth();
  recordWrap(current, spent);
  const day = dayKey();
  stats.days[day] = (stats.days[day] || 0) + spent;
  const name = "$" + (current.artist || "Без исполнителя");
  stats.artists[name] = (stats.artists[name] || 0) + spent;
  const minutes = Math.floor(stats.total / 60000);
  if (minutes > previousMinute) updateClothing(minutes, previousMinute);
  bookmark();
}
function changeHeart(t) {
  const previous = matches(hearts(), t);
  const on = !previous;
  if (previous) hearts().splice(hearts().indexOf(previous), 1);
  else hearts().unshift(t);
  syncHeartOrder();
  if (blend && playingSet?.favorites && blend.track !== blendTarget()) stopBlend();
  for (const x of [
    t,
    current,
    ...tracks,
    ...likes,
    ...state.mixes.flatMap((p) => p.songs),
    ...results,
    ...stats.events.map((e) => e.track),
    ...(playingSet?.songs || []),
    ...(radio?.pool || []),
  ]) {
    if (sameTrack(x, t)) x.liked = on;
  }
  if (on)
    state.taste.hidden = state.taste.hidden.filter((k) => k !== waveKey(t));
  if (radio?.byLikes && !on) {
    if (sameTrack(radio.search?.anchor,t)) {cancelDiscovery();radio.sinceSearch=3;}
    if (!hearts().length) {
      radio.byLikes = false;
      notify("Лайки закончились. Продолжает играть «Моя волна»");
    }
    refillWave(true);
  }
  persistStats();
}
function localMatch(t) {
  return (
    matches(hearts(), t) ||
    state.mixes?.map((p) => matches(p.songs, t)).find(Boolean)
  );
}
function keepFile(t) {
  return (
    localMatch(t) ||
    state.capsules?.some(c=>sameTrack(c.track,t)) ||
    state.moments?.some((m) => sameTrack(m.track, t)) ||
    stats.events.some((e) => sameTrack(e.track, t))
  );
}
function resetShelf() {
  if (shelf === "search") {
    clearTimeout(searchTimer);
    ++searchId;
    window.ipc?.postMessage("search:cancel");
  }
  shelf = "";
  localSet = null;
}
function openShelf(kind, p = null) {
  resetShelf();
  shelf = kind;
  localSet = p;
  inLikes = inSets = favorites = false;
  filter(false);
  $("queue").scrollTop = 0;
  save();
}
function shelfItems() {
  if (favorites) return hearts();
  if (shelf === "history") return stats.events.map((e) => e.track);
  if (shelf === "search") return results;
  if (shelf === "mine") return localSet?.songs || [];
  return null;
}
function listContext() {
  if (shelf === "mine") return localSet;
  const songs = shelfItems();
  if (songs) return { temp: true, favorites, songs: [...new Set(songs)] };
  return inSets ? openedSet : null;
}
// Playback keeps a snapshot. Refresh only contexts started from local likes.
function syncHeartOrder() {
  for (const [set, anchor] of [
    [playingSet, current],
    [radio?.original?.set, radio?.original?.track],
    [upNext?.fromSet, upNext?.track],
  ]) {
    if (!set?.favorites) continue;
    const songs = [...new Set(hearts())];
    delete set.removedAnchor;
    // Keep an already playing or explicitly queued song even if unliked.
    if (anchor && !songs.includes(anchor)) {
      const match = songs.findIndex((song) => sameTrack(song, anchor));
      if (match >= 0) songs[match] = anchor;
      else {
        const index = set.songs.indexOf(anchor);
        if (index >= 0) {
          songs.splice(index, 0, anchor);
          set.removedAnchor = anchor;
        }
      }
    }
    set.songs = songs;
  }
}
function collectionRow(p, fn) {
  const row = document.createElement("button");
  row.className = "collection";
  row.innerHTML =
    '<div class="info"><div class="name"></div><div class="by"></div></div>' +
    icon("arrow");
  row.prepend(cover(p.songs[0]));
  text(row.querySelector(".name"), p.title);
  text(row.querySelector(".by"), "Треков · " + p.songs.length);
  row.onclick = fn;
  return row;
}
function shelfUI(q, key) {
  const bar = $("shelfBar"),
    b = $("shelfAction"),
    edit = $("shelfEdit"),
    back = $("shelfBack");
  $("moreResults").hidden = shelf !== "search" || searchStatus !== "more";
  $("mineTab").classList.toggle("selected", shelf === "mine");
  $("historyTab").classList.toggle("selected", shelf === "history");
  $("publicLikes").setAttribute("aria-pressed", inLikes);
  $("setsTab").setAttribute("aria-pressed", inSets);
  $("likesTab").classList.toggle("selected", inLikes || inSets);
  $("bringList").hidden = shelf !== "mine" || !!localSet;
  if(roomVisible())return true;
  bar.hidden = !shelf && !favorites;
  if (bar.hidden) return false;
  $("queueTab").classList.remove("selected");
  b.disabled = false;
  b.title = "";
  b.classList.remove("primary");
  back.hidden = !(localSet || shelf === "search");
  back.onclick = () => (localSet ? openShelf("mine") : $("queueTab").click());
  edit.hidden = !localSet;
  edit.onclick = () => editPlaylist(localSet);
  let title = "",
    note = "";
  if (favorites) {
    title = "Мои лайки";
    note = "Гость · " + pluralTracks(hearts().length);
    b.innerHTML = icon("play") + "Волна по лайкам";
    b.disabled = !hearts().length;
    b.classList.add("primary");
    b.onclick = () => startWave(true);
  } else if (shelf === "history") {
    title = "Недавно играло";
    note = "Последние " + stats.events.length + " из 300";
    b.textContent = "Статистика";
    b.onclick = () => guestPanel();
  } else if (shelf === "mine") {
    title = localSet?.title || "Мои плейлисты";
    note = localSet
      ? "Треков · " + localSet.songs.length
      : "Подборок · " + state.mixes.length;
    b.textContent = localSet ? "+ Треки" : "+ Создать";
    b.onclick = () => (localSet ? chooseSongs(localSet) : editPlaylist(null));
  } else if (shelf === "search") {
    title = "Поиск · " + searchTerm;
    note =
      searchStatus === "loading"
        ? "Ищем в SoundCloud…"
        : searchStatus === "stalled"
          ? "Нет ответа от SoundCloud · Локально " + searchLocal.length
          : "SoundCloud · " +
            searchRemote.length +
            "   /   В библиотеке · " +
            searchLocal.length;
    b.innerHTML = icon("refresh");
    b.title = "Искать снова";
    b.onclick = () => runSearch(searchTerm);
  }
  text($("shelfTitle"), title);
  text($("shelfNote"), note);
  if (shelf === "mine" && !localSet) {
    const rows = state.mixes
      .filter((p) => p.title.toLowerCase().includes(key))
      .map((p) => collectionRow(p, () => openShelf("mine", p)));
    if (!rows.length)
      rows.push(
        emptyMsg(
          key
            ? "Совпадений нет"
            : "Создай плейлист и добавь треки из очереди, лайков или поиска.",
        ),
      );
    q.replaceChildren(...rows);
    return true;
  }
  return false;
}
function pluralTracks(n) {
  return (
    n +
    " " +
    ({ one: "трек", few: "трека", many: "треков" }[
      new Intl.PluralRules("ru").select(n)
    ] || "треков")
  );
}
function emptyMsg(s) {
  const el = document.createElement("div");
  el.className = "empty";
  el.textContent = s;
  return el;
}
function dlg(title) {
  const d = $("libraryDialog");
  nextDialog(title);
  text($("dlgTitle"), title);
  $("dlgBody").replaceChildren();
  if (!d.open) d.showModal();
  d.scrollTop = 0;
  return $("dlgBody");
}
function dismiss() {
  $("libraryDialog").close();
}
function elem(parent, tag, s, cls = "") {
  const el = document.createElement(tag);
  el.className = cls;
  el.textContent = s;
  parent.append(el);
  return el;
}
function btn(parent, title, fn, cls = "") {
  const b = elem(parent, "button", title, "localBtn " + cls);
  b.onclick = fn;
  return b;
}
function addTo(p, t) {
  if (matches(p.songs, t)) return false;
  p.songs.push(t);
  return true;
}
function choosePlaylist(t) {
  const box = dlg("Добавить в плейлист");
  elem(box, "p", t.title);
  btn(box, "+ Новый плейлист", () => editPlaylist(null, t), "primary");
  for (const p of state.mixes)
    box.append(
      collectionRow(p, () => {
        const added = addTo(p, t);
        dismiss();
        list();
        save();
        notify(added ? "Добавлено · " + p.title : "Этот трек уже в плейлисте");
      }),
    );
}
function editPlaylist(p, t = null) {
  const box = dlg(p ? "Изменить плейлист" : "Новый плейлист");
  const field = elem(box, "input", "");
  field.placeholder = "Название";
  field.maxLength = 72;
  field.value = p?.title || "";
  const submit = () => {
    const title = field.value.trim();
    if (!title) {
      field.focus();
      return;
    }
    const set = p || { local: true, id: crypto.randomUUID(), songs: [] };
    set.title = title;
    if (!p) state.mixes.unshift(set);
    if (t) addTo(set, t);
    dismiss();
    save();
    if (!t) openShelf("mine", set);
    else {
      list();
      notify("Добавлено · " + title);
    }
  };
  btn(box, p ? "Сохранить" : "Создать", submit, "primary");
  if (p) {
    btn(box,"Экспорт плейлиста",()=>exportMix(p));
    btn(
      box,
      "Удалить",
      () => {
        const confirm = dlg("Удалить плейлист?");
        elem(confirm, "p", p.title + " · Сами треки останутся на месте.");
        btn(confirm, "Отмена", dismiss);
        btn(
          confirm,
          "Удалить",
          () => {
            state.mixes = state.mixes.filter((q) => q !== p);
            if (playingSet === p)
              playingSet = { temp: true, songs: [...p.songs] };
            dismiss();
            openShelf("mine");
          },
          "warn",
        );
      },
      "warn",
    );
  }
  field.onkeydown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      submit();
    }
  };
  field.focus();
  field.select();
}
function chooseSongs(p) {
  const box = dlg("Добавить треки");
  const field = elem(box, "input", "");
  field.placeholder = "Поиск в библиотеке";
  btn(box, "Готово", dismiss, "primary");
  const holder = elem(box, "div", "");
  const all = [
    ...new Map(
      [
        ...hearts(),
        ...tracks,
        ...likes,
        ...stats.events.map((e) => e.track),
        ...results,
      ]
        .filter((t) => !t.collection)
        .map((t) => [waveKey(t), t]),
    ).values(),
  ];
  function update() {
    holder.replaceChildren();
    let n = 0;
    for (const t of all) {
      if (
        !(t.artist + " " + t.title)
          .toLowerCase()
          .includes(field.value.trim().toLowerCase())
      )
        continue;
      if (++n > 80) {
        elem(holder, "p", "Уточни запрос, чтобы найти другие треки.");
        break;
      }
      const row = collectionRow({ title: t.title, songs: [t] }, () => {
        if (addTo(p, t)) {
          save();
          list();
          update();
        }
      });
      text(row.querySelector(".by"), t.artist);
      row.disabled = !!matches(p.songs, t);
      row.lastElementChild.replaceWith(row.disabled ? "✓" : "+");
      holder.append(row);
    }
    if (!n)
      elem(
        holder,
        "p",
        "Для поиска в SoundCloud используй верхнюю строку плеера.",
      );
  }
  field.oninput = update;
  update();
  field.focus();
}
function setAction(t, delta) {
  const p = localSet,
    at = p.songs.indexOf(t);
  if (at < 0) return;
  if (!delta && playingSet === p && current === t)
    playingSet = { temp: true, songs: [...p.songs] };
  p.songs.splice(at, 1);
  if (delta) p.songs.splice(at + delta, 0, t);
  list();
  save();
}
function runSearch(term) {
  stopImport();
  searchTerm = term;
  const q = term.toLowerCase();
  searchLocal = [
    ...new Map(
      [
        ...tracks,
        ...hearts(),
        ...likes,
        ...state.mixes.flatMap((p) => p.songs),
        ...stats.events.map((e) => e.track),
      ]
        .filter(
          (t) =>
            !t.collection &&
            (t.artist + " " + t.title).toLowerCase().includes(q),
        )
        .map((t) => [waveKey(t), t]),
    ).values(),
  ];
  results = searchLocal.slice();
  searchRemote = [];
  searchStatus = "loading";
  openShelf("search");
  const id = ++searchId;
  window.ipc?.postMessage("search:" + id + ":" + term);
  armSearch(id);
}
function armSearch(id) {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    if (id === searchId) {
      window.ipc?.postMessage("search:cancel");
      receiveSearch(id, [], "stalled");
    }
  }, 23500);
}
function receiveSearch(id, items, status) {
  if(importReply(id,items,status)) return;
  if (id !== searchId || shelf !== "search") return;
  clearTimeout(searchTimer);
  for (const item of items) {
    if (item.collection || matches(searchRemote, item)) continue;
    const t = knownTrack(item);
    if (!t.genre) t.genre = item.genre;
    if (!t.art) t.needsCover = true;
    searchRemote.push(t);
  }
  results = searchRemote.concat(
    searchLocal.filter((t) => !matches(searchRemote, t)),
  );
  searchStatus = status;
  if (status === "loading") armSearch(id);
  list();
}
function initGuest() {
  $("mineTab").onclick = () => openShelf("mine");
  $("historyTab").onclick = () => openShelf("history");
  $("guest").onclick = homeMenu;
  $("dlgClose").onclick = dismiss;
  $("libraryDialog").onclick = (e) => {
    const r = $("libraryDialog").getBoundingClientRect();
    if (
      e.target === $("libraryDialog") &&
      (e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom)
    )
      dismiss();
  };
  $("moreResults").onclick = () => {
    searchStatus = "loading";
    list();
    armSearch(searchId);
    window.ipc?.postMessage("search:more");
  };
  $("publicLikes").onclick = () => showLikes();
  window.addEventListener("pagehide", () => {if(!window.restoring)bookmark(true)});
  $("exit").onclick = () => {
    setFull(false);
    bookmark(true);
    window.ipc?.postMessage(state.toTray ? "window:tray" : "window:close");
  };
  window.ipc?.postMessage("updates:status");
}
function timeLabel(ms) {
  if (ms < 60000) return Math.floor(ms / 1000) + " с";
  const mins = Math.floor(ms / 60000);
  return mins < 60
    ? mins + " мин"
    : Math.floor(mins / 60) + " ч " + (mins % 60) + " м";
}
let presenceState = "",
  presenceMessage = "Подключаемся…",
  updateBusy = true,
  updateVersion = "",
  updateMessage = "Проверяем обновления…",
  updateSource = "";
function syncPresence(force = false) {
  if (!guestReady) return;
  const enabled = state.discordEnabled !== false && !state.privateMode;
  const start = Math.floor((Date.now() - pos / (state.rate || 1)) / 1000);
  const track =
    enabled && playing && !waiting && current
      ? {
          ...(current.duration
            ? {
                start,
                end:
                  start +
                  Math.ceil(current.duration / (state.rate || 1) / 1000),
              }
            : {}),
          mode: state.rate && state.rate !== 1 ? (state.rate<1?"Daycore ":"Nightcore ")+state.rate+"×" : radio?"Моя волна":"Оригинал",
          ...(wavePath(current)?{url:current.url, art:current.art}:{}),
          artist: (current.artist || "Luneko").slice(0, 120),
          title: (current.title || "Luneko").slice(0, 120),
        }
      : null;
  const data = JSON.stringify({ enabled, track });
  if (data === presenceState && !force) return;
  presenceState = data;
  window.ipc?.postMessage("rpc:" + data);
}
function rpcStatus(message) {
  if (state.privateMode) message = "Невидимка · активность скрыта";
  else if (state.discordEnabled === false) message = "Выключено";
  presenceMessage = message;
  if ($("presenceMessage")) $("presenceMessage").textContent = message;
}
let hasUpdate = false;
function updateStatus(
  source,
  message,
  available = false,
  busy = false,
  version = "",
) {
  updateBusy = busy;
  updateVersion = version;
  hasUpdate = available;
  updateSource = source;
  updateMessage = message;
  if ($("updateMessage") && $("libraryDialog").open) guestPanel("updates");
  $("quickUpdate")?.remove();
  if (available) {
    const b = btn(
      document.body,
      "↑  Обновить и перезапустить",
      installUpdate,
      "primary",
    );
    b.id = "quickUpdate";
    b.title = message;
  }
}
function installUpdate() {
  if (!hasUpdate || updateBusy) return;
  bookmark(true);
  updateStatus(
    updateSource,
    "Устанавливаем обновление…",
    false,
    true,
    updateVersion,
  );
  window.ipc?.postMessage("updates:install");
}
function guestPanel(tab = "stats") {
  const box = dlg("Гость");
  const tabs = elem(box, "div", "", "segments");
  for (const [key, label] of [
    ["stats", "Статистика"],
    ["discord", "Discord"],
    ["updates", "Обновления"],
  ]) {
    const b = elem(tabs, "button", label);
    b.setAttribute("aria-pressed", key === tab);
    b.onclick = () => guestPanel(key);
  }
  if (tab === "stats") {

    const wrap = btn(box, "Luneko Wrapped   →", () => wrapped(), "wrapLink");
    wrap.id = "wrapped";
    const blocks = elem(box, "div", "", "statsBlocks");
    for (const [v, k] of [
      [timeLabel(stats.total), "В плеере"],
      [stats.plays, "Запусков"],
      [hearts().length, "Лайков"],
    ]) {
      const block = elem(blocks, "div", "");
      elem(block, "strong", v);
      elem(block, "small", k);
    }
    elem(box, "h3", "Последние семь дней");
    const chart = elem(box, "div", "");
    chart.id = "week";
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - 6 + i);
      return { d, ms: stats.days[dayKey(d)] || 0 };
    });
    const top = Math.max(1, ...days.map((x) => x.ms));
    for (const { d, ms } of days) {
      const col = elem(chart, "span", "");
      col.title = d.toLocaleDateString("ru") + " · " + timeLabel(ms);
      const bar = elem(col, "i", "");
      bar.style.height = 3 + Math.round((58 * ms) / top) + "px";
      bar.style.opacity = ms ? 1 : 0.25;
      col.append(d.toLocaleDateString("ru", { weekday: "short" }));
    }
    elem(box, "h3", "Чаще всего слушаешь");
    const artists = Object.entries(stats.artists)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    if (!artists.length)
      elem(box, "p", "Включи музыку, и здесь появятся любимые исполнители.");
    for (const [name, ms] of artists) {
      const row = elem(box, "div", "", "rank");
      elem(row, "span", name.slice(1));
      elem(row, "span", timeLabel(ms));
    }
    elem(box, "p", "Профиль хранится на этом компьютере. Вход не требуется.");
    btn(
      box,
      "Мои лайки",
      () => {
        dismiss();
        $("favTab").click();
      },
      "primary",
    );
    btn(box, "Очистить историю", () => {
      const panel = dlg("Очистить историю?");
      elem(
        panel,
        "p",
        "Исчезнут записи из «Истории». Статистика, лайки и настройки волны сохранятся.",
      );
      btn(panel, "Отмена", () => guestPanel());
      btn(
        panel,
        "Очистить",
        () => {
          stats.events = [];
          persistStats();
          list();
          guestPanel();
        },
        "warn",
      );
    });
  } else if (tab === "discord") {
    elem(box, "h3", "Discord Rich Presence");
    const enabled = state.discordEnabled !== false;
    elem(
      box,
      "p",
      "Luneko показывает в Discord название, исполнителя, режим и таймер. Для публичных треков SoundCloud добавляет обложку и кнопку перехода. На паузе остаётся только карточка плеера.",
    );
    const status = elem(box, "p", presenceMessage);
    status.id = "presenceMessage";
    btn(
      box,
      enabled ? "Отключить активность" : "Включить активность",
      () => {
        state.discordEnabled = !enabled;
        save();
        rpcStatus(!enabled ? "Подключаемся…" : "Выключено");
        syncPresence(true);
        guestPanel("discord");
      },
      enabled ? "" : "primary",
    );
    if (enabled && !state.privateMode)
      btn(box, "Подключить заново", () => {
        rpcStatus("Подключаемся…");
        syncPresence(true);
      });
    elem(
      box,
      "p",
      "Если статус не виден, проверь в Discord видимость активности и сетевой статус. Невидимка Luneko скрывает карточку.",
    );
  } else {
    elem(box, "h3", "Luneko " + updateVersion + " · Windows x64");
    btn(box, "Что нового в 2.1.4", whatsNew);
    elem(box, "p", updateMessage).id = "updateMessage";
    elem(box, "p", "Источник обновлений · GitHub Releases");
    if (!updateBusy) {
      if (hasUpdate)
        btn(box, "Обновить и перезапустить", installUpdate, "primary");
      else
        btn(
          box,
          "Проверить сейчас",
          () => window.ipc?.postMessage("updates:check"),
          "primary",
        );
    }
  }
}
