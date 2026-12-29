/* SVG path data to plain points. Only the commands our own drawings and the
   exported glyphs use: M L H V Q C Z, all absolute. */

/** a closed line, as x, y, x, y and so on */
export type Loop = number[];
export interface Outline {
  outer: Loop;
  holes: Loop[];
}

const TAKES: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, Q: 4, C: 6 };

function trace(d: string, turns: number): Loop[] {
  const loops: Loop[] = [];
  let loop: Loop = [];
  let x = 0;
  let y = 0;
  const to = (nx: number, ny: number) => {
    if (loop.length && Math.hypot(nx - loop[loop.length - 2], ny - loop[loop.length - 1]) < 1e-9) return;
    loop.push(nx, ny);
  };
  for (const [, command, rest] of d.matchAll(/([MLHVQCZ])([^MLHVQCZ]*)/g)) {
    if (command === "Z") continue;
    const n = (rest.match(/-?\d*\.?\d+/g) ?? []).map(Number);
    for (let i = 0; i < n.length; i += TAKES[command]) {
      if (command === "M" && i === 0) {
        loop = [];
        loops.push(loop);
      }
      if (command === "Q" || command === "C") {
        const p = [x, y, ...n.slice(i, i + TAKES[command])];
        for (let k = 1; k <= turns; k++) {
          const t = k / turns;
          const u = 1 - t;
          const w = command === "Q" ? [u * u, 2 * u * t, t * t] : [u ** 3, 3 * u * u * t, 3 * u * t * t, t ** 3];
          to(
            w.reduce((s, v, j) => s + v * p[j * 2], 0),
            w.reduce((s, v, j) => s + v * p[j * 2 + 1], 0),
          );
        }
        [x, y] = p.slice(-2);
      } else {
        if (command !== "V") x = n[i];
        if (command !== "H") y = command === "V" ? n[i] : n[i + 1];
        to(x, y);
      }
    }
  }
  for (const l of loops) if (Math.hypot(l[0] - l[l.length - 2], l[1] - l[l.length - 1]) < 1e-9) l.length -= 2;
  return loops;
}

export function contains(loop: Loop, x: number, y: number): boolean {
  let odd = false;
  for (let i = 0, j = loop.length - 2; i < loop.length; j = i, i += 2) {
    const ay = loop[i + 1];
    const by = loop[j + 1];
    if (ay > y !== by > y && x < ((loop[j] - loop[i]) * (y - ay)) / (by - ay) + loop[i]) odd = !odd;
  }
  return odd;
}

/** Separate shapes, each with the holes that are cut in it. `turns` is how
 *  many points a curve is broken into. */
export function outlines(d: string, turns = 24): Outline[] {
  const loops = trace(d, turns);
  const around = loops.map((l) => loops.filter((o) => o !== l && contains(o, l[0], l[1])));
  const out = loops.map((l, i) => (around[i].length % 2 ? null : { outer: l, holes: [] as Loop[] }));
  loops.forEach((l, i) => {
    if (around[i].length % 2) out.find((o) => o && around[i].includes(o.outer))?.holes.push(l);
  });
  return out.filter((o) => o !== null);
}
