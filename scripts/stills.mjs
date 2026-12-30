/* The three pictures of the hero, taken from the hero itself.
 *
 * Photographed from the running site rather than drawn in a design tool, so
 * they cannot go stale: the share card, and the two stills that stand in for
 * the scene when a browser cannot run it. Both are a good deal wider than what
 * frame.ts asks for. The upright one is taken on a square screen, because that is
 * the widest an upright one gets. It prints how many units high each of them is,
 * how far up the scene is in it, and where the words go, in units from the
 * middle: that is what .cx-still in comic-cover.css is made of.
 *
 *   npm run build && npm run preview
 *   node scripts/stills.mjs
 */
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/* links and buttons are for pressing, and nobody can press a picture */
const CARD = ".cx-nav nav, .cx-who li:last-child, .cx-spots { visibility: hidden }";
const BARE = ".cx-nav, .cx-hi, .cx-who, .cx-spots { visibility: hidden }";
const SHOTS = [
  { out: "public/og.png", width: 1200, height: 630, scale: 1, hide: CARD, as: { format: "png" } },
  { out: "public/comic/jay-wide.webp", width: 4200, height: 1090, scale: 1, hide: BARE, as: { format: "webp", quality: 82 } },
  { out: "public/comic/jay-tall.webp", width: 720, height: 720, scale: 2.6, hide: BARE, as: { format: "webp", quality: 82 } },
];
/** in units, across and down from the middle of the picture */
const PLACES = `(() => {
  const css = (name) => parseFloat(document.querySelector(".cx-stage").style.getPropertyValue(name));
  const unit = css("--unit");
  const at = (px) => (px / unit).toFixed(2);
  const words = [...document.querySelectorAll(".cx-hi, [data-sign]")].map((e) => {
    const { e: x, f: y } = new DOMMatrix(getComputedStyle(e).transform);
    const sign = e.dataset.sign;
    return (sign ?? "Hi") + " " + at(x + (sign ? e.offsetWidth / 2 : 0) - innerWidth / 2) + " " + at(y + (sign ? 0 : e.offsetHeight) - innerHeight / 2);
  });
  return [at(innerHeight) + " units high", "up by " + at(css("--lift")), ...words].join(", ");
})()`;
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
/* the page as it is on the way back from a case study, which has no intro, and
   as long as it needs to load */
await cmd("Page.addScriptToEvaluateOnNewDocument", {
  source: `sessionStorage.setItem("cx-intro", "1"); Object.defineProperty(document, "referrer", { get: () => location.origin + "/friction" }); { const later = setTimeout; window.setTimeout = (f, ms, ...a) => later(f, ms === 2000 ? 20000 : ms, ...a); }`,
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
  console.log(`  wrote ${out}, ${Math.round(picture.length / 1024)} KB. ${await ev(PLACES)}`);
}
p.kill();
process.exit(missed);
