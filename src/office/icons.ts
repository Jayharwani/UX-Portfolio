import * as THREE from "three";
import { puck, roundBox } from "../hero3d/forms";
import { Pile, TOKENS as T, put } from "../hero3d/kit";
import type { Letters } from "../hero3d/make.worker";
import { clamp01, pop, span } from "../hero3d/motion";
import { clay, gloss, mix } from "../hero3d/paint";
import { ball, braces, cursor, type Fine } from "../hero3d/props";

/* --------------------------------------------------------------------------
   WHAT IS IN THE SIX ROOMS.

   Each stands on y = 0, is about 1.9 tall, and does what its line on the page
   says, for as long as the light is on: `k` is 0 with it off and 1 with it on.
   -------------------------------------------------------------------------- */

const { PI, sin, cos, exp, min, max, abs, sign } = Math;
type Look = { x: number; y: number };
export interface Icon {
  group: THREE.Group;
  play(k: number, t: number, look: Look): void;
}
type Arrow = Letters["cursor"];
type Make = (q: Fine, arrow: Arrow) => Icon;
/** flat things are made lying down */
const UP: [number, number, number] = [PI / 2, 0, 0];

/** Product: a phone whose screen builds itself. */
const phone: Make = (q, arrow) => {
  const body = new THREE.Group();
  body.position.y = 1;
  body.rotation.set(-0.06, -0.24, 0.07);
  const line = clay(mix(T.inkSoft, T.paper, 0.45));
  body.add(
    new Pile()
      .add(roundBox(1.16, 1.96, 0.2, 0.17), gloss(T.ink))
      .add(roundBox(0.98, 1.76, 0.04, 0.1), clay(T.paper), put([0, 0, 0.1]))
      .add(roundBox(0.8, 0.07, 0.05, 0.024, 1), line, put([0, -0.22, 0.13]))
      .add(roundBox(0.56, 0.07, 0.05, 0.024, 1), line, put([-0.12, -0.36, 0.13]))
      .mesh(),
  );
  const rows = ([[T.coral, 0.8, 0.36, 0, 0.58], [T.sun, 0.37, 0.4, -0.215, 0.12], [T.green, 0.37, 0.4, 0.215, 0.12], [T.blue, 0.8, 0.24, 0, -0.62]] as const).map(([paint, w, h, x, y]) => {
    const row = new Pile().add(roundBox(w, h, 0.1, 0.05), gloss(paint)).mesh();
    row.position.set(x, y, 0.14);
    body.add(row);
    return row;
  });
  const tap = cursor(arrow);
  tap.scale.setScalar(0.52);
  return {
    group: new THREE.Group().add(body, tap),
    play(k, t) {
      rows.forEach((m, i) => m.scale.setScalar(max(0.001, pop(span(k, i * 0.15, i * 0.15 + 0.5)))));
      const press = max(0, sin(t * 2.2)) ** 6 * k;
      tap.position.set(0.34 + (1 - k) * 0.34, 0.62 + (1 - press) * 0.05, 0.5 - press * 0.14);
      rows[3].position.z = 0.14 - press * 0.05;
    },
  };
};

/** Engineering: the braces and the semicolon off the cover. */
const code: Make = (q) => {
  const { left, right, semi } = braces(q);
  for (const b of [left, right]) b.scale.setScalar(0.92);
  semi.scale.setScalar(0.95);
  return {
    group: new THREE.Group().add(left, right, semi),
    play(k, t) {
      const wide = 0.62 + 0.12 * k + sin(t * 1.9) * 0.03 * k;
      left.position.set(-wide, 1.12, 0);
      right.position.set(wide, 1.12, 0);
      semi.position.set(0, 1.12 + abs(sin(t * 2.6)) * 0.14 * k, 0.1);
      semi.rotation.z = sin(t * 2.6) * 0.1 * k;
    },
  };
};

