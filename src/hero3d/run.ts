import * as THREE from "three";
import { puck, roundBox, smoothed } from "./forms";
import { Pile, TOKENS as T, color, put } from "./kit";
import { sweep, type Point } from "./limb";
import { clamp01, knock, lerp, pop, span, type Now } from "./motion";
import { clay, gloss, mix } from "./paint";
import type { Fine } from "./props";
import type { Glyph } from "./shapes";
import { glowing, patch } from "./stage";
import type { Way } from "./way";

/* --------------------------------------------------------------------------
   THE WAY DOWN: WHAT IT IS MADE OF.

   A paper gutter that slides out of the wall, a pipe, and a sill with a socket
   at the end of it. The ball paints a lilac line all the way, and the line turns
   out to be what "Enough about me" is underlined with: each letter gets up just
   after the ball has gone by, and the ball is the full stop.
   -------------------------------------------------------------------------- */

const { PI, sin, cos, exp, max } = Math;
/** how thick the walls of the gutter are and how high, and the sill */
const [WALL, HIGH, SILL] = [0.27, 1.02, 0.42];
/** how low the wall under the stage goes */
export const baseOf = ({ top }: Way) => top - SILL;

/** a gutter from the end: across, and out from the wall */
function profile(wide: number): [across: number, out: number][] {
  const r = WALL / 2;
  const arc = (x: number, z: number, k: number, from: number, to: number, n: number) => Array.from({ length: n + 1 }, (_, i): [number, number] => [x + cos(lerp(from, to, i / n)) * k, z + sin(lerp(from, to, i / n)) * k]);
  const half: [number, number][] = [[-wide - WALL, 0], ...arc(-wide - r, HIGH - r, r, PI, 0, 7), ...arc(-wide + 0.26, 0.34, 0.26, PI, PI * 1.5, 5)];
  return [...half, ...half.map(([x, z]): [number, number] => [-x, z]).reverse()];
}

