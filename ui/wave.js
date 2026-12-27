"use strict";
// Radio sessions are temporary. Keep listening signals in the existing local profile.
let radio = null,
  waveToken = 0,
  listen = null;
const waveKey = (t) =>
  t.url && !t.pending && !/\/sets\/|\/likes$/.test(t.url) ? t.url : t.id;
const waveArtist = (t) => t.artist?.trim().toLowerCase() || "";
const waveVisible = () =>
  !!radio && !shelf && !favorites && !inSets && !inLikes;
const moodTags = {
  calm: /chill|ambient|lo[ -]?fi|slow|sleep|dream|acoustic|relax|piano|calm|тих|чилл|спокой|медлен|нежн|сон/i,
  energy:
    /phonk|techno|drum|bass|dnb|club|dance|hard|speed|rave|house|rock|edm|energy|рейв|хаус|рок|фонк|танц|драйв/i,
  sad: /sad|cry|alone|tears|broken|lonely|melanchol|miss you|heartbreak|emo rap|груст|дожд|боль|сл[её]з|тоск|одинок|печал/i,
};
function moodWeight(t) {
  const test = moodTags[radio?.moment?.mood ?? state.taste.mood];
  if (!test) return 1;
  const description = [t.genre, t.title, t.artist].join(" ");
  if (test.test(description)) return 16;
  return Object.values(moodTags).some((re) => re.test(description)) ? 0.2 : 1;
}
function initializeWave() {
  state.taste ??= { mode: "mix", history: [], hidden: [] };
  state.taste.mood ??= "any";
  for (const button of $("moods").children)
    button.onclick = () => {
      if (!radio) return;
      if (radio.moment) radio.moment.mood = button.dataset.mood;
      else state.taste.mood = button.dataset.mood;
      cancelDiscovery();
      radio.sinceSearch = 3;
      radio.first = false;
      radio.searched.clear();
      refillWave(true);
      list();
      save();
    };
  const tuning = btn($("wavePanel"), "Настроить волну", tuneWave, "tuneWave");
  tuning.id = "tuneWave";
  let clearTimer;
  const reset = $("clearTaste"),
    label = reset.textContent;
  reset.onclick = () => {
    if (!clearTimer) {
      reset.textContent = "Подтвердить сброс истории и скрытых треков";
      clearTimer = setTimeout(() => {
        clearTimer = null;
        reset.textContent = label;
      }, 4500);
      return;
    }
    clearTimeout(clearTimer);
    clearTimer = null;
    reset.textContent = label;
    state.taste.history = [];
    state.taste.hidden = [];
    if (radio) {
      radio.past = [];
      refillWave(true);
    }
    save();
    list();
    notify("История волны и скрытые треки очищены");
  };
  const sizeQuery = () => {
    $("query").placeholder =
      $("query").clientWidth < 220
        ? "Поиск или ссылка"
        : "Поиск или ссылка SoundCloud";
  };
  new ResizeObserver(sizeQuery).observe($("query"));
  $("waveToggle").onclick = () => (radio ? exitWave() : startWave());
  for (const button of $("waveModes").children)
    button.onclick = () => {
      if (!radio) return;
      radio.mode = button.dataset.mix;
      if (radio.mode === "anti") {
        cancelDiscovery();
        stopBlend();
        radio.byLikes = false;
        radio.seed = null;
        radio.moment = null;
        radio.pool = [];
        radio.sources.clear();
        radio.searched.clear();
        radio.first = false;
      }
      if (!radio.seed) state.taste.mode = radio.mode;
      if (radio.mode === "known") cancelDiscovery();
      radio.sinceSearch = 4;
      refillWave(true);
      list();
      save();
    };
  $("waveHide").onclick = () => {
    if (!radio || !current) return;
    const hidden = state.taste.hidden;
    const key = waveKey(current);
    if (upNext && sameTrack(current, upNext.track)) upNext = null;
    if (radio.search && sameTrack(current, radio.search.anchor))
      cancelDiscovery();
    if (!hidden.includes(key)) hidden.push(key);
    if (sameTrack(current, radio.seed)) {
      radio.seed = null;
      radio.moment = null;
    }
    radio.past = radio.past.filter((t) => waveKey(t) !== key);
    radio.future = radio.future.filter((t) => waveKey(t) !== key);
    playWave(1, null, true);
    save();
  };
  $("waveUndo").onclick = () => {
    const key = state.taste.hidden.pop();
    if (!key) return;
    notify("Трек снова доступен в подборе");
    refillWave(true);
    list();
    save();
  };
}
function logTaste(result) {
  if (state.privateMode || !current || !listen || listen.logged) return;
  listen.logged = true;
  const taste = state.taste,
    key = waveKey(current);
  const old = taste.history.find((t) => t.key === key);
  taste.history = taste.history.filter((t) => t !== old);
  taste.history.unshift({
    key,
    artist: waveArtist(current),
    genre: genreKey(current),
    skips: result < 0 ? Math.min(5, (old?.skips || 0) + 1) : 0,
    score: Math.min(6, Math.max(-4, (old?.score || 0) + result)),
  });
  taste.history.length = Math.min(300, taste.history.length);
  save();
}
function listenProgress(ms) {
  if (!listen || listen.logged || !playing) return;
  const delta = ms - listen.position;
  listen.position = ms;
  // Do not count seeking over a track as time spent listening.
  if (delta > 0 && delta < 3500) listen.ms += delta;
  if (listen.ms >= Math.min(30000, (current.duration || 60000) * 0.6))
    logTaste(2);
}
function earlySkip() {
  if(pos<20000)skipReaction();
  if (
    state.learnSkips !== false &&
    !state.privateMode &&
    listen &&
    !listen.logged &&
    listen.ms < 20000
  ) {
    logTaste(listen.ms < 8000 ? -3 : -2);

    if (radio) {
      radio.sinceSearch = 3;
      radio.skipped = waveArtist(current);
      refillWave(true);
    }
  }
}
function waveUI() {
  const show = waveVisible();
  $("waveToggle").setAttribute("aria-pressed", !!radio);
  $("waveToggle").title = radio
    ? "Завершить волну и вернуться к очереди"
    : "Запустить персональную волну";
  $("wavePanel").hidden = !show;
  $("queueName").textContent = radio?.seed
    ? "Радио"
    : radio
      ? "Волна"
      : "Очередь";
  $("count").hidden = !!radio;
  if (!show) return;
  $("tuneWave").textContent =
    radio.mode === "mix"
      ? "Настроить волну · открытия " + (state.discoverPct ?? 50) + "%"
      : "Настроить волну";
  for (const b of $("moods").children)
    b.setAttribute(
      "aria-pressed",
      b.dataset.mood === (radio.moment?.mood ?? state.taste.mood),
    );
  $("waveYes").setAttribute("aria-pressed",!!current?.liked);
  $("waveUndo").hidden = !state.taste.hidden.length;
  for (const b of $("waveModes").children)
    b.setAttribute("aria-pressed", b.dataset.mix === radio.mode);
  const reason = radio.sources.has(waveKey(current))
    ? "Открытие · Моя волна"
    : current.liked
      ? "Из моих лайков"
      : likes.includes(current)
        ? "Из лайков SoundCloud"
        : state.taste.history.some(
              (e) => e.key === waveKey(current) && e.score > 0,
            )
          ? "Из прослушанного"
          : "Из вашей очереди";
  text(
    $("waveReason"),
    radio.mode === "anti"
      ? "Антиволна · непривычные исполнители и жанры"
      : radio.moment
        ? "Радио момента · " +
          fmt(radio.moment.ms) +
          " · " +
          radio.moment.track.title
        : radio.seed
          ? "Радио · " +
            radio.seed.title +
            (radio.search && !radio.pool.length ? " · Ищем похожее…" : "")
          : usesLikes()
            ? (radio.byLikes ? "Волна по моим лайкам" : "Моя волна · по лайкам")
              + (radio.sources.has(waveKey(current)) ? " · Открытие" : "")
          : radio.search && !radio.pool.length
            ? "Ищем похожую музыку на SoundCloud…"
            : reason,
  );
}
function usesLikes() {
  return !!radio && !radio.seed && radio.mode !== "anti" &&
    (radio.byLikes || hearts().some(t=>!t.pending && !t.collection) ||
      likes.some(t=>!t.pending && !t.collection));
}
function waveLibrary() {
  const all = new Map();
  if (radio?.seed) all.set(waveKey(radio.seed), radio.seed);
  if (usesLikes()) {
    for (const t of radio.byLikes ? hearts() : [...likes,...hearts()])
      if (!t.pending && !t.collection) all.set(waveKey(t), t);
    return all;
  }
  for (const t of [
    ...(radio?.original.set?.songs || []),
    ...likes,
    ...hearts(),
    ...state.mixes.flatMap((p) => p.songs),
    ...tracks,
  ]) {
    if (
      t &&
      !t.collection &&
      !t.pending &&
      (!all.get(waveKey(t))?.liked || t.liked)
    )
      all.set(waveKey(t), t);
  }
  return all;
}
// Weight individual tracks and artists. Recent tracks stay out of rotation until
// there are too few alternatives, including in very small local libraries.
function antiProfile() {
  const tracks = new Set(),
    artists = new Set(),
    genres = new Set(),
    moods = new Set();
  for (const t of [
    ...hearts(),
    ...likes,
    ...stats.events.map((e) => e.track),
  ]) {
    if (!t || t.collection || t.pending) continue;
    tracks.add(waveKey(t));
    if (waveArtist(t)) artists.add(waveArtist(t));
    if (t.genre) genres.add(t.genre.trim().toLowerCase());
    const mood = inferMood(t);
    if (mood !== "any") moods.add(mood);
  }
  for (const e of state.taste.history) {
    tracks.add(e.key);
    if (e.artist && e.score > 0) artists.add(e.artist);
  }
  return (t) =>
    (tracks.has(waveKey(t)) ? 12 : 0) +
    (artists.has(waveArtist(t)) ? 6 : 0) +
    (t.genre && genres.has(t.genre.trim().toLowerCase()) ? 3 : 0) +
    (moods.has(inferMood(t)) ? 1 : 0);
}
// Use public likes as independent recommendation sources. Never follow the
// recommendation chain when there are usable likes to rotate through.
function waveRoots() {
  const hidden = new Set([...state.taste.hidden, ...radio.failed]);
  const roots = new Map();
  for (const song of radio.byLikes ? hearts() : [...hearts(), ...likes]) {
    const key = waveKey(song);
    if (
      !song.pending &&
      !song.collection &&
      wavePath(song) &&
      !hidden.has(key) &&
      !blocked(song)
    )
      roots.set(key, song);
  }
  return roots;
}
function chooseRoot(roots) {
  let options = [...roots.values()].filter(
    (t) => !radio.searched.has(waveKey(t)),
  );
  if (!options.length) {
    radio.searched.clear();
    options = [...roots.values()];
  }
  function prefer(test) {
    const filtered = options.filter(test);
    if (filtered.length) options = filtered;
  }
  const scores = new Map(state.taste.history.map((t) => [t.key, t.score]));
  prefer(
    (t) =>
      (scores.get(waveKey(t)) || 0) >= 0 && waveArtist(t) !== radio.skipped,
  );
  const recent = radio.recentRoots;
  for (const prev of recent.slice().reverse())
    prefer((t) => waveArtist(t) !== waveArtist(prev));
  prefer((t) => !recent.some((r) => genreKey(r) === genreKey(t)));
  // Divide each artist's influence across their tracks. Genre, mood and
  // listening history still affect the draw without sorting by like date.
  const artistKey = (t) => waveArtist(t) || waveKey(t);
  const counts = new Map();
  for (const t of options)
    counts.set(artistKey(t), (counts.get(artistKey(t)) || 0) + 1);
  const taste = waveWeights();
  let chosen,
    best = Infinity;
  for (const t of options) {
    const preference =
      moodWeight(t) * taste(t) * Math.pow(1.25, scores.get(waveKey(t)) || 0);
    const rank =
      (-Math.log1p(-Math.random()) * counts.get(artistKey(t))) /
      Math.sqrt(preference);
    if (rank < best) {
      best = rank;
      chosen = t;
    }
  }
  recent.push(chosen);
  if (recent.length > 4) recent.shift();
  return chosen;
}
function wavePicker() {
  const tasteBoost = waveWeights();
  const avoided = new Map();
  if (state.learnSkips !== false)
    for (const entry of state.taste.history.slice(0, 40)) {
      if (entry.genre && entry.skips)
        avoided.set(entry.genre, (avoided.get(entry.genre) || 0) + entry.skips);
    }
  const anti = radio.mode === "anti" ? antiProfile() : null;
  const personalized = usesLikes(),
    library = waveLibrary(),
    fav = new Set(likes.map(waveKey));
  const taste = state.taste,
    hidden = new Set([...taste.hidden, ...radio.failed]);
  const scores = new Map(),
    artists = new Map();
  for (const e of taste.history) {
    scores.set(e.key, e.score);
    if (e.artist) artists.set(e.artist, (artists.get(e.artist) || 0) + e.score);
  }
  const defaults = new Set(seed.map((t) => t.id));
  const familiar = [],
    fresh = [];
  for (const t of [
    ...library.values(),
    ...radio.pool.filter(
      (t) =>
        !library.has(waveKey(t)) &&
        (!personalized ||
          library.has(waveKey(radio.sources.get(waveKey(t)) || {}))),
    ),
  ]) {
    const key = waveKey(t);
    if (hidden.has(key) || blocked(t)) continue;
    const score = scores.get(key) || 0;
    const base = t.liked ? 12 : fav.has(key) ? 7 : defaults.has(t.id) ? 1 : 4;
    let weight =
      base *
      Math.pow(0.72, Math.min(4, avoided.get(genreKey(t)) || 0)) *
      (radio.skipped && radio.skipped === waveArtist(t) ? 0.08 : 1) *
      moodWeight(t) *
      Math.pow(1.45, score) *
      Math.pow(
        1.18,
        Math.max(-6, Math.min(6, artists.get(waveArtist(t)) || 0)),
      );
    if (!anti && !radio.seed) weight *= tasteBoost(t);
    if (radio.seed) {
      const seed = radio.seed;
      const related = radio.sources.has(key);
      const artist = waveArtist(t) && waveArtist(t) === waveArtist(seed);
      const genre =
        t.genre && t.genre.toLowerCase() === seed.genre?.toLowerCase();
      const shared = Object.values(moodTags).some(
        (re) =>
          re.test([seed.title, seed.genre].join(" ")) &&
          re.test([t.title, t.genre].join(" ")),
      );
      weight *= related ? 120 : artist ? 35 : genre ? 24 : shared ? 9 : 1;
    }
    if (anti) {
      const source = radio.sources.get(key);
      if (source && (blocked(source) || hidden.has(waveKey(source)))) continue;
      familiar.push({
        t,
        key,
        weight: moodWeight(t) * (source ? 3 : 1),
        familiarity: anti(t),
      });
    } else if (library.has(key)) familiar.push({ t, key, weight });
    else if (!scores.has(key)) {
      const anchor = radio.sources.get(key);
      if (!anchor || hidden.has(waveKey(anchor)) || blocked(anchor)) continue;
      weight *= Math.pow(1.35, scores.get(waveKey(anchor)) || 0);
      fresh.push({ t, key, weight });
    } else if (radio.mode !== "known" && score > 0)
      familiar.push({ t, key, weight });
  }
  return function pick(previous, preferNew, anchors = false) {
    const used = new Set(previous.map(waveKey)),
      last = previous.at(-1);
    const penalty = new Set([
      ...taste.history.slice(0, 12).map((e) => e.key),
      ...radio.past.slice(-12).map(waveKey),
    ]);
    const eligible = ({ t, key }) =>
      !used.has(key) &&
      (!anchors ||
        (wavePath(t) &&
          (!radio.byLikes || library.has(key)) &&
          !radio.searched.has(key) &&
          (scores.get(key) || 0) >= 0));
    const known = familiar.filter(eligible),
      news =
        radio.mode === "mix" && state.discoverPct === 0 && !radio.seed
          ? []
          : fresh.filter(eligible);
    let list =
      preferNew && news.length
        ? news
        : known.length
          ? known
          : radio.mode === "known" || anchors
            ? []
            : news;
    if (!list.length) return null;
    if (anti) {
      const unseen = list.filter((e) => !radio.heard.has(e.key));
      if (unseen.length) list = unseen;
      const min = list.reduce((n, e) => Math.min(n, e.familiarity), Infinity);
      list = list.filter((e) => e.familiarity === min);
    }
    const personal = list.filter(
      (e) =>
        !defaults.has(e.t.id) ||
        e.t.liked ||
        fav.has(e.key) ||
        (scores.get(e.key) || 0) > 0,
    );
    if (
      !anti &&
      !radio.seed &&
      personal.length &&
      (anchors || !previous.length || personal.length > 3)
    )
      list = personal;
    // Exhaust the available tracks in this group before starting another pass.
    // Keep an independent rotation for discoveries, which arrive in batches.
    if (!anchors) {
      const rotation =
        list === news || fresh.includes(list[0])
          ? radio.discovered
          : radio.heard;
      const unplayed = list.filter((e) => !rotation.has(e.key));
      if (unplayed.length) list = unplayed;
      else rotation.clear();
    }
    const unseen = list.filter((e) => !penalty.has(e.key));
    if (unseen.length && !anchors) list = unseen;
    if (!anchors) {
      const recentArtists = new Set(
        [...radio.past, ...previous].slice(-3).map(waveArtist).filter(Boolean),
      );
      const varied = list.filter((e) => !recentArtists.has(waveArtist(e.t)));
      if (varied.length) list = varied;
    }
    // Spread discoveries across different liked tracks as well as artists.
    if (!anchors && !radio.seed && !anti && fresh.includes(list[0])) {
      const rootsUsed = new Set(
        [...radio.past.slice(-4), ...previous]
          .map((t) => radio.sources.get(waveKey(t)))
          .filter(Boolean)
          .slice(-4)
          .map(waveKey),
      );
      const other = list.filter(
        (e) => !rootsUsed.has(waveKey(radio.sources.get(e.key))),
      );
      if (other.length) list = other;
    }
    let best = null,
      priority = Infinity;
    for (const { t, weight } of list) {
      const value =
        (-Math.log(1 - Math.random()) / weight) *
        (last && waveArtist(t) === waveArtist(last) ? 9 : 1);
      if (value < priority) {
        priority = value;
        best = t;
      }
    }
    return best;
  };
}
function wavePath(t) {
  return t?.url?.match(/^https:\/\/soundcloud\.com(\/[\w-]+\/[\w-]+)\/?$/)?.[1];
}
function cancelDiscovery(session = radio) {
  if (!session?.search) return;
  clearTimeout(session.search.timer);
  session.search = null;
  window.ipc?.postMessage("wave:cancel");
}
function discover(pick, warming = false) {
  if (
    !window.ipc ||
    radio.search ||
    (radio.mode === "mix" && state.discoverPct === 0 && !radio.seed) ||
    radio.mode === "known" ||
    (!warming &&
      radio.sinceSearch < (state.infinite && radio.pool.length < 12 ? 1 : 3))
  )
    return;
  const roots = !radio.seed && radio.mode !== "anti" ? waveRoots() : new Map();
  if (
    warming &&
    (!roots.size || radio.searched.size >= Math.min(5, roots.size))
  )
    return;
  if (usesLikes() && !roots.size) return;
  let anchor = roots.size
    ? chooseRoot(roots)
    : radio.seed &&
        wavePath(radio.seed) &&
        !radio.searched.has(waveKey(radio.seed))
      ? radio.seed
      : radio.mode !== "anti" &&
          radio.first &&
          !blocked(current) &&
          wavePath(current) &&
          (!radio.byLikes || current.liked)
        ? current
        : pick([], false, true);
  radio.first = false;
  if (radio.seed && radio.searched.size)
    anchor =
      [current, ...radio.pool].find(
        (t) =>
          radio.sources.has(waveKey(t)) &&
          wavePath(t) &&
          !radio.searched.has(waveKey(t)) &&
          !blocked(t) &&
          !state.taste.hidden.includes(waveKey(t)),
      ) || (wavePath(radio.seed) ? radio.seed : anchor);
  if (
    state.infinite &&
    !roots.size &&
    !radio.byLikes &&
    !radio.seed &&
    radio.mode !== "known" &&
    radio.turn > 0 &&
    (!anchor || radio.turn % 2 === 1)
  ) {
    anchor =
      [current, ...radio.pool].find(
        (t) =>
          radio.sources.has(waveKey(t)) &&
          wavePath(t) &&
          !blocked(t) &&
          !radio.failed.has(waveKey(t)) &&
          !radio.searched.has(waveKey(t)) &&
          !state.taste.hidden.includes(waveKey(t)) &&
          waveArtist(t) !== radio.skipped,
      ) || anchor;
  }
  if (!anchor && radio.searched.size) {
    radio.searched.clear();
    anchor = pick([], false, true);
  }
  if (!anchor) return;
  radio.searched.add(waveKey(anchor));
  const moreRoots = roots.size && radio.searched.size < Math.min(5, roots.size);
  radio.sinceSearch = 0;
  const id = ++waveToken;
  radio.search = {
    id,
    anchor,
    moreRoots,
    timer: setTimeout(() => {
      if (radio?.search?.id !== id) return;
      cancelDiscovery();
      if (moreRoots) discover(null, true);
      if (waveVisible()) list();
    }, 20000),
  };
  window.ipc.postMessage("wave:" + id + ":" + wavePath(anchor));
}
function receiveWave(id, items) {
  if (radio?.search?.id !== id) return;
  const { anchor, timer, moreRoots } = radio.search;
  clearTimeout(timer);
  radio.search = null;
  const existing = waveLibrary();
  const added = [];
  const valid = !usesLikes() || existing.has(waveKey(anchor));
  for (const t of valid ? items : []) {
    if (!radio.seed && radio.mode !== "anti" && added.length >= 12) break;
    const key = waveKey(t);
    if (
      !wavePath(t) ||
      blocked(t) ||
      t.collection ||
      existing.has(key) ||
      radio.sources.has(key)
    )
      continue;
    if (!t.art) t.needsCover = true;
    radio.sources.set(key, anchor);
    added.push(t);
  }
  radio.pool = [...added, ...radio.pool].slice(0, 64);
  const keep = new Set([...radio.pool, ...radio.past, current].map(waveKey));
  for (const k of radio.sources.keys())
    if (!keep.has(k)) radio.sources.delete(k);
  if (added.length && !blend?.audible) refillWave(true);
  if (moreRoots && !radio.search) discover(null, true);
  if (waveVisible()) list();
}
function refillWave(rebuild = false) {
  if (!radio) return;
  const pick = wavePicker();
  if (rebuild) radio.future = [];
  const mode = radio.mode;
  while (radio.future.length < 5) {
    const i = radio.turn + radio.future.length;
    const t = pick(
      [current, ...radio.future],
      mode === "new" ||
        (mode === "mix" &&
          (i * (state.discoverPct ?? 50)) % 100 < (state.discoverPct ?? 50)),
    );
    if (!t) break;
    radio.future.push(t);
  }
  discover(pick);
  if (blend && blend.track !== blendTarget()) stopBlend();
}
function startWave(byLikes = false, seedTrack = null, moment = null) {
  if (
    seedTrack &&
    (blocked(seedTrack) || state.taste.hidden.includes(waveKey(seedTrack)))
  )
    return notify("Этот трек или исполнитель скрыт из волны");
  const original = radio?.original || {
    track: current,
    set: playingSet,
    likes: playingLikes,
  };
  // Keep the old session intact until the new selection has a playable track.
  const previous = radio;
  radio = {
    byLikes,
    original,
    seed: seedTrack,
    moment,
    mode: seedTrack
      ? "new"
      : byLikes && state.taste.mode === "anti"
        ? "mix"
        : state.taste.mode,
    past: [],
    future: [],
    pool: [],
    sources: new Map(),
    heard: new Set(),
    discovered: new Set(),
    searched: new Set(),
    recentRoots: [],
    failed: new Set(),
    turn: 0,
    first: true,
    sinceSearch: 3,
    errors: 0,
  };
  const library = waveLibrary();
  const likedRoots = usesLikes() && radio.mode !== "known" ? waveRoots() : null;
  const first =
    seedTrack ||
    (likedRoots?.size ? chooseRoot(likedRoots) : null) ||
    (!byLikes &&
    radio.mode !== "anti" &&
    current &&
    !blocked(current) &&
    library.has(waveKey(current)) &&
    !state.taste.hidden.includes(waveKey(current)) &&
    (playing ||
      waiting ||
      (!state.taste.history.length &&
        !likes.length &&
        !tracks.some((t) => t.liked) &&
        !tracks.some((t) => !seed.some((s) => s.id === t.id))))
      ? current
      : wavePicker()([], false));
  if (!first) {
    radio = previous;
    if (state.taste.hidden.length || state.blocks.length) {
      notify(
        "Нет доступных треков. Проверь чёрный список и предпочтения волны.",
      );
      return;
    }
    return notify("Добавьте музыку или подключите профиль с лайками");
  }
  cancelDiscovery(previous);
  upNext = null;
  resetShelf();
  playingSet = null;
  playingLikes = inLikes = inSets = favorites = false;
  $("filterBar").hidden = true;
  $("filter").value = "";
  radio.heard.add(waveKey(first));
  if (first === current && (!moment || ready)) {
    if (moment) seek(moment.ms);
    refillWave();
    render();
    if (!playing && !waiting) play();
  } else {
    select(first, true, moment?.ms || 0);
    refillWave();
    list();
  }
  $("queue").scrollTop = 0;
  if (!byLikes) loadMoreLikes();
}
function leaveWave() {
  if (!radio) return;
  if (
    upNext &&
    !upNext.fromSet &&
    !upNext.fromLikes &&
    !tracks.includes(upNext.track)
  )
    upNext = null;
  cancelDiscovery();
  radio = null;
}
function exitWave() {
  const original = radio.original;
  leaveWave();
  playingSet = original.set;
  playingLikes = original.likes && likes.includes(original.track);
  const old =
    playingSet || playingLikes || tracks.includes(original.track)
      ? original.track
      : tracks[0];
  select(old, false);
}
function playWave(dir, chosen = null, exclude = false) {
  if (!radio) return;
  if (blocked(chosen)) chosen = null;
  radio.future = radio.future.filter((x) => !blocked(x));
  let t = chosen;
  if (dir < 0) {
    t = radio.past.pop();
    if (!t) {
      seek(0);
      return;
    }
    radio.future.unshift(current);
    radio.future.length = Math.min(5, radio.future.length);
  } else {
    if (!t && !radio.future.length) refillWave();
    t ??= radio.future.shift();
    if (!t) {
      if (!exclude && !blocked(current) && !radio.failed.has(waveKey(current)))
        t = current;
      else {
        exitWave();
        notify("Больше нет доступных треков для волны");
        return;
      }
    }
    if (!exclude && !sameTrack(t, current)) {
      radio.past.push(current);
      if (radio.past.length > 50) radio.past.shift();
    }
    radio.future = radio.future.filter((x) => !sameTrack(t, x));
    radio.turn++;
    if (radio.turn % 3 === 0) radio.skipped = null;
    if (
      !radio.byLikes &&
      radio.searched.size > Math.max(160, likes.length + hearts().length)
    )
      radio.searched.delete(radio.searched.values().next().value);
    radio.sinceSearch++;
    if (!radio.byLikes && radio.turn % 6 === 0) loadMoreLikes();
  }
  const key = waveKey(t);
  radio.heard.add(key);
  if (radio.sources.has(key)) radio.discovered.add(key);
  select(t, true);
  refillWave(exclude);
  list();
}
function waveFailure() {
  if (!radio || !want) return;
  radio.failed.add(waveKey(current));
  if (++radio.errors > 3) return;
  const id = epoch;
  setTimeout(() => {
    if (radio && epoch === id && !playing && !waiting) playWave(1, null, true);
  }, 750);
}
