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
  cachePending = new Map();
const themeCoat = "Цвет интерфейса";
const levelMinutes = [0,15,60,180,600];
const clothing = {
  wear: [["Нет", 0], ["Свитер", 10], ["Пиджак", 45], ["Комбинезон", 120], ["Пижама", 240]],
  neck: [["Нет", 0], ["Бант", 5], ["Бубенчик", 15], ["Шарф", 30], ["Бандана", 60],
    ["Матроска", 90], ["Худи", 150], ["Жабо", 180]],
};
const rewards = Object.values(clothing).flat().filter(([, m]) => m > 0).sort((a,b) => a[1]-b[1]);
function clothingTime(minutes) {
  const hours = Math.floor(minutes / 60), rest = minutes % 60;
  return [hours && hours+" ч", rest && rest+" мин"].filter(Boolean).join(" ") || "0 мин";
}
function updateClothing(minutes, previous = minutes) {
  const unlocked = rewards.find(([, m]) => m > previous && m <= minutes);
  if (unlocked) {
    persistStats();
    if (!state.gaming) notify("Новая вещь для Луми · " + unlocked[0]);
  }
  const status = $("clothingStatus");
  if (!status || !$("libraryDialog").open) return;
  updateRareCoats($("dlgBody"));
  refreshLookCards();
  const pet = petInfo();
  const bar = $("closetProgress");
  $("closetLevel").textContent = pet.description;
  bar.setAttribute("aria-label",pet.description);
  const start = levelMinutes[pet.level-1], end = levelMinutes[pet.level];
  bar.value = end ? (stats.total/60000-start)/(end-start) : 1;
  for(const button of $("dlgBody").querySelectorAll("[data-outfit-level]")) {
    if(Number(button.dataset.outfitLevel) <= pet.level && button.disabled) {
      button.disabled=false;
      button.textContent=button.dataset.outfitName;
    }
  }
  const next = rewards.find(([, m]) => m > minutes);
  status.textContent = next
    ? "До награды «" + next[0] + "» осталось " + clothingTime(next[1]-minutes)
    : "Вся одежда открыта";
  for (const b of $("dlgBody").querySelectorAll("[data-unlock-minute]")) {
    const remaining = Number(b.dataset.unlockMinute) - minutes;
    b.disabled = remaining > 0;
    b.querySelector("small").textContent = remaining > 0 ? clothingTime(remaining) : "";
    b.title = remaining > 0 ? "Слушай ещё " + clothingTime(remaining) : "";
  }
}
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
  header.innerHTML='<svg viewBox="0 0 40 40" aria-hidden="true"><path class="face" fill="currentColor" d="M5 22Q5 18 7 15L7 6Q7 4 9 5L16 10Q20 9 24 10L31 5Q33 4 33 6L33 15Q35 18 35 22C35 30 29 34 20 34S5 30 5 22"/><path fill="#685585" d="M10 10l4 3-4 2zm20 0-4 3 4 2z"/><g class="openEyes"><ellipse cx="14" cy="21" rx="1.9" ry="3"/><ellipse cx="26" cy="21" rx="1.9" ry="3"/></g><path class="closedEyes" d="M17 25q1.5 3 3 0q1.5 3 3 0" fill="none" stroke-width="1.6" stroke-linecap="round"/></svg>Одежда и детали';
  const svg=header.querySelector("svg"), model=state.lumiDetails??={};
  svg.style.color=petStyle().fur;
  dressLumi(svg,model);
  for(const [key,name,labels] of [
    ["eyes","Глаза",["Тёмные","Бирюза","Янтарь"]],
    ["mark","Узор",["Нет","Полоски","Молния"]],
    ["wear","Одежда во вкладке Луми",clothing.wear.map(([name])=>name)],
    ["neck","На шее",clothing.neck.map(([name])=>name)],
    ["pin","Заколка",["Нет","Цветок","Звезда","Сердце"]]
  ]){
    if(key==="wear")elem(details,"div","","clothingStatus").id="clothingStatus";
    const row=elem(details,"div","","detailLine");
    row.dataset.detail=key;
    elem(row,"span",name);
    labels.forEach((title,i)=>{
      const b=btn(row,title,()=>{
        model[key]=i;
        for(const option of row.querySelectorAll("button")) option.setAttribute("aria-pressed",option===b);
        dressLumi(svg,model);refreshLookCards();syncMini();save()
      });
      if (clothing[key] && i) {
        b.dataset.unlockMinute=clothing[key][i][1];
        elem(b,"small","");
      }
      b.setAttribute("aria-pressed",(model[key]??0)===i);
    });
  }
}
function selectClosetOption(box, button, group) {
  // Keep the dialog, focus and expanded details intact while changing the look.
  for (const option of box.querySelectorAll(group))
    option.setAttribute("aria-pressed", option === button);
  box.querySelector(".petDetails summary svg").style.color = petStyle().fur;
  refreshLookCards();
  syncMini();
  save();
}
function closet() {
  closeSettings();
  const box = dlg("Гардероб Луми"),
    pet = petInfo();
  elem(box, "h3", pet.description).id="closetLevel";
  const progress = elem(box, "progress");
  progress.id="closetProgress";
  progress.max = 1;
  mountLookbook(box);
  elem(
    box,
    "p",
    "Нажми на Луми, чтобы погладить. На вкладке «Луми» можно поймать рыбок и искупать котёнка.",
  );
  if (!state.appearance.pet || state.appearance.place === "hide")
    btn(
      box,
      "Показать Луми на островке",
      (event) => {
        styleChange("pet", true);
        if (state.appearance.place === "hide") toggleIsland();
        event.currentTarget.remove();
      },
      "primary",
    );
  elem(box, "h3", "Окрас");
  for (const [k, c] of Object.entries({ [themeCoat]: themeFur(), ...coats })) {
    const b = btn(box, k, () => {
      delete state.rare;
      state.coat = k;
      selectClosetOption(box, b, "[data-coat]");
    });
    b.dataset.coat = k;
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
      label + (locked ? " · " + levelMinutes[level - 1] + " мин" : ""),
      () => {
        state.outfit = i;
        selectClosetOption(box, b, "[data-outfit-level]");
      },
    );
    b.dataset.outfitLevel=level;
    b.dataset.outfitName=label;
    b.disabled = locked;
    b.setAttribute("aria-pressed", petStyle().look === i);
  });
  elem(
    box,
    "p",
    "Открывай новые вещи за время прослушивания. В невидимке прогресс приостановлен.",
  );
  updateClothing(Math.floor(stats.total/60000));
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
function cinemaInit() {
  const pane = elem(document.body, "div", "", "theatre");

  const spec = elem(pane, "div");
  spec.id = "spectrum";
  for (let i = 0; i < 44; i++) elem(spec, "i");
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
function systemResult(type, on, ok, failed = 0) {
  const keys = type === "keys";
  const el = $(keys ? "globalKeys" : "autoBoot");
  if (keys) {
    state.globalKeys = on;
    keyConflicts = on && !ok ? (failed || 31) : 0;
    const hint = $("keyConflicts");
    hint.hidden = !keyConflicts;
    if (keyConflicts) {
      const unavailable = keyLabels.filter((_, i) => keyConflicts & (1 << i));
      hint.textContent = "Недоступны команды «" + unavailable.join("», «") + "». Измени сочетания или сохрани их ещё раз.";
      notify("Не все клавиши доступны · Настройки → Ещё");
    }
    save();
  } else if (!ok) notify("Не удалось изменить автозапуск");
  el.checked = on && (keys || ok);
  el.disabled = false;
}
function whatsNew() {
  const b = dlg("Что нового · Luneko 2.1.3");
  for (const [name, desc] of [
    ["Мои образы", "Открой «Луми → Гардероб → Мои образы». Сохрани до десяти комплектов и переключай их одним нажатием."],
    ["День и ночь", "Сохрани два образа и включи «Менять по времени». Луми переоденется в 08:00 и 22:00 по времени компьютера."],
    ["Новая одежда", "Слушай музыку, чтобы открыть 11 вещей. Бант появится через 5 минут, пижама через 4 часа. Уже накопленное время учитывается."],
    ["Моя волна", "Исправили подбор после пропуска и переход из волны в лайки. При неудачном запуске новой волны очередь сохраняется."],
    ["Островок", "Попробуй «Сияние» или настрой прозрачность темы «Стекло»."],
    ["Лайки SoundCloud", "Исправили загрузку больших коллекций и перенос при обрыве связи."],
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
  state.privateMode = on;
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
  // Older builds allowed all clothing regardless of listening time.
  for (const [key, items] of Object.entries(clothing)) {
    const index = state.lumiDetails?.[key];
    if (index && (!items[index] || stats.total < items[index][1] * 60000))
      state.lumiDetails[key] = 0;
  }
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
  state.globalKeys ??= true;
  const keys = toggleOption(
    "globalKeys",
    "Глобальные клавиши",
    !!state.globalKeys,
    (v) => {
      keys.disabled = true;
      applyKeys(v);
    },
  );
  const hint = elem(group,"small");
  hint.id = "keyConflicts";
  hint.hidden = true;
  keys.parentElement.after(hint);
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
  if (!window.islandLaunch && localStorage.getItem("luma_seen") !== "2.1.3") {
    localStorage.setItem("luma_seen", "2.1.3");
    if (
      state.lastTab && (stats.plays || state.mixes.length || hearts().length)
    )
      setTimeout(() => {
        if (!$("libraryDialog").open && $("settings").hidden) whatsNew();
      }, 1550);
  }
}

