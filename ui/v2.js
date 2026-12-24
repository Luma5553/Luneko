"use strict";
const outfits = [
  ["Без аксессуаров", 1],
  ["Очки", 1],
  ["Берет", 2],
  ["Наушники", 3],
  ["Звёздные очки", 4],
  ["Корона", 5],
];
const coats = {
  Сирень: "#dbc7ff",
  Персик: "#ffc699",
  Снег: "#fff8f1",
  Мята: "#9ae5d1",
  Дым: "#aaa9cc",
};
let visualTime = 0,
  lyrics = [],
  lyricKey = "",
  lyricIndex = -2,
  cachePending = new Map();
const themeCoat = "Цвет интерфейса";
function chosenCoat() {
  return Object.hasOwn(coats, state.coat) ? state.coat : themeCoat;
}
function themeFur() {
  const hex = state.appearance?.color || defaults.color;
  // Match the glass accent and keep the eyes readable on dark themes.
  const rgb = hex
    .slice(1)
    .match(/../g)
    .map((x) => parseInt(x, 16));
  const light = (rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114) / 255;
  const white = Math.max(0.16, (0.57 - light) / Math.max(0.01, 1 - light));
  return (
    "#" +
    rgb
      .map((x) =>
        Math.round(x + (255 - x) * white)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}
function petStyle() {
  const mood = inferMood(current || {}),
    rate = state.rate || 1;
  const feeling = rate >= 1.2 ? "energy" : rate < 0.85 ? "calm" : mood;
  const level = petInfo().level;
  return {
    fur: rareColor() || coats[chosenCoat()] || themeFur(),
    details: state.lumiDetails || {},
    look:
      outfits[state.outfit]?.[1] <= level ? state.outfit : level >= 3 ? 3 : 0,
    feeling,
    pace:
      (feeling === "energy"
        ? 0.39
        : feeling === "sad"
          ? 0.97
          : feeling === "calm"
            ? 1.1
            : 0.7) / rate,
  };
}
function detailPicker(box){
  const details=elem(box,"details","","petDetails");
  const header=elem(details,"summary");
  header.innerHTML='<svg viewBox="0 0 40 40" aria-hidden="true"><path class="face" fill="currentColor" d="M5 22Q5 18 7 15L7 6Q7 4 9 5L16 10Q20 9 24 10L31 5Q33 4 33 6L33 15Q35 18 35 22C35 30 29 34 20 34S5 30 5 22"/><path fill="#685585" d="M10 10l4 3-4 2zm20 0-4 3 4 2z"/><g class="openEyes"><ellipse cx="14" cy="21" rx="1.9" ry="3"/><ellipse cx="26" cy="21" rx="1.9" ry="3"/></g><path class="closedEyes" d="M17 25q1.5 3 3 0q1.5 3 3 0" fill="none" stroke-width="1.6" stroke-linecap="round"/></svg>Детали образа';
  const svg=header.querySelector("svg"), model=state.lumiDetails??={};
  svg.style.color=petStyle().fur;
  dressLumi(svg,model);
  for(const [key,name,labels] of [
    ["eyes","Глаза",["Тёмные","Бирюза","Янтарь"]],
    ["mark","Узор",["Нет","Полоски","Луна"]],
    ["neck","На шее",["Нет","Бант","Бубенчик"]]
  ]){
    const row=elem(details,"div","","detailLine");
    elem(row,"span",name);
    labels.forEach((title,i)=>{
      const b=btn(row,title,()=>{
        model[key]=i;
        for(const option of row.querySelectorAll("button")) option.setAttribute("aria-pressed",option===b);
        dressLumi(svg,model);syncMini();save()
      });
      b.setAttribute("aria-pressed",(model[key]??0)===i);
    });
  }
}
function closet() {
  closeSettings();
  const box = dlg("Гардероб Луми"),
    pet = petInfo();
  elem(box, "h3", pet.description);
  const progress = elem(box, "progress");
  progress.setAttribute("aria-label",pet.description);
  progress.max = 1;
  const gates = [0, 15, 60, 180, 600];
  progress.value =
    pet.level === 5
      ? 1
      : (stats.total / 60000 - gates[pet.level - 1]) /
        (gates[pet.level] - gates[pet.level - 1]);
  elem(
    box,
    "p",
    "Нажми на Луми, чтобы погладить. Потяни за ушко или нажми правой кнопкой, чтобы угостить рыбкой.",
  );
  if (!state.appearance.pet || state.appearance.place === "hide")
    btn(
      box,
      "Показать Луми на островке",
      () => {
        styleChange("pet", true);
        if (state.appearance.place === "hide") toggleIsland();
        closet();
      },
      "primary",
    );
  elem(box, "h3", "Окрас");
  for (const [k, c] of Object.entries({ [themeCoat]: themeFur(), ...coats })) {
    const b = btn(box, k, () => {
      delete state.rare;state.coat = k;
      syncMini();
      save();
      closet();
    });
    b.style.borderBottom = "3px solid " + c;
    b.setAttribute("aria-pressed", !rareColor() && chosenCoat() === k);
  }
  detailPicker(box);
  rareCloset(box);
  elem(box, "h3", "Аксессуар");
  outfits.forEach(([label, level], i) => {
    const locked = level > pet.level;
    const b = btn(
      box,
      label + (locked ? " · " + gates[level - 1] + " мин" : ""),
      () => {
        state.outfit = i;
        syncMini();
        save();
        closet();
      },
    );
    b.disabled = locked;
    b.setAttribute("aria-pressed", petStyle().look === i);
  });
  elem(
    box,
    "p",
    "Открывай новые вещи за время прослушивания. В невидимке прогресс приостановлен.",
  );
}
function dna() {
  const box = dlg("Luneko DNA"),
    events = stats.events,
    n = events.length;
  elem(
    box,
    "p",
    "Профиль по последним " + n + " запускам из локальной истории.",
  );
  if (!n) {
    elem(
      box,
      "h3",
      "Включи музыку с выключенной невидимкой, чтобы собрать профиль.",
    );
    return;
  }
  const counts = new Map(),
    artists = new Map(),
    moods = new Map(),
    hours = [0, 0, 0, 0];
  const add = (m, key) => m.set(key, (m.get(key) || 0) + 1);
  for (const { track: t, time } of events) {
    add(counts, waveKey(t));
    add(artists, t.artist || "Без исполнителя");
    add(
      moods,
      t.genre ||
        {
          energy: "Энергичное",
          calm: "Спокойное",
          sad: "Грустное",
          any: "Без жанра",
        }[inferMood(t)],
    );
    hours[Math.floor(new Date(time).getHours() / 6)]++;
  }
  const top = (m) => [...m].sort((a, b) => b[1] - a[1]);
  const percent = (x) => Math.round((x / n) * 100) + "%";
  elem(
    box,
    "h3",
    ["Ночной", "Утренний", "Дневной", "Вечерний"][
      hours.indexOf(Math.max(...hours))
    ] +
      " " +
      (counts.size / n > 0.65 ? "исследователь" : "коллекционер"),
  );
  elem(
    box,
    "p",
    artists.size +
      " исполнителей · " +
      counts.size +
      " разных треков · " +
      percent(n - counts.size) +
      " повторных запусков",
  );
  for (const [name, map] of [
    ["Жанры и настроение", moods],
    ["Чаще в наушниках", artists],
  ]) {
    elem(box, "h3", name);
    for (const [label, x] of top(map).slice(0, 4)) {
      const row = elem(box, "div", "", "dnaLine");
      elem(row, "span", label);
      elem(row, "b", percent(x));
      row.style.setProperty("--score", percent(x));
    }
  }
  elem(
    box,
    "p",
    "Если жанр не указан, настроение оценивается по названию и исполнителю.",
  );
  btn(
    box,
    "Включить волну",
    () => {
      dismiss();
      startWave();
    },
    "primary",
  );
}
function syncStudio() {
  const visual = !state.gaming &&
    document.body.classList.contains("cinema") &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fx={...state.fx,normalize:!!state.levelAuto};
  window.lumaFX?.set(fx, visual);
  if (audio) window.lumaFX?.connect(audio);
  for (const f of document.querySelectorAll("#frame iframe"))
    f.contentWindow?.postMessage(
      { kind: "luma-studio", value: fx, visual },
      "https://w.soundcloud.com",
    );
}
function flatFX() {
  return { eq: [0, 0, 0, 0, 0], bass: 0, orbit: 0, room: 0, speed: 12 };
}
function studio() {
  closeSettings();
  const box = dlg("Студия звука");
  const set = (v) => {
    state.fx = structuredClone(v);
    syncStudio();
    save();
    studio();
  };
  for (const [label, vals] of Object.entries({
    Сброс: {},
    Бас: { bass: 5, eq: [1, 1, -1, 0, 1] },
    Вокал: { eq: [-2, -1, 3, 2, 1], room: 8 },
    Космос: { room: 38, orbit: 72, speed: 6 },
  }))
    btn(box, label, () => set({ ...flatFX(), ...vals }));
  const fx = state.fx;
  function slider(label, obj, key, min, max, unit) {
    const row = elem(box, "label", "", "fxLine");
    elem(row, "span", label);
    const r = elem(row, "input");
    r.type = "range";
    r.min = min;
    r.max = max;
    r.value = obj[key];
    r.setAttribute("aria-label", label);
    const val = elem(row, "output", obj[key] + unit);
    r.oninput = () => {
      obj[key] = +r.value;
      val.textContent = r.value + unit;
      syncStudio();
    };
    r.onchange = save;
  }
  elem(box, "h3", "Эквалайзер");
  ["80 Гц", "250 Гц", "1 кГц", "4 кГц", "12 кГц"].forEach((label, i) =>
    slider(label, fx.eq, i, -9, 9, " дБ"),
  );
  slider("Bass Boost", fx, "bass", 0, 9, " дБ");
  slider("Reverb", fx, "room", 0, 80, "%");
  slider("8D · глубина", fx, "orbit", 0, 100, "%");
  slider("Обороты/мин", fx, "speed", 2, 30, "");
  elem(
    box,
    "p",
    "8D лучше слушать в наушниках. Эффекты работают с локальными файлами и совместимыми потоками SoundCloud.",
  );
  elem(box, "h3", "Мои пресеты");
  const field = elem(box, "input");
  field.placeholder = "Название пресета";
  field.maxLength = 28;
  btn(
    box,
    "Сохранить",
    () => {
      const name = field.value.trim();
      if (!name) return field.focus();
      state.presets = [
        [name, structuredClone(fx)],
        ...state.presets.filter((x) => x[0] !== name),
      ].slice(0, 20);
      save();
      studio();
    },
    "primary",
  );
  for (const [name, p] of state.presets) {
    const line = elem(box, "div");
    btn(line, name, () => set(p));
    btn(line, "Удалить", () => {
      state.presets = state.presets.filter((x) => x[0] !== name);
      save();
      studio();
    });
  }
}
function drawSpectrum(values) {
  if(state.gaming || document.hidden) return;
  if (!$("spectrum") || !Array.isArray(values) || values.length !== 44) return;
  if (!values.every((v) => Number.isFinite(v) && v >= 0 && v <= 255)) return;
  if (values.some(Boolean)) visualTime = performance.now();
  [...$("spectrum").children].forEach(
    (b, i) => (b.style.transform = "scaleY(" + (0.05 + values[i] / 270) + ")"),
  );
}
function parseLyrics(raw) {
  const rows = [];
  for (const line of raw.split(/\r?\n/)) {
    const words = line.replace(/\[\d+:\d+(?:[.:]\d+)?\]/g, "").trim();
    for (const [, m, s, f] of line.matchAll(/\[(\d+):(\d+)(?:[.:](\d+))?\]/g))
      rows.push({
        ms: (+m * 60 + +s + Number("0." + (f || "0"))) * 1000,
        words,
      });
  }
  return rows.sort((a, b) => a.ms - b.ms);
}
function updateLyrics() {
  if (!document.body.classList.contains("cinema")) return;
  const key = current ? "luma-lrc:" + waveKey(current) : "";
  if (lyricKey !== key) {
    cancelText();lyricKey = key;
    lyrics = parseLyrics(localStorage.getItem(key) || "");
    lyricIndex = -2;
    if(!lyrics.length && current)findText(current,key);
  }
  const i = lyrics.findLastIndex((r) => r.ms <= pos);
  if (i === lyricIndex) return;
  lyricIndex = i;
  $("verse").textContent = lyrics[i]?.words || "";
  $("importLrc").textContent = lyrics.length ? "Заменить LRC" : textRequest ? "Ищем текст…" : "＋ Текст .lrc";
}
function cinemaInit() {
  const pane = elem(document.body, "div", "", "theatre");
  elem(pane, "div").id = "verse";
  const spec = elem(pane, "div");
  spec.id = "spectrum";
  for (let i = 0; i < 44; i++) elem(spec, "i");
  const file = elem(pane, "input");
  file.type = "file";
  file.accept = ".lrc";
  file.hidden = true;
  btn(pane, "＋ Текст .lrc", () => file.click()).id = "importLrc";
  file.onchange = async () => {
    const f = file.files[0],
      key = lyricKey;
    file.value = "";
    if (!f || !key) return;
    try {
      if (f.size > 150000) throw Error();
      const raw = await f.text();
      if (!parseLyrics(raw).length) throw Error();
      localStorage.setItem(key, raw);
      lyricKey = "";
      updateLyrics();
    } catch {
      notify("Нужен LRC с временными метками до 150 КБ и свободное место");
    }
  };
  addEventListener("message", (e) => {
    if (
      e.origin === "https://w.soundcloud.com" &&
      e.source === $("frame").querySelector("iframe")?.contentWindow &&
      e.data?.kind === "luma-spectrum"
    )
      drawSpectrum(e.data.values);
  });
  setInterval(() => {
    if (
      playing && !state.gaming && !document.hidden &&
      document.body.classList.contains("cinema") &&
      performance.now() - visualTime > 500 &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      drawSpectrum(
        Array.from({ length: 44 }, (_, i) =>
          Math.round(
            42 +
              36 *
                Math.sin(i * 0.65 + pos / 290) *
                Math.cos(i * 0.21 + pos / 400),
          ),
        ),
      );
  }, 160);
}
const coverCacheObserver = new IntersectionObserver(
  (entries) => {
    for (const entry of entries)
      if (entry.isIntersecting) {
        const img = entry.target;
        coverCacheObserver.unobserve(img);
        loadArt(img, img.dataset.art);
      }
  },
  { rootMargin: "160px" },
);
function cacheArt(img, url, now = false) {
  if (!/^https:\/\/[\w.-]+\.sndcdn\.com\//i.test(url) || !window.caches) {
    img.src = url;
    return;
  }
  img.dataset.art = url;
  if (now) loadArt(img, url);
  else coverCacheObserver.observe(img);
}
async function artBlob(url) {
  const store = await caches.open("luma-covers-2");
  let response = await store.match(url);
  if (!response) {
    response = await fetch(url, {
      credentials: "omit",
      signal: AbortSignal.timeout(6000),
    });
    if (
      !response.ok ||
      !/^image\/(jpeg|webp|png|avif)/i.test(
        response.headers.get("content-type"),
      )
    )
      throw Error();
    const blob = await response.blob();
    if (blob.size <= 1500000) {
      const keys = await store.keys();
      if (keys.length >= 160)
        await Promise.all(
          keys.slice(0, keys.length - 149).map((k) => store.delete(k)),
        );
      await store.put(url, new Response(blob));
    }
    return blob;
  }
  return response.blob();
}
async function loadArt(img, url) {
  try {
    if (!cachePending.has(url))
      cachePending.set(
        url,
        artBlob(url).finally(() => cachePending.delete(url)),
      );
    const blob = await cachePending.get(url);
    if (img.dataset.art !== url || !img.isConnected) return;
    const object = URL.createObjectURL(blob);
    const release = () => {
      img.removeEventListener("load", release);
      img.removeEventListener("error", release);
      URL.revokeObjectURL(object);
    };
    img.addEventListener("load", release);
    img.addEventListener("error", release);
    img.src = object;
  } catch {
    if (img.dataset.art === url) img.src = url;
  }
}
function systemResult(type, on, ok) {
  const el = $(type === "keys" ? "globalKeys" : "autoBoot");
  if (!ok)
    notify(
      type === "keys"
        ? "Сочетание занято другой программой"
        : "Не удалось изменить автозапуск",
    );
  if (type === "keys") {
    state.globalKeys = on && ok;
    save();
  }
  el.checked = ok ? on : false;
  el.disabled = false;
}
function whatsNew() {
  const b = dlg("Что нового · Luneko 2.1.1");
  for (const [name, desc] of [
    ["Луми", "Кормление, купание и подарки во вкладке Луми. Стиль Хамелеон подбирает цвет островка по обоям Windows."],
    ["Меню", "Слушайте вдвоём, сохраняйте песни на будущее и переносите подборки из Spotify и Яндекс Музыки."],
    ["В игре", "Меньше эффектов, четыре стиля островка и новые реакции Луми."],
    ["Luneko 2.1", "Новый знак, редкие окрасы Луми, конструктор островка и свои горячие клавиши."],
    ["Твоя музыка", "Перетащи MP3 в окно. Делись карточками и плейлистами, сохраняй резервные копии."],
    ["Моя волна", "Настраивай долю открытий и находи музыку по любимым жанрам."],
    [
      "Бесконечная волна",
      "После очереди можно продолжить слушать рекомендации. Пропуски влияют на следующий подбор.",
    ],
    [
      "Студия звука",
      "Пять полос эквалайзера, бас, реверберация, 8D и собственные пресеты.",
    ],
    [
      "Кинотеатр · F11",
      "Живой фон, визуализатор и синхронные тексты из файлов LRC.",
    ],
    [
      "Луми",
      "Выбери «Цвет интерфейса», чтобы Луми менял окрас вместе с темой. Аксессуары открываются за время прослушивания.",
    ],
    [
      "Luneko DNA и невидимка",
      "Discord подключается автоматически. Невидимка скрывает активность и приостанавливает историю.",
    ],
    [
      "Windows",
      "Глобальные клавиши, запуск в виде островка и локальный кэш обложек.",
    ],
  ]) {
    elem(b, "h3", name);
    elem(b, "p", desc);
  }
  btn(b, "К музыке", dismiss, "primary");
}
function setPrivate(on) {
  if (on) {
    bookmark(true);
    clearMomentSeek();
  }
  if(on){cancelStart();endRoom()}
  state.privateMode = on;cancelText();lyricKey="";updateLyrics();
  if (listen) {
    listen.logged = on;
    listen.recorded = on;
    listen.ms = 0;
    listen.position = pos;
  }
  if (!on && playing) logStart();
  if (!on && "mediaSession" in navigator && current)
    navigator.mediaSession.metadata = new MediaMetadata({
      title: current.title,
      artist: current.artist,
    });
  $("guest").classList.toggle("incognito", on);
  $("guest").querySelector("span").textContent = on ? "Инкогнито" : "Гость";
  $("guest").title = on
    ? "Невидимка · история и Discord приостановлены"
    : "Гость · Статистика и интеграции";
  if ("mediaSession" in navigator && on) navigator.mediaSession.metadata = null;
  syncPresence(true);
  save();
  notify(
    on
      ? "Невидимка включена · история и Discord на паузе"
      : "Невидимка выключена",
  );
}
function initTwo() {
  state.fx ??= flatFX();
  state.presets ??= [];
  state.glass ??= true;
  state.infinite ??= true;
  const body = $("soundSettings"), group = $("systemPrefs");
  setupLuneko();
  const tabs=body.querySelectorAll(".prefsNav button");
  for(const tab of tabs) tab.onclick=()=>{
    for(const item of tabs){
      item.setAttribute("aria-pressed",item===tab);
      $(item.getAttribute("aria-controls")).hidden=item!==tab;
    }
    body.scrollTop=0;
  };
  for (const [target,label, symbol,action] of [
    ["prefsAudio","Студия звука","sliders",studio],
    ["prefsIsland","Настроить островок","sliders",islandStudio],
    ["prefsIsland","Гардероб Луми","heart",closet],
    ["systemPrefs","Назначить клавиши","edit",keysStudio],
    ["systemPrefs","Данные и обмен","folder",transfers],
  ]){
    const row=elem($(target),"button","","prefsLink");
    row.innerHTML=icon(symbol);
    elem(row,"span",label);
    row.onclick=()=>{
      closeSettings();
      action();
    };
  }
  function toggleOption(id, label, checked, action) {
    const destination={liquid:"prefsLook",continueWave:"prefsAudio",autoBoot:"prefsIsland"}[id];
    const row = elem(destination?$(destination):group, "div", "", "setting");
    if(id==="liquid") $("defaults").before(row);
    if(id!=="liquid") row.parentNode.querySelector(".prefsLink").before(row);
    const l = elem(row, "label", label);
    l.htmlFor = id;
    const c = elem(row, "input");
    c.type = "checkbox";
    c.id = id;
    c.checked = checked;
    c.onchange = () => {
      action(c.checked);
      save();
    };
    return c;
  }
  toggleOption("privateListen", "Невидимка", !!state.privateMode, setPrivate);
  $("privateListen").parentElement.after(elem(group, "small", "Без истории, статистики и статуса Discord"));
  toggleOption(
    "continueWave",
    "Волна после очереди",
    state.infinite,
    (v) => (state.infinite = v),
  );
  toggleOption("liquid", "Живое стекло", state.glass, (v) => {
    state.glass = v;
    document.body.classList.toggle("liquid", v);
  });
  const startup = toggleOption(
    "autoBoot",
    "При входе в Windows · островок",
    false,
    (v) => {
      startup.disabled = true;
      window.ipc?.postMessage("startup:" + (v ? "on" : "off"));
    },
  );
  const keys = toggleOption(
    "globalKeys",
    "Глобальные клавиши",
    !!state.globalKeys,
    (v) => {
      keys.disabled = true;
      applyKeys(v);
    },
  );
  window.ipc?.postMessage("system:status");
  if (state.globalKeys) applyKeys(true);
  if (state.privateMode) setPrivate(true);
  document.body.classList.toggle("liquid", state.glass);
  const glow = elem(document.body, "div");
  glow.id = "sheen";
  let task = 0;
  document.addEventListener("pointermove", (e) => {
    if (
      state.gaming || !state.glass ||
      task ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    task = requestAnimationFrame(() => {
      glow.style.transform =
        "translate3d(" + e.clientX + "px," + e.clientY + "px,0)";
      task = 0;
    });
  });
  cinemaInit();
  if (!window.islandLaunch && localStorage.getItem("luma_seen") !== "2.1.1") {
    localStorage.setItem("luma_seen", "2.1.1");
    if (
      state.lastTab && (stats.plays || state.mixes.length || hearts().length)
    )
      setTimeout(() => {
        if (!$("libraryDialog").open && $("settings").hidden) whatsNew();
      }, 1550);
  }
}

