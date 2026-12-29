import * as THREE from "three";
import { TIME, near, span, type Now } from "./motion";
import { makePinch } from "./pinch";
import type { Forms } from "./shapes";
import { plane, type Fine } from "./toys";

/* --------------------------------------------------------------------------
   PINCH, ON GUARD, and the paper plane that keeps circling the thing he is
   guarding. He drops out of the sky last, and lands on the full stop.
   -------------------------------------------------------------------------- */

const SIZE = 0.0058;
const FINGER = (-16 * Math.PI) / 180;
/** how long he keeps a surprised face */
const GASP = 0.75;

export function makeGuard(forms: Forms, q: Fine, [x, y]: [number, number]) {
  const pinch = makePinch(forms, q);
  const jet = plane(q);
  jet.scale.setScalar(1.05);
  /** a spring: how far up he is, and how fast he is going */
  const hop = { at: 0, by: 0 };
  let shock = -9;
  let landed = false;
  let watched = false;

  const jump = (by: number) => void (hop.by = by);
  const gasp = (t: number) => void (shock = t);

  function step({ t, dt, intro, clock, pick, look }: Now) {
    const drop = intro ? span(clock, TIME.land, TIME.land + 0.38) : 1;
    if (intro && drop === 1 && !landed) {
      landed = true;
      jump(-2.2);
    }
    /* somebody is reaching for the button */
    if (pick === "dot" && !watched && !intro) jump(3.4);
    watched = pick === "dot";
    hop.by += (-hop.at * 120 - hop.by * 9) * dt;
    hop.at += hop.by * dt;

    const { group, claws, eyes, smile, gape } = pinch;
    group.visible = !intro || clock > TIME.land;
    group.position.set(1.05, 2.84 + (1 - drop * drop) * 7 + Math.max(-0.12, hop.at) + Math.sin(t * 1.6) * 0.02, 0.1);
    group.scale.set(SIZE * (1 - hop.at * 0.12), SIZE * (1 + hop.at * 0.3), SIZE);
    const shocked = t - shock < GASP || (intro && drop < 1);
    gape.visible = shocked;
    smile.visible = !shocked;
    const blink = t % 5.2 > 5.05 && !shocked;
    for (const { eye, look: gaze } of eyes) {
      const wide = near(eye.scale.x, shocked ? 1.1 : 1, 16, dt);
      eye.scale.set(wide, wide * (blink ? 0.12 : 1), wide);
      gaze.rotation.set(-look.y * 0.38, look.x * 0.42 - 0.1, 0);
    }
    const since = t - shock;
    claws.forEach(({ arm, finger, side }, i) => {
      arm.rotation.z = side * (Math.sin(t * 1.8 + i * 1.9) * 0.07 + Math.min(0.5, Math.abs(hop.at)) * 0.8);
      finger.rotation.z = side * (FINGER + (since < 0.5 ? Math.abs(Math.sin(since * 18)) * 0.42 : 0));
    });

    const a = t * 0.7 + 2.6;
    jet.position.set(x + 1.05 + Math.cos(a) * 2.1, y + 1.35 + Math.sin(a * 2) * 0.2, Math.sin(a) * 1.9 + 0.2);
    jet.rotation.set(0.3 * Math.sin(a), -a - Math.PI / 2, 0.12);
  }
  /** him, for a finger: round his shell and his claws */
  const box = new THREE.Box3(new THREE.Vector3(-190, -170, -95), new THREE.Vector3(190, 205, 95));
  return { group: pinch.group, jet, box, step, jump, gasp };
}