/** Research: a magnifier with an eye in it, which looks at whoever is looking. */
const lens: Make = (q) => {
  const glass = new THREE.Group();
  glass.position.y = 1.14;
  glass.add(
    new Pile()
      .add(new THREE.TorusGeometry(0.66, 0.12, q(18), q(56)), gloss(T.ink))
      .add(new THREE.CapsuleGeometry(0.13, 0.62, q(8), q(18)), gloss(T.red), put([0.78, -0.78, 0], [0, 0, PI / 4]))
      .add(ball(0.62, q, 40), gloss(T.paper), put([0, 0, -0.06], [0, 0, 0], [1, 1, 0.36]))
      .mesh(),
  );
  const eye = new Pile()
    .add(ball(0.29, q, 32), gloss(T.blue), put([0, 0, 0], [0, 0, 0], [1, 1, 0.3]))
    .add(ball(0.17, q, 28), gloss(T.ink), put([0, 0, 0.06], [0, 0, 0], [1, 1, 0.3]))
    .add(ball(0.06, q, 16), gloss(T.paper), put([0.08, 0.09, 0.11], [0, 0, 0], [1, 1, 0.4]))
    .mesh();
  glass.add(eye);
  return {
    group: new THREE.Group().add(glass),
    play(k, t, look) {
      glass.position.x = -0.14 + sin(t * 0.9) * 0.2 * k;
      glass.rotation.z = sin(t * 0.9 + 1) * 0.1 * k;
      eye.position.set(look.x * 0.24 * k, look.y * 0.2 * k - (1 - k) * 0.12, 0.13);
      eye.scale.y = t % 4.3 > 4.18 ? 0.15 : 0.45 + 0.55 * k;
    },
  };
};

/** Users: they hit it the first time. */
const target: Make = (q, arrow) => {
  const board = new Pile();
  for (const [r, paint, z] of [[0.94, T.red, 0], [0.68, T.paper, 0.05], [0.42, T.red, 0.1], [0.17, T.paper, 0.15]] as const) board.add(puck(r, 0.18, 0.05, q(48)), gloss(paint), put([0, 0, z], UP));
  for (const s of [-1, 1]) board.add(new THREE.CapsuleGeometry(0.07, 0.42, 6, q(12)), clay(T.ink), put([0.5 * s, -0.86, -0.12], [0, 0, 0.3 * s]));
  const face = board.mesh();
  face.position.set(-0.08, 1.06, 0);
  face.rotation.y = 0.24;
  const tap = cursor(arrow);
  tap.scale.setScalar(0.8);
  return {
    group: new THREE.Group().add(face, tap),
    play(k, t) {
      const c = (t * 0.42) % 1;
      const away = k ? k * (c < 0.55 ? 1 : max(0, 1 - (c - 0.55) / 0.12)) * min(1, c / 0.12) : 1;
      tap.position.set(away * 0.62, 1.12 - away * 0.1, 0.3 + away * 0.3);
      face.rotation.x = c > 0.67 ? -0.16 * k * exp(-(c - 0.67) * 16) * cos((c - 0.67) * 60) : 0;
    },
  };
};

/** Finance: a clock that runs backwards, because the time comes back. */
const clock: Make = (q) => {
  const body = new THREE.Group();
  body.rotation.y = 0.16;
  const p = new Pile().add(puck(0.78, 0.44, 0.12, q(48)), gloss(T.red), put([0, 0, 0], UP)).add(puck(0.62, 0.06, 0.02, q(48)), clay(T.paper), put([0, 0, 0.22], UP));
  for (const s of [-1, 1]) {
    p.add(new THREE.SphereGeometry(0.27, q(28), q(16), 0, PI * 2, 0, PI / 2), gloss(T.sun), put([0.46 * s, 0.68, 0], [0, 0, -0.55 * s]));
    p.add(new THREE.CapsuleGeometry(0.08, 0.2, 6, q(12)), clay(T.ink), put([0.46 * s, -0.78, 0], [0, 0, 0.45 * s]));
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * PI * 2;
    p.add(roundBox(0.045, i % 3 ? 0.07 : 0.13, 0.03, 0.01, 1), clay(T.ink), put([sin(a) * 0.51, cos(a) * 0.51, 0.26], [0, 0, -a]));
  }
  const [long, short] = [[0.48, 0.07], [0.34, 0.09]].map(([l, w]) => {
    const hand = new Pile().add(roundBox(w, l, 0.04, 0.016, 1), gloss(T.ink), put([0, l / 2 - 0.05, 0])).mesh();
    hand.position.z = 0.29;
    return hand;
  });
  body.add(p.mesh(), long, short);
  const coins = new Pile();
  for (let i = 0; i < 5; i++) coins.add(puck(0.3, 0.11, 0.03, q(36)), gloss(T.sun, { rough: 0.25, metal: 0.25 }), put([sin(i * 2.1) * 0.035, 0.055 + i * 0.115, cos(i * 1.7) * 0.03]));
  const pile = coins.mesh();
  pile.position.set(0.86, 0, 0.3);
  return {
    group: new THREE.Group().add(body, pile),
    play(k, t) {
      long.rotation.z = -0.9 + t * 1.9 * k;
      short.rotation.z = 0.9 + (t * 1.9 * k) / 12;
      body.position.set(-0.3 + sin(t * 34) * 0.012 * k * +(t % 5 < 0.7), 0.98, 0);
      pile.scale.y = 0.4 + 0.6 * k;
    },
  };
};

