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
    const open = async () => {
      await p.click("#lumiTab");
      await p.click("#dressPet");
      await p.click("#lookbook summary");
    };
    const saveLook = async name => {
      await p.click(".lookAdd");
      await p.fill(".lookEditor input",name);
      await p.press(".lookEditor input","Enter");
    };
    const m=await p.context().newPage();
    await m.setViewportSize({width:420,height:54});
    await m.goto("https://luma.localhost/mini.html");
    await p.bringToFront();
    await p.evaluate(() => {
      stats.total = 650*60000;
      persistStats();
      state.appearance.pet=true;
      state.appearance.place="center";
    });
    await open();
    await p.click('[data-coat="Мята"]');
    await p.click(".petDetails summary");
    const choose = text => p.locator("#dlgBody").getByRole("button",{name:text,exact:true}).click();
    for (const name of ["Молния","Бирюза","Свитер","Бант","Цветок","Берет"]) await choose(name);
    await saveLook("Утро");
    assert.equal(await p.locator(".wearLook").count(),1);
    await p.click('[data-coat="Северное сияние"]');
    for (const name of ["Полоски","Янтарь","Пижама","Шарф","Звезда","Наушники"]) await choose(name);
    await saveLook("Ночь");
    assert.equal(await p.locator(".wearLook").count(),2);
    assert(!await p.isChecked("#lookAuto"));
    await p.locator(".wearLook").first().click();
    await m.waitForFunction(()=> $("pet").dataset.look==="2" && document.querySelector("#pet svg").dataset.details==="2/1/1",null,{timeout:3500});
    assert(await p.evaluate(() => $("petRoom").dataset.wear==="1" &&
      $("careFace").dataset.look==="2" && $("careFace").dataset.details==="2/1/1" &&
      state.coat==="Мята" && !state.rare && state.lumiDetails.eyes===1 &&
      document.querySelector(".petDetails").open && document.querySelector('[data-coat="Мята"]').ariaPressed==="true"));
    await choose("Худи");
    assert(await p.evaluate(()=>state.lookbook.items[0].details.neck===1 && state.lumiDetails.neck===6));
    await p.locator(".wearLook").last().click();
    assert(await p.evaluate(()=>state.rare==="Северное сияние" && state.lumiDetails.wear===4));
    await p.locator(".editLook").first().click();
    await p.fill(".lookEditor input","  ночь ");
    await choose("Переименовать");
    assert(await p.isVisible(".lookEditor small"));
    await p.fill(".lookEditor input","Мятный чай");
    await choose("Переименовать");
    await p.evaluate(()=>$("libraryDialog").scrollTop=0);
    await p.locator("#libraryDialog").screenshot({path:"../look-check.png"});
    await p.check("#lookAuto");
    assert(await p.evaluate(()=> {
      checkLookTime(new Date(2026,1,1,8));
      if(state.coat!=="Мята" || state.rare) return false;
      checkLookTime(new Date(2026,1,1,22));
      if(state.rare!=="Северное сияние")return false;
      wearLook(state.lookbook.items[0]);
      checkLookTime(new Date(2026,1,2,2));
      if(state.rare)return false;
      checkLookTime(new Date(2026,1,2,22));
      return state.rare==="Северное сияние";
    }));
    await p.selectOption("#look-day","2");
    assert.equal(await p.inputValue("#look-night"),"1");
    await p.locator(".wearLook").first().click();
    await p.reload();
    await p.waitForTimeout(1200);
    await open();
    assert(await p.evaluate(()=>state.lookbook.auto && state.lookbook.day===2 &&
      state.lookbook.items[0].name==="Мятный чай" && state.coat==="Мята" && !state.rare &&
      backupData().state.lookbook.items.length===2));
    await p.uncheck("#lookAuto");
    assert(await p.evaluate(()=>{
      checkLookTime(new Date(2026,1,1,8));
      return !state.rare;
    }));
    await p.locator(".editLook").last().click();
    await choose("Удалить");
    await choose("Отмена");
    assert.equal(await p.locator(".wearLook").count(),2);
    await p.check("#lookAuto");
    await p.locator(".editLook").last().click();
    await choose("Удалить");
    await choose("Удалить образ");
    assert(await p.evaluate(()=>state.lookbook.items.length===1 && !state.lookbook.auto));
    await p.setViewportSize({width:390,height:600});
    for(let i=2;i<=10;i++) await saveLook("Образ "+i);
    assert.equal(await p.locator(".wearLook").count(),10);
    assert(!await p.isVisible(".lookAdd"));
    assert(await p.evaluate(()=>$("libraryDialog").scrollWidth<=$("libraryDialog").clientWidth));
    await p.evaluate(()=>{
      stats.total=0;persistStats();state.lookbook.items[2].name="<i>Луми</i>";
      state.lookbook.items[3].outfit=999;
      state.lookbook.auto=true;save();
    });
    await p.reload();
    await p.waitForTimeout(1200);
    await p.evaluate(()=>{closet();$("lookbook").open=true});
    assert(await p.evaluate(()=>!state.lookbook.auto && state.lookbook.items.length===9 &&
      !wearLook(state.lookbook.items[0]) && !state.lumiDetails.wear &&
      !document.querySelector(".wearLook i")));
    assert.equal(await p.locator(".wearLook:disabled").count(),9);
    await p.evaluate(()=>{stats.total=650*60000;updateClothing(650)});
    assert.equal(await p.locator(".wearLook:disabled").count(),0);
    assert.deepEqual(errs,[]);
    console.log("PASS lookbook, previews, island, names, restore, schedule, locks, limit, narrow layout");
  } finally {await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});

