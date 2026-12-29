/* The comic's colours exist twice, so something has to say when the two copies
 * stop agreeing.
 *
 * They are declared on .cx in comic.css. WebGL cannot read a stylesheet, so
 * src/hero3d/paint.ts holds a second copy of the ones the 3D cover uses, and
 * that is exactly the kind of thing that drifts quietly: change one, miss the
 * other, and Pinch is a different blue from his own drawing for a month before
 * anyone notices.
 *
 *   node scripts/check-tokens.mjs
 */
import { readFileSync } from "node:fs";

const problems = [];
const kit = readFileSync("src/hero3d/paint.ts", "utf8");
const comic = readFileSync("src/styles/comic.css", "utf8");
const heroBlock = kit.slice(kit.indexOf("export const TOKENS"), kit.indexOf("};", kit.indexOf("export const TOKENS")));
const hero = [...heroBlock.matchAll(/^\s*([a-zA-Z]+):\s*"(#[0-9a-fA-F]{6})"/gm)];
for (const [, k, v] of hero) {
  const name = k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
  const m = comic.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) problems.push(`${k} is in hero3d/paint.ts (${v}) and there is no --${name} in comic.css`);
  else if (m[1].toLowerCase() !== v.toLowerCase()) problems.push(`${k} is ${v} in hero3d/paint.ts and --${name} is ${m[1]} in comic.css`);
}
if (!hero.length) problems.push("could not find TOKENS in src/hero3d/paint.ts");

/* and the first thing painted is painted before there is a stylesheet: the
   lilac ball on the lens, or daylight */
for (const file of ["index.html", "src/App.tsx"]) {
  const m = readFileSync(file, "utf8").match(/\? "(#[0-9A-Fa-f]{6})" : "(#[0-9A-Fa-f]{6})"/);
  if (!m) problems.push(`could not find the two first-paint colours in ${file}`);
  ["lilac", "sun"].forEach((name, i) => {
    const v = comic.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`))?.[1];
    if (m && m[i + 1].toLowerCase() !== v?.toLowerCase()) problems.push(`${file} paints ${m[i + 1]} first and --${name} is ${v} in comic.css`);
  });
}

if (problems.length) {
  console.error(`Token check FAILED:\n  ${problems.join("\n  ")}`);
  process.exit(1);
}
console.log(`Token check passed: ${hero.length} colours in the 3D cover, and both first paints, all agree with comic.css.`);
