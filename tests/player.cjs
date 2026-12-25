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
        localStorage.setItem("luma_seen", "2.1.2");
        window.sent = [];
        window.ipc = { postMessage: (s) => sent.push(s) };
      });
      await p.goto("https://luma.localhost/");
      return p;
    }
    const p = await launch();
    await p.waitForTimeout(1200);
    assert(await p.evaluate(() => sent.some((s) => s.startsWith("keys:"))));
    await p.evaluate(() => {
      performanceMode(true);
      systemResult("keys", true, false, 4);
      keysStudio();
    });
    assert(
      await p.evaluate(
        () =>
          state.globalKeys && $("keyConflicts").textContent.includes("Вперёд"),
      ),
    );
    await p.getByText("Для игр", { exact: true }).click();
    await p.locator("#dlgBody").getByText("Сохранить", { exact: true }).click();
    assert(
      await p.evaluate(() =>
        sent.includes(
          "keys:" +
            JSON.stringify([
              [6, 119],
              [6, 118],
              [6, 120],
              [6, 121],
              [6, 122],
            ]),
        ),
      ),
    );
    await p.reload();
    assert(
      await p.evaluate(
        () =>
          state.gaming &&
          sent.includes("keys:" + JSON.stringify(state.shortcuts)) &&
          state.shortcuts[2][1] === 120,
      ),
    );
    await p.evaluate(() => {
      performanceMode(false);
      $("globalKeys").click();
      systemResult("keys", false, true);
    });
    await p.reload();
    assert(
      await p.evaluate(
        () => !state.globalKeys && !sent.some((s) => s.startsWith("keys:")),
      ),
    );
    let results = await p.evaluate(async () => {
      const checks = {};
      const sample = {
        title: "Demo",
        artist: "Test",
        url: "https://soundcloud.com/example/a-test",
      };
      importMix({ format: "Luneko.mix.1", songs: [sample, seed[1]] });
      const [imported, known] = localSet.songs;
      checks.oldLink =
        widgetUrl({
          ...sample,
          id: "sc-83505403-504f-4502-927a-1e8e02601e27",
        }) === sample.url;
      checks.importedLink = widgetUrl(imported) === sample.url;
      checks.numericLink =
        widgetUrl(seed[0]) ===
        "https://api.soundcloud.com/tracks/" + seed[0].id.slice(3);
      checks.reuseExisting = known === tracks[1];
      $("favTab").click();
      state.hearts = [tracks[2], tracks[0], tracks[3], tracks[1]];
      hearts().forEach((t) => (t.liked = true));
      current = tracks[2];
      playingSet = listContext();
      state.shuffle = false;
      state.repeat = 0;
      changeHeart(tracks[0]);
      checks.unlikeNext = blendTarget() === tracks[3];
      changeHeart(tracks[4]);
      checks.addLike = playingSet.songs[0] === tracks[4];
      changeHeart(current);
      checks.keepPlaying =
        playingSet.songs.includes(current) && blendTarget() === tracks[3];
      changeHeart(current);
      checks.relike =
        playingSet.songs[0] === current &&
        playingSet.songs.length === hearts().length;
      pos = 12345;
      bookmark(true);
      save();
      sessionStorage.setItem("gift", nextGiftAt);
      return checks;
    });
    await p.reload();
    await p.waitForTimeout(1250);
    Object.assign(
      results,
      await p.evaluate(async () => {
        const checks = {};
        checks.restoreFavorites =
          playingSet?.favorites === true &&
          blendTarget() === hearts()[1] &&
          current === hearts()[0] &&
          pos === 12345;
        checks.keepGift = +sessionStorage.getItem("gift") === nextGiftAt;
        const anchor = current;
        changeHeart(anchor);
        select(blendTarget(), false);
        checks.dropOldAnchor = !playingSet.songs.includes(anchor);
        changeHeart(anchor);
        playingSet = null;
        reset();
        current = {
          file: "abcdef0123456789",
          title: "Test",
          id: "localtest",
          artist: "Test",
          duration: 100000,
        };
        let rejectPlay;
        const player = {
          volume: 0,
          play: () => new Promise((resolve, reject) => (rejectPlay = reject)),
          pause() {},
          removeAttribute() {},
          load() {},
        };
        ready = true;
        audio = player;
        play();
        pause();
        rejectPlay(new DOMException("interrupted", "AbortError"));
        await Promise.resolve();
        checks.pauseDuringStart =
          audio === player && ready && !waiting && !playing;
        play();
        const oldPlay = rejectPlay;
        pause();
        play();
        oldPlay(new DOMException("cancelled", "AbortError"));
        await Promise.resolve();
        checks.quickRestart = waiting && ready && audio === player;
        rejectPlay(new Error("broken file"));
        await Promise.resolve();
        checks.actualFailure = !audio && !playing && !waiting && !ready;
        motion.playback(true, 1);
        motion.playback(false, 1);
        motion.playback(true, 1);
        motion.playback(false, 1);
        await new Promise((resolve) => setTimeout(resolve, 350));
        checks.meterStopped =
          $("meter").getAnimations({ subtree: true }).length === 0;
        return checks;
      }),
    );
    console.log(results);
    assert.deepEqual(errs, []);
    assert.ok(Object.values(results).every(Boolean));
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