/** AI: a friendly robot in a propeller hat. Somebody has to keep an eye on it. */
const robot: Make = (q) => {
  const head = new THREE.Group();
  const p = new Pile()
    .add(roundBox(1.36, 1.02, 0.92, 0.26), gloss(T.paper))
    .add(roundBox(1.06, 0.6, 0.12, 0.05), gloss(T.ink), put([0, 0.02, 0.43]))
    .add(new THREE.SphereGeometry(0.46, q(32), q(14), 0, PI * 2, 0, PI / 2), gloss(T.red), put([0, 0.46, 0], [0, 0, 0], [1, 0.72, 0.95]))
    .add(new THREE.TorusGeometry(0.46, 0.05, 10, q(36)), gloss(T.sun), put([0, 0.49, 0], UP, [1, 0.95, 1]))
    .add(new THREE.CapsuleGeometry(0.035, 0.14, 6, 10), clay(T.ink), put([0, 0.88, 0]));
  for (const s of [-1, 1]) p.add(puck(0.17, 0.16, 0.04, q(28)), gloss(T.coral), put([0.74 * s, 0, 0], [0, 0, PI / 2]));
  const eyes = [-1, 1].map((s) => {
    const eye = new Pile().add(ball(0.13, q, 24), clay(T.glass, { glow: 1 }), put([0, 0, 0], [0, 0, 0], [1, 1, 0.3])).mesh();
    eye.position.set(0.25 * s, 0.04, 0.5);
    return eye;
  });
  const blades = new Pile();
  for (const s of [-1, 1]) blades.add(ball(0.2, q, 20), gloss(s > 0 ? T.blue : T.green), put([0.23 * s, 0, 0], [0.4 * s, 0, 0], [1.25, 0.16, 0.5]));
  const spin = blades.mesh();
  spin.position.y = 0.99;
  head.add(p.mesh(), ...eyes, spin);
  let last = 0;
  return {
    group: new THREE.Group().add(head),
    play(k, t, look) {
      spin.rotation.y += clamp01((t - last) * 20) * 0.75 * k;
      last = t;
      head.position.y = 0.52 + 0.16 * k * (1 + sin(t * 2.4) * 0.5);
      head.rotation.set(-look.y * 0.12 * k + (1 - k) * 0.2, look.x * 0.4 * k, sin(t * 1.3) * 0.05 * k);
      for (const eye of eyes) {
        eye.scale.y = k < 0.3 || t % 3.9 > 3.78 ? 0.12 : 1;
        eye.position.x = sign(eye.position.x) * 0.25 + look.x * 0.04 * k;
      }
    },
  };
};

/** in the order of the rooms, each with the colour of its walls */
export const ICONS: [make: Make, walls: string][] = [
  [phone, T.lilac],
  [code, T.blue],
  [lens, T.sun],
  [target, T.glass],
  [clock, T.green],
  [robot, T.orange],
];
