import * as THREE from "three";
import { BUY } from "./buy";
import { leaf, plate, puck, roundBox, turned } from "./forms";
import { Pile, TOKENS as T, color, put, solid, stand, toy } from "./kit";
import { clay, gloss, mix } from "./paint";

/* --------------------------------------------------------------------------
   THE TOYS.

   One for each project, plus the few things standing about on the floor. Every
   one is as few meshes as it has moving parts.
   -------------------------------------------------------------------------- */

const { PI } = Math;
/** `n` steps round something: fewer on a phone */
export type Fine = (n: number) => number;
const ball = (r: number, q: Fine, n = 28) => new THREE.SphereGeometry(r, q(n), q(n * 0.7));
const group = (...of: THREE.Object3D[]) => new THREE.Group().add(...of);

/** Healthy Switch: a burger that opens, layer by layer. */
export function burger(q: Fine) {
  const bun = gloss(T.sun, { rough: 0.42, coat: 0.4, glow: 0.12 });
  const rim = Array.from({ length: 6 }, (_, i) => [0.68 + Math.sin((i / 12) * PI) * 0.1, 0.1 - Math.cos((i / 12) * PI) * 0.1]);
  const dome = [[0, 0], ...rim, ...Array.from({ length: 15 }, (_, i) => [Math.cos((i / 28) * PI) * 0.78, 0.1 + Math.sin((i / 28) * PI) * 0.46])];
  const lid = new Pile().add(turned(dome, q(72)), bun);
  const seed = solid(new THREE.SphereGeometry(0.036, 8, 6));
  const face = new THREE.Object3D();
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4;
    const r = 0.13 + 0.5 * Math.sqrt(i / 26);
    const y = 0.1 + 0.46 * Math.sqrt(1 - (r / 0.78) ** 2);
    face.position.set(Math.cos(a) * r, y + 0.005, Math.sin(a) * r);
    face.lookAt(face.position.x * 3, y * 3, face.position.z * 3);
    face.scale.set(0.8, 1.45, 0.6);
    face.updateMatrix();
    lid.add(seed, clay(T.paper), face.matrix.clone());
  }
  const layers = [
    { y: 0.16, m: new Pile().add(puck(0.74, 0.32, 0.13, q(72)), bun).mesh() },
    { y: 0.43, m: new Pile().add(puck(0.78, 0.24, 0.1, q(72)), clay(T.brown, { rough: 0.8, glow: 0.16 })).mesh() },
    { y: 0.585, m: new Pile().add(roundBox(1.22, 0.06, 1.22, 0.03), gloss(T.orange, { glow: 0.12 }), put([0, 0, 0], [0, 0.5, 0])).mesh() },
    { y: 0.7, m: new Pile().add(leaf(q(168)), gloss(T.green, { rough: 0.5, glow: 0.1 })).mesh() },
    { y: 0.74, m: lid.mesh() },
  ];
  return { group: group(...layers.map((l) => l.m)), layers };
}

/** The light switch, which runs the sun. */
export function toggle(q: Fine) {
  const pill = (r: number) => new THREE.CapsuleGeometry(r, 0.72, q(12), q(40));
  const plateMesh = new Pile()
    .add(pill(0.42), gloss(T.ink), put([0, 0, 0], [0, 0, 0], [1, 1, 0.5]))
    .add(pill(0.34), gloss(T.paper), put([0, 0, 0.09], [0, 0, 0], [1, 1, 0.5]))
    .mesh();
  const knob = new Pile().add(ball(0.29, q, 40), gloss(T.red)).mesh();
  knob.position.set(0, -0.36, 0.26);
  return { group: group(plateMesh, knob), knob };
}

/** Friction: loose complaints fall in, a few solid ones come out. */
export function sieve(q: Fine) {
  const wire = clay(T.orange, { rough: 0.4 });
  const p = new Pile().add(new THREE.TorusGeometry(0.72, 0.065, q(16), q(60)), gloss(T.red), put([0, 0, 0], [PI / 2, 0, 0]));
  const rib = solid(new THREE.TorusGeometry(0.7, 0.018, q(8), q(32), PI));
  for (let i = 0; i < 7; i++) p.add(rib, wire, put([0, 0, 0], [0, (i / 7) * PI, PI]));
  for (const [y, r] of [[-0.24, 0.657], [-0.46, 0.527], [-0.62, 0.325]]) p.add(new THREE.TorusGeometry(r, 0.018, q(8), q(44)), wire, put([0, y, 0], [PI / 2, 0, 0]));
  return p.add(new THREE.CapsuleGeometry(0.075, 0.75, 8, q(16)), gloss(T.red), put([1.15, 0.03, 0.15], [0, -0.15, PI / 2])).mesh();
}
export function nuggets() {
  const gold = gloss(T.sun, { rough: 0.2 });
  const rock = solid(new THREE.IcosahedronGeometry(0.2, 0), true);
  const p = new Pile();
  [[1.72, 0.17, 1.05], [2.32, 0.17, 1.3], [2.1, 0.46, 1.12]].forEach(([x, y, z], i) => p.add(rock, gold, put([x, y, z], [i, i * 2, 0.4])));
  return p.mesh();
}
/** the complaints: five colours, and room for as many as you like */
export function tiles(count: number) {
  const m = stand(new THREE.InstancedMesh(new Pile().add(roundBox(0.3, 0.23, 0.23, 0.06, 2), gloss([1, 1, 1], { rough: 0.4 })).shape(), toy(), count));
  const shades = [T.lilac, T.sun, T.paper, T.glass, T.sea].map(color);
  for (let i = 0; i < count; i++) m.setColorAt(i, shades[i % 5]);
  m.frustumCulled = false;
  return m;
}

