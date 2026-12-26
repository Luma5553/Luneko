"use strict";
let libraryPage = "",
  room = null,
  importJob = null;
function animatePage(node) {
  if (
    !node ||
    state.gaming ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;
  node.animate(
    [
      { opacity: 0.45, transform: "translateY(6px)" },
      { opacity: 1, transform: "none" },
    ],
    { duration: 175, easing: "ease-out" },
  );
}
function animateLibrary() {
  const key =
    shelf + (localSet?.id || "") + [favorites, inSets, inLikes, !!radio].join();
  if (libraryPage !== key) animatePage($("queue"));
  libraryPage = key;
}
function nextDialog(title) {
  $("dlgBack").hidden = ![
    "Перенос музыки",
    "Слушать вдвоём",
    "Гость",
    "Как пользоваться",
  ].includes(title);
  $("dlgBack").onclick = () => {
    if (room && !room.connected && !room.accepted) endRoom();
    homeMenu();
  };
  if (title !== "Перенос музыки") stopImport();
  animatePage($("dlgBody"));
}
function trackIndex(list) {
  const ids = new Map(),
    urls = new Map();
  function address(t) {
    return (
      (!t.pending && !t.collection && wavePath(t)) ||
      (!t.pending &&
        !t.collection &&
        t.url?.match(
          /^https:\/\/(?:www\.|m\.)?soundcloud\.com(\/[\w-]+\/[\w-]+)\/?(?:[?#].*)?$/,
        )?.[1])
    );
  }
  function add(t) {
    if (t.id != null) ids.set(t.id, t);
    const path = address(t);
    if (path) urls.set(path, t);
  }
  list.forEach(add);
  return { add, find: (t) => ids.get(t.id) || urls.get(address(t)) };
}
function cleanQueue() {
  const index = trackIndex([]),
    keep = [];
  for (const t of tracks) {
    const prior = index.find(t);
    if (!prior) {
      keep.push(t);
      index.add(t);
    } else if (t === current && prior !== t) {
      keep[keep.indexOf(prior)] = t;
      index.add(t);
    }
  }
  if (keep.length !== tracks.length) {
    tracks = state.tracks = keep;
    if (upNext && !upNext.fromSet && !upNext.fromLikes)
      upNext.track = index.find(upNext.track) || upNext.track;
    stopBlend();
    save();
  }
}
function lumiEvent(emotion) {
  if (!state.gaming && state.appearance.pet !== false)
    remote.postMessage({ emotion });
}
function performanceMode(on, automatic = false) {
  if (!automatic) state.manualGaming = !!on;
  state.gaming = on;
  document.body.classList.toggle("gaming", on);
  motion.update();
  renderWash();
  syncStudio();
  syncMini();
}
function menuRow(box, label, detail, fn, symbol = "arrow") {
  const row = elem(box, "button", "", "nkChoice");
  row.innerHTML = icon(symbol);
  const copy = elem(row, "span");
  elem(copy, "strong", label);
  elem(copy, "small", detail);
  elem(row, "b", "›");
  row.onclick = fn;
  return row;
}
function helpPanel() {
  const box = dlg("Как пользоваться");
  for (const [name, body] of [
    [
      "Найти музыку",
      "Введи название в строке поиска или вставь ссылку SoundCloud. Для своего MP3 нажми на папку или перетащи файл в окно.",
    ],
    [
      "Собрать коллекцию",
      "Нажми на сердечко, чтобы поставить лайк. В меню ⋯ рядом с треком можно добавить его в плейлист или поделиться карточкой.",
    ],
    [
      "Запустить волну",
      "Открой Лайки и нажми «Волна по лайкам». Быстрые пропуски влияют на рекомендации.",
    ],
    [
      "Управлять поверх окон",
      "Нажми Ctrl + I для показа островка. В настройках с ползунками выбери вкладку «Островок» для смены его стиля.",
    ],
    ["Обновить плеер", "Открой Меню → Обновления."],
  ]) {
    elem(box, "h3", name);
    elem(box, "p", body);
  }
}
function homeMenu() {
  const box = dlg("Меню");
  menuRow(box, hasUpdate ? "Обновить Luneko" : "Обновления",
    hasUpdate ? "Доступна новая версия" : "Проверить версию и посмотреть изменения",
    () => guestPanel("updates"), "refresh");
  menuRow(
    box,
    "Перенос музыки",
    "Создать плейлист из списка песен",
    importPanel,
    "folder",
  );
  elem(box, "h3", "Плеер");
  menuRow(
    box,
    "Профиль гостя",
    "Luneko Wrapped и Discord",
    () => guestPanel(),
    "sliders",
  );
  menuRow(
    box,
    "Как пользоваться",
    "Поиск, лайки, волна и островок",
    helpPanel,
    "search",
  );
  menuRow(
    box,
    "Сообщить об ошибке",
    "Личный чат разработчика в Telegram",
    bugReport,
    "external",
  );
}
function bugReport() {
  link("https://t.me/squid_gamer_SEASON_3_SAN_GEHYN");
}
function islandThemes(box, preview, o) {
  const themes = {
    glass: "Стекло",
    amoled: "AMOLED",

    neon: "Неон",
    aurora:"Сияние",
  };
  const row = elem(box, "div", "", "segments");
  const glass=rangeRow(box,"Прозрачность",0,85,o.transparency??20,v=>{
    o.transparency=v; paint(); syncMini(); save();
  },"%");
  function paint() {
    glass.parentElement.hidden=(o.skin||"glass")!=="glass";
    preview.style.setProperty("--glassAlpha", (100-(o.transparency??20))+"%");
    preview.dataset.skin = o.skin || "glass";row.classList.add("skinOptions");
    for (const b of row.children)
      b.setAttribute("aria-pressed", b.dataset.id === preview.dataset.skin);
  }
  for (const [key, title] of Object.entries(themes)) {
    const b = elem(row, "button", title);
    b.dataset.id = key;
    b.onclick = () => {
      o.skin = key;
      paint();
      syncMini();
      save();
    };
  }
  paint();
  preview.classList.toggle("compact",!!o.compact);
  option(box,"islandCompact","Компактный режим",!!o.compact,on=>{
    o.compact=on;
    preview.classList.toggle("compact",on);
    syncMini();
  });
}
function initNext() {
  cleanQueue();

  performanceMode(state.manualGaming ?? !!state.gaming, true);

  $("bringList").onclick = importPanel;
  $("libraryDialog").addEventListener("close", () => {
    stopImport();
    if (room && !room.connected && !room.accepted) endRoom();
  });
  for (const tab of document.querySelectorAll(".prefsNav button"))
    tab.addEventListener("click", () =>
      animatePage($(tab.getAttribute("aria-controls"))),
    );
  const row = elem($("clearTaste").parentElement, "div", "", "setting");
  const lab = elem(row, "label", "Учитывать быстрые пропуски");
  lab.htmlFor = "learnSkips";
  const check = elem(row, "input");
  check.id = "learnSkips";
  check.type = "checkbox";
  check.checked = state.learnSkips !== false;
  check.onchange = () => {
    state.learnSkips = check.checked;
    save();
  };
  btn($("prefsMore"), "Сообщить об ошибке в Telegram", bugReport);
  window.addEventListener("pagehide", endRoom);
}

// Import metadata only. Keep the original order and let the user review matches.
function copiedTracks(html) {
  if (!html || html.length > 3000000) return "";
  // Only read labels in inert clipboard markup. Never attach its nodes to the page.
  const template = document.createElement("template");
  template.innerHTML = html;
  const songs = [];
  let title = "", artist = "";
  function finish() {
    if (title && artist) songs.push(artist+" — "+title);
    title = artist = "";
  }
  for (const link of template.content.querySelectorAll("a[href]")) {
    let url;
    try { url = new URL(link.getAttribute("href")); } catch { continue; }
    if (!/^(open\.spotify\.com|music\.yandex\.(ru|com|kz|by)|music\.ya\.ru)$/.test(url.hostname)) continue;
    const label = link.textContent.replace(/\s+/g," ").trim();
    if (!label || /^https?:/.test(label)) continue;
    if (/\/track\//.test(url.pathname)) {finish();title=label;}
    else if (/\/artist\//.test(url.pathname) && !artist) artist=label;
  }
  finish();
  return songs.join("\n");
}
function parseSongs(raw) {
  const s = raw.replace(/^\uFEFF/, "").trim(),
    songs = [],
    seen = new Set();
  function add(artist, title) {
    if (typeof artist !== "string" || typeof title !== "string") return;
    artist = artist.trim();
    title = title.trim();
    const key = (artist + " / " + title).toLowerCase();
    if (!artist || !title || seen.has(key)) return;
    seen.add(key);
    songs.push({ artist: artist.slice(0, 100), title: title.slice(0, 100) });
  }
  if (/^[{[]/.test(s)) {
    const data = JSON.parse(s),
      p = data.result || data;
    const rows = Array.isArray(p) ? p : p.tracks?.items || p.tracks || p.items || p.playlists?.[0]?.items;
    if (!Array.isArray(rows)) throw Error();
    for (const item of rows) {
      const t = item?.track || item;
      if (t)
        add(
          t.artists?.[0]?.name || t.artists?.[0] || t.artistName || t.artist || t.master_metadata_album_artist_name,
          t.trackName || t.title || t.name || t.master_metadata_track_name,
        );
    }
  } else {
    const lines = s.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
    if(!lines.length)throw Error();
    const sep = ["\t", ";", ","].find((c) => lines[0].includes(c));
    function cells(line) {
      const out = [""];
      let quote = false;
      for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (c === '"') {
          if (quote && line[i + 1] === '"') {
            out[out.length - 1] += c;
            i++;
          } else quote = !quote;
        } else if (c === sep && !quote) out.push("");
        else out[out.length - 1] += c;
      }
      return out.map((x) => x.trim());
    }
    const header = cells(lines[0]).map((x) => x.toLowerCase());
    const a = header.findIndex((x) =>
      /^(artist(?: name)?(?:s|\(s\))?|исполнител[ьи]|артист)$/.test(x),
    );
    const n = header.findIndex((x) =>
      /^(track name|track|title|name|название(?: трека)?|трек)$/.test(x),
    );
    let pending=[];
    for (const line of lines.slice(a >= 0 && n >= 0 ? 1 : 0)) {
      if (/^\d{1,2}:\d{2}$/.test(line)) {
        if(pending.length>=2)add(pending[1],pending[0]);
        pending=[];
        continue;
      }
      if (/^(?:\d+[.)]?|https?:\/\/|spotify:track:)/i.test(line) && !/\s/.test(line))continue;
      const cols = cells(line);
      if (a >= 0 && n >= 0) add(cols[a], cols[n]);
      else {
        const pair = line.replace(/^\d+[.)]?\s+/,"").match(/^(.+?)\s+[-–—]\s+(.+)$/);
        if (pair) add(pair[1], pair[2]);
        else if(line.includes("\t") && /\d+:\d\d$/.test(line)){
          const parts=line.split("\t").filter(v=>v&&!/^\d+$/.test(v));
          if(parts.length>=3)add(parts[1],parts[0]);
        }
        else if (cols.length === 2) add(...cols);
        else pending.push(line);
      }
    }
  }
  if (!songs.length || songs.length > 300) throw Error();
  return songs;
}
function matchSong(song, pool) {
  const norm = (s) =>
    String(s || "")
      .toLowerCase()
      .replace(/ё/g, "е")
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim();
  const title = norm(song.title),
    artist = norm(song.artist.split(/[;,]/)[0]);
  if (!title || !artist) return;
  let best,
    score = 0;
  for (const t of pool) {
    if (!t?.title || t.collection || t.pending || blocked(t, "track")) continue;
    const name = norm(t.title),
      by = norm(t.artist);
    const contains = (s, x) => (" " + s + " ").includes(" " + x + " ");
    if (
      !contains(name, title) ||
      !(contains(by, artist) || contains(name, artist))
    )
      continue;
    const rank = (name === title ? 4 : 1) + (by === artist ? 3 : 1);
    if (rank > score) {
      best = t;
      score = rank;
    }
  }
  return best;
}
function stopImport() {
  if (!importJob) return;
  clearTimeout(importJob.timer);
  if (importJob.id) window.ipc?.postMessage("search:cancel");
  importJob = null;
}
function importReply(id, items, status) {
  const j = importJob;
  if (!j || !j.id || j.id !== id) return false;
  const match = matchSong(j.songs[j.i], items);
  if (!match && status === "loading") return true;
  j.consume(match);
  return true;
}
function importPanel() {
  stopImport();
  const box = dlg("Перенос музыки");
  elem(
    box,
    "p",
    "Выдели песни вместе с исполнителями на сайте Spotify или Яндекс Музыки. Скопируй их и нажми «Вставить список».",
  );
  const title = elem(box, "input");
  title.placeholder = "Название плейлиста (по желанию)";
  title.maxLength = 80;
  const area = elem(box, "textarea");
  area.placeholder = "Исполнитель — Название песни\nODESZA — A Moment Apart";
  area.maxLength = 500000;
  const file = elem(box, "input");
  file.type = "file";
  file.hidden=true;
  const pick=btn(box,"Выбрать файл",()=>file.click());
  pick.className="importPick";
  elem(box,"small","CSV, TXT, TSV или JSON · до 3 МБ и 300 песен");
  file.accept = ".csv,.json,.txt,.tsv";
  elem(
    box,
    "p",
    "Сначала проверим твою библиотеку. Названия и исполнителей недостающих песен отправим в поиск SoundCloud.",
  );
  const error = elem(box, "p");
  const preview=()=>{
    try {text(error,"Распознано треков · "+parseSongs(area.value).length)}
    catch {text(error,!area.value?"":/^https?:|^spotify:/i.test(area.value.trim())
      ?"Скопируй сами строки с песнями, а не ссылку на плейлист."
      :"Нужны названия и исполнители. Можно вставить до 300 песен.")}
  };
  area.oninput=preview;
  area.onpaste=e=>{
    const songs=copiedTracks(e.clipboardData?.getData("text/html"));
    if(!songs)return;
    e.preventDefault();
    area.setRangeText(songs,area.selectionStart,area.selectionEnd,"end");
    preview();
  };
  const paste=btn(box,"Вставить список",async()=>{
    try{
      let raw="";
      if(navigator.clipboard.read){
        const [item]=await navigator.clipboard.read();
        if(item?.types.includes("text/html"))raw=copiedTracks(await (await item.getType("text/html")).text());
        if(!raw&&item?.types.includes("text/plain"))raw=await (await item.getType("text/plain")).text();
      }else raw=await navigator.clipboard.readText();
      if(!raw||raw.length>500000)throw Error();
      area.value=raw;
      preview();
    }catch{area.focus();text(error,"Нажми Ctrl + V в поле со списком песен.")}
  });
  pick.before(paste);
  file.onchange = async () => {
    try {
      const f = file.files[0];
      if (!f || f.size > 3000000) throw Error();
      area.value = await f.text();
      pick.textContent=f.name;preview();
      if (!title.value) title.value = f.name.replace(/\.[^.]+$/, "");
    } catch {
      text(error, "Не удалось открыть файл до 3 МБ");
    }
  };
  btn(
    box,
    "Найти треки",
    () => {
      let songs;
      try {
        songs = parseSongs(area.value);
      } catch {
        return text(
          error,
          "Проверь формат списка. Допустимо от 1 до 300 разных песен.",
        );
      }
      if (shelf === "search") $("queueTab").click();
      box.replaceChildren();
      const status = elem(box, "p"),
        pending = elem(box, "div");
      const pool = [
        ...tracks,
        ...hearts(),
        ...likes,
        ...state.mixes.flatMap((p) => p.songs),
      ];
      const j = (importJob = { i: 0, id: null, songs, found: [] });
      function review() {
        stopImport();
        box.replaceChildren();
        elem(
          box,
          "p",
          "Найдено " +
            j.found.length +
            " из " +
            songs.length +
            ". Проверь версии и сними отметки с лишних.",
        );
        const saveBtn = btn(
          box,
          "Создать плейлист",
          () => {
            const chosen = [],
              index = trackIndex([]);
            for (const entry of j.found)
              if (entry.use && !index.find(entry.t)) {
                chosen.push(entry.t);
                index.add(entry.t);
              }
            if (!chosen.length) return;
            const p = {
              id: crypto.randomUUID(),
              title: title.value.trim().slice(0, 80) || "Импорт",
              songs: chosen,
              local: true,
            };
            state.mixes.unshift(p);
            save();
            dismiss();
            openShelf("mine", p);
          },
          "primary",
        );
        saveBtn.disabled = !j.found.length;
        btn(box, "Назад", importPanel);
        for (const song of songs) {
          const entry = j.found.find((f) => f.song === song);
          const row = elem(box, "label", "", "nkMatch");
          if (entry) {
            const c = elem(row, "input");
            c.type = "checkbox";
            c.checked = true;
            c.onchange = () => {
              entry.use = c.checked;
              saveBtn.disabled = !j.found.some((f) => f.use);
            };
          }
          const meta = elem(row, "span", song.artist + " — " + song.title);
          elem(
            meta,
            "small",
            entry ? entry.t.artist + " · " + entry.t.title : "Нет совпадения",
          );
        }
      }
      btn(pending, "Остановить и проверить", review);
      function next() {
        if (importJob !== j) return;
        if (j.i === songs.length) return review();
        const song = songs[j.i];
        text(
          status,
          j.i +
            1 +
            " / " +
            songs.length +
            " · " +
            song.artist +
            " — " +
            song.title,
        );
        const t = matchSong(song, pool);
        if (t || !window.ipc) return j.consume(t);
        j.id = ++searchId;
        window.ipc.postMessage(
          "search:" +
            j.id +
            ":" +
            (song.artist + " " + song.title).slice(0, 155),
        );
        j.timer = setTimeout(() => j.consume(), 17000);
      }
      j.consume = (t) => {
        clearTimeout(j.timer);
        const network = !!j.id;
        if (network) window.ipc?.postMessage("search:cancel");
        j.id = null;
        if (t) j.found.push({ t, song: songs[j.i], use: true });
        j.i++;
        j.timer = setTimeout(next, network ? 650 : 0);
      };
      next();
    },
    "primary",
  );
}

// One peer, one data channel. Audio never passes through the room.
function endRoom() {
  const r = room;
  if (!r) return;
  room = null;
  clearInterval(r.timer);
  clearTimeout(r.deadline);
  r.pc.close();
  $("guest").classList.remove("inRoom");
  if (!r.host && r.following) pause();
  if ($("libraryDialog").open && $("dlgTitle").textContent === "Слушать вдвоём")
    roomPanel();
}
function roomState() {
  const path = typeof current?.url === "string" && wavePath(current);
  if (
    state.privateMode ||
    !path ||
    current.file ||
    current.pending ||
    current.collection ||
    current.url !== "https://soundcloud.com" + path ||
    /\/s-[\w-]+$/.test(path)
  )
    return { hold: true };
  return {
    path,
    title: current.title?.slice(0, 200),
    artist: current.artist?.slice(0, 120),
    pos: Math.round(pos),
    playing,
  };
}
function followHost(r, msg) {
  if (room !== r || r.host || state.privateMode || !msg) return;
  if (msg.hold === true) {
    if (r.following && (playing || waiting)) pause();
    r.status = "Ведущий пока не выбрал публичный трек";
    return;
  }
  if (
    typeof msg.path !== "string" ||
    !/^\/[\w-]{1,140}\/[\w-]{1,220}$/.test(msg.path) ||
    typeof msg.playing !== "boolean" ||
    !Number.isFinite(msg.pos) ||
    msg.pos < 0 ||
    msg.pos > 86400000
  )
    return;
  const url = "https://soundcloud.com" + msg.path;
  r.status = "Подключено · управление у друга";
  if (!r.following || current?.url !== url) {
    if (r.lastSwitch > Date.now() - 1200) return;
    r.lastSwitch = Date.now();
    r.following = true;
    const item = {
      url,
      id: "link:" + msg.path,
      title: String(msg.title || "SoundCloud").slice(0, 200),
      artist: String(msg.artist || "SoundCloud").slice(0, 120),
      duration: 0,
    };
    const track = knownTrack(item);
    if (track.file || track.url !== url) return;
    leaveWave();
    upNext = null;
    playingLikes = false;
    playingSet = { temp: true, songs: [track] };
    select(track, msg.playing, msg.pos);
    return;
  }
  if (!msg.playing && (playing || waiting)) pause();
  if (!ready) return;
  if (Math.abs(pos - msg.pos) > 1200 && current.duration) seek(msg.pos);
  if (msg.playing && !playing && !waiting && !failedStream) play();
}
function bindPeer(r, channel) {
  if (r.channel || channel.label !== "luneko") {
    channel.close();
    return;
  }
  r.channel = channel;
  channel.onclose = () => {
    if (room === r) endRoom();
  };
  channel.onopen = () => {
    if (room !== r) return;
    clearTimeout(r.deadline);
    r.connected = true;
    r.status = r.host
      ? "Подключено · ты ведущий"
      : "Подключено · управление у друга";
    $("guest").classList.add("inRoom");
    if (r.host) {
      r.send = () => {
        if (channel.readyState === "open" && !channel.bufferedAmount)
          channel.send(JSON.stringify(roomState()));
      };
      r.timer = setInterval(r.send, 1200);
      r.send();
    }
    if (
      $("libraryDialog").open &&
      $("dlgTitle").textContent === "Слушать вдвоём"
    )
      roomPanel();
    notify("Друг подключился");
  };
  channel.onmessage = (e) => {
    if (r.host || typeof e.data !== "string" || e.data.length > 3000) return;
    try {
      followHost(r, JSON.parse(e.data));
      if ($("peerStatus")) text($("peerStatus"), r.status);
    } catch {}
  };
}
function parseCode(value, type) {
  if (!value.startsWith("LN1.") || value.length > 24000) throw Error();
  const sdp = atob(value.slice(4).trim());
  if (
    !/^v=0\r\n/.test(sdp) ||
    sdp.match(/^m=/gm)?.length !== 1 ||
    !/^m=application .*webrtc-datachannel/m.test(sdp)
  )
    throw Error();
  return { type, sdp };
}
async function connectRoom(host, code, online) {
  if (room || state.privateMode) return;
  let r;
  try {
    const pc = new RTCPeerConnection({
      iceServers: online ? [{ urls: "stun:stun.l.google.com:19302" }] : [],
    });
    r = room = { host, pc, status: "Готовим код…" };
    r.deadline = setTimeout(() => {
      if (room === r) {
        endRoom();
        notify("Время подключения истекло");
      }
    }, 180000);
    pc.onconnectionstatechange = () => {
      if (room === r && ["failed", "closed"].includes(pc.connectionState)) {
        endRoom();
        notify("Нет прямого соединения");
      }
    };
    roomPanel();
    if (host) bindPeer(r, pc.createDataChannel("luneko"));
    else {
      pc.ondatachannel = (e) => bindPeer(r, e.channel);
      await pc.setRemoteDescription(parseCode(code, "offer"));
    }
    await pc.setLocalDescription(
      host ? await pc.createOffer() : await pc.createAnswer(),
    );
    if (pc.iceGatheringState !== "complete")
      await new Promise((resolve) => {
        const timeout = setTimeout(resolve, 5500);
        pc.onicegatheringstatechange = () => {
          if (pc.iceGatheringState === "complete") {
            clearTimeout(timeout);
            resolve();
          }
        };
      });
    if (room !== r) return;
    if (!pc.localDescription.sdp.includes("a=candidate:")) throw Error();
    r.code = "LN1." + btoa(pc.localDescription.sdp);
    r.status = host
      ? "1. Отправь приглашение другу"
      : "Отправь ответ ведущему и дождись подключения";
    roomPanel();
  } catch {
    if (r && room !== r) return;
    endRoom();
    if ($("peerStatus"))
      text($("peerStatus"), "Проверь код и доступность прямого соединения.");
  }
}
function roomPanel() {
  const box = dlg("Слушать вдвоём"),
    r = room;
  const line = elem(
    box,
    "p",
    r?.status ||
      "Ведущий переключает публичные треки SoundCloud и управляет паузой. Музыку каждый загружает у себя.",
  );
  line.id = "peerStatus";
  if (!r) {
    if (state.privateMode)
      return text(line, "Сначала выключи режим невидимки.");
    if (jointStart) return startInfo(box, line);
    text(line, "Выбери общий старт или подключись к ведущему.");
    startTogether(box);
    if (!window.RTCPeerConnection) return;
    elem(box, "h3", "Прямое соединение");
    elem(
      box,
      "p",
      "Ведущий переключает треки и управляет паузой. Каждый загружает музыку из SoundCloud у себя.",
    );
    elem(
      box,
      "p",
      "Бета · Для двух устройств в одной сети. Обмен кодами раскрывает сетевые адреса. Доверяй код только другу. Подключитесь за 3 минуты.",
    );
    const row = elem(box, "label", "", "nkMatch");
    const online = elem(row, "input");
    online.type = "checkbox";
    elem(
      row,
      "span",
      "Через интернет · Google STUN увидит IP. Некоторые сети не поддерживают прямую связь.",
    );
    btn(
      box,
      "Стать ведущим",
      () => connectRoom(true, "", online.checked),
      "primary",
    );
    elem(box, "h3", "Или подключись к другу");
    const invite = elem(box, "textarea");
    invite.placeholder = "Код приглашения";
    invite.maxLength = 24000;
    btn(box, "Получить ответный код", () =>
      connectRoom(false, invite.value.trim(), online.checked),
    );
  } else {
    if (!r.connected && r.code && !r.accepted) {
      const out = elem(box, "textarea");
      out.readOnly = true;
      out.value = r.code;
      btn(box, "Скопировать код", async (e) => {
        out.select();
        try {
          await navigator.clipboard.writeText(r.code);
          text(e.target, "Скопировано");
        } catch {
          text(e.target, "Нажми Ctrl+C");
        }
      });
      if (r.host) {
        const answer = elem(box, "textarea");
        answer.placeholder = "2. Вставь ответный код друга";
        btn(
          box,
          "Подключить друга",
          async () => {
            try {
              await r.pc.setRemoteDescription(
                parseCode(answer.value.trim(), "answer"),
              );
              r.accepted = true;
              r.status = "Соединяемся…";
              clearTimeout(r.deadline);
              r.deadline = setTimeout(() => {
                if (room === r && !r.connected) {
                  endRoom();
                  text(
                    $("peerStatus"),
                    "Не получилось соединиться. Попробуйте общий старт.",
                  );
                }
              }, 18000);
              if (room === r) roomPanel();
            } catch {
              text(line, "Проверь ответный код друга");
            }
          },
          "primary",
        );
      }
    }
    if (r.connected)
      elem(
        box,
        "p",
        "Закрой окно, чтобы вернуться к музыке. Сеанс можно завершить в меню. Локальные файлы не передаются.",
      );
    btn(box, "Завершить сеанс", endRoom);
  }
}

let jointStart;
function cancelStart() {
  clearTimeout(jointStart?.timer);
  jointStart = null;
  $("guest").classList.remove("scheduled");
}
function planStart(code) {
  const m = /^LN-T:(\d{13}):(\/[\w-]{1,140}\/[\w-]{1,220})$/.exec(code);
  if (
    !m ||
    state.privateMode ||
    room ||
    +m[1] <= Date.now() ||
    +m[1] > Date.now() + 300000
  )
    throw Error();
  const url = "https://soundcloud.com" + m[2];
  const track = knownTrack({
    id: "link:" + m[2],
    title: m[2].split("/")[2].replaceAll("-", " "),
    artist: m[2].split("/")[1],
    url,
    duration: 0,
  });
  if (track.file || track.url !== url) throw Error();
  leaveWave();
  upNext = null;
  playingLikes = false;
  playingSet = { temp: true, songs: [track] };
  select(track, false);
  pendingResume = 0;
  pos = 0;
  const at = +m[1];
  jointStart = {
    code,
    at,
    timer: setTimeout(() => {
      cancelStart();
      if (current !== track || state.privateMode || playing) return;
      if ($("peerStatus")) text($("peerStatus"), "Время старта наступило");
      if ($("startInfo")) $("startInfo").remove();
      if (ready) seek(0);
      play();
    }, at - Date.now()),
  };
  $("guest").classList.add("scheduled");
  roomPanel();
}
function startTogether(box) {
  elem(box, "h3", "Одновременный старт");
  elem(
    box,
    "p",
    "Один публичный трек с начала. Поделись кодом за минуту. Часы на обоих устройствах должны совпадать. После старта каждый управляет музыкой сам.",
  );
  const field = elem(box, "textarea");
  field.placeholder = "Код старта друга";
  const status = elem(box, "p");
  btn(
    box,
    "Старт через минуту",
    () => {
      const path = roomState().path;
      if (!path) return text(status, "Выбери публичный трек SoundCloud.");
      planStart("LN-T:" + (Date.now() + 60000) + ":" + path);
    },
    "primary",
  );
  btn(box, "Ввести код", () => {
    try {
      planStart(field.value.trim());
    } catch {
      text(status, "Код неверный или время старта уже прошло.");
    }
  });
}
function startInfo(box, line) {
  const info = elem(box, "div");
  info.id = "startInfo";
  text(
    line,
    "Начало в " +
      new Date(jointStart.at).toLocaleTimeString("ru-RU") +
      " · " +
      current.title,
  );
  elem(
    info,
    "p",
    "Отправь код другу. Можно закрыть окно. Смена трека или ручной запуск отменят таймер.",
  );
  const field = elem(info, "textarea");
  field.value = jointStart.code;
  field.readOnly = true;
  btn(
    info,
    "Скопировать код",
    async (e) => {
      field.select();
      try {
        await navigator.clipboard.writeText(field.value);
        text(e.target, "Скопировано");
      } catch {
        text(e.target, "Нажми Ctrl+C");
      }
    },
    "primary",
  );
  btn(info, "Отменить старт", () => {
    cancelStart();
    roomPanel();
  });
}

