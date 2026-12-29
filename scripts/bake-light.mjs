/* The light the 3D hero's toys reflect, worked out once and kept.
 *
 * A glossy toy needs a room to reflect. three ships one (RoomEnvironment: a
 * white box with a few lamps in it) and will blur it into a lighting map on
 * the visitor's own graphics card, which costs six shaders and most of half a
 * second of the hero's start. The room never changes, so this does the same
 * sums here and writes down the answer: a 64 pixel cube in greys, with one
 * smaller copy per step of roughness, on a log scale. The sharpest one is left
 * out, because nothing in the scene is polished enough to look at it: that is
 * three quarters of the bytes.
 *
 *   node scripts/bake-light.mjs
 */
import { writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const SIZE = 64;
const LEVELS = 4;
const OUT = "src/hero3d/light.ts";

/* ── the room: three/examples/jsm/environments/RoomEnvironment.js ── */
const DROP = -3.5;
const box = (x, y, z, sx, sy, sz, turn = 0, glow = 0) => ({ at: [x, y + DROP, z], half: [sx / 2, sy / 2, sz / 2], cos: Math.cos(turn), sin: Math.sin(turn), glow });
const WALLS = box(-0.757, 13.219, 0.717, 31.713, 28.305, 28.591);
const THINGS = [
  box(-10.906, 2.009, 1.846, 2.328, 7.905, 4.651, -0.195),
  box(-5.607, -0.754, -0.758, 1.97, 1.534, 3.955, 0.994),
  box(6.167, 0.857, 7.803, 3.927, 6.285, 3.687, 0.561),
  box(-2.017, 0.018, 6.124, 2.002, 4.566, 2.064, 0.333),
  box(2.291, -0.756, -2.621, 1.546, 1.552, 1.496, -0.286),
  box(-2.193, -0.369, -5.547, 3.875, 3.487, 2.986, 0.516),
  box(-16.116, 14.37, 8.208, 0.1, 2.428, 2.739, 0, 50),
  box(-16.109, 18.021, -8.207, 0.1, 2.425, 2.751, 0, 50),
  box(14.904, 12.198, -1.832, 0.15, 4.265, 6.331, 0, 17),
  box(-0.462, 8.89, 14.52, 4.38, 5.441, 0.088, 0, 43),
  box(3.235, 11.486, -12.541, 2.5, 2, 0.1, 0, 20),
  box(0, 20, 0, 1, 0.1, 1, 0, 100),
];
const LAMP = { at: [0.418, 16.199 + DROP, 0.3], power: 900, reach: 28 };

/** where a ray from the middle first meets a box, and which way that side faces */
function meet(b, d, inside) {
  const turn = ([x, , z]) => [b.cos * x - b.sin * z, b.sin * x + b.cos * z];
  const [ox, oz] = turn([-b.at[0], 0, -b.at[2]]);
  const [dx, dz] = turn(d);
  const from = [ox, -b.at[1], oz];
  const to = [dx, d[1], dz];
  let [near, far, a, z] = [-1e9, 1e9, 0, 0];
  for (let i = 0; i < 3; i++) {
    const v = 1 / (to[i] || 1e-9);
    const p = (-Math.sign(v) * b.half[i] - from[i]) * v;
    const q = (Math.sign(v) * b.half[i] - from[i]) * v;
    if (p > near) [near, a] = [p, i];
    if (q < far) [far, z] = [q, i];
  }
  const at = inside ? far : near;
  const side = inside ? z : a;
  if (near > far || at <= 0) return null;
  const n = [0, 0, 0];
  n[side] = -Math.sign(to[side]);
  return { at, n: [b.cos * n[0] + b.sin * n[2], n[1], -b.sin * n[0] + b.cos * n[2]] };
}
function radiance(d) {
  let hit = { ...meet(WALLS, d, true), glow: 0 };
  for (const b of THINGS) {
    const h = meet(b, d, false);
    if (h && h.at < hit.at) hit = { ...h, glow: b.glow };
  }
  if (hit.glow) return hit.glow;
  const to = LAMP.at.map((v, i) => v - d[i] * hit.at);
  const far = Math.hypot(...to);
  const facing = Math.max(0, (to[0] * hit.n[0] + to[1] * hit.n[1] + to[2] * hit.n[2]) / far);
  const fade = Math.max(0, 1 - (far / LAMP.reach) ** 4) ** 2 / Math.max(far * far, 0.01);
  return (facing * LAMP.power * fade * 0.98) / Math.PI;
}

/* ── a cube map: six faces of numbers ── */
/** three looks a cube texture up mirrored in x, so it is written that way */
const FACES = [(u, v) => [-1, -v, -u], (u, v) => [1, -v, u], (u, v) => [-u, 1, v], (u, v) => [-u, -1, -v], (u, v) => [-u, -v, 1], (u, v) => [u, -v, -1]];
const unit = (d) => {
  const l = Math.hypot(...d);
  return d.map((x) => x / l);
};
const cube = (size, f) => FACES.map((face) => Float32Array.from({ length: size * size }, (_, i) => f(unit(face((((i % size) + 0.5) / size) * 2 - 1, ((Math.floor(i / size) + 0.5) / size) * 2 - 1)))));
function look(map, size, [x, y, z]) {
  const [ax, ay, az] = [Math.abs(x), Math.abs(y), Math.abs(z)];
  const [face, u, v] =
    ax >= ay && ax >= az ? (x < 0 ? [0, -z / ax, -y / ax] : [1, z / ax, -y / ax]) : ay >= az ? (y > 0 ? [2, -x / ay, z / ay] : [3, -x / ay, -z / ay]) : z > 0 ? [4, -x / az, -y / az] : [5, x / az, -y / az];
  const at = (t) => Math.min(size - 1, Math.max(0, Math.floor(((t + 1) / 2) * size)));
  return map[face][at(v) * size + at(u)];
}
/** the average round a direction, for directions spread by `lean(i)` */
function spread(map, size, n, count, lean) {
  const up = Math.abs(n[2]) < 0.999 ? [0, 0, 1] : [1, 0, 0];
  const t = unit([up[1] * n[2] - up[2] * n[1], up[2] * n[0] - up[0] * n[2], up[0] * n[1] - up[1] * n[0]]);
  const b = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]];
  let [sum, all] = [0, 0];
  for (let i = 0; i < count; i++) {
    const [cos, weight] = lean((i + 0.5) / count);
    if (weight <= 0) continue;
    const sin = Math.sqrt(Math.max(0, 1 - cos * cos));
    const turn = i * 2.39996322973;
    const [p, q] = [Math.cos(turn) * sin, Math.sin(turn) * sin];
    sum += look(map, size, n.map((v, k) => v * cos + t[k] * p + b[k] * q)) * weight;
    all += weight;
  }
  return sum / all;
}