export function makeRun(way: Way, tall: boolean, edge: number, r: number, spelled: Glyph[][], q: Fine) {
  const { points, at, pipe, top, lane, cup, em, sill } = way;
  const paper = clay(T.paper, { rough: 0.5 });
  const group = new THREE.Group();

  /** which way the ball is going at a point on the wall, there and nowhere else */
  const along = new THREE.Vector3();
  const heading = (i: number) => {
    along.subVectors(points[i + 1].at, points[i - 1].at).setZ(0);
    return along.lengthSq() < 1e-9 ? along.set(0, -1, 0) : along.normalize();
  };

  /* ── the gutter ── */
  const line = profile(r + 0.13);
  const rows: number[] = [];
  for (let i = way.wall; i <= pipe.from + 2; i += 4) rows.push(i);
  const shell = smoothed(
    rows.flatMap((i) => {
      const { x, y } = points[i].at;
      const t = heading(i);
      return line.flatMap(([a, out]) => [x - t.y * a, y + t.x * a, edge + out]);
    }),
    rows.slice(1).flatMap((_, k) =>
      line.slice(1).flatMap((__, j) => {
        const a = k * line.length + j;
        const b = a + line.length;
        return [a, b, a + 1, b, b + 1, a + 1];
      }),
    ),
  );
  /* its two walls are cut off square at the top, and you look down on them */
  const rail = line.slice(0, line.length / 2 - 5);
  const start = points[way.wall].at;
  const end = (s: number) => {
    const ring = [...rail, [-r - 0.13, 0]].map(([a, out]) => [start.x + a * s, start.y, edge + out]);
    const n = ring.length;
    return { position: ring.flat(), normal: ring.flatMap(() => [0, 1, 0]), index: Array.from({ length: n - 2 }, (_, i) => (s > 0 ? [0, i + 1, i + 2] : [0, i + 2, i + 1])).flat() };
  };
  const gutter = new Pile().add(shell, paper).add(end(1), paper).add(end(-1), paper).mesh();
  /* its bed turns from orange to coral on the way, as the page does */
  const paint = gutter.geometry.attributes.color;
  const [from, to] = [mix(T.sunDeep, T.ink, 0.1), mix(T.coral, T.ink, 0.22)];
  const bed = line.length / 2 - 6;
  rows.forEach((_, k) => {
    const c = mix(from, to, k / (rows.length - 1));
    for (let j = bed; j < line.length - bed; j++) paint.setXYZ(k * line.length + j, ...c);
  });

  /* ── the paint, which is all there from the start: what is drawn of it is what
        the ball has been over ── */
  const lilac = gloss(T.lilac, { rough: 0.34 });
  const ROWS = 7;
  const strip = (a: number, b: number, spot: (i: number, u: number, up: number) => Point) => {
    const position: number[] = [];
    const index: number[] = [];
    for (let i = a; i <= b; i++)
      for (let j = 0; j < ROWS; j++) {
        const u = (j / (ROWS - 1)) * 2 - 1;
        position.push(...spot(i, u, (1 - u * u) * 0.05));
        const p = (i - a) * ROWS + j;
        if (i < b && j < ROWS - 1) index.push(p, p + ROWS, p + 1, p + ROWS, p + ROWS + 1, p + 1);
      }
    const mesh = new Pile().add(smoothed(position, index), lilac).mesh();
    mesh.castShadow = false;
    group.add(mesh);
    return (far: number) => {
      let n = 0;
      while (a + n <= b && at[a + n] <= far) n++;
      mesh.visible = n > 1;
      mesh.geometry.setDrawRange(0, max(0, n - 1) * (ROWS - 1) * 6);
    };
  };
  const onWall = strip(way.wall, pipe.from + 2, (i, u, up) => {
    const { x, y } = points[i].at;
    const t = heading(i);
    return [x - t.y * u * 0.78, y + t.x * u * 0.78, edge + 0.085 + up];
  });
  const onSill = strip(pipe.to - 2, points.length - 1, (i, u, up) => [points[i].at.x, top + 0.02 + up, lane - u * 0.6]);

  /* ── the pipe, the sill and the socket ── */
  const spots: Point[] = [];
  for (let i = pipe.from; i < pipe.to - 3; i += 6) spots.push(points[i].at.toArray());
  spots.push(points[pipe.to].at.toArray());
  const bore = r + 0.22;
  const tube = sweep(spots, () => bore, q(56), q(36));
  /* and the same thing inside out, for the inside of it */
  const lining = { ...tube, normal: Array.from(tube.normal, (n) => -n), index: Array.from(tube.index).reverse() };
  const [left, right] = [sill - 0.9, cup.x + (tall ? 1.3 : 1.75)];
  const deep = 3.7;
  const still = new Pile()
    .add(tube, gloss(T.sea))
    .add(lining, clay(mix(T.sea, T.ink, 0.45)))
    .add(roundBox(right - left, SILL, deep, 0.15), paper, put([(left + right) / 2, top - SILL / 2, edge + deep / 2 - 0.1]))
    .add(puck(0.8, 0.02, 0.004, q(48), 1), clay(mix(T.ink, T.coral, 0.12), { rough: 1 }), put([cup.x, top + 0.02, lane]));
  if (tall) {
    const [{ x, y, wide }] = way.words;
    still.add(roundBox(wide + 0.7, 0.16, 1.5, 0.07), paper, put([x + wide / 2, y - 0.08, edge + 0.72]));
  }
  const collar = (i: number, before: number) => {
    const m = new Pile().add(new THREE.TorusGeometry(bore + 0.04, 0.2, q(16), q(52)), paper).mesh();
    m.position.copy(points[i].at);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), along.subVectors(points[i].at, points[i - before].at).normalize());
    return m;
  };
  const mouths = [collar(pipe.from, 1), collar(pipe.to, 1)];
  const lip = new Pile().add(new THREE.TorusGeometry(0.9, 0.13, q(16), q(56)), paper, put([0, 0, 0], [PI / 2, 0, 0])).mesh();
  lip.position.set(cup.x, top + 0.02, lane);
  /* what stands further out from the wall has further to come */
  const rest = new THREE.Group().add(still.mesh(), ...mouths, lip);
  group.add(gutter, rest);
  const ripple = new THREE.MeshBasicMaterial({ map: glowing([[0.9, 0], [0.92, 1], [0.97, 1], [0.99, 0]], 256), transparent: true, depthWrite: false, color: color(T.lilac) });
  const wake = patch(group, ripple, [cup.x, top + 0.04, lane], 2, 2, 2);

  /* ── the words ── */
  const ink = clay(T.ink, { rough: 0.6 });
  const letters = spelled.flatMap((glyphs, k) =>
    glyphs.map((g) => {
      const mesh = new Pile().add(g, ink, put([0, 0, 0], [0, 0, 0], em)).mesh();
      const { x, y, wide } = way.words[k];
      /* a g stands on its tail, like any other letter made of wood */
      const foot = Math.min(...g.position.filter((_, i) => i % 3 === 1));
      mesh.position.set(x + wide / 2 + g.x * em, y + (foot < -0.1 ? -foot * em : 0), edge + (tall ? 0.85 : 1));
      group.add(mesh);
      return mesh;
    }),
  );

  /** seconds since the ball dropped into its socket, or less than nothing */
  let since = -1;
  const ballAt = new THREE.Vector3();
  /** `out` is how far all of it has come out of the wall, 0 to 1. True just as
   *  the ball clicks into place */
  function step({ far, dt }: Now, out: number): boolean {
    group.visible = out > 0.004;
    if (!group.visible) {
      since = -1;
      return false;
    }
    const home = far >= way.long - 0.02;
    const click = home && since < 0;
    since = home ? (click ? 0 : since + dt) : -1;

    gutter.position.z = -(HIGH + 0.1) * (1 - out);
    rest.position.z = -(deep + 0.1) * (1 - out);
    onWall(far);
    const [into, outOf] = way.hidden;
    onSill(far > outOf - 0.2 ? far : -1);
    way.where(far, ballAt);
    const passed = far > outOf - 0.5 ? ballAt.x : -99;
    for (const m of letters) {
      const { x } = m.position;
      const up = pop(span(passed - x, r * 0.55, r * 0.55 + 1.9));
      /* and they all give a little when it lands, the nearest first */
      const give = home ? knock(max(0, since - max(0, cup.x - x) * 0.022), 15, 4.2) : 0;
      m.visible = up > 0.004;
      m.scale.set(1 + max(0, 1 - up) * 0.16 - give * 0.03, max(0.004, up * (1 + give * 0.1)), 1);
      m.rotation.z = (1 - clamp01(up)) * -0.16;
    }
    const ring = home ? knock(since, 21, 6) : 0;
    lip.scale.set(1 + ring * 0.07, 1 + ring * 0.2, 1 + ring * 0.07);
    const f = clamp01(since / 0.9);
    wake.visible = f > 0 && f < 1;
    wake.scale.setScalar(2 + 3 * (1 - (1 - f) ** 3)).setY(1);
    ripple.opacity = (1 - f) * 0.9;
    mouths.forEach((m, i) => m.scale.setScalar(1 + 0.05 * exp(-(((far - (i ? outOf : into)) / 0.9) ** 2))));
    return click;
  }
  return { group, step };
}
export type Run = ReturnType<typeof makeRun>;
