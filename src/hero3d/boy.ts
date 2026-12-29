import * as THREE from "three";
import { plate, puck, roundBox } from "./forms";
import type { Figure } from "./figure";
import { Pile, TOKENS as T, put, stand } from "./kit";
import { clay, gloss, mix } from "./paint";
import type { Fine } from "./props";

/* --------------------------------------------------------------------------
   JAY, PUT TOGETHER.

   He stands on a skateboard, with a laptop on one hand and the other one free.
   Nothing here moves by itself: rider.ts says where his hands are, and the arms
   work out how to get there.
   -------------------------------------------------------------------------- */

const { PI } = Math;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** every colour of him is a mix of the comic's own */
const SKIN = mix(mix(T.brown, T.orange, 0.42), T.paper, 0.13);
const HAIR = mix(T.ink, T.brown, 0.05);
const TOP = T.blue;
const DENIM = mix(T.ink, T.inkSoft, 0.22);
/** how high the top of the deck is off the ground, and his hips off that */
export const DECK = 0.42;
export const HIPS = 1.06;
const [UPPER, FORE] = [0.56, 0.5];
const UP = V(0, 1, 0);

/** One arm: where it starts, and which way its elbow likes to point. */
function makeArm([upper, fore]: THREE.Mesh[], hand: THREE.Object3D, side: number, elbow: THREE.Vector3) {
  const from = V(side * 0.45, 0.94, 0.01);
  upper.position.copy(from);
  const [way, bend, at] = [V(), V(), V()];
  return {
    parts: [upper, fore, hand],
    /** put the wrist here */
    reach(to: THREE.Vector3) {
      way.copy(to).sub(from);
      const far = Math.min(way.length(), (UPPER + FORE) * 0.999);
      way.normalize();
      const along = (UPPER * UPPER - FORE * FORE + far * far) / (2 * far);
      bend.copy(elbow).addScaledVector(way, -elbow.dot(way)).normalize();
      at.copy(from).addScaledVector(way, along).addScaledVector(bend, Math.sqrt(Math.max(0, UPPER * UPPER - along * along)));
      upper.quaternion.setFromUnitVectors(UP, bend.copy(at).sub(from).normalize());
      fore.position.copy(at);
      fore.quaternion.setFromUnitVectors(UP, bend.copy(to).sub(at).normalize());
      hand.position.copy(at).addScaledVector(bend, FORE - 0.02);
    },
  };
}

/** open, with something he is in the middle of on the screen */
function makeLaptop() {
  const metal = gloss(mix(T.paper, T.inkSoft, 0.16), { rough: 0.35, coat: 0.5 });
  const dark = clay(T.ink, { rough: 0.4 });
  const [wide, deep, high] = [1.16, 0.78, 0.76];
  const p = new Pile()
    .add(roundBox(wide, 0.065, deep, 0.03, 2), metal, put([0, 0, 0]))
    .add(plate(wide - 0.16, 0.36, 0.01, 0.03), dark, put([0, 0.031, -0.12], [-PI / 2, 0, 0]))
    .add(plate(0.36, 0.2, 0.006, 0.03), clay(mix(T.paper, T.inkSoft, 0.34)), put([0, 0.031, 0.23], [-PI / 2, 0, 0]));
  const lid = put([0, 0.02, -deep / 2 + 0.02], [-0.3, 0, 0]);
  const on = (x: number, y: number, z: number) => lid.clone().multiply(put([x, y, z]));
  p.add(roundBox(wide, high, 0.05, 0.024, 2), metal, on(0, high / 2, 0)).add(plate(wide - 0.08, high - 0.09, 0.01, 0.03), clay(T.night, { glow: 0.5 }), on(0, high / 2 + 0.01, 0.024));
  const lines: [indent: number, long: number, paint: string][] = [[0, 0.34, T.lilac], [0.1, 0.5, T.sea], [0.1, 0.3, T.sun], [0.2, 0.42, T.green], [0.1, 0.22, T.coral], [0, 0.14, T.lilac]];
  lines.forEach(([x, long, paint], i) => p.add(plate(long, 0.045, 0.006, 0.022), clay(paint, { glow: 1 }), on(-0.44 + x + long / 2, 0.61 - i * 0.09, 0.034)));
  p.add(puck(0.13, 0.02, 0.008, 18, 1), gloss(T.red), lid.clone().multiply(put([0, high / 2, -0.03], [PI / 2, 0, 0])));
  return p.mesh();
}

