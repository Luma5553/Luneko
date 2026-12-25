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
    await p.click("#daycore");
    await p.click('#quickRate [data-speed="0.5"]');
    assert(await p.isDisabled('#slower'));
    await p.click('#faster');
    assert.equal(await p.inputValue('#speed'),'51');
    await p.click('#quickRate [data-speed="1.5"]');
    assert(await p.isDisabled('#faster'));
    await p.click('#slower');
    assert.equal(await p.inputValue('#speed'),'149');
    await p.click('#quickRate [data-speed="1"]');
    await p.focus("#quickSpeed");
    await p.keyboard.press("ArrowLeft");
    assert.equal(await p.innerText('#modeName'),'0,99×');
    await p.waitForTimeout(500);
    await p.locator('#quickRate').screenshot({path:'../quickrate.png'});
    await p.keyboard.press("Escape");
    assert(await p.isHidden('#quickRate'));
    await p.reload();
    assert.equal(await p.inputValue('#quickSpeed'),'99');
    await p.setViewportSize({width:440,height:710});
    await p.click('#daycore');
    const r=await p.locator('#quickRate').boundingBox();
    assert(r.x>=0&&r.x+r.width<=440&&r.y>=0&&r.y+r.height<=710);
    await p.mouse.click(10,10);
    assert(await p.isHidden('#quickRate'));
    assert.deepEqual(errs,[]);
    console.log("PASS speed presets slider keyboard limits reload small window");
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

