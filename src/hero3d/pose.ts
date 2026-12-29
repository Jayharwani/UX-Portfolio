import * as THREE from "three";
import type { Boy } from "./boy";
import { clamp01, knock, lerp, near, smooth, span } from "./motion";

/* --------------------------------------------------------------------------
   WHAT HIS BODY DOES ABOUT IT.

   ride.ts and jay.ts say where he is and what has just happened to him. This is
   his arms, his legs and his face, in the space of his own body.
   -------------------------------------------------------------------------- */

const { PI, sin, cos, abs, max } = Math;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** a thing let go of, that swings and settles */
const settle = (t: number, freq: number, fade: number) => (t < 0 ? 0 : Math.exp(-fade * t) * cos(freq * t));

/** his open hand, waiting for the pencil */
export const PALM = V(-1.2, 0.88, 0.42);
const [KNEE, NOSE, SCARED, BEHIND] = [V(0.42, 0.46, 0.66), V(0.1, 1.22, 1), V(1, 1.15, 0.3), V(0.95, 0.5, 0.2)];

export interface Feeling {
  t: number;
  dt: number;
  look: { x: number; y: number };
  /** seconds since he sat down, less than nothing before that, and whether any
   *  of this is the intro */
  sat: number;
  film: boolean;
  /** how far through the flip he is, and how much of him has not caught up with
   *  having let go */
  flip: number;
  loose: number;
  /** 0 to 1: how settled he is, and how much he would rather be elsewhere, for
   *  Pinch's sake, because the page is going, or because the J is being pulled */
  calm: number;
  worry: number;
  down: number;
  tug: number;
  /** 0 to 1: pleased with himself */
  cool: number;
  /** how hard he has just landed, how tall that leaves him, and how far his hair
   *  is behind the rest */
  thud: number;
  flat: number;
  lag: number;
  /** how far his seat is off the J */
  hop: number;
}

/** Hanging on to the pencil, and kicking. `hands` is where it is, near the top
 *  of it and a little lower. */
export function hangOn({ arms, legs }: Boy, hands: [THREE.Vector3, THREE.Vector3], kick: number, tuck: number) {
  arms.forEach((a, i) => {
    a.at.copy(hands[i]);
    a.at.y -= 0.12;
    a.at.z -= 0.1;
    a.by.set(0.92 * a.s, 1.35, 0.1);
  });
  for (const l of legs) {
    const q = sin(kick + (l.s > 0 ? PI : 0)) * (1 - tuck);
    l.at.set(0.25 * l.s, -0.62 + max(0, q) * 0.3 + tuck * 0.55, 0.1 + q * 0.5 + tuck * 0.65);
    l.by.set(0.3 * l.s, -0.05 + tuck * 0.6, 0.62 + tuck * 0.4);
    l.tilt = 0.5 - q * 0.5;
    l.turn = 0.15 * l.s;
  }
  for (const { at, by, kept } of [...arms, ...legs]) {
    kept.at.copy(at);
    kept.by.copy(by);
  }
}

/** In the air and on the J. `palm` is where his open hand is now. */
export function sit({ arms, legs }: Boy, f: Feeling, palm: THREE.Vector3) {
  const { t, sat, calm, flip, thud } = f;
  const [mine, other] = arms;
  const tuck = f.film && sat < 0 ? 1 - smooth(clamp01((flip - 0.45) / 0.55)) : 0;
  const out = sat < 0 ? 0 : settle(sat, 9, 5) * smooth(span(sat, 0, 0.08));
  const reach = smooth(span(sat, 0.12, 0.42));
  for (const l of legs) {
    const sway = sin(t * 2.3 + (l.s > 0 ? 0 : 2.4)) * calm;
    l.at.set((0.24 + out * 0.1) * l.s, -0.55 + tuck * 0.5 + max(0, thud) * 0.12, 0.86 + sway * 0.14 - tuck * 0.05);
    l.by.set((0.25 + out * 0.08) * l.s, 0.27 + tuck * 0.35, 1);
    l.tilt = 0.12 - sway * 0.22 + tuck * 0.6;
    l.turn = 0.22 * l.s;
  }
  mine.at.set(-0.62 - 0.2 * out, 0.3 + tuck * 0.25, 0.72).lerp(palm, reach);
  mine.by.set(-1, 0.24 + 0.1 * reach, 0.18);

  /* the other one pushes his glasses up, and then goes back to typing */
  const push = smooth(span(sat, 0.16, 0.4)) * (1 - smooth(span(sat, 0.56, 0.86)));
  other.at.set(0.66 + 0.25 * out, 0.34 + tuck * 0.25 + out * 0.25, 0.6).lerp(KNEE, smooth(span(sat, 0.1, 0.5))).lerp(NOSE, push);
  other.by.set(0.92, 0.4 + push * 0.25, 0.3 + push * 0.4);
  const busy = calm * smooth(span(t % 6, 0.4, 0.8)) * (1 - smooth(span(t % 6, 3.2, 3.6)));
  other.at.y += abs(sin(t * 11)) * 0.045 * busy;
  other.at.x += sin(t * 4.3) * 0.05 * busy;
  const fright = max(f.worry * 0.8, f.down, f.tug);
  other.at.lerp(SCARED, fright);
  other.by.lerp(BEHIND, fright);

  if (f.loose)
    for (const { at, by, kept } of [...arms, ...legs]) {
      at.lerp(kept.at, f.loose);
      by.lerp(kept.by, f.loose);
    }
}