const FINE = 192;
const sharp = cube(FINE, radiance);
/* the same slight blur the preview asks three for */
const SOFT = 0.04;
const levels = [cube(SIZE, (n) => spread(sharp, FINE, n, 300, (x) => [Math.cos(SOFT * Math.sqrt(-2 * Math.log(1 - x * 0.989))), 1]))];
for (let level = 1; level < LEVELS; level++) {
  const rough = 1 - Math.sqrt(1 - level / (LEVELS - 1));
  const a2 = rough ** 4;
  /* GGX, looking straight down the normal, which is how three filters it */
  const lean = (x) => {
    const inv = 1 / (1 - x + a2 * x);
    const facing = (1 - x - a2 * x) * inv;
    return [facing, facing];
  };
  levels.push(cube(SIZE >> level, (n) => spread(levels[0], SIZE, n, 2048, lean)));
}

/* ── on a log scale, one byte each ── */
const TOP = 7;
const FLOOR = -5;
const bytes = Buffer.from(levels.slice(1).flatMap((faces) => faces.flatMap((f) => [...f].map((v) => Math.min(255, Math.max(0, Math.round(((Math.log2(v) - FLOOR) / (TOP - FLOOR)) * 255)))))));
const text = bytes.toString("base64");
writeFileSync(
  OUT,
  `/* Written by scripts/bake-light.mjs. The room the toys reflect, as a cube map in
   greys: the ${LEVELS - 1} rougher copies of a ${SIZE} pixel one, each byte a power of two
   between ${FLOOR} and ${TOP}. */
export const LIGHT = {
  size: ${SIZE},
  levels: ${LEVELS},
  floor: ${FLOOR},
  top: ${TOP},
  data: "${text}",
};
`,
);
console.log(`${bytes.length} bytes, ${gzipSync(text).length} gzipped; brightest ${Math.max(...levels[0].map((f) => Math.max(...f))).toFixed(1)}, all round ${levels.at(-1).map((f) => (f.reduce((a, b) => a + b) / f.length).toFixed(2))}`);
