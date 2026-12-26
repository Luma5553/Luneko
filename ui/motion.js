"use strict";
// Both windows render the same optional markings over the base face.
function dressLumi(svg, details = {}) {
  const eyes = ["#211935", "#125e60", "#894311"][details.eyes] || "#211935";
  svg.querySelector(".openEyes").style.fill = eyes;
  svg.querySelector(".closedEyes").style.stroke = eyes;
  const signature = [details.mark, details.neck, details.pin].join("/");
  if (svg.dataset.details === signature) return;
  svg.dataset.details = signature;
  svg.querySelector(".marking")?.remove();
  svg.querySelector(".neckwear")?.remove();
  svg.querySelector(".hairpin")?.remove();
  const mark = [
    "",
    '<path d="M16 10.1l1 4M20 9.5v5M24 10.1l-1 4" stroke="#48335c" opacity=".6" stroke-width="2.1" stroke-linecap="round"/>',
    '<path d="M20 9.5h3.8l-3.1 3.6h2.5l-5.8 5.2 1.6-4h-2.2Z" fill="#ffe478" stroke="#854f38" stroke-width=".65" stroke-linejoin="round"/>',
  ][Number(details.mark)];
  const neck = [
    "",
    '<path d="M12 32Q8 31 11 39L20 36L29 39Q32 31 28 32L20 35Z" fill="#ff80ae" stroke="#993b67" stroke-width=".7"/><circle cx="20" cy="35.5" r="2.5" fill="#ffd7eb"/>',
    '<path d="M10 31Q20 36 30 31" fill="none" stroke="#5d4477" stroke-width="2.5" stroke-linecap="round"/><circle cx="20" cy="36" r="3.1" fill="#ffce71" stroke="#a26833" stroke-width=".6"/><path d="M19 37h2" stroke="#633733" stroke-width="1"/>',
    '<path fill="#e65368" d="M9 30Q20 35 31 30L30 35L26 36L29 40H23L21 36Q14 37 9 34Z"/><path stroke="#ffce99" stroke-width="1.6" d="M14 32v4m5-3v3m6-4v4"/>',
    '<path fill="#32c9ae" stroke="#126672" stroke-width=".7" d="M9 30Q20 35 31 30L20 40Z"/><path fill="#fff8cd" d="M20 33l2 2-2 2-2-2Z"/>',
    '<path fill="#3967c5" stroke="#e2faff" d="M9 30L20 36L31 30L29 37L20 39L11 37Z"/><path fill="#ff7882" d="M15 34l5 2 5-2v5l-5-2-5 2Z"/>',
    '<path fill="#9d83fa" stroke="#5646af" d="M7 29Q20 36 33 29L31 35L35 40H5L9 35Z"/><path stroke="white" stroke-width="1.3" d="M17 34v5m6-5v5"/>',
    '<path fill="#fff4e5" stroke="#c696aa" d="M9 30Q20 35 31 30Q34 37 27 36Q25 41 20 38Q15 41 13 36Q6 37 9 30Z"/><circle cx="20" cy="35" r="2.6" fill="#de6fa0"/>',
  ][Number(details.neck)];
  const pin = [
    "",
    '<path d="M0 -3V3M-3 0H3" stroke="#ff87bc" stroke-width="4" stroke-linecap="round"/><circle r="2" fill="#fff5ab"/>',
    '<path d="M0-5L1.5-1.6L5-1L2 1.2L3 5L0 3L-3 5L-2 1.2L-5-1L-1.5-1.6Z" fill="#ffe279" stroke="#ac6834" stroke-width=".6"/>',
    '<path d="M0 4C-10-2-3-7 0-3C3-7 10-2 0 4" fill="#fa6096" stroke="#b63065" stroke-width=".6"/>',
  ][Number(details.pin)];
  if (mark)
    svg
      .querySelector(".face")
      .insertAdjacentHTML("afterend", '<g class="marking">' + mark + "</g>");
  if (neck)
    svg.insertAdjacentHTML("beforeend", '<g class="neckwear">' + neck + "</g>");
  if (pin)
    svg.insertAdjacentHTML("beforeend", '<g class="hairpin" transform="translate(30 11)">' + pin + "</g>");
}
// Main window and mini player each own their animations and playback state.
const motion = (() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const meter = document.getElementById("meter");
  if (document.getElementById("brand")) {
    meter.setAttribute("viewBox", "-11 -15 64 66");
    meter.innerHTML =
      '<path d="M-5 14 L-5 -9 Q-5 -13 -1 -10 L12 0 Q21 -3 30 0 L43 -10 Q47 -13 47 -9 L47 14 M-4 31 Q0 46 21 46 T46 31" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>';
  }
  const idle = [10, 19, 28, 19, 10];
  const bars = idle.map((height, i) => {
    const line = document.createElementNS(meter.namespaceURI, "path");
    line.setAttribute("d", `M${3 + 9 * i} ${21 - height / 2}v${height}`);
    line.setAttribute("vector-effect", "non-scaling-stroke");
    line.style.transformBox = "fill-box";
    line.style.transformOrigin = "center";
    meter.append(line);
    return line;
  });
  let live = false,
    rate = 1,
    loops = [],
    settling = [],
    settleTimer;
  function stopSettling() {
    clearTimeout(settleTimer);
    for (const animation of settling) animation.cancel();
    settling = [];
  }
  function update() {
    if (
      reduced.matches ||
      document.hidden ||
      document.body.classList.contains("gaming")
    ) {
      stopSettling();
      loops.forEach((a) => a.cancel());
      loops = [];
    } else if (live && !loops.length) {
      stopSettling();
      loops = bars.map((bar, i) => {
        // One slow wave, with a small phase offset between adjacent bars.
        return bar.animate(
          [
            { transform: "scaleY(1)", easing: "ease-in-out" },
            { transform: "scaleY(0.73)", easing: "ease-in-out" },
            { transform: "scaleY(1.16)", easing: "ease-in-out" },
            { transform: "scaleY(1)" },
          ],
          {
            duration: 2350,
            delay: i * 145,
            iterations: Infinity,
          },
        );
      });
    } else if (!live && loops.length) {
      const positions = bars.map((bar) => getComputedStyle(bar).transform);
      settling = loops.map((a, i) => {
        a.cancel();
        return bars[i].animate([{ transform: positions[i] }, { transform: "none" }], {
          duration: 230,
          easing: "ease-out",
        });
      });
      loops = [];
      // WebView may suspend the animation timeline while the window is obscured.
      settleTimer = setTimeout(stopSettling, 250);
    }
    for (const a of loops)
      a.updatePlaybackRate(Math.min(1.1, Math.max(0.85, rate)));
  }
  reduced.addEventListener("change", update);
  document.addEventListener("visibilitychange", update);
  function effect(el, frames, duration) {
    if (
      !el ||
      reduced.matches ||
      document.hidden ||
      document.body.classList.contains("gaming")
    )
      return;
    return el.animate(frames, {
      duration,
      easing: "cubic-bezier(.2,.8,.25,1)",
    });
  }
  return {
    update,
    playback(active, speed) {
      if (active === live && rate === (speed || 1)) return;
      live = active;
      rate = speed || 1;
      update();
    },
    enter(el) {
      effect(
        el,
        [
          { opacity: 0, transform: "translateY(7px)" },
          { opacity: 1, transform: "none" },
        ],
        295,
      );
    },
    heart(el, on) {
      effect(
        el?.querySelector("svg"),
        (on ? [0.64, 1.24, 0.96, 1] : [1, 0.75, 1]).map((n) => ({
          transform: "scale(" + n + ")",
        })),
        on ? 370 : 210,
      );
    },
    fadeOut(el) {
      const fade = effect(el, [{ opacity: 1 }, { opacity: 0 }], 320);
      if (fade) fade.onfinish = () => el.remove();
      else el.remove();
    },
  };
})();
