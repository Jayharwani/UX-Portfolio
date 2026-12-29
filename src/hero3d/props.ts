import * as THREE from "three";
import { puck, roundBox } from "./forms";
import { Pile, TOKENS as T, put, solid } from "./kit";
import { clay, gloss } from "./paint";
import type { Form } from "./puff";

/* --------------------------------------------------------------------------
   WHAT IS ON THE STAGE, apart from his name and the ball.

   Every one is as few meshes as it has moving parts.
   -------------------------------------------------------------------------- */

const { PI } = Math;
/** `n` steps round something: fewer on a phone */
export type Fine = (n: number) => number;
export const ball = (r: number, q: Fine, n = 28) => new THREE.SphereGeometry(r, q(n), q(n * 0.7));
const tube = (at: [x: number, y: number][], r: number, along: number, q: Fine) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(at.map(([x, y]) => new THREE.Vector3(x, y, 0))), q(along), r, q(14));

/** The light switch, which runs the sun. */
export function toggle(q: Fine) {
  const pill = (r: number) => new THREE.CapsuleGeometry(r, 0.72, q(6), q(36));
  const plate = new Pile()
    .add(pill(0.42), gloss(T.ink), put([0, 0, 0], [0, 0, 0], [1, 1, 0.5]))
    .add(pill(0.34), gloss(T.paper), put([0, 0, 0.09], [0, 0, 0], [1, 1, 0.5]))
    .mesh();
  const knob = new Pile().add(ball(0.29, q, 30), gloss(T.red)).mesh();
  knob.position.set(0, 0.36, 0.26);
  return { group: new THREE.Group().add(plate, knob), knob };
}

/** Product designer: a cursor. Its tip is at 0, 0. */
export const cursor = ({ back, front }: { back: Form; front: Form }) => new Pile().add(back, gloss(T.ink)).add(front, gloss(T.paper), put([0, 0, 0.1])).mesh();

/** and the box that comes up round a thing that has been selected */
export function selection(wide: number, tall: number) {
  const [line, knob] = [clay(T.blue, { glow: 0.55 }), clay(T.paper, { glow: 0.5 })];
  const p = new Pile();
  for (const x of [0, wide]) p.add(roundBox(0.05, tall, 0.05, 0.01, 1), line, put([x, tall / 2, 0]));
  for (const y of [0, tall]) p.add(roundBox(wide, 0.05, 0.05, 0.01, 1), line, put([wide / 2, y, 0]));
  const [out, inn] = [roundBox(0.27, 0.27, 0.08, 0.03, 2), roundBox(0.17, 0.17, 0.1, 0.02, 2)];
  for (const x of [0, wide / 2, wide])
    for (const y of [0, tall / 2, tall]) if (x !== wide / 2 || y !== tall / 2) p.add(out, line, put([x, y, 0.02])).add(inn, knob, put([x, y, 0.04]));
  const m = p.mesh();
  m.castShadow = m.receiveShadow = false;
  return m;
}

/** Coder: a pair of braces, and the semicolon that holds everything up. */
export function braces(q: Fine) {
  const half: [number, number][] = [[0.42, 1.08], [0.16, 1], [0.06, 0.72], [0.06, 0.36], [-0.04, 0.12], [-0.28, 0]];
  const line = [...half, ...half.slice(0, -1).reverse().map(([x, y]): [number, number] => [x, -y])];
  const one = new Pile().add(tube(line, 0.13, 50, q), gloss(T.sun));
  for (const y of [1.08, -1.08]) one.add(ball(0.13, q, 20), gloss(T.sun), put([0.42, y, 0]));
  const red = gloss(T.red);
  const semi = new Pile()
    .add(ball(0.19, q), red, put([0, 0.36, 0]))
    .add(ball(0.19, q), red, put([0, -0.24, 0]))
    .add(tube([[0.1, -0.26], [0.1, -0.44], [0, -0.6], [-0.14, -0.68]], 0.085, 20, q), red)
    .add(ball(0.085, q, 14), red, put([-0.14, -0.68, 0]))
    .mesh();
  return { left: one.mesh(), right: one.under(put([0, 0, 0], [0, 0, 0], [-1, 1, 1])).mesh(), semi };
}

/** Human: what he came with. */
export function suitcase(q: Fine) {
  const p = new Pile()
    .add(roundBox(0.98, 0.7, 0.42, 0.12, 2), gloss(T.red, { rough: 0.4 }), put([0, 0.4, 0]))
    .add(new THREE.TorusGeometry(0.16, 0.04, q(12), q(28), PI), gloss(T.ink), put([0, 0.74, 0]));
  for (const x of [-0.27, 0.27]) p.add(roundBox(0.11, 0.73, 0.45, 0.03, 1), gloss(T.paper), put([x, 0.4, 0]));
  return p.mesh();
}
export function plane(q: Fine) {
  const p = new Pile()
    .add(new THREE.CapsuleGeometry(0.13, 0.55, q(10), q(24)), gloss(T.paper), put([0, 0, 0], [0, 0, PI / 2]))
    .add(roundBox(0.24, 0.05, 1.05, 0.024), gloss(T.blue), put([0.03, 0, 0]))
    .add(roundBox(0.15, 0.04, 0.42, 0.02), gloss(T.blue), put([-0.34, 0.04, 0]))
    .add(roundBox(0.17, 0.24, 0.05, 0.02), gloss(T.red), put([-0.36, 0.17, 0], [0, 0, 0.3]));
  for (let i = 0; i < 3; i++) p.add(new THREE.SphereGeometry(0.028, 10, 8), gloss(T.ink), put([0.2 - i * 0.12, 0.05, 0.12]));
  return p.mesh();
}

/** The wood and the metal are the only two colours here that are not the
 *  comic's own. */
export function pencil(h: number, q: Fine) {
  return new Pile()
    .add(solid(new THREE.CylinderGeometry(0.17, 0.17, h, 6, 1, true), true), gloss(T.blue), put([0, h / 2 + 0.42, 0]))
    .add(new THREE.CylinderGeometry(0.17, 0.045, 0.34, q(24), 1, true), clay("#f0c79a"), put([0, 0.25, 0]))
    .add(new THREE.CylinderGeometry(0.045, 0.004, 0.08, q(16)), clay(T.ink), put([0, 0.04, 0]))
    .add(new THREE.CylinderGeometry(0.18, 0.18, 0.16, q(28)), clay("#c9ccd6", { metal: 0.7, rough: 0.35 }), put([0, h + 0.5, 0]))
    .add(puck(0.17, 0.26, 0.07, q(32)), clay(T.coral), put([0, h + 0.7, 0]))
    .mesh();
}
/** and what holds the shelf up, when there is one */
export function ruler(h: number) {
  const p = new Pile().add(roundBox(0.5, h, 0.16, 0.05), gloss(T.red, { rough: 0.4 }), put([0, h / 2, 0]));
  const mark = clay(T.paper);
  for (let i = 1; i * 0.3 < h - 0.15; i++) {
    const long = i % 4 ? 0.15 : 0.27;
    p.add(roundBox(long, 0.045, 0.03, 0.012, 1), mark, put([-0.25 + 0.03 + long / 2, i * 0.3, 0.075]));
  }
  return p.mesh();
}
/** what J and A stand on when the page is held upright */
export const shelf = () => new Pile().add(roundBox(8.7, 0.24, 2.3, 0.1), clay(T.paper)).mesh();
