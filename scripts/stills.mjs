/* The three pictures of the hero, taken from the hero itself.
 *
 * Photographed from the running site rather than drawn in a design tool, so
 * they cannot go stale: the share card, and the two stills that stand in for
 * the scene when a browser cannot run it. The stills are exactly the 17.4 by
 * 9.8 and 9.6 by 15.5 units the camera always gets in, which is what lets the
 * stylesheet put links over the letters.
 *
 *   npm run build && npm run preview
 *   node scripts/stills.mjs
 */
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/* two links and a play button are for pressing, and nobody can press a picture */
const CARD = ".cx-nav nav, .cx-pick, .cx-film { visibility: hidden }";
const BARE = ".cx-nav, .cx-hi, .cx-deck { visibility: hidden }";
const SHOTS = [
  { out: "public/og.png", width: 1200, height: 630, scale: 1, hide: CARD, as: { format: "png" } },
  { out: "public/comic/jay-wide.webp", width: 1740, height: 980, scale: 1.5, hide: BARE, as: { format: "webp", quality: 82 } },
  { out: "public/comic/jay-tall.webp", width: 960, height: 1550, scale: 1.25, hide: BARE, as: { format: "webp", quality: 82 } },
];
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
/* no software rendering here: the 3D hero refuses it, and rightly */
const p = spawn(CHROME, ["--headless=new", "--mute-audio", "--remote-debugging-port=9921", `--user-data-dir=${mkdtempSync(join(tmpdir(), "og-"))}`, "--no-first-run", "--hide-scrollbars", "about:blank"]);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let list;
for (let i = 0; i < 60 && !list; i++) {
  await wait(150);
  list = await fetch("http://127.0.0.1:9921/json/list").then((r) => r.json(), () => undefined);
}
const ws = new WebSocket(list.find((t) => t.type === "page").webSocketDebuggerUrl);
let id = 0;
const waits = new Map();
const cmd = (method, params = {}) =>
  new Promise((res) => {
    const n = ++id;
    waits.set(n, res);
    ws.send(JSON.stringify({ id: n, method, params }));
  });
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  waits.get(d.id)?.(d.result);
  waits.delete(d.id);
};
await new Promise((r) => (ws.onopen = r));
const ev = async (expression) => (await cmd("Runtime.evaluate", { expression, returnByValue: true })).result?.value;

await cmd("Page.enable");
/* a returning visitor's page: no intro, and as long as it needs to load */
await cmd("Page.addScriptToEvaluateOnNewDocument", {
  source: `sessionStorage.setItem("cx-intro", "1"); { const later = setTimeout; window.setTimeout = (f, ms, ...a) => later(f, ms === 2000 ? 20000 : ms, ...a); }`,
});
const up = () => ev(`!!document.querySelector(".cx-world[data-up]")`);
let missed = 0;
for (const { out, width, height, scale, hide, as } of SHOTS) {
  await cmd("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: scale, mobile: false });
  await cmd("Page.navigate", { url: "http://localhost:4173/" });
  await wait(300);
  for (let i = 0; i < 100 && !(await up()); i++) await wait(100);
  await ev(`document.head.insertAdjacentHTML("beforeend", "<style>${hide}</style>"); 1`);
  await wait(1500);
  if (!(await up())) {
    missed++;
    console.log(`  the 3D hero never came up, so ${out} was not written`);
    continue;
  }
  const picture = Buffer.from((await cmd("Page.captureScreenshot", as)).data, "base64");
  writeFileSync(out, picture);
  console.log(`  wrote ${out}, ${Math.round(picture.length / 1024)} KB`);
}
p.kill();
process.exit(missed);
