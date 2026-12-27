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
        localStorage.setItem("luma_seen", "2.1.4");
        window.sent = [];
        window.ipc = { postMessage: (s) => sent.push(s) };
      });
      await p.goto("https://luma.localhost/");
      return p;
    }
    const p = await launch();
    await p.waitForTimeout(1200);
    await p.evaluate(() => islandStudio());
    await p.click('[data-id="glass"]');
    await p.locator("#dlgBody input[type=range]").first().fill("48");
    assert(await p.evaluate(() => state.islandDesign.transparency === 48));
    assert.equal(await p.locator("#dlgBody input[type=range]").count(), 3);
    await p.locator("#libraryDialog").screenshot({ path: "../glasscheck.png" });
    await p.evaluate(() => {
      dismiss();
      $("lumiTab").click();
      closet();
    });
    await p.click(".petDetails summary");
    const locked = p.locator(".petDetails [data-unlock-minute]:disabled");
    assert.equal(await locked.count(), 11);
    await p.getByText("Молния", { exact: true }).click();
    assert(
      await p.evaluate(() => $("careFace").querySelector(".marking") !== null),
    );
    await p.locator("#libraryDialog").screenshot({ path: "../locked.png" });
    await p.evaluate(() => {
      reset();
      stats.total = 5 * 60000 - 1000;
      state.rate = 1;
      playing = true;
      listen = { recorded: true };
      lastMark = 0;
      state.privateMode = true;
      countProgress(1000);
    });
    assert.equal(await locked.count(), 11);
    await p.evaluate(() => {
      state.privateMode = false;
      countProgress(2000);
    });
    assert.equal(await locked.count(), 10);
    await p.getByText("Бант", { exact: true }).click();
    await p.evaluate(() => {
      stats.total = 240 * 60000 - 1000;
      countProgress(3000);
      playing = false;
    });
    assert.equal(await locked.count(), 0);
    await p.getByText("Пижама", { exact: true }).click();
    assert(await p.evaluate(() => $("petRoom").dataset.wear === "4"));
    await p.getByText("Худи", { exact: true }).click();
    await p.getByText("Звезда", { exact: true }).click();
    assert(
      await p.evaluate(
        () => $("careFace").querySelectorAll(".hairpin,.neckwear").length === 2,
      ),
    );
    await p
      .locator("#libraryDialog")
      .screenshot({ path: "../clothescheck.png" });
    const dialog = p.locator("#libraryDialog");
    for (const name of ["Очки", "Берет", "Северное сияние", "Мята"]) {
      const option = dialog.getByRole("button", { name, exact: true });
      await option.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
      const top = await dialog.evaluate(el => el.scrollTop);
      if (name === "Очки") assert(top > 0);
      await option.click();
      assert.equal(await dialog.evaluate(el => el.scrollTop), top, name);
      assert(await p.locator(".petDetails").evaluate(el => el.open));
      assert.equal(await option.getAttribute("aria-pressed"), "true");
      assert(await option.evaluate(el => el === document.activeElement));
    }
    assert.equal(await dialog.locator('button[data-outfit-level][aria-pressed=true]').count(), 1);
    assert.equal(await dialog.getByText("Северное сияние", {exact:true}).getAttribute("aria-pressed"), "false");
    await p.evaluate(() => {
      dismiss();
      homeMenu();
    });
    assert(!/Капсула/.test(await p.innerText("#dlgBody")));
    assert.equal(await p.locator("#importLrc,#textAuto").count(), 0);
    await p.evaluate(() => importPanel());
    assert(
      await p.evaluate(() => {
        const html =
          '<a href="https://open.spotify.com/track/1">One</a><a href="https://open.spotify.com/artist/2">A</a><a href="https://music.yandex.ru/album/1/track/10">Two</a><a href="https://music.yandex.ru/artist/19">B</a>';
        return (
          parseSongs(copiedTracks(html)).length === 2 &&
          parseSongs("1\nTitle\nName\nAlbum\n3:40")[0].artist === "Name" &&
          parseSongs("2\tSong\tSinger\t3:40")[0].title === "Song"
        );
      }),
    );
    await p.evaluate(() => {
      dismiss();
      select = (t) => (current = t);
      play = () => {};
      render = () => {};
      list = () => {};
      const song = (i) => ({
        title: "Song" + i,
        id: "id" + i,
        artist: "Art" + i,
        url: "https://soundcloud.com/demo/demo" + i,
      });
      state.hearts = Array.from({ length: 8 }, (_, i) => ({
        ...song(i),
        liked: true,
      }));
      state.taste.mode = "mix";
      state.discoverPct = 100;
      for (const local of [false, true]) {
        startWave(local);
        for (let i = 0; i < 18; i++) {
          for (let n = 0; radio.search && n < 6; n++) {
            const { anchor, id } = radio.search;
            if (!hearts().includes(anchor)) throw Error("Non-like anchor");
            receiveWave(
              id,
              Array.from({ length: 8 }, (_, j) => song(id * 100 + j)),
            );
          }
          listen = { ms: 500 };
          step(1);
          waveUI();
          if (
            !radio ||
            radio.seed ||
            !$("waveReason").textContent.includes("лайкам")
          )
            throw Error("Wave lost");
          if (
            !current.liked &&
            !hearts().includes(radio.sources.get(waveKey(current)))
          )
            throw Error("non-like origin");
        }
        leaveWave();
      }
    });
    assert.deepEqual(errs, []);
    console.log("PASS glass, clothes, import, skips");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