/** Headroom: the balance that lies, and its nose. */
export function note(q: Fine) {
  const green = gloss(mix(T.green, T.paper, 0.72), { rough: 0.45, coat: 0.5 });
  const body = new Pile()
    .add(roundBox(1.9, 1.12, 0.2, 0.09, 4), green)
    .add(plate(1.66, 0.88, 0.014, 0.09), clay(mix(T.green, T.ink, 0.35)), put([0, 0, 0.098]))
    .add(plate(1.58, 0.8, 0.02, 0.06), green, put([0, 0, 0.1]))
    .add(new THREE.TorusGeometry(0.2, 0.03, 10, q(24), PI * 0.8), gloss(T.ink), put([0, -0.42, 0.12], [0, 0, PI * 0.1]));
  /* the ends of his mouth */
  for (const a of [0.1, 0.9]) body.add(ball(0.03, q, 12), gloss(T.ink), put([Math.cos(a * PI) * 0.2, -0.42 + Math.sin(a * PI) * 0.2, 0.12]));
  const eyes = [-0.3, 0.3].map((x) => {
    body.add(ball(0.22, q, 32), gloss(T.paper), put([x, 0.12, 0.12], [0, 0, 0], [1, 1, 0.55]));
    const pupil = new Pile().add(ball(0.1, q, 24), gloss(T.ink), put([0, 0, 0], [0, 0, 0], [1, 1, 0.4])).mesh();
    pupil.position.set(x, 0.12, 0.225);
    return { x, pupil };
  });
  const nose = new Pile().add(new THREE.CapsuleGeometry(0.085, 1, q(10), q(20)), gloss(T.sun), put([0, 0, 0.5], [PI / 2, 0, 0])).mesh();
  nose.position.set(0, -0.08, 0.12);
  nose.rotation.set(0.1, 0.55, 0);
  return { group: group(body.mesh(), nose, ...eyes.map((e) => e.pupil)), eyes, nose };
}
/** piles of coins: where, and how many in each */
export function coins(q: Fine, piles: [x: number, y: number, z: number, count: number][]) {
  const gold = gloss(T.sun, { rough: 0.25, metal: 0.25 });
  const one = solid(puck(0.3, 0.11, 0.03, q(36)));
  const p = new Pile();
  for (const [x, y, z, n] of piles) for (let i = 0; i < n; i++) p.add(one, gold, put([x + Math.sin(i * 2.1) * 0.035, y + 0.055 + i * 0.115, z + Math.cos(i * 1.7) * 0.03]));
  return p.mesh();
}

/** Bumper: the impulse-buy button, with the lettering painted on. */
export function buyButton(q: Fine) {
  const ring = new Pile().add(puck(0.64, 0.2, 0.06, q(48)), gloss(T.ink), put([0, 0, 0], [PI / 2, 0, 0])).mesh();
  const wide = 0.52;
  const line = [[0, 0], [wide, 0], ...Array.from({ length: 13 }, (_, i) => [wide * Math.cos((i / 24) * PI) ** 0.6, 0.1 + 0.24 * Math.sin((i / 24) * PI)])];
  const shape = new Pile().add(turned(line, q(48)), gloss([1, 1, 1], { glow: 0.22 }), put([0, 0, 0.06], [PI / 2, 0, 0])).shape();
  const at = shape.attributes.position;
  shape.setAttribute("uv", new THREE.Float32BufferAttribute(Array.from({ length: at.count }, (_, i) => [at.getX(i) / wide / 2 + 0.5, at.getY(i) / wide / 2 + 0.5]).flat(), 2));

  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const c = canvas.getContext("2d")!;
  c.fillStyle = T.red;
  c.fillRect(0, 0, 512, 512);
  c.translate(256, 256);
  c.scale(330 / BUY.wide, 330 / BUY.wide);
  c.translate(-BUY.middle[0], -BUY.middle[1]);
  c.fillStyle = T.paper;
  c.fill(new Path2D(BUY.d));
  const print = new THREE.CanvasTexture(canvas);
  print.colorSpace = THREE.SRGBColorSpace;
  print.anisotropy = 8;
  const cap = stand(new THREE.Mesh(shape, toy(print)));
  return { group: group(ring, cap), cap };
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
 *  comic's own. Upright, this is the post that holds the shelf up. */
export function pencil(h: number, q: Fine) {
  return new Pile()
    .add(solid(new THREE.CylinderGeometry(0.17, 0.17, h, 6, 1, true), true), gloss(T.blue), put([0, h / 2 + 0.42, 0]))
    .add(new THREE.CylinderGeometry(0.17, 0.045, 0.34, q(24), 1, true), clay("#f0c79a"), put([0, 0.25, 0]))
    .add(new THREE.CylinderGeometry(0.045, 0.004, 0.08, q(16)), clay(T.ink), put([0, 0.04, 0]))
    .add(new THREE.CylinderGeometry(0.18, 0.18, 0.16, q(28)), clay("#c9ccd6", { metal: 0.7, rough: 0.35 }), put([0, h + 0.5, 0]))
    .add(puck(0.17, 0.26, 0.07, q(32)), clay(T.coral), put([0, h + 0.7, 0]))
    .mesh();
}
/** what J and A stand on when the page is held upright */
export const shelf = () => new Pile().add(roundBox(8.7, 0.24, 2.3, 0.1), clay(T.paper)).mesh();
