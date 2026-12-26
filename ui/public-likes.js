// Follow the site's public Likes list. A playlist is one like, not a like for every track it contains.
(() => {
  const search = location.pathname === "/search/sounds";
  const related = /^\/[\w-]+\/[\w-]+\/recommended\/?$/i.test(location.pathname);
  if (
    window !== top ||
    location.origin !== "https://soundcloud.com" ||
    (!related && !search && !/^\/[\w-]+\/likes\/?$/i.test(location.pathname))
  )
    return;
  const seen = new Set(),
    visited = new WeakSet();
  let limit = search ? 20 : 60,
    stalls = 0,
    timer,
    paused = false,
    finished = false;
  function send(items, state) {
    window.ipc.postMessage(JSON.stringify({ items, state }));
  }
  function scan() {
    if (paused || finished) return;
    const previousCount = seen.size;
    const items = [];
    const list = search
      ? document.querySelector("li.searchList__item")?.parentElement
      : document.querySelector(".soundList.lazyLoadingList") ||
        document.querySelector("li.soundList__item")?.parentElement;
    if (list) {
      const rows = list.querySelectorAll(
        search ? "li.searchList__item" : "li.soundList__item",
      );
      for (const [position, row] of rows.entries()) {
        if (visited.has(row)) continue;
        const link = row.querySelector("a.soundTitle__title[href]");
        if (!link || link.origin !== location.origin) continue;
        const path = link.pathname.replace(/\/$/, "");
        if (!/^\/[\w-]+\/(?:sets\/)?[\w-]+$/i.test(path)) continue;
        const title = link.textContent.trim();
        if (!title) continue;
        visited.add(row);
        if (seen.has(path)) continue;
        seen.add(path);
        const artist =
          row.querySelector("a.soundTitle__username")?.textContent.trim() ||
          path.split("/")[1];
        const img = row.querySelector(
          '.sound__coverArt [style*="background-image"], .sound__coverArt img',
        );
        const art =
          img &&
          (img.src ||
            getComputedStyle(img).backgroundImage.match(
              /url\(["']?(https:[^"')]+)/,
            )?.[1]);
        items.push({
          path,
          genre:
            row
              .querySelector(".soundTitle__tag")
              ?.textContent.trim()
              .slice(0, 80) || "",
          position,
          title: title.slice(0, 240),
          artist: artist.slice(0, 140),
          art: art || "",
        });
        if (related && items.length >= 16) break;
        if (items.length === 40) send(items.splice(0), "loading");
      }
    }
    // A full 40-row batch may already have been sent and emptied above.
    stalls = seen.size > previousCount ? 0 : stalls + 1;
    let state = "loading";
    if (related && items.length) {
      finished = true;
      state = "done";
    } else if (seen.size >= limit) {
      paused = true;
      state = "more";
    } else if (stalls >= (seen.size ? 7 : 15)) {
      finished = true;
      state =
        seen.size && !list?.querySelector(".loading") ? "done" : "stalled";
    }
    if (items.length || state !== "loading") send(items, state);
    if (paused || finished) return;
    window.scrollTo(0, document.documentElement.scrollHeight);
    timer = setTimeout(scan, 1000);
  }
  window.lumaLoadLikes = (all) => {
    if (finished) return;
    limit = all ? Infinity : Math.max(limit, seen.size + (search ? 20 : 60));
    if (paused) {
      paused = false;
      clearTimeout(timer);
      scan();
    }
  };
  addEventListener(
    "DOMContentLoaded",
    () => {
      timer = setTimeout(scan, 1200);
    },
    { once: true },
  );
})();
