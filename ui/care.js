"use strict";
let wallTone = "",
  lastWallpaper = 0,
  gameActive = false,
  nextGiftAt = 0,
  careEffect;
const dashboard = {
  files: "Кнопка открытия файлов",
  waveToggle: "Моя волна",
  historyTab: "История",
  favTab: "Лайки",
  mineTab: "Плейлисты",
  lumiTab: "Луми",
  likesTab: "Профиль SoundCloud",
  moments: "Моменты и закладки",
  daycore: "Кнопка скорости",
  shuffle: "Перемешивание и повтор",
};
function applyHome() {
  for (const key of Object.keys(dashboard)) {
    const off = state.home[key] === false;
    for (const id of key === "moments"
      ? [key, "markMoment"]
      : key === "shuffle"
        ? [key, "repeat"]
        : [key])
      $(id).classList.toggle("homeOff", off);
  }
  const hiddenTab = document.querySelector(".tabs .selected.homeOff");
  if (hiddenTab) $("queueTab").click();
}
function option(parent, id, label, checked, change) {
  const row = elem(parent, "div", "", "setting");
  const name = elem(row, "label", label);
  name.htmlFor = id;
  const box = elem(row, "input");
  box.id = id;
  box.type = "checkbox";
  box.checked = checked;
  box.onchange = () => {
    change(box.checked);
    save();
  };
  return row;
}
function editHome() {
  closeSettings();
  const box = dlg("Главный экран");
  elem(
    box,
    "p",
    "Оставь только нужные кнопки. Скрытые разделы сохранят все данные.",
  );
  for (const [key, name] of Object.entries(dashboard))
    option(box, "home-" + key, name, state.home[key] !== false, (on) => {
      state.home[key] = on;
      applyHome();
    });
  btn(box, "Вернуть все", () => {
    state.home = {};
    applyHome();
    save();
    editHome();
  });
  btn(box, "Готово", dismiss, "primary");
}
function paletteTick(force = false) {
  if (state.islandDesign.skin !== "chameleon") return;
  if (force || Date.now() - lastWallpaper >= 120000) {
    lastWallpaper = Date.now();
    window.ipc?.postMessage("desktop:color");
  }
}
window.desktopTone = (hex) => {
  if (!/^#[\da-f]{6}$/i.test(hex)) return;
  wallTone = hex;
  document.body.style.setProperty("--wallTone", hex);
  syncMini();
};
function applyGaming() {
  performanceMode(!!state.manualGaming || !!(state.autoGaming && gameActive), true);
  if ($("autoInfo"))
    text(
      $("autoInfo"),
      gameActive && state.autoGaming
        ? "Windows обнаружила полноэкранное приложение."
        : "Срабатывает в играх и других полноэкранных приложениях. Для оконных игр включи вручную.",
    );
}
window.gameState = (active) => {
  if (!state.autoGaming || gameActive === active) return;
  gameActive = active;
  applyGaming();
};
function gameTick() {
  if (state.autoGaming) window.ipc?.postMessage("desktop:game");
}
function initCare() {
  state.home ??= {};
  state.manualGaming ??= !!state.gaming;
  state.softResume ??= true;
  state.petCare ??= {
    fed: Date.now() - 7200000,
    washed: Date.now() - 14400000,
    gifts: 0,
  };
  scheduleGift();
  $("lumiTab").onclick = () => openShelf("lumi");
  $("feedPet").onclick = () => lookAfter("fed");
  $("washPet").onclick = () => lookAfter("washed");
  $("patPet").onclick = () => lookAfter("pat");
  $("dressPet").onclick = closet;
  $("giftPet").onclick = claimGift;
  const items = $("prefsLook");
  const edit = btn(items, "Настроить главный экран", editHome);
  items.prepend(edit);
  option(
    $("prefsAudio"),
    "levelAuto",
    "Выравнивать громкость",
    !!state.levelAuto,
    (v) => {
      state.levelAuto = v;
      syncStudio();
    },
  );
  elem(
    $("prefsAudio"),
    "small",
    "Смягчает громкие фрагменты локальных и совместимых потоков.",
  );
  option(
    $("prefsAudio"),
    "softResume",
    "Плавный старт после паузы",
    state.softResume,
    (v) => {
      state.softResume = v;
      if (!v) clearResume(true);
    },
  );
  option(
    $("prefsAudio"),
    "textAuto",
    "Искать текст онлайн в кинотеатре",
    !!state.textAuto,
    (v) => {
      state.textAuto = v;
      lyricKey = "";
      updateLyrics();
    },
  );
  elem(
    $("prefsAudio"),
    "small",
    "Сначала ищем .lrc рядом с файлом. Онлайн-поиск передаёт название и исполнителя в LRCLIB. В режиме невидимки он выключен.",
  );
  const settings = $("prefsMore");
  const game = option(
    settings,
    "autoGaming",
    "Автоигровой режим",
    !!state.autoGaming,
    (v) => {
      state.autoGaming = v;
      gameActive = false;
      applyGaming();
      gameTick();
    },
  );
  const info = elem(settings, "small");
  info.id = "autoInfo";
  settings.prepend(game, info);
  applyHome();
  applyGaming();
  gameTick();
  paletteTick();
  setInterval(gameTick, 3000);
  setInterval(() => paletteTick(), 60000);
  const votes = elem(document.querySelector(".waveTools"), "div", "", "votes");
  $("waveYes").append("Нравится");
  votes.append($("waveYes"), $("waveHide"));
  $("waveYes").onclick = () => {
    if (!current || !radio) return;
    if (!current.liked) favorite(current);
    else notify("Уже в лайках");
    if (!state.privateMode) logTaste(2);
    list();
  };
}
function scheduleGift() {
  nextGiftAt = (stats.total || 0) + (8 + Math.random() * 18) * 60000;
}
function maybeGift() {
  if (!nextGiftAt || stats.total < nextGiftAt || state.petCare.pending) return;
  state.petCare.pending = [
    "Лунный камешек",
    "Звёздная рыбка",
    "Сиреневый клубок",
    "Сонное облачко",
  ][Math.floor(Math.random() * 4)];
  save();
  refreshPet();
  if (!state.gaming) notify("Луми принёс подарок · Открой вкладку Луми");
}
function claimGift() {
  const c = state.petCare;
  if (!c.pending) return;
  c.collection ??= {};
  c.collection[c.pending] = (c.collection[c.pending] || 0) + 1;
  c.gifts++;
  c.last = c.pending;
  c.pending = null;
  scheduleGift();
  save();
  refreshPet();
  petMessage("В коллекции · " + c.last, "pat");
}
function careLevel(key) {
  const hrs = key === "fed" ? 10 : 24;
  return Math.max(
    0,
    Math.min(
      100,
      Math.ceil(100 - (Date.now() - state.petCare[key]) / 36000 / hrs),
    ),
  );
}
function refreshPet() {
  const c = state.petCare;
  $("lumiTab").classList.toggle("found", !!c.pending);
  if (shelf !== "lumi") return;
  const model = petStyle(),
    svg = $("careFace");
  svg.style.color = model.fur;
  $("patPet").style.color = model.fur;
  svg.dataset.look = model.look;
  dressLumi(svg, model.details);
  $("petRoom").classList.toggle("loud", playing && state.volume >= 80);
  text($("careLevel"), "Уровень " + petInfo().level);
  for (const key of ["fed", "washed"]) {
    const value = careLevel(key);
    $(key).value = value;
    text($(key + "Pct"), value + "%");
  }
  $("giftPet").hidden = !c.pending;
  text($("giftPet"), "Забрать · " + (c.pending || ""));
  text(
    $("giftLine"),
    c.gifts
      ? "Мои подарки · " + c.gifts
      : "Иногда Луми приносит подарки, пока играет музыка.",
  );
  $("giftLine").disabled = !c.gifts;
  $("giftLine").onclick = () => {
    const box = dlg("Подарки Луми");
    for (const [name, count] of Object.entries(c.collection || {}))
      elem(box, "p", name + " × " + count);
    btn(box, "К Луми", dismiss);
  };
  if (!careEffect) petGreeting();
}
function petGreeting() {
  text(
    $("careSay"),
    playing && state.volume >= 80
      ? "Громковато, прячу ушки…"
      : careLevel("fed") < 35
        ? "Можно рыбку?"
        : careLevel("washed") < 35
          ? "Пора в ванну!"
          : "Мур-р, как хорошо!",
  );
}
function petMessage(line, action) {
  clearTimeout(careEffect);
  const room = $("petRoom");
  room.dataset.action = action;
  text($("careSay"), line);
  careEffect = setTimeout(() => {
    careEffect = 0;
    delete room.dataset.action;
    petGreeting();
  }, 1850);
}
function lookAfter(kind) {
  if (kind === "pat") {
    petMessage("Ещё за ушком ♡", kind);
    return;
  }
  const full = careLevel(kind) >= 100;
  if (!full) {
    state.petCare[kind] = Date.now();
    save();
  }
  refreshPet();
  petMessage(
    kind === "fed"
      ? full
        ? "Я уже сыт ♡"
        : "Ням! Спасибо за рыбку"
      : full
        ? "Я уже чистый!"
        : "Теперь я пушистый!",
    kind,
  );
}
function roomVisible() {
  const active = shelf === "lumi";
  $("lumiTab").classList.toggle("selected", active);
  $("petRoom").hidden = !active;
  $("queue").hidden = active;
  $("filterBtn").hidden = active;
  if (!active) return false;
  $("queueTab").classList.remove("selected");
  $("shelfBar").hidden = true;
  $("moreResults").hidden = true;
  refreshPet();
  return true;
}
setInterval(() => {
  if (shelf === "lumi" && !document.hidden) refreshPet();
}, 60000);

// Arm the fade before play() so a resumed widget cannot start at full level.
let resumeTimer,
  resumeGain = 1,
  pausedTrack = null;
function clearResume(restore = false) {
  clearInterval(resumeTimer);
  resumeTimer = null;
  const changed = resumeGain !== 1;
  resumeGain = 1;
  pausedTrack = null;
  if (changed && restore && !blend?.audible)
    setLevel(audio, ready ? widget : null, state.volume);
}
function armResume() {
  if (
    !state.softResume ||
    !pausedTrack ||
    pausedTrack !== current ||
    blend?.audible
  )
    return;
  clearInterval(resumeTimer);
  resumeTimer = null;
  resumeGain = 0;
  setLevel(audio, widget, state.volume);
}
function resumeMusic() {
  if (resumeGain !== 0 || resumeTimer) return;
  pausedTrack = null;
  const begin = performance.now();
  resumeTimer = setInterval(() => {
    if (!playing || blend?.audible) {
      clearResume();
      return;
    }
    const x = Math.min(1, (performance.now() - begin) / 680);
    resumeGain = x * x * (3 - 2 * x);
    setLevel(audio, widget, state.volume);
    if (x >= 1) clearResume();
  }, 34);
}
let textRequest;
function cancelText() {
  textRequest?.abort();
  textRequest = null;
}
async function findText(song, key) {
  const request = (textRequest = new AbortController());
  const signal = request.signal;
  const timeout = setTimeout(() => request.abort(), 9500);
  const valid = () =>
    textRequest === request &&
    !signal.aborted &&
    key === lyricKey &&
    song === current &&
    document.body.classList.contains("cinema");
  function accept(raw) {
    if (!valid() || typeof raw !== "string" || raw.length > 150000)
      return false;
    const parsed = parseLyrics(raw);
    if (!parsed.length) return false;
    lyrics = parsed;
    lyricIndex = -2;
    updateLyrics();
    return true;
  }
  try {
    if (song.file && /^[a-f0-9]{16}$/i.test(song.file)) {
      const r = await fetch("/lyrics/" + song.file, { signal });
      if (r.ok && accept(await r.text())) return;
    }
    if (
      !valid() ||
      !state.textAuto ||
      state.privateMode ||
      !song.title ||
      !song.artist ||
      song.artist === "На компьютере"
    )
      return;
    $("importLrc").textContent = "Ищем текст…";
    const args = new URLSearchParams({
      track_name: song.title,
      artist_name: song.artist,
    });
    const response = await fetch("https://lrclib.net/api/search?" + args, {
      signal,
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
    if (!response.ok || !valid()) return;
    const rows = await response.json();
    if (!Array.isArray(rows) || state.privateMode || !state.textAuto) return;
    const same = (a, b) =>
      String(a).trim().toLowerCase() === b.trim().toLowerCase();
    const found = rows.find(
      (x) =>
        same(x.trackName, song.title) &&
        same(x.artistName, song.artist) &&
        x.syncedLyrics &&
        (!song.duration || Math.abs(x.duration - song.duration / 1000) < 6),
    );
    if (found) accept(found.syncedLyrics);
  } catch {
  } finally {
    clearTimeout(timeout);
    if (textRequest === request) {
      textRequest = null;
      if (!lyrics.length) $("importLrc").textContent = "＋ Текст .lrc";
    }
  }
}

