// WebView2 playback preference. Apply only to media in the official embedded player.
(() => {
  if (
    location.origin !== "https://w.soundcloud.com" ||
    !location.pathname.startsWith("/player/") ||
    parent === window
  )
    return;
  const client = "https://luma.localhost";
  let rate = 1;
  // Keep the embedded media quiet until the owning player supplies its level.
  let ceiling = 0;
  function limit(el) {
    if (el.volume > ceiling + 1e-7) el.volume = ceiling;
  }
  const media = new Set();
  function apply(el) {
    limit(el);
    if (!el.paused) window.lumaFX?.connect(el);
    el.preservesPitch = rate === 1;
    if (el.playbackRate !== rate) el.playbackRate = rate;
    parent.postMessage(
      {
        kind: "luma-rate",
        value: el.playbackRate,
        preserves: el.preservesPitch,
      },
      client,
    );
  }
  function watch(el) {
    if (!media.has(el)) {
      media.add(el);
      el.addEventListener("volumechange", () => limit(el));
      el.addEventListener("playing", () => apply(el));
      el.addEventListener("loadedmetadata", () => apply(el));
    }
    apply(el);
  }
  // The widget also uses Audio objects outside the DOM.
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (...args) {
    watch(this);
    return play.apply(this, args);
  };
  addEventListener("message", (e) => {
    if (e.origin !== client || e.source !== parent) return;
    const value = e.data?.value;
    if (e.data?.kind === "luma-studio") {
      window.lumaFX?.set(value, !!e.data.visual);
      media.forEach(apply);
      return;
    }
    if (e.data?.kind === "luma-level") {
      if (!Number.isFinite(value) || value < 0 || value > 1) return;
      ceiling = value;
      for (const el of media) el.volume = value;
      return;
    }
    if (e.data?.kind !== "luma-tempo") return;
    if (!Number.isFinite(value) || value < 0.5 || value > 1.5) return;
    rate = value;
    media.forEach(apply);
    document.querySelectorAll("audio,video").forEach(watch);
  });
})();
