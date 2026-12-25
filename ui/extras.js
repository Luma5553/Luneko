"use strict";
let inSets = false,
  openedSet = null,
  playingSet = null,
  setToken = 0,
  setNotice = "",
  fetchingSets = false,
  rateTimer;
const defaults = {
  color: "#d4bcff",
  ambient: false,

  flatBar: false,
  dense: false,
  place: "center",
  pet: true,
  autoMoments: true,
};
const toggles = ["ambient", "flatBar", "dense", "pet", "autoMoments"];
function renderWash() {
  const image = $("washArt");
  $("wash").hidden = state.gaming ||
    (!state.appearance.ambient &&
      !document.body.classList.contains("cinema")) ||
    !current?.art;
  if (!$("wash").hidden && image.dataset.art !== current.art){
    image.dataset.art=current.art;cacheArt(image,current.art,true);
  }
}
function drawAppearance() {
  const a = state.appearance;
  $("islandOn").checked = a.place !== "hide";
  const root = document.documentElement;
  root.style.setProperty("--tint", a.color);
  for (const key of toggles) {
    $(key).checked = a[key];
    root.classList.toggle(key, a[key]);
  }
  $("customColor").value = a.color;
  document
    .querySelectorAll("[data-color]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", b.dataset.color === a.color),
    );
  $("picker").classList.toggle(
    "custom",
    !document.querySelector('[data-color="' + a.color + '"]'),
  );
  document
    .querySelectorAll("[data-place]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", b.dataset.place === a.place),
    );
  renderWash();
  syncMini();
}
function styleChange(key, value) {
  if (key === "place" && value === "hide" && state.appearance.place !== "hide")
    state.lastIslandPosition = state.appearance.place;
  state.appearance[key] = value;
  if (key === "place") window.ipc?.postMessage("island:" + value);
  drawAppearance();
  save();
}
function toggleIsland() {
  const place =
    state.appearance.place === "hide"
      ? state.lastIslandPosition || "center"
      : "hide";
  styleChange("place", place);
  notify(
    place === "hide"
      ? "Островок скрыт · Ctrl + I, чтобы вернуть"
      : "Островок включён",
  );
}
function closeSettings() {
  $("settings").hidden = true;
  $("options").setAttribute("aria-expanded", "false");
}
function showSettings() {
  $("petLevel").textContent = petInfo().description;
  networkPane(document.body.classList.contains("netIssue"));
  $("settings").hidden = false;
  $("options").setAttribute("aria-expanded", "true");
  $("opacityBox").hidden = $("menu").hidden = true;
}
function applyTempo() {
  clearTimeout(rateTimer);
  const speed = state.rate;
  if (audio) {
    audio.preservesPitch = speed === 1;
    audio.defaultPlaybackRate = speed;
    audio.playbackRate = speed;
  }
  const frame = $("frame").querySelector("iframe");
  if (frame) {
    frame.contentWindow.postMessage(
      { kind: "luma-tempo", value: speed },
      "https://w.soundcloud.com",
    );
    if (speed !== 1 && (playing || waiting || want)) {
      rateTimer = setTimeout(() => {
        if (playing) notify("Виджет не подтвердил изменение темпа этого трека");
      }, 4500);
    }
  }
}
function initQuickRate() {
  const panel = $("quickRate"), button = $("daycore");
  function position() {
    if (panel.hidden) return;
    const r = button.getBoundingClientRect();
    const x = r.left + (r.width - panel.offsetWidth) / 2;
    panel.style.left = Math.max(10, Math.min(x, innerWidth - panel.offsetWidth - 10)) + "px";
    const y = r.top - panel.offsetHeight - 10;
    panel.style.top = (y >= 10 ? y : r.bottom + 10) + "px";
  }
  function show(open) {
    panel.hidden = !open;
    button.setAttribute("aria-expanded", open);
    if (open) {
      position();
      $("quickSpeed").focus({preventScroll:true});
    }
  }
  button.onclick = () => show(panel.hidden);
  window.addEventListener("resize", position);
  window.addEventListener("blur", () => show(false));
  document.addEventListener("pointerdown", e => {
    if (!panel.hidden && !panel.contains(e.target) && !button.contains(e.target)) show(false);
  });
  document.addEventListener("keydown", e => {
    if (panel.hidden || e.key !== "Escape") return;
    e.stopPropagation();
    show(false);
    button.focus({preventScroll:true});
  });
  $("quickSpeed").oninput = e => setRate(Number(e.target.value) / 100);
  $("quickSpeed").ondblclick = () => setRate(1);
  $("slower").onclick = () => setRate((Math.round(state.rate * 100) - 1) / 100);
  $("faster").onclick = () => setRate((Math.round(state.rate * 100) + 1) / 100);
}
function drawRate() {
  const speed = state.rate;
  motion.playback(playing && !waiting, speed);
  const mode = speed > 1 ? "Nightcore" : "Daycore";
  const label = speed.toFixed(2).replace(".", ",") + "×";
  $("speed").value = Math.round(speed * 100);
  $("speed").style.setProperty("--pct", Math.round((speed - 0.5) * 100) + "%");
  $("speed").setAttribute("aria-valuetext", label);
  $("quickSpeed").value = $("speed").value;
  $("quickSpeed").style.setProperty("--pct", $("speed").style.getPropertyValue("--pct"));
  $("quickSpeed").setAttribute("aria-valuetext", label);
  $("quickValue").textContent = label;
  $("slower").disabled = speed <= 0.5;
  $("faster").disabled = speed >= 1.5;
  $("daycore").classList.toggle("rateActive",speed !== 1);
  $("modeName").textContent = label;
  $("daycore").title = (speed === 1 ? "Оригинал" : mode) + " · Настроить скорость и тон";
  $("rateLabel").textContent =
    label +
    (speed === 1
      ? ""
      : "   ·   " +
        (speed > 1 ? "+" : "") +
        (12 * Math.log2(speed)).toFixed(1).replace(".", ",") +
        " полут.");
  document.querySelectorAll("[data-speed]").forEach((b) => {
    const value = Number(b.dataset.speed);
    const active = b.closest("#quickRate") ? Math.sign(value - 1) === Math.sign(speed - 1) : value === speed;
    b.setAttribute("aria-pressed", active);
  });
  $("rateNote").textContent =
    speed === 1
      ? "Скорость меняется вместе с высотой тона."
      : mode +
        " · " +
        (speed > 1 ? "быстрее и выше" : "медленнее и ниже") +
        " оригинала";
  syncMini();
}
function setRate(value) {
  stopBlend();
  state.rate = Math.max(0.5, Math.min(1.5, value));
  if (state.rate < 1) state.slow = state.rate;
  drawRate();
  applyTempo();
  syncPresence(true);
  save();
}
function initializeExtras() {
  $("islandOn").onchange = toggleIsland;
  state.appearance = Object.fromEntries(
    Object.keys(defaults).map((key) => [
      key,
      state.appearance?.[key] ?? defaults[key],
    ]),
  );
  state.rate ??= 1;
  inSets = !!state.profile && state.lastTab === "sets";
  if (state.playingSet?.local) playingSet = state.playingSet;
  else if (state.profile && state.playingSet?.songs?.length) {
    playingSet = state.playingSet;
    playingSet.songs = playingSet.songs.map((t) => knownTrack(t));
    const last = playingSet.songs.find((t) => t.id === state.current);
    if (last) current = last;
    else playingSet = null;
  }
  $("options").onclick = () =>
    $("settings").hidden ? showSettings() : closeSettings();
  $("settingsClose").onclick = closeSettings;
  document.addEventListener("pointerdown", (e) => {
    if (!e.target.closest("#options,#settings")) closeSettings();
  });
  document.addEventListener("keydown", (e) => {
    if (
      (e.code === "KeyD" || e.code === "KeyN") &&
      !e.repeat &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      !e.target.matches("input") &&
      $("overlay").hidden &&
      !$("libraryDialog").open
    ) {
      const preset = e.code === "KeyN" ? 1.5 : 0.5;
      setRate(state.rate === preset ? 1 : preset);
    }
  });
  initQuickRate();
  $("speed").ondblclick = () => setRate(1);
  $("speed").oninput = () => setRate(Number($("speed").value) / 100);
  document
    .querySelectorAll("[data-speed]")
    .forEach((b) => (b.onclick = () => setRate(Number(b.dataset.speed))));
  document
    .querySelectorAll("[data-place]")
    .forEach((b) => (b.onclick = () => styleChange("place", b.dataset.place)));
  $("alpha").oninput = () => setOpacity($("alpha").value);
  $("alpha").onchange = save;
  for (const [color, label] of [
    ["#d4bcff", "Лаванда"],
    ["#8bcbff", "Небо"],
    ["#72ead2", "Мята"],
    ["#d7f088", "Лайм"],
    ["#ffbe82", "Персик"],
    ["#ff96c5", "Роза"],
    ["#eeeef6", "Жемчуг"],
  ]) {
    let b = document.createElement("button");
    b.title = label;
    b.dataset.color = color;
    b.style.background = color;
    b.onclick = () => styleChange("color", color);
    $("picker").before(b);
  }
  $("customColor").oninput = (e) => styleChange("color", e.target.value);
  for (const key of toggles)
    $(key).onchange = (e) => styleChange(key, e.target.checked);
  $("defaults").onclick = () => {
    state.appearance = { ...defaults };
    state.slow = 0.5;
    setOpacity(75);
    setRate(1);
    styleChange("place", "center");
  };
  window.addEventListener("message", (e) => {
    if (
      e.origin === "https://w.soundcloud.com" &&
      e.source === $("frame").querySelector("iframe")?.contentWindow &&
      e.data?.kind === "luma-rate" &&
      e.data.value === state.rate &&
      e.data.preserves === (state.rate === 1)
    )
      clearTimeout(rateTimer);
  });
  $("setBack").onclick = () => {
    if (fromLikedCollection) {
      showLikes();
      return;
    }
    openedSet = null;
    filter(false);
  };
  $("setOpen").onclick = () => link(openedSet.url);
  $("setAdd").onclick = () => {
    let n = 0;
    for (const t of openedSet.songs)
      if (!tracks.some((q) => q.id === t.id)) {
        tracks.push(t);
        n++;
      }
    save();
    list();
    notify(n ? "Добавлено в очередь · " + n : "Все треки уже в очереди");
  };
  if(window.islandLaunch&&state.appearance.place==="hide") state.appearance.place=state.lastIslandPosition||"center";
  window.ipc?.postMessage("island:" + state.appearance.place);
  drawAppearance();
  drawRate();
}
function knownTrack(t) {
  return (
    tracks.find((x) => sameTrack(x, t)) ||
    likes.find((x) => sameTrack(x, t)) ||
    localMatch(t) ||
    playingSet?.songs.find((x) => x.id === t.id) ||
    openedSet?.songs.find((x) => x.id === t.id) ||
    t
  );
}
function clearSets() {
  scheduledCovers.clear();
  coverJobs.length = 0;
  ++setToken;
  fetchingSets = false;
  setNotice = "";
  window.ipc?.postMessage("sets:cancel");
  openedSet = null;
  if (playingSet && !playingSet.local && !playingSet.temp) {
    playingSet = null;
    if (!tracks.includes(current)) select(tracks[0], false);
  }
}
function loadSets() {
  const profile = state.profile;
  if (!profile) return;
  const slug = profileSlug(profile.url);
  if (!slug) return;
  const token = ++setToken;
  scheduledCovers.clear();
  fetchingSets = true;
  setNotice = "Загружаем плейлисты…";
  list();
  window.ipc?.postMessage("sets:" + token + ":" + slug);
  setTimeout(() => {
    if (token === setToken && fetchingSets) receiveSets(token, [], true, false);
  }, 28500);
}
window.receiveSets = function (token, rows, done, valid) {
  if (!state.profile || token !== setToken || !fetchingSets) return;
  const profile = state.profile;
  fetchingSets = !done;
  const previous = profile.sets || [];
  const next = rows
    .filter((s) => /^[\w-]+$/.test(s.key))
    .map((s) => {
      const cached = previous.find((x) => x.key === s.key);
      return {
        title: s.title,
        key: s.key,
        url: profile.url + "/sets/" + s.key,
        art: s.art || cached?.art,
      };
    });
  if (next.length || (valid && done)) {
    profile.sets = done
      ? next
      : [
          ...next,
          ...previous.filter((x) => !next.some((y) => y.key === x.key)),
        ];
  }
  setNotice = done
    ? !valid
      ? "Не удалось обновить плейлисты. Откройте профиль на сайте, чтобы проверить список."
      : !next.length
        ? "В профиле нет видимых публичных плейлистов."
        : ""
    : "Загружаем плейлисты…";
  save();
  list();
};
function renderSets(q, key) {
  $("setsTab").classList.toggle("selected", inSets);
  const profile = state.profile;
  const sets = profile?.sets || [];
  const detail = inSets && openedSet;
  $("setHead").hidden = !detail;
  $("account").hidden = !!detail || (!inSets && !inLikes);
  $("setsStatus").hidden = true;
  $("profileStatus").hidden = inSets && !!profile && !editing;
  if (inSets || inLikes) {
    $("refresh").title = inSets ? "Обновить плейлисты" : "Обновить лайки";
    $("refresh").disabled = inSets ? fetchingSets : loading;
    $("refresh").innerHTML = icon(
      (inSets ? fetchingSets : loading) ? "load" : "refresh",
    );
    $("profileLink").title = inSets
      ? "Все плейлисты на SoundCloud"
      : "Все лайки на SoundCloud";
    if (profile)
      text(
        $("handle"),
        profile.name + " · " + (inSets ? sets.length : likes.length),
      );
  }
  $("filter").placeholder =
    inSets && !detail ? "Название плейлиста" : "Трек или исполнитель";
  $("filterBtn").title = "Найти в списке";
  if (!inSets) return false;
  if (detail) {
    text($("setTitle"), detail.title);
    $("setSize").textContent = detail.busy
      ? "Загрузка…"
      : detail.error
        ? "Недоступен"
        : "Треков · " + detail.songs.length;
    $("setAdd").disabled = !detail.songs.length;
    if (detail.songs.length) return false;
    q.replaceChildren();
    if (detail.error) {
      const retry = document.createElement("button");
      retry.textContent = "Повторить загрузку";
      retry.className = "retry";
      retry.onclick = () => openCollection(detail);
      q.append(retry);
    }
    return true;
  }
  $("setsStatus").textContent = setNotice;
  $("setsStatus").hidden = !profile || !setNotice;
  const rows = sets
    .filter((s) => s.title.toLowerCase().includes(key))
    .map((s) => {
      const row = document.createElement("button");
      row.className = "collection";
      row.innerHTML =
        '<div class="info"><div class="name"></div><div class="by"></div></div>' +
        icon("arrow");
      const img = cover(s);
      row.prepend(img);
      text(row.querySelector(".name"), s.title);
      text(row.querySelector(".by"), profile.name);
      if (!s.art) {
        row.collection = s;
        artObserver.observe(row);
      }
      row.onclick = () => openCollection(s);
      return row;
    });
  if (!rows.length && key) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = "Совпадений нет";
    rows.push(empty);
  }
  q.replaceChildren(...rows);
  return true;
}
const coverJobs = [],
  scheduledCovers = new Set();
