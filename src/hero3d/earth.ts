import { LAND } from "./land";
import type { Room } from "./letters";
import { TOKENS as T, linear, mix } from "./paint";

/* --------------------------------------------------------------------------
   THE GLOBE.

   The land is really raised, so it catches the light the way clay would, and
   the coast is a picture, so it stays a clean line however coarse the ball is.
   Both come from one map: the coastlines filled in, then blurred.

   Runs in the worker, so: plain arrays, no three.
   -------------------------------------------------------------------------- */

const [WIDE, HIGH] = [720, 360];
/** how high the land stands, as a share of the radius */
const RISE = 0.06;
const step = (x: number, a: number, b: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** the map: 1 is well inland and 0 is well out to sea. Row 0 is the south pole */
function chart(): Float32Array {
  let map = new Float32Array(WIDE * HIGH);
  for (const ring of LAND)
    for (let j = 0; j < HIGH; j++) {
      const lat = ((j + 0.5) / HIGH) * 180 - 90;
      const cut: number[] = [];
      for (let i = 0, k = ring.length - 2; i < ring.length; k = i, i += 2)
        if (ring[i + 1] > lat !== ring[k + 1] > lat) cut.push(((ring[k] - ring[i]) * (lat - ring[i + 1])) / (ring[k + 1] - ring[i + 1]) + ring[i]);
      cut.sort((a, b) => a - b);
      for (let n = 0; n + 1 < cut.length; n += 2) {
        const [from, to] = [cut[n], cut[n + 1]].map((lon) => Math.round(((lon + 180) / 360) * WIDE));
        map.fill(1, j * WIDE + from, j * WIDE + to);
      }
    }
  /* three passes each way is as good as a proper blur. The sea goes all the
     way round and the poles do not */
  const pass = (reach: number, dx: number, dy: number) => {
    const out = new Float32Array(map.length);
    for (let j = 0; j < HIGH; j++)
      for (let i = 0; i < WIDE; i++) {
        let sum = 0;
        for (let k = -reach; k <= reach; k++) sum += map[Math.min(HIGH - 1, Math.max(0, j + k * dy)) * WIDE + ((i + k * dx + WIDE) % WIDE)];
        out[j * WIDE + i] = sum / (reach * 2 + 1);
      }
    map = out;
  };
  for (let n = 0; n < 3; n++) {
    pass(3, 1, 0);
    pass(3, 0, 1);
  }
  return map;
}

/** `light` is the coarser one a phone gets */
export function buildEarth(light: boolean): Room {
  const map = chart();
  const [across, up] = light ? [96, 56] : [132, 78];
  const read = (u: number, v: number) => {
    const [x, y] = [(((u % 1) + 1) % 1) * WIDE - 0.5, Math.min(HIGH - 1.001, Math.max(0, v * HIGH - 0.5))];
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [p, q] = [x - i, y - j];
    const at = (a: number, b: number) => map[b * WIDE + ((a + WIDE) % WIDE)];
    return (at(i, j) * (1 - p) + at(i + 1, j) * p) * (1 - q) + (at(i, j + 1) * (1 - p) + at(i + 1, j + 1) * p) * q;
  };
  /* a little out to sea, or the thin parts of the world are not there at all */
  const point = (u: number, v: number) => {
    const [a, b] = [(u * 2 - 1) * Math.PI, (v - 0.5) * Math.PI];
    const r = 1 + RISE * step(read(u, v), 0.22, 0.6);
    return [r * Math.cos(b) * Math.cos(a), r * Math.sin(b), -r * Math.cos(b) * Math.sin(a)];
  };
  const points = (across + 1) * (up + 1);
  const position = new Float32Array(points * 3);
  const normal = new Float32Array(points * 3);
  const uv = new Float32Array(points * 2);
  const index = new Uint32Array(across * up * 6);
  const e = 0.004;
  for (let j = 0, n = 0; j <= up; j++)
    for (let i = 0; i <= across; i++, n++) {
      const [u, v] = [i / across, j / up];
      position.set(point(u, v), n * 3);
      uv.set([u, v], n * 2);
      const [a, b] = [point(u - e, v), point(u + e, v)];
      const [c, d] = [point(u, Math.max(0, v - e)), point(u, Math.min(1, v + e))];
      const [x1, y1, z1] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const [x2, y2, z2] = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
      const out = [y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2];
      const long = Math.hypot(...out);
      normal.set(long < 1e-7 ? [0, Math.sign(v - 0.5), 0] : out.map((k) => k / long), n * 3);
    }
  for (let j = 0, o = 0; j < up; j++)
    for (let i = 0; i < across; i++) {
      const a = j * (across + 1) + i;
      index.set([a, a + 1, a + across + 1, a + 1, a + across + 2, a + across + 1], o);
      o += 6;
    }
  return {
    position,
    normal,
    uv,
    index,
    color: new Float32Array(points * 3).fill(1),
    /* lacquered, with a little of its own light: rough, metal, coat, glow */
    finish: Uint8Array.from({ length: points * 4 }, (_, i) => [96, 0, 190, 20][i % 4]),
    picture: paintSea(read),
  };
}

/** deep water, then a pale line of surf, then grass that is darker inland */
function paintSea(read: (u: number, v: number) => number) {
  const [width, height] = [1024, 512];
  const data = new Uint8Array(width * height * 4);
  const screen = (c: number) => Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055));
  const [deep, surf, shore, inland] = [mix(T.glass, T.sea, 0.3), mix(T.glass, T.paper, 0.75), linear(T.green), mix(T.green, T.sea, 0.12)];
  /* every colour there is, worked out once */
  const ramp = Array.from({ length: 1024 }, (_, i) => {
    const h = i / 1023;
    const sea = mix(deep, surf, step(h, 0.02, 0.26));
    const land = mix(shore, inland, step(h, 0.5, 1));
    return mix(sea, land, step(h, 0.315, 0.345)).map(screen);
  });
  for (let j = 0, o = 0; j < height; j++)
    for (let i = 0; i < width; i++, o += 4) {
      const [r, g, b] = ramp[Math.round(read((i + 0.5) / width, (j + 0.5) / height) * 1023)];
      data[o] = r;
      data[o + 1] = g;
      data[o + 2] = b;
      data[o + 3] = 255;
    }
  return { data, width, height };
}
