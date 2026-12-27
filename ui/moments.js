"use strict";
const momentMoods = {
  any: "Любое",
  calm: "Спокойное",
  energy: "Бодрое",
  sad: "Грустное",
};
let pendingRewind,
  rewindTimer,
  lastGrowth = -1;
function petInfo() {
  const minutes = Math.floor((stats?.total || 0) / 60000);
  const gates = levelMinutes;
  const level = gates.filter((x) => x <= minutes).length;
  return {
    level,
    description:
      "Луми · уровень " +
      level +
      (level < gates.length
        ? " · до следующего уровня " + (gates[level] - minutes) + " мин"
        : " · максимальный уровень"),
  };
}
function checkPetGrowth() {
  const level = petInfo().level;
  if (level === lastGrowth) return;
  lastGrowth = level;
  $("petLevel").textContent = petInfo().description;
  syncMini();
}
function initMoments() {
  state.moments ??= [];
  state.rewinds ??= [];
  lastGrowth = petInfo().level;
  $("moments").onclick = showMoments;
  $("markMoment").onclick = () => saveMoment();
}
function inferMood(t) {
  return (
    Object.keys(moodTags).find((k) =>
      moodTags[k].test([t.title, t.genre, t.artist].join(" ")),
    ) || "any"
  );
}
function momentAt(t, ms, threshold = 1000) {
  return state.moments.find(
    (m) => sameTrack(m.track, t) && Math.abs(m.ms - ms) < threshold,
  );
}
function saveMoment(ms = pos, auto = false) {
  if (!current || current.pending || !Number.isFinite(ms)) return;
  const exact = Math.floor(ms / 1000) * 1000;
  let m = momentAt(current, exact, auto ? 4500 : 1000);
  if (m) {
    if (auto) return;
    if (m.auto) {
      m.auto = false;
      notify("Момент закреплён · " + fmt(m.ms));
    } else {
      state.moments.splice(state.moments.indexOf(m), 1);
      notify("Момент удалён · " + fmt(m.ms));
    }
  } else {
    m = { track: current, ms: exact, auto, mood: inferMood(current) };
    state.moments.unshift(m);
    notify(
      (auto ? "Часто возвращаешься сюда · " : "Момент сохранён · ") +
        fmt(exact),
    );
  }
  save();
  renderMoments();
}
function renderMoments() {
  const count = state.moments.length;
  $("moments").textContent = "Моменты" + (count ? " · " + count : "");
  const pins = $("momentPins");
  pins.replaceChildren();
  if (current?.duration) {
    for (const m of state.moments) {
      if (!sameTrack(current, m.track)) continue;
      const pin = elem(pins, "i", "");
      pin.style.left = Math.min(100, (m.ms / current.duration) * 100) + "%";
      pin.classList.toggle("automatic", m.auto);
    }
  }
  updateMomentMark();
}
function updateMomentMark() {
  const b = $("markMoment");
  b.disabled = !current || !!current.pending;
  const ms = Math.floor(pos / 1000) * 1000;
  const m = momentAt(current, ms);
  b.setAttribute("aria-pressed", !!m);
  b.title =
    (m ? (m.auto ? "Закрепить" : "Убрать") : "Сохранить") +
    " момент · " +
    fmt(ms) +
    " (M)";
}
function clearMomentSeek() {
  clearTimeout(rewindTimer);
  pendingRewind = null;
}
// Collapse all input events of a slider drag into one deliberate seek.
function userSeek(ms) {
  if(segment&&(ms<segment.a||ms>=segment.b))stopSegment();
  if (!ready || !current?.duration || !Number.isFinite(ms)) return;
  if (!state.privateMode && playing && state.appearance.autoMoments) {
    const gesture = (pendingRewind ??= { from: pos, track: current });
    gesture.to = Math.max(0, ms);
    clearTimeout(rewindTimer);
    rewindTimer = setTimeout(() => {
      pendingRewind = null;
      if (
        current !== gesture.track ||
        !state.appearance.autoMoments ||
        gesture.from - gesture.to < 4500
      )
        return;
      const at = Math.floor(gesture.to / 1000) * 1000;
      if (momentAt(current, at, 4500)) return;
      const idx = state.rewinds.findIndex(
        (r) => r.id === current.id && Math.abs(r.ms - at) <= 4000,
      );
      if (idx >= 0) {
        state.rewinds.splice(idx, 1);
        saveMoment(at, true);
      } else {
        state.rewinds.unshift({ id: current.id, ms: at });
        state.rewinds.length = Math.min(120, state.rewinds.length);
        save();
      }
    }, 500);
  }
  seek(ms);
}
function playMoment(m, radioMode = false) {
  dismiss();
  const t = knownTrack(m.track);
  if (radioMode) {
    setFull(false);
    startWave(false, t, m);
    return;
  }
  if (current && sameTrack(current, t) && ready) {
    seek(m.ms);
    if (!playing && !waiting) play();
    return;
  }
  leaveWave();
  upNext = null;
  playingLikes = false;
  playingSet = tracks.includes(t) ? null : { temp: true, songs: [t] };
  select(t, true, m.ms);
}
function showMoments() {
  const box = dlg("Любимые моменты");
  const note = state.appearance.autoMoments
    ? "После двух перемоток назад к одному фрагменту он появится здесь автоматически."
    : "Автосохранение выключено в настройках.";
  elem(box, "p", "Нажми на закладку или M во время музыки. " + note);
  if (!state.moments.length) {
    elem(box, "h3", "Здесь пока нет моментов");
    return;
  }
  elem(
    box,
    "p",
    "Выбери настроение фрагмента. Радио начнётся с этой секунды и подберёт похожие треки по настроению и рекомендациям.",
  );
  for (const m of state.moments) {
    const card = elem(box, "div", "", "momentCard");
    const line = elem(card, "div", "", "momentLine");
    const playBtn = elem(line, "button", "", "momentJump");
    playBtn.title = "Слушать с " + fmt(m.ms);
    playBtn.append(cover(m.track));
    const label = elem(playBtn, "span", "", "info");
    text(elem(label, "b", "", "name"), m.track.title);
    elem(
      label,
      "span",
      m.track.artist + " · " + (m.auto ? "Авто" : "Вручную"),
      "by",
    );
    elem(playBtn, "strong", "▶ " + fmt(m.ms));
    playBtn.onclick = () => playMoment(m);
    const remove = elem(line, "button", "");
    remove.innerHTML = icon("close");
    remove.title = "Удалить момент";
    remove.onclick = () => {
      state.moments.splice(state.moments.indexOf(m), 1);
      save();
      renderMoments();
      showMoments();
    };
    const tools = elem(card, "div", "", "momentLine");
    const mood = elem(tools, "select", "");
    mood.setAttribute("aria-label", "Настроение фрагмента");
    for (const [key, name] of Object.entries(momentMoods))
      mood.add(new Option(name, key));
    mood.value = m.mood;
    mood.onchange = () => {
      m.mood = mood.value;
      save();
    };
    btn(tools, "Радио момента", () => playMoment(m, true));
  }
}