let artRunning = 0;
const artObserver = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    const item = entry.target.collection;
    if (
      entry.isIntersecting &&
      item &&
      !item.art &&
      !scheduledCovers.has(item.url)
    ) {
      scheduledCovers.add(item.url);
      coverJobs.push(item.url);
    }
  }
  fetchCovers();
});
function fetchCovers() {
  while (artRunning < 2 && coverJobs.length) {
    const url = coverJobs.shift();
    if (!state.profile?.sets?.some((s) => s.url === url)) continue;
    artRunning++;
    oembed(url)
      .then((meta) => {
        const item = state.profile?.sets?.find((s) => s.url === url);
        if (item && meta?.thumbnail_url) {
          item.art = meta.thumbnail_url;
          for (const row of document.querySelectorAll(".collection"))
            if (row.collection?.url === url)
              row.firstElementChild.replaceWith(cover(item));
          save();
        }
      })
      .finally(() => {
        artRunning--;
        fetchCovers();
      });
  }
}
async function openCollection(s) {
  if (playingSet?.url === s.url) {
    openedSet = playingSet;
    filter(false);
    return;
  }
  const detail = (openedSet = {
    url: s.url,
    title: s.title,
    songs: [],
    busy: true,
  });
  filter(false);
  try {
    const songs = await resolve(s.url);
    if (openedSet !== detail) return;
    detail.songs = songs.map(knownTrack);
  } catch (err) {
    if (openedSet !== detail) return;
    detail.error = true;
    notify(err.message);
  } finally {
    detail.busy = false;
    list();
  }
}
