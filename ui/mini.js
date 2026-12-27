"use strict";
const $ = (id) => document.getElementById(id);
const remote = new BroadcastChannel("luma-mini");
let petTimer;
$("hideIsland").onclick = () => {
  collapseIsland();
  remote.postMessage("hide");
};
const kitten = $("pet");
let paw = null,
  ear = false;
kitten.onpointerdown = (e) => {
  if (e.button !== 0) return;
  const r = kitten.getBoundingClientRect();
  ear = false;
  paw = e.clientY < r.top + r.height * 0.5 ? e.clientY : null;
  kitten.setPointerCapture(e.pointerId);
};
kitten.onpointermove = (e) => {
  if (paw === null || !(e.buttons & 1)) return;
  const dist = Math.min(8, Math.abs(e.clientY - paw));
  ear = ear || dist > 3;
  kitten.querySelector(".face").style.transform =
    "scaleY(" + (1 + dist * 0.023) + ")";
};
kitten.onlostpointercapture = () => {
  paw = null;
  kitten.querySelector(".face").style.transform = "";
};
kitten.oncontextmenu = (e) => {
  e.preventDefault();
  remote.postMessage("feed");petReply("За рыбкой!");
};
kitten.onclick = () => petReply(ear ? "Щекотно!" : "Мур-р ♡");
function petReply(line) {
  if (!last?.pet) return;
  clearTimeout(petTimer);
  $("petTip").textContent = line;
  $("petTip").classList.add("show");
  if (
    !document.body.classList.contains("gaming") &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    $("pet").animate(
      [
        { transform: "scale(1)" },
        { transform: "translateY(-1px) scale(1.06)" },
        { transform: "scale(1)" },
      ],
      { duration: 260 },
    );
  petTimer = setTimeout(() => $("petTip").classList.remove("show"), 1300);
}
let coverGeneration = 0;
function changeCover(url) {
  const generation = ++coverGeneration;
  const box = $("cover");
  box.classList.remove("pouring");
  box.querySelectorAll(".leaving").forEach((i) => i.remove());
  const old = box.querySelector("img");
  if (!url) {
    old?.remove();
    return;
  }
  const next = new Image();
  next.alt = "";
  next.onload = () => {
    if (generation !== coverGeneration) return;
    if (last?.stream || matchMedia("(prefers-reduced-motion: reduce)").matches) old?.remove();
    else {
      if (old) {
        old.className = "leaving";
        setTimeout(() => old.remove(), 620);
      }
      next.className = "arriving";
      box.classList.add("pouring");
    }
    box.append(next);
  };
  next.onerror = () => {
    if (generation === coverGeneration) old?.remove();
  };
  next.src = url;
}
let hideTimer,
  shrinkTimer,
  sliding = false;
function expandIsland() {
  clearTimeout(hideTimer);
  clearTimeout(shrinkTimer);
  if (document.body.classList.contains("expanded")) return;
  window.ipc?.postMessage("expand");
  document.body.classList.add("expanded");
  $("sliders").inert = false;
  remote.postMessage("status");
}
function collapseIsland() {
  clearTimeout(hideTimer);
  document.body.classList.remove("expanded");
  $("sliders").inert = true;
  clearTimeout(shrinkTimer);
  shrinkTimer = setTimeout(() => window.ipc?.postMessage("collapse"), 200);
}
document.documentElement.onpointerenter = expandIsland;
document.documentElement.onpointerleave = () => {
  if (!sliding) hideTimer = setTimeout(collapseIsland, 280);
};
const stamp = (ms) =>
  Math.floor(ms / 60000) +
  ":" +
  String(Math.floor(ms / 1000) % 60).padStart(2, "0");
function fill(input) {
  input.style.setProperty("--amount", (100 * input.value) / input.max + "%");
}
function displayTime(ms, duration) {
  if (sliding === "scrub") return;
  $("elapsed").textContent = stamp(ms || 0);
  $("length").textContent = stamp(duration || 0);
  $("scrub").disabled = !duration;
  $("scrub").value = duration ? (ms / duration) * 1000 : 0;
  fill($("scrub"));
}
for (const id of ["scrub", "loud"]) {
  const input = $(id);
  input.onpointerdown = (e) => {
    sliding = id;
    input.setPointerCapture(e.pointerId);
  };
  input.onlostpointercapture = () => {
    sliding = false;
    if (!document.documentElement.matches(":hover"))
      document.documentElement.onpointerleave();
  };
  input.oninput = () => {
    fill(input);
    if (id === "loud") remote.postMessage({ volume: Number(input.value) });
    else
      $("elapsed").textContent = stamp(
        ((last?.duration || 0) * input.value) / 1000,
      );
  };
  if (id === "scrub")
    input.onchange = () =>
      remote.postMessage({
        seek: Number(input.value) / 1000,
        trackId: last?.trackId,
      });
}
const buttons = ["prev", "play", "next", "heart"];
for (const id of buttons) $(id).onclick = () => remote.postMessage(id);
let origin = null,
  moved = false;
$("restore").onpointerdown = (e) => {
  if (e.button !== 0) return;
  origin = [e.screenX, e.screenY];
  moved = false;
  e.currentTarget.setPointerCapture(e.pointerId);
};
$("restore").onpointermove = (e) => {
  if (
    !origin ||
    !(e.buttons & 1) ||
    Math.hypot(e.screenX - origin[0], e.screenY - origin[1]) < 4
  )
    return;
  origin = null;
  moved = true;
  e.currentTarget.releasePointerCapture(e.pointerId);
  window.ipc?.postMessage("drag");
};
$("restore").onpointerup = $("restore").onpointercancel = () => (origin = null);
$("restore").onclick = (e) => {
  if (!moved || e.detail === 0) window.ipc?.postMessage("restore");
};
let art, last;
remote.onmessage = ({ data }) => {
  if (data?.emotion) {
    if (kitten.hidden || document.body.classList.contains("gaming")) return;
    if (data.emotion === "switch" && ["skip","annoyed","dizzy"].includes(kitten.dataset.mood)) return;
    kitten.dataset.mood = data.emotion;
    clearTimeout(kitten.emotionTimer);
    kitten.emotionTimer = setTimeout(() => delete kitten.dataset.mood, 1350);
    return;
  }
  if (data?.clock && data.trackId === last?.trackId) {
    displayTime(data.pos, data.duration);
    return;
  }
  if (!data || typeof data.title !== "string") return;
  const design = data.layout || {};
  document.body.dataset.skin = design.skin || "glass";
  document.body.classList.toggle("compact",!!design.compact||design.skin==="compact");
  document.body.style.setProperty("--glassAlpha",(100-(design.transparency??20))+"%");
  kitten.classList.toggle("loud",data.playing&&data.volume>=80);
  document.body.classList.toggle("gaming", !!data.gaming);
  motion.update();
  document.querySelector("main").style.borderRadius =
    (design.radius || 27) + "px";
  for (const id of ["prev", "next", "heart", "cover"])
    $(id).style.display = design[id] === false ? "none" : "";
  displayTime(data.pos, data.duration);
  if (sliding !== "loud") {
    $("loud").value = data.volume;
    $("loud").title = "Громкость · " + data.volume + "%";
    fill($("loud"));
  }
  const live = data.playing && !data.waiting;
  $("pet").hidden = !data.pet;
  if (last?.trackId !== data.trackId) $("petTip").classList.remove("show");
  if (data.pet) {
    $("pet").title = data.pet.description;
    kitten.dataset.look = data.pet.look;
    kitten.dataset.feel = data.pet.feeling;
    kitten.style.color = data.pet.fur;
    dressLumi(kitten.querySelector("svg"), data.pet.details);
    kitten.style.setProperty("--pace", data.pet.pace + "s");
    for (let i = 2; i <= 5; i++)
      $("pet").classList.toggle(
        "stage" + i,
        i === 3
          ? data.pet.look === 3
          : i === 5
            ? data.pet.look === 4
            : data.pet.level >= i,
      );
  } else $("petTip").classList.remove("show");
  document.body.classList.toggle("live", live);
  motion.playback(live, data.rate);
  if (!data.stream && last && last.trackId !== data.trackId) motion.enter($("label"));
  else if (last && last.liked !== data.liked)
    motion.heart($("heart"), data.liked);
  last = data;
  for (const id of buttons) $(id).disabled = data.empty;
  $("name").textContent = data.title;
  $("artist").textContent =
    (data.rate && data.rate !== 1
      ? data.rate.toFixed(2).replace(".", ",") + "× · "
      : "") + data.artist;
  if (/^#[0-9a-f]{6}$/i.test(data.accent)) {
    document.body.style.setProperty("--accent", data.accent);
    $("play").style.background =
      "color-mix(in srgb, " + data.accent + ", white 32%)";
  }
  $("restore").title =
    data.title + " · Нажми, чтобы открыть Luneko, или перетащи";
  $("heart").title = data.liked ? "Убрать из лайков" : "В лайки";
  $("heart").setAttribute("aria-pressed", !!data.liked);
  if (art !== data.art) {
    art = data.art;
    changeCover(art);
  }
  $("play").title = data.waiting || data.playing ? "Пауза" : "Воспроизвести";
  $("play").innerHTML = data.waiting
    ? '<svg class="wait" viewBox="0 0 24 24"><path fill="none" stroke-width="2.5" d="M21 12a9 9 0 1 1-9-9"/></svg>'
    : '<svg viewBox="0 0 24 24"><path d="' +
      (data.playing
        ? "M6 4h3.5v16H6zM14.5 4H18v16h-3.5z"
        : "M7 4L20 12 7 20Z") +
      '"/></svg>';
};
remote.postMessage("status");
