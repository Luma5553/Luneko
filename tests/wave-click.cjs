const { chromium } = require("playwright"),
  path = require("path"),
  assert = require("assert/strict");
(async () => {
  let b = await chromium.launch({
    channel: "msedge",
    headless: true,
    args: ["--mute-audio"],
  });
  try {
    const errs = [];
    async function launch() {
      const c = await b.newContext({ viewport: { width: 980, height: 660 } }),
        p = await c.newPage();
      p.setDefaultTimeout(7500);
      p.on("pageerror", (e) => {
        errs.push(e.message);
        console.log(e.stack);
      });
      await c.route("**/*", (r) => {
        let u = new URL(r.request().url());
        if (u.host === "luma.localhost")
          return r.fulfill({
            path: path.resolve(
              __dirname,
              "../ui/" + (u.pathname.slice(1) || "index.html"),
            ),
          });
        return r.abort();
      });
      await c.addInitScript(() => {
        localStorage.setItem("luma_seen", "2.1.3");
        window.sent = [];
        window.ipc = { postMessage: (s) => sent.push(s) };
      });
      await p.goto("https://luma.localhost/");
      return p;
    }
    const p = await launch();
    await p.waitForTimeout(1200);
    await p.evaluate(() => {
      reset();
      state.hearts = tracks.slice(0, 5);
      hearts().forEach((t) => (t.liked = true));
      state.taste.mode = "mix";
      state.discoverPct = 60;
      select = (t) => {
        current = t;
        playing = true;
        waiting = false;
        render();
      };
      play = () => {
        playing = true;
      };
      current = tracks[1];
      playing = true;
      startWave();
    });
    await p.click("#favTab");
    const row = p.locator("#queue .row:not(.active)").first();
    const id = await row.evaluate(
      (el) => el.querySelector(".rowHeart").track.id,
    );
    const rect = await row.boundingBox();
    await p.mouse.move(rect.x + 85, rect.y + rect.height / 2);
    await p.mouse.down();
    await p.evaluate(() =>
      receiveWave(radio.search.id, [
        {
          id: "rec",
          title: "Test",
          artist: "Test",
          url: "https://soundcloud.com/demo/demo",
          art: "https://i1.sndcdn.com/demo.jpg",
        },
      ]),
    );
    await p.mouse.up();
    assert(
      await p.evaluate(
        (id) => current.id === id && !radio && playingSet?.favorites && playing,
        id,
      ),
      "click during wave callback",
    );
    await p.evaluate(() => {
      startWave(true);
      playing = true;
    });
    await p.click("#favTab");
    await p.click("#queue .row.active .info");
    assert(
      await p.evaluate(() => !radio && playingSet?.favorites && playing),
      "keep current song playing",
    );
    await p.evaluate(() => {
      startWave(false, tracks[7]);
      $("favTab").click();
      enqueueNext(tracks[6]);
      state.taste.hidden = hearts().map(waveKey);
      const before = {radio, current, upNext, search:radio.search};
      $("shelfAction").click();
      if (!radio || radio !== before.radio || radio.search !== before.search ||
          upNext !== before.upNext || current !== before.current || !favorites)
        throw Error("Failed wave discarded playback or queue");
      state.taste.hidden = [];
      $("shelfAction").click();
      if (!radio?.byLikes || upNext || !hearts().includes(current))
        throw Error("Cannot switch to likes wave");
    });
    assert.deepEqual(errs, []);
    console.log("PASS wave to likes");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
