"use strict";

const lookLimit = 10;
const lookOptions = { eyes: 3, mark: 3, wear: clothing.wear.length, neck: clothing.neck.length, pin: 4 };
let lookTimer;

function currentLook() {
  const details = {};
  for (const key of Object.keys(lookOptions)) details[key] = state.lumiDetails?.[key] ?? 0;
  return { coat: rareColor() ? state.rare : chosenCoat(), outfit: petStyle().look, details };
}
function lookColor(name) {
  if (name === themeCoat) return themeFur();
  if (Object.hasOwn(coats, name)) return coats[name];
  return rareLooks().find(([label]) => label === name)?.[1];
}
function validLook(item) {
  return Number.isSafeInteger(item?.id) && item.id > 0 &&
    typeof item.name === "string" && item.name.trim() && item.name.length <= 24 &&
    typeof item.coat === "string" && !!lookColor(item.coat) &&
    Number.isInteger(item.outfit) && !!outfits[item.outfit] &&
    Object.entries(lookOptions).every(([key, count]) => {
      const n = item.details?.[key];
      return Number.isInteger(n) && n >= 0 && n < count;
    });
}
function canWearLook(item) {
  return (item.coat === themeCoat || Object.hasOwn(coats, item.coat) ||
      state.unlockedCoats?.includes(item.coat)) &&
    outfits[item.outfit][1] <= petInfo().level &&
    Object.entries(clothing).every(([key, list]) => list[item.details[key]][1] * 60000 <= stats.total);
}
function wearLook(item) {
  if (!item || !canWearLook(item)) return false;
  delete state.rare;
  if (Object.hasOwn(coats, item.coat) || item.coat === themeCoat) state.coat = item.coat;
  else state.rare = item.coat;
  state.outfit = item.outfit;
  // The detail controls keep this reference for as long as the dialog stays open.
  const model = state.lumiDetails ??= {};
  for (const key of Object.keys(lookOptions)) model[key] = item.details[key];
  const box = $("dlgBody");
  if ($("lookbook") && $("libraryDialog").open) {
    for (const b of box.querySelectorAll("[data-coat]"))
      b.setAttribute("aria-pressed", b.dataset.coat === item.coat);
    box.querySelectorAll("[data-outfit-level]").forEach((b, i) =>
      b.setAttribute("aria-pressed", i === item.outfit));
    for (const row of box.querySelectorAll("[data-detail]")) {
      row.querySelectorAll("button").forEach((b, i) =>
        b.setAttribute("aria-pressed", i === model[row.dataset.detail]));
    }
    const svg = box.querySelector(".petDetails summary svg");
    svg.style.color = lookColor(item.coat);
    dressLumi(svg, model);
    refreshLookCards();
  }
  syncMini();
  save();
  return true;
}

// Store the start of the local time slot. A manual change survives a restart
// within that slot, but sleeping through a transition still updates the outfit.
function checkLookTime(now = new Date()) {
  clearTimeout(lookTimer);
  const book = state.lookbook;
  if (!book.auto) return;
  const h = now.getHours(), daytime = h >= 8 && h < 22;
  const start = new Date(now), next = new Date(now);
  start.setHours(daytime ? 8 : h < 8 ? -2 : 22, 0, 0, 0);
  next.setHours(daytime ? 22 : h < 8 ? 8 : 32, 0, 0, 0);
  if (book.period !== start.getTime()) {
    const target = book[daytime ? "day" : "night"];
    book.period = start.getTime();
    if (!wearLook(book.items.find(item => item.id === target))) {
      book.auto = false;
      if ($("lookAuto")) $("lookAuto").checked = false;
      save();
      return;
    }
  }
  lookTimer = setTimeout(checkLookTime, Math.max(100, next - now));
}
function initLookbook() {
  const book = state.lookbook = state.lookbook && typeof state.lookbook === "object" &&
    !Array.isArray(state.lookbook) ? state.lookbook : {};
  const ids = new Set();
  book.items = (Array.isArray(book.items) ? book.items : [])
    .filter(item => validLook(item) && !ids.has(item.id) && ids.add(item.id)).slice(0, lookLimit);
  book.auto = book.auto === true && book.day !== book.night &&
    [book.day, book.night].every(id => book.items.some(item => item.id === id && canWearLook(item)));
  checkLookTime();
  window.addEventListener("focus", () => checkLookTime());
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) checkLookTime();
  });
}

function lookPreview(item) {
  const preview = document.createElement("span");
  preview.className = "lookPreview";
  preview.style.color = lookColor(item.coat);
  preview.dataset.wear = item.details.wear;
  preview.setAttribute("aria-hidden", "true");
  const face = $("careFace").cloneNode(true);
  face.removeAttribute("id");
  face.style.removeProperty("color");
  face.classList.add("lookFace");
  face.dataset.look = item.outfit;
  dressLumi(face, item.details);
  preview.append(document.querySelector("#patPet .careBody").cloneNode(true), face);
  return preview;
}
function refreshLookCards() {
  const panel = $("lookbook");
  if (!panel) return;
  const active = currentLook();
  panel.querySelector(".lookPreview").replaceWith(lookPreview(active));
  const book = state.lookbook;
  panel.querySelectorAll(".wearLook").forEach((button, i) => {
    const item = book.items[i];
    button.disabled = !canWearLook(item);
    button.title = button.disabled ? "Сначала открой все вещи образа" : item.name;
    button.setAttribute("aria-pressed", item.coat === active.coat && item.outfit === active.outfit &&
      Object.keys(lookOptions).every(k => item.details[k] === active.details[k]));
  });
  const auto = $("lookAuto");
  if (auto) {
    for (const select of panel.querySelectorAll("select")) {
      book.items.forEach((item, i) => { select.options[i].disabled = !canWearLook(item); });
    }
    auto.disabled = book.day === book.night ||
      ![book.day, book.night].every(id => book.items.some(item => item.id === id && canWearLook(item)));
  }
}