function makeFace(f: Figure, q: Fine) {
  const ball = (n = 24) => new THREE.SphereGeometry(1, q(n), q(n * 0.7));
  const tube = (at: [number, number, number][], r: number, n = 12) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(at.map((a) => V(...a))), q(n), r, q(8));
  const [ink, white, hair] = [gloss(T.ink), gloss(T.paper), clay(HAIR, { rough: 0.55 })];
  const blush = clay(mix(SKIN, T.coral, 0.24), { rough: 0.6 });

  const skull = new Pile().add(f.head, clay(SKIN, { rough: 0.5 })).add(f.hair, clay(HAIR, { rough: 0.46, coat: 0.2 }));
  for (const s of [1, -1]) skull.add(ball(14), blush, put([s * 0.45, 0.54, 0.51], [0.15, s * 0.7, 0], [0.12, 0.07, 0.022]));

  /* round frames, a bridge, and the arms back to his ears */
  const frame = gloss(T.ink, { rough: 0.2 });
  for (const s of [1, -1])
    skull
      .add(new THREE.TorusGeometry(0.25, 0.03, q(9), q(36)), frame, put([s * 0.3, 0.83, 0.715], [0, s * 0.2, 0]))
      .add(tube([[s * 0.54, 0.87, 0.66], [s * 0.68, 0.87, 0.42], [s * 0.75, 0.86, 0.05]], 0.028), frame);
  skull.add(tube([[-0.07, 0.86, 0.765], [0, 0.9, 0.79], [0.07, 0.86, 0.765]], 0.03, 10), frame);

  const [eye, brow] = [new Pile(), new Pile()];
  for (const s of [1, -1]) {
    const at = put([s * 0.265, 0, 0], [0, s * 0.3, 0]);
    const on = (x: number, y: number, z: number, size: [number, number, number]) => at.clone().multiply(put([x, y, z], [0, 0, 0], size));
    eye
      .add(ball(22), ink, on(0, 0, 0, [0.09, 0.125, 0.04]))
      .add(ball(12), white, on(0.026, 0.045, 0.032, [0.032, 0.036, 0.014]))
      .add(ball(9), white, on(-0.028, -0.042, 0.032, [0.015, 0.017, 0.01]));
    const over = put([s * 0.3, 0, 0], [0, s * 0.32, 0], [s, 1, 1]);
    brow.add(tube([[-0.13, 0.01, 0], [0, 0.042, 0.02], [0.14, -0.012, 0]], 0.036, 10), hair, over);
    for (const [x, y] of [[-0.13, 0.01], [0.14, -0.012]]) brow.add(ball(9), hair, over.clone().multiply(put([x, y, 0], [0, 0, 0], 0.036)));
  }
  const [eyes, brows] = [eye.mesh(), brow.mesh()];
  eyes.position.set(0, 0.82, 0.655);
  brows.position.set(0, 1.17, 0.64);

  /* a grin with teeth in it: half an egg and the top slice of another, and then
     all of it curled up at the corners */
  const slice = (deep: number) => new THREE.SphereGeometry(1, q(30), q(deep * 6), 0, PI * 2, PI / 2, deep);
  const dark = clay(mix(T.ink, T.red, 0.2), { rough: 0.5 });
  const mouth = new Pile()
    .add(slice(PI / 2), dark, put([0, 0, 0], [0, 0, 0], [0.235, 0.2, 0.06]))
    .add(slice(0.27), white, put([0, 0.001, 0.003], [0, 0, 0], [0.225, 0.19, 0.066]))
    .add(ball(14), gloss(T.coral), put([0, -0.15, 0.02], [0, 0, 0], [0.095, 0.042, 0.032]))
    .mesh();
  const curl = mouth.geometry.attributes.position;
  for (let i = 0; i < curl.count; i++) curl.setY(i, curl.getY(i) + curl.getX(i) ** 2 * 1.75);
  mouth.position.set(0, 0.42, 0.575);
  mouth.rotation.x = 0.24;
  const head = new THREE.Group().add(skull.mesh(), eyes, brows, mouth);
  return { head, eyes, brows, mouth };
}

