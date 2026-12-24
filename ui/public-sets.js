// Read the public links displayed on the profile's Playlists page.
(() => {
  if (window !== top || location.origin !== "https://soundcloud.com") return;
  const match = location.pathname.match(/^\/([a-z0-9_-]+)\/sets\/?$/i);
  if (!match) return;
  const prefix = "/" + match[1].toLowerCase() + "/sets/";
  const results = new Map();
  let passes = 0,
    stable = 0,
    timer;
  function scan() {
    const size = results.size;
    for (const a of document.links) {
      if (
        a.origin !== location.origin ||
        !a.pathname.toLowerCase().startsWith(prefix)
      )
        continue;
      const key = a.pathname.slice(prefix.length);
      if (!/^[a-z0-9_-]+$/i.test(key)) continue;
      const item = results.get(key) || { key };
      const name = a.textContent.trim();
      if (name && !item.title) item.title = name.slice(0, 200);
      const img = a.querySelector("img[src], [style*='background-image']");
      if (img && !item.art) {
        const src =
          img.src ||
          getComputedStyle(img).backgroundImage.match(
            /url\(["']?(https:[^"')]+)/,
          )?.[1];
        if (src && /^https:\/\/i\d+\.sndcdn\.com\//.test(src)) item.art = src;
      }
      results.set(key, item);
    }
    passes++;
    stable = results.size === size ? stable + 1 : 0;
    let done =
      passes >= 17 ||
      results.size >= 120 ||
      (passes >= 5 && stable >= 4 && results.size > 0);
    if (
      !results.size &&
      passes >= 9 &&
      document.body?.innerText.includes(match[1])
    )
      done = true;
    if (done || results.size !== size || passes === 4)
      window.ipc.postMessage(
        JSON.stringify({
          done,
          items: Array.from(results.values()).slice(0, 120),
          valid:
            document
              .querySelector('link[rel="canonical"]')
              ?.href?.includes("/sets") || results.size > 0,
        }),
      );
    if (done) {
      clearInterval(timer);
      return;
    }
    window.scrollTo(0, document.documentElement.scrollHeight);
  }
  window.addEventListener(
    "DOMContentLoaded",
    () => {
      timer = setInterval(scan, 1000);
      scan();
    },
    { once: true },
  );
})();
