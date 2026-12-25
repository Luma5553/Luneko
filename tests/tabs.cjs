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
    const ids=()=>p.evaluate(()=>[...document.querySelectorAll(".tabs button")].map(b=>b.id));
    const orig=await ids();
    async function drag(from,to,cancel=false) {
      const src=await p.locator("#"+from).boundingBox(),dst=await p.locator("#"+to).boundingBox();
      await p.mouse.move(src.x+src.width/2,src.y+20);
      await p.mouse.down();
      await p.mouse.move(dst.x+dst.width*(src.x>dst.x?.2:.8),dst.y+20,{steps:10});
      if(cancel)await p.keyboard.press("Escape");
      await p.mouse.up();
    }
    await drag("lumiTab","queueTab");
    assert.equal((await ids())[0],"lumiTab");
    assert(await p.evaluate(()=>!shelf&&!favorites));
    await drag("favTab","historyTab");
    const moved=await ids();
    assert.equal(moved[4],"favTab");
    await drag("mineTab","lumiTab",true);
    assert.deepEqual(await ids(),moved);
    await p.reload();
    assert.deepEqual(await ids(),moved);
    await p.click("#lumiTab");
    assert(await p.isVisible("#petRoom"));
    await p.locator("#lumiTab").press("Alt+ArrowRight");
    assert.equal((await ids())[1],"lumiTab");
    await p.evaluate(()=>editHome());
    await p.getByText("Сбросить порядок вкладок").click();
    assert.deepEqual(await ids(),orig);
    assert.deepEqual(errs,[]);
    console.log("PASS drag, cancel, reload, click, keyboard, reset");
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