export function makeBoy(f: Figure, q: Fine) {
  const skin = clay(SKIN, { rough: 0.5 });
  const face = makeFace(f, q);
  face.head.position.set(0, 1.08, 0.02);

  /* open until there is something to hold, and then shut */
  const [fist, open, palm] = [new Pile().add(f.fist, skin).mesh(), new Pile().add(f.palm, skin, put([0, 0, 0], [0, 0, 0], [-1, 1, 1])).mesh(), new Pile().add(f.palm, skin).mesh()];
  const hand = new THREE.Group().add(fist, open);
  /** where a pencil goes: through the fist, its point up */
  const grip = new THREE.Object3D();
  grip.position.set(0.7, 0.2, 0.05);
  grip.rotation.z = PI / 2;
  grip.scale.setScalar(0.32);
  fist.add(grip);
  const laptop = makeLaptop();
  const sleeve = clay(TOP, { rough: 0.78 });
  const one = [f.upper, f.fore].map((part) => new Pile().add(part, sleeve).mesh());
  const other = one.map((m) => stand(new THREE.Mesh(m.geometry, m.material)));
  const arms = { free: makeArm(one, hand, -1, V(-0.7, -0.7, -0.1)), laptop: makeArm(other, palm, 1, V(0.5, -0.8, -0.3)) };

  const cord = clay(T.paper, { rough: 0.6 });
  const top = new Pile().add(f.top, sleeve);
  for (const s of [1, -1]) {
    const line = new THREE.CatmullRomCurve3([V(s * 0.12, 1, 0.41), V(s * 0.13, 0.84, 0.395), V(s * 0.115, 0.66, 0.385)]);
    top.add(new THREE.TubeGeometry(line, q(12), 0.022, q(8)), cord).add(new THREE.CapsuleGeometry(0.03, 0.06, 3, q(8)), cord, put([s * 0.115, 0.63, 0.385]));
  }
  const torso = new THREE.Group().add(top.mesh(), face.head, ...arms.free.parts, ...arms.laptop.parts, laptop);
  torso.position.y = HIPS;

  const legs = new Pile().add(f.legs, clay(DENIM, { rough: 0.8 })).mesh();
  const shoes = new Pile();
  for (const s of [1, -1]) {
    const at = put([s * 0.49, 0, 0.06], [0, s * 0.3, 0]);
    shoes.add(f.sole, clay(T.paper), at).add(f.shoe, gloss(T.red, { rough: 0.4, coat: 0.5 }), at);
    for (const y of [0, 1]) shoes.add(roundBox(0.17, 0.035, 0.05, 0.016, 1), cord, at.clone().multiply(put([0, 0.285 - y * 0.055, 0.1 + y * 0.085], [0.55, 0, 0])));
  }
  const feet = shoes.mesh();
  const body = new THREE.Group().add(legs, feet, torso);
  body.position.y = DECK;

  const [wheel, truck] = [gloss(T.paper), clay(T.ink, { rough: 0.4 })];
  const deck = new Pile().add(f.deck, gloss(T.lilac, { rough: 0.35 }));
  for (const x of [-0.62, 0.62]) {
    deck.add(roundBox(0.2, 0.1, 0.3, 0.04, 1), truck, put([x, -0.12, 0])).add(new THREE.CylinderGeometry(0.035, 0.035, 0.62, q(12)), truck, put([x, -0.25, 0], [PI / 2, 0, 0]));
    for (const z of [-0.25, 0.25]) deck.add(puck(0.17, 0.17, 0.05, q(26), 2), wheel, put([x, -0.25, z], [PI / 2, 0, 0])).add(puck(0.07, 0.18, 0.02, q(14), 1), truck, put([x, -0.25, z], [PI / 2, 0, 0]));
  }
  const board = deck.mesh();
  board.position.y = DECK;

  /* too small, or too close to something bigger, for anybody to miss */
  for (const m of [face.eyes, face.brows, face.mouth, fist, open, palm, feet]) m.castShadow = false;
  const group = new THREE.Group().add(board, body);
  return { group, board, body, legs, torso, ...face, hand, fist, open, palm, grip, laptop, arms };
}
export type Boy = ReturnType<typeof makeBoy>;