function mountLookbook(box) {
  const panel = elem(box, "details", "", "lookbook");
  panel.id = "lookbook";
  const header = elem(panel, "summary");
  header.append(lookPreview(currentLook()));
  elem(header, "strong", "Мои образы");
  const count = elem(header, "span");
  const body = elem(panel, "div", "", "lookBody");
  const book = state.lookbook;
  function draw() {
    body.replaceChildren();
    count.textContent = book.items.length + " / " + lookLimit;
    const editor = elem(body, "div", "", "lookEditor");
    editor.hidden = true;
    const add = btn(body, "+ Сохранить текущий образ", () => edit(null), "lookAdd");
    add.hidden = book.items.length >= lookLimit;
    const grid = elem(body, "div", "", "lookGrid");
    for (const item of book.items) {
      const card = elem(grid, "div", "", "lookCard");
      const wear = btn(card, "", () => wearLook(item));
      wear.className = "wearLook";
      wear.append(lookPreview(item));
      elem(wear, "span", item.name, "lookName");
      const editButton = btn(card, "", () => edit(item));
      editButton.className = "editLook";
      editButton.innerHTML = icon("edit");
      editButton.title = "Изменить образ «" + item.name + "»";
      editButton.setAttribute("aria-label", editButton.title);
    }
    if (book.items.length >= 2) drawSchedule();
    refreshLookCards();

    function edit(item) {
      editor.replaceChildren();
      editor.hidden = false;
      add.hidden = true;
      const field = elem(editor, "input");
      field.placeholder = "Название образа";
      field.setAttribute("aria-label", field.placeholder);
      field.maxLength = 24;
      field.value = item?.name || "";
      const error = elem(editor, "small");
      error.setAttribute("role", "alert");
      const accept = btn(editor, item ? "Переименовать" : "Сохранить", () => {
        const name = field.value.trim();
        if (!name) return error.textContent = "Введи название";
        if (book.items.some(other => other !== item && other.name.toLowerCase() === name.toLowerCase()))
          return error.textContent = "Такой образ уже есть";
        const before = book.items;
        if (item) book.items = before.map(entry => entry === item ? {...entry, name} : entry);
        else {
          if (before.length >= lookLimit) return;
          const look = currentLook();
          if (!canWearLook(look)) return error.textContent = "Сначала открой все вещи образа";
          const id = Math.max(0, ...before.map(entry => entry.id)) + 1;
          book.items = [...before, {...look, id, name}];
        }
        if (!save()) {
          book.items = before;
          return error.textContent = "Не удалось сохранить образ";
        }
        draw();
      }, "primary");
      btn(editor, "Отмена", draw);
      if (item) {
        const remove = btn(editor, "Удалить", () => {
          editor.replaceChildren();
          elem(editor, "p", "Удалить образ «" + item.name + "»?" +
            (book.auto && [book.day,book.night].includes(item.id) ? " Автосмена отключится." : ""));
          btn(editor, "Удалить образ", () => {
            const previous = {...book};
            book.items = book.items.filter(entry => entry !== item);
            if ([book.day, book.night].includes(item.id)) book.auto = false;
            if (!save()) Object.assign(book, previous);
            checkLookTime();
            draw();
          }, "warn");
          btn(editor, "Отмена", draw);
        }, "warn");
        remove.title = "Удалить образ";
      }
      field.onkeydown = event => {
        if (event.isComposing) return;
        if (event.key === "Enter") accept.click();
        if (event.key === "Escape") { event.preventDefault(); draw(); }
      };
      field.focus();
      field.select();
    }
  }
  function drawSchedule() {
    const schedule = elem(body, "div", "", "lookTime");
    const has = id => book.items.some(item => item.id === id);
    if (!has(book.day)) book.day = book.items.find(item => item.id !== book.night).id;
    if (!has(book.night)) book.night = book.items.find(item => item.id !== book.day).id;
    const row = option(schedule, "lookAuto", "Менять по времени", book.auto, enabled => {
      book.auto = enabled;
      delete book.period;
      checkLookTime();
    });
    const auto = row.querySelector("input");
    const fields = elem(schedule, "div", "", "lookTimes");
    for (const [slot, label] of [["day","День · 08:00"], ["night","Ночь · 22:00"]]) {
      const wrap = elem(fields, "label", label);
      const select = elem(wrap, "select");
      select.id = "look-" + slot;
      for (const item of book.items) select.add(new Option(item.name, item.id));
      select.value = String(book[slot]);
      select.onchange = () => {
        const other = slot === "day" ? "night" : "day";
        const id = Number(select.value);
        if (book[other] === id) {
          book[other] = book[slot];
          $("look-" + other).value = String(book[other]);
        }
        book[slot] = id;
        refreshLookCards();
        if (auto.disabled) auto.checked = book.auto = false;
        delete book.period;
        checkLookTime();
        save();
      };
    }
  }
  draw();
}
