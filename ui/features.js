"use strict";
function setFull(active) {
  if (active === document.body.classList.contains("cinema")) return;
  closeSettings();
  $("opacityBox").hidden = $("menu").hidden = true;
  showWidget(false);
  const btn = $("fullscreen");
  btn.setAttribute("aria-pressed", active);
  btn.title = active
    ? "Выйти из полноэкранного режима (Esc)"
    : "На весь экран (F11)";
  btn.setAttribute("aria-label", btn.title);
  btn.innerHTML = icon(active ? "shrink" : "expand");
  document.body.classList.toggle("cinema", active);
  
  renderWash();
  syncStudio();
  window.ipc?.postMessage(active ? "window:full" : "window:normal");
  if (active) window.scrollTo(0, 0);
}
function initFeatures() {
  const intro = $("intro");
  const skip = () => intro.remove();
  intro.onanimationend = (e) => {
    if (e.target === intro) skip();
  };
  window.addEventListener("pointerdown", skip, { once: true, capture: true });
  window.addEventListener("keydown", skip, { once: true });
  setTimeout(skip, 1500);
  $("fullscreen").onclick = () =>
    setFull(!document.body.classList.contains("cinema"));
  $("art").ondblclick = () => {
    if (document.body.classList.contains("cinema")) setFull(false);
  };
  state.blocks ??= [];
  state.toTray ??= true;
  state.blend ??= true;
  state.fadeSeconds ??= 4;
  function refresh() {
    $("toTray").checked = state.toTray;
    $("minimize").title = "Свернуть на панель задач";
    $("exit").title = state.toTray ? "Свернуть в трей" : "Закрыть Luneko";
    for (const id of ["minimize", "exit"])
      $(id).setAttribute("aria-label", $(id).title);
    $("blend").checked = state.blend;
    $("blendDuration").hidden = !state.blend;
    for (const b of $("blendDuration").children)
      b.setAttribute(
        "aria-pressed",
        Number(b.dataset.seconds) === state.fadeSeconds,
      );
  }
  for (const key of ["blend", "toTray"])
    $(key).onchange = () => {
      state[key] = $(key).checked;
      if (!state.blend) stopBlend();
      refresh();
      save();
    };
  for (const b of $("blendDuration").children)
    b.onclick = () => {
      state.fadeSeconds = Number(b.dataset.seconds);
      refresh();
      save();
    };
  $("defaults").addEventListener("click", () => {
    state.blend = true;
    state.fadeSeconds = 4;
    refresh();
    save();
  });
  $("blockList").onclick = () => {
    closeSettings();
    showBlocks();
  };
  $("art").oncontextmenu = (e) => {
    e.preventDefault();
    if (current) menu(current, $("art"));
  };
  $("art").title = "Правая кнопка — действия с треком";
  refresh();
  initWrapped();
}
function blocked(t, kind) {
  return (
    !!t &&
    (state.blocks || []).some(
      (b) =>
        (!kind || kind === b.kind) &&
        (b.kind === "artist"
          ? waveArtist(t) === b.key
          : b.id === t.id || b.key === waveKey(t)),
    )
  );
}
function changeBlock(t, kind) {
  const key = kind === "artist" ? waveArtist(t) : waveKey(t);
  const old = state.blocks.find(
    (b) =>
      b.kind === kind && (b.key === key || (kind === "track" && b.id === t.id)),
  );
  if (old) state.blocks.splice(state.blocks.indexOf(old), 1);
  else
    state.blocks.unshift({
      kind,
      key,
      id: t.id,
      name: kind === "artist" ? t.artist : t.title + " · " + t.artist,
    });
  updateBlocks();
  notify(old ? "Снова доступно в волне" : "Скрыто из волны и радио");
}
function updateBlocks() {
  if (blend && radio && blocked(blend.track)) stopBlend();
  if (radio) {
    cancelDiscovery();
    if (blocked(upNext?.track)) upNext = null;
    radio.past = radio.past.filter((x) => !blocked(x));
    radio.future = radio.future.filter((x) => !blocked(x));
    if (blocked(radio.seed)) {
      radio.seed = null;
      radio.moment = null;
      radio.mode = state.taste.mode;
    }
    radio.sinceSearch = 3;
    if (blocked(current)) playWave(1, null, true);
    else refillWave(true);
  }
  list();
  save();
}
function showBlocks() {
  const box = dlg("Чёрный список");
  elem(
    box,
    "p",
    "Волна и радио пропускают эти записи. Вручную их можно слушать как обычно.",
  );
  if (!state.blocks.length) elem(box, "h3", "Список пуст");
  for (const [kind, label] of [
    ["artist", "Исполнители"],
    ["track", "Треки"],
  ]) {
    const entries = state.blocks.filter((b) => b.kind === kind);
    if (!entries.length) continue;
    elem(box, "h3", label);
    for (const b of entries) {
      const r = elem(box, "div", "", "rank");
      text(elem(r, "span", ""), b.name);
      btn(r, "Вернуть", () => {
        state.blocks.splice(state.blocks.indexOf(b), 1);
        updateBlocks();
        showBlocks();
      });
    }
  }
}
function enableReorder(row, t, items) {
  row.classList.add("movable");
  row.onpointerdown = (e) => {
    if (
      e.button !== 0 ||
      e.target.closest("button") ||
      e.pointerType === "touch"
    )
      return;
    const queue = $("queue"),
      start = e.clientY;
    const pointer=e.pointerId, events=new AbortController();
    let ghost,
      slot,
      active = false,
      over = null,
      after = false,
      y = start,
      scroll;
    const escape = (event) => {
      if (event.key === "Escape") {
        event.stopImmediatePropagation();
        end();
      }
    };
    function position() {
      if (!row.isConnected) return end();
      const bounds = queue.getBoundingClientRect();
      let target = document
        .elementFromPoint(
          bounds.left + 30,
          Math.max(bounds.top + 4, Math.min(bounds.bottom - 4, y)),
        )
        ?.closest(".movable");
      if (!target && items !== radio?.future)
        target = y > start ? queue.lastElementChild : queue.firstElementChild;
      if (!target) target = queue.querySelector(".movable");
      over?.classList.remove("above", "below");
      over = target === row ? null : target;
      if (over) {
        const rect = over.getBoundingClientRect();
        after = y > rect.top + rect.height / 2;
        over.classList.add(after ? "below" : "above");
      }
      const targetIndex = items.indexOf(
        over?.querySelector(".rowHeart")?.track,
      );
      const index = items.indexOf(t);
      const destination =
        targetIndex < 0
          ? index
          : targetIndex + Number(after) - Number(index < targetIndex);
      slot.textContent = "№ " + (1 + destination);
      ghost.style.top =
        Math.max(
          6,
          Math.min(
            innerHeight - 65,
            y > bounds.bottom - 105 ? y - 105 : y + 46,
          ),
        ) + "px";
    }
    function end() {
      events.abort();
      clearInterval(scroll);
      window.removeEventListener("blur", end);
      window.removeEventListener("keydown", escape, true);
      ghost?.remove();
      document.body.classList.remove("sorting");
      row.onpointermove =
        row.onpointerup =
        row.onpointercancel =
        row.onlostpointercapture =
          null;
      if(row.hasPointerCapture(pointer))row.releasePointerCapture(pointer);
      row.classList.remove("moving");
      over?.classList.remove("above", "below");
      if (active) {
        row.addEventListener("click", (e) => e.stopImmediatePropagation(), {
          capture: true,
          once: true,
          signal: AbortSignal.timeout(100),
        });
      }
    }
    const moveRow = (m) => {
      if(m.pointerId!==pointer)return;
      if(!(m.buttons&1)||!row.isConnected)return end();
      y = m.clientY;
      if (!active && Math.abs(y - start) < 8) return;
      if (!active) {
        row.setPointerCapture(pointer);
        active = true;
        const bounds = queue.getBoundingClientRect();
        ghost = elem(document.body, "div", "", "dragCard");
        ghost.setAttribute("aria-hidden", "true");
        ghost.style.width = Math.min(330, bounds.width - 24) + "px";
        ghost.append(cover(t), row.querySelector(".info").cloneNode(true));
        slot = elem(ghost, "strong", "");
        document.body.classList.add("sorting");

        window.addEventListener("keydown", escape, true);
        row.classList.add("moving");
        scroll = setInterval(() => {
          if (!row.isConnected) return end();
          const r = queue.getBoundingClientRect();
          if (y < r.top + 28 || y > r.bottom - 28) {
            queue.scrollTop += y < r.top + 28 ? -12 : 12;
            position();
          }
        }, 30);
      }
      const r = queue.getBoundingClientRect();
      ghost.style.left =
        Math.max(
          r.left + 8,
          Math.min(m.clientX - 36, r.right - ghost.offsetWidth - 12),
        ) + "px";
      position();
    };
    const dropRow = (e) => {
      if(e.pointerId!==pointer)return;
      const dest = over?.querySelector(".rowHeart")?.track;
      end();
      if (!active || !dest || !items.includes(dest) || !items.includes(t))
        return;
      const top = queue.scrollTop;
      items.splice(items.indexOf(t), 1);
      items.splice(items.indexOf(dest) + Number(after), 0, t);
      if (items === hearts()) syncHeartOrder();
      if (blend && blend.track !== blendTarget()) stopBlend();
      list();
      save();
      queue.scrollTop = top;
      const moved = Array.from(queue.children).find(
        (r) => r.querySelector(".rowHeart")?.track === t,
      );
      moved?.classList.add("landed");
    };
    const config={signal:events.signal}
    window.addEventListener("pointermove",moveRow,config)
    window.addEventListener("pointerup",dropRow,config)
    window.addEventListener("pointercancel",end,config)
    window.addEventListener("blur",end,config)
    row.onlostpointercapture=end;
  };
}
// Daily counts stay separate from the 300-entry history.
function initWrapped() {
  const migrate = !stats.wrap;
  stats.wrap ??= {};
  if (migrate) {
    for (const e of stats.events)
      recordWrap(e.track, 0, true, new Date(e.time));
    persistStats();
  }
}
function recordWrap(t, ms, start = false, date = new Date()) {
  const key = dayKey(date),
    days = stats.wrap;
  if (!days[key]) {
    days[key] = {};
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 366);
    for (const d of Object.keys(days)) {
      const [y, m, n] = d.split("-").map(Number);
      if (new Date(y, m - 1, n) < cutoff) delete days[d];
    }
    if (!days[key]) return;
  }
  const item = (days[key]["$" + t.id] ??= {
    title: t.title,
    artist: t.artist || "Без исполнителя",
    plays: 0,
    ms: 0,
  });
  if (start) item.plays++;
  item.ms += Math.round(ms);
}
function wrapped(period = 7) {
  const box = dlg("Luneko Wrapped");
  const tabs = elem(box, "div", "", "segments");
  for (const [n, label] of [
    [7, "7 дней"],
    [30, "30 дней"],
    [365, "365 дней"],
  ]) {
    const b = elem(tabs, "button", label);
    b.setAttribute("aria-pressed", period === n);
    b.onclick = () => wrapped(n);
  }
  const byTrack = new Map(),
    artists = new Map(),
    days = [];
  let plays = 0,
    total = 0;
  for (let i = period - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = dayKey(d),
      ms = stats.days[key] || 0;
    days.push({ d, ms });
    total += ms;
    for (const [id, x] of Object.entries(stats.wrap[key] || {})) {
      plays += x.plays;
      for (const [group, k, label] of [
        [byTrack, id, x.title + " · " + x.artist],
        [artists, x.artist.toLowerCase(), x.artist],
      ]) {
        const data = group.get(k) || { label, plays: 0, ms: 0 };
        data.plays += x.plays;
        data.ms += x.ms;
        group.set(k, data);
      }
    }
  }
  const summary = elem(box, "div", "", "wrapCard");
  const format = (d) =>
    d.toLocaleDateString("ru", { day: "numeric", month: "short" });
  elem(summary, "small", format(days[0].d) + " — " + format(days.at(-1).d));
  elem(summary, "strong", timeLabel(total));
  elem(
    summary,
    "div",
    "Запусков · " + plays + "     Исполнителей · " + artists.size,
  );
  const peak = days.reduce((a, b) => (a.ms > b.ms ? a : b));
  const plot = elem(summary, "div", "", "wrapChart");
  const size = period === 365 ? 7 : 1;
  for (let i = 0; i < days.length; i += size) {
    const group = days.slice(i, i + size);
    const ms = Math.max(...group.map((x) => x.ms));
    const col = elem(plot, "i", "");
    col.style.height = 3 + Math.round((42 * ms) / Math.max(1, peak.ms)) + "px";
    col.title = format(group[0].d) + " · " + timeLabel(ms);
  }
  if (total)
    elem(
      summary,
      "small",
      "Самый музыкальный день · " + format(peak.d) + " · " + timeLabel(peak.ms),
    );
  if (!byTrack.size) elem(box, "p", "Включи музыку, чтобы увидеть свои итоги.");
  for (const [title, group] of [
    ["Топ треков", byTrack],
    ["Топ исполнителей", artists],
  ]) {
    if (!group.size) continue;
    elem(box, "h3", title);
    [...group.values()]
      .sort((a, b) => b.plays - a.plays || b.ms - a.ms)
      .slice(0, 5)
      .forEach((x, i) => {
        const row = elem(box, "div", "", "rank");
        text(elem(row, "span", ""), i + 1 + "   " + x.label);
        elem(row, "span", x.plays ? x.plays + " ×" : timeLabel(x.ms));
      });
  }
  btn(box, "К статистике", () => guestPanel());
  motion.enter(summary);
}
