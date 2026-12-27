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
    await p.click("#guest");
    assert(!/вдвоём|Игровой режим/.test(await p.innerText("#dlgBody")));
    await p.getByText("Обновления", { exact: true }).click();
    assert(await p.isVisible("#updateMessage"));
    await p.evaluate(() => importPanel());
    assert(!(await p.isVisible("input[type=file]")));
    await p.evaluate(() => islandStudio());
    const m = await p.context().newPage();
    await m.setViewportSize({ width: 352, height: 54 });
    await m.goto("https://luma.localhost/mini.html");
    await p.click("#islandCompact");
    for (const skin of ["neon", "amoled", "glass", "aurora"]) {
      await p.click('[data-id="' + skin + '"]');
      await m.waitForFunction(
        (s) =>
          document.body.dataset.skin === s &&
          document.body.classList.contains("compact"),
        skin,
      );
      assert(
        await m.evaluate(() => {
          const r = document.querySelector("main").getBoundingClientRect();
          return (
            r.height === 42 &&
            r.bottom <= 54 &&
            $("next").getBoundingClientRect().right <= 352
          );
        }),
      );
    }
    await m.close();
    await p.bringToFront();
    await p.evaluate(() => {
      dismiss();
      state.profile = {
        id: "1",
        name: "Demo",
        url: "https://soundcloud.com/demo",
        items: [],
        sets: [],
      };
      showLikes();
      startLikes("demo", ++requestId);
      changeHeart(tracks[0]);
    });
    await p.click("#copyLikes");
    assert(await p.evaluate(() => sent.includes("likes:all")));
    await p.evaluate(() => {
      const rows = Array.from({ length: 140 }, (_, i) => ({
        id: "demo" + i,
        title: "Demo" + i,
        artist: "Sample",
        url: "https://soundcloud.com/demo/demo" + i,
        art: "https://i1.sndcdn.com/demo.jpg",
      }));
      receiveLikes(requestId, rows.slice(0, 40), "more");
      receiveLikes(
        requestId,
        [
          ...rows,
          tracks[0],
          {
            collection: true,
            url: "https://soundcloud.com/demo/sets/list",
            title: "Collection",
          },
        ],
        "done",
      );
    });
    await p.click("#copyLikes");
    assert(
      await p.evaluate(
        () =>
          hearts().length === 141 &&
          hearts()[0] === tracks[0] &&
          JSON.parse(localStorage.luma_v1).hearts.length === 141,
      ),
    );
    const partial = await p.evaluate(() => {
      const old = { id:"old", url:"https://soundcloud.com/demo/old", title:"Old", artist:"Test" };
      const fresh = {...old,id:"fresh",title:"Fresh",url:"https://soundcloud.com/demo/fresh"};
      likes = [old];
      startLikes("demo", ++requestId);
      transferLikes();
      receiveLikes(requestId, [fresh], "stalled");
      transferLikes();
      return hearts().slice(141).map(t => t.id);
    });
    assert.deepEqual(partial, ["fresh"], "do not import an unverified cached tail");
    await p.evaluate(() => {
      startLikes("demo", ++requestId);
      transferLikes();
      receiveLikes(requestId, [], "stalled");
      if (hearts().some(t => t.id === "old") || $("copyLikes").disabled ||
          !$("copyLikes").textContent.includes("сохранённые"))
        throw Error("cached import needs an explicit click");
      $("copyLikes").click();
      if (!hearts().some(t => t.id === "old")) throw Error("cannot import saved likes");
    });
    await p.click("#lumiTab");
    await p.click("#feedPet");
    assert(await p.evaluate(() => {
      const status = $("careSay").textContent;
      state.petCare.pending = "Сонное облачко";
      claimGift();
      return state.petCare.gifts === 1 && $("careSay").textContent === status;
    }), "claiming a gift must keep the game counter");
    await p.click("#cancelCare");
    for (const [id, count, key] of [
      ["feedPet", 5, "fed"],
      ["washPet", 7, "washed"],
    ]) {
      await p.click("#" + id);
      assert(await p.evaluate((k) => careLevel(k) < 100, key));
      for (let n = 0; n < count; n++) {
        await p.waitForSelector(".careTarget:enabled");
        const box = await p.locator(".careTarget").boundingBox();
        await p.mouse.click(box.x + 24, box.y + 24);
        await p.waitForSelector(".careTarget:disabled", { timeout: 1200 });
      }
      await p.waitForFunction(() => !careGame);
      assert(await p.evaluate((k) => careLevel(k) === 100, key));
    }
    assert.deepEqual(errs, []);
    console.log("PASS menu, four compact themes, 140 likes, both care games");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

