/* The share card is the page itself.
 *
 * Rendered at exactly 1200 x 630 from the running site rather than drawn in a
 * design tool, so it cannot go stale: the balloons, the crab and the palette
 * in the image are the ones a visitor actually lands on.
 *
 *   npm run build && npm run preview
 *   node scripts/og.mjs public/og.png
 */
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const OUT = process.argv[2] ?? "og.png";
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
await cmd("Emulation.setDeviceMetricsOverride", { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false });
/* a returning visitor's page: no intro, and as long as it needs to load */
await cmd("Page.addScriptToEvaluateOnNewDocument", {
  source: `sessionStorage.setItem("cx-intro", "1"); { const later = setTimeout; window.setTimeout = (f, ms, ...a) => later(f, ms === 1200 ? 20000 : ms, ...a); }`,
});
await cmd("Page.navigate", { url: "http://localhost:4173/" });
for (let i = 0; i < 100 && !(await ev(`!!document.querySelector(".cx-world[data-up]")`)); i++) await wait(100);
/* two links and a play button are for pressing, and nobody can press a picture */
await ev(`document.head.insertAdjacentHTML("beforeend", "<style>.cx-nav nav, .cx-film { visibility: hidden }</style>"); 1`);
await wait(1500);
const up = await ev(`!!document.querySelector(".cx-world[data-up]")`);
if (up) writeFileSync(OUT, Buffer.from((await cmd("Page.captureScreenshot", { format: "png" })).data, "base64"));
console.log(up ? `  wrote ${OUT}` : "  the 3D hero never came up, so nothing was written");
p.kill();
process.exit(up ? 0 : 1);
