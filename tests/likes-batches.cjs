const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

// Simulate seven consecutive full responses without opening SoundCloud.
const rows = [], messages = [];
const origin = "https://soundcloud.com";
const list = { querySelectorAll: () => rows, querySelector: () => null };
let tick;
const page = {
  ipc: { postMessage: json => messages.push(JSON.parse(json)) },
  scrollTo() {},
};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../ui/public-likes.js"), "utf8"), {
  location: { origin, pathname: "/demo/likes" },
  top: page, window: page,
  document: { querySelector: () => list, documentElement: { scrollHeight: 100 } },
  addEventListener: (_, fn) => fn(),
  setTimeout: fn => { tick = fn; },
});
page.lumaLoadLikes(true);
for (let batch = 0; batch < 7; batch++) {
  for (let i = 0; i < 40; i++) {
    const link = { origin, pathname: "/demo/song-" + rows.length, textContent: "Track" };
    rows.push({ querySelector: key => key.includes("__title") ? link : null });
  }
  tick();
}
assert.equal(messages.at(-1).state, "loading");
assert.equal(messages.flatMap(m => m.items).length, 280);
for (let i = 0; i < 7; i++) tick();
assert.equal(messages.at(-1).state, "done");
console.log("PASS full batches and end of likes");