export function face({ head, face: { specs, eyes, brows, smile, gape, hair } }: Boy, f: Feeling, turn: number) {
  const { t, dt, look, sat, film, calm, worry, down, cool, thud, lag } = f;
  const [seated, riding] = [film && sat >= 0, film && f.flip === 0];
  const breath = sin(t * 2.1) * 0.012 * calm;
  const wild = max(film ? 1 - span(sat, 0.05, 0.22) : 0, down, worry * 0.9, f.tug);
  gape.visible = wild > 0.5;
  smile.visible = !gape.visible;

  /* down his nose as he turns over, and back up with one finger */
  const slip = seated ? 1 - smooth(span(sat, 0.34, 0.44)) : film ? smooth(f.flip) : 0;
  specs.position.y = 0.03 - slip * 0.13 + knock(sat - 0.44, 26, 9) * 0.03;
  specs.rotation.z = -slip * 0.2;

  /* on the pencil he holds his head up straight */
  const lift = riding ? 1 : film ? 1 - smooth(span(f.flip, 0, 0.25)) : 0;

  const blink = t % 4.7 > 4.58 || (seated && sat < 0.1);
  /* at what he is writing, at the pencil coming down, and otherwise at you */
  const track = seated ? 1 - smooth(span(sat, 0.3, 0.44)) : 0;
  for (const { lid, pupil } of eyes) {
    lid.rotation.x = near(lid.rotation.x, blink ? 1.45 : lerp(-0.52, -1.05, wild) + cool * 0.28, blink ? 60 : 18, dt);
    pupil.position.x = lerp(look.x * 0.08 - 0.01, lift || track ? -0.09 : 0.1, max(lift, track, worry));
    pupil.position.y = lerp(look.y * 0.06, lift ? -0.05 : track ? 0.1 : -0.07, max(lift, track, down));
  }
  brows[0].position.y = 0.4 + wild * 0.09 + breath;
  brows[1].position.y = 0.4 + wild * 0.09 + cool * 0.11;
  brows[0].rotation.z = wild * 0.12 + cool * 0.05;
  brows[1].rotation.z = -cool * 0.22 - wild * 0.12;

  const nod = knock(sat - 0.44, 11, 5) * 0.12;
  const glance = seated ? 0.18 * smooth(span(sat, 0, 0.2)) * (1 - calm) : 0;
  head.rotation.set(
    -look.y * 0.12 * calm + thud * 0.22 + nod + down * 0.3 - lift * 0.12,
    look.x * 0.32 * calm + worry * 0.16 - glance,
    -turn * 0.55 * lift + lag * 0.5 + cool * 0.07 + sin(t * 1.05) * 0.03 * calm,
  );
  /* and his head gives less than the rest of him */
  head.scale.set(f.flat ** 0.35, f.flat ** -0.6, f.flat ** 0.35);
  head.position.x = -0.05 * worry - 0.05 * max(0, look.x) * calm;
  head.position.y = 0.98 - max(0, thud) * 0.07;
  hair.rotation.set(-thud * 0.16 + breath * 2, 0, lag * 0.7 + thud * 0.05);
  hair.scale.set(1, 1 + thud * 0.04 + f.hop * 0.2, 1);
}
