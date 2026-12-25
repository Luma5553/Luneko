"use strict";
// Both windows render the same optional markings over the base face.
function dressLumi(svg, details = {}) {
  const eyes = ["#211935", "#125e60", "#894311"][details.eyes] || "#211935";
  svg.querySelector(".openEyes").style.fill = eyes;
  svg.querySelector(".closedEyes").style.stroke = eyes;
  const signature = [details.mark, details.neck].join("/");
  if (svg.dataset.details === signature) return;
  svg.dataset.details = signature;
  svg.querySelector(".marking")?.remove();
  svg.querySelector(".neckwear")?.remove();
  const mark = [
    "",
    '<path d="M16 10.1l1 4M20 9.5v5M24 10.1l-1 4" stroke="#48335c" opacity=".6" stroke-width="2.1" stroke-linecap="round"/>',
    '<path d="M21 10a3.1 3.1 0 1 0 2.5 4.7A3.5 3.5 0 0 1 21 10" fill="#fff5be" stroke="#775576" stroke-width=".5"/>',
  ][Number(details.mark)];
  const neck = [
    "",
    '<path d="M12 32Q8 31 11 39L20 36L29 39Q32 31 28 32L20 35Z" fill="#ff80ae" stroke="#993b67" stroke-width=".7"/><circle cx="20" cy="35.5" r="2.5" fill="#ffd7eb"/>',
    '<path d="M10 31Q20 36 30 31" fill="none" stroke="#5d4477" stroke-width="2.5" stroke-linecap="round"/><circle cx="20" cy="36" r="3.1" fill="#ffce71" stroke="#a26833" stroke-width=".6"/><path d="M19 37h2" stroke="#633733" stroke-width="1"/>',
  ][Number(details.neck)];
  if (mark)
    svg
      .querySelector(".face")
      .insertAdjacentHTML("afterend", '<g class="marking">' + mark + "</g>");
  if (neck)
    svg.insertAdjacentHTML("beforeend", '<g class="neckwear">' + neck + "</g>");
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
