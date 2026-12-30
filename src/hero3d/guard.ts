import * as THREE from "three";
import { BALL, type Ball } from "./ball";
import { DOWN, TIME, lerp, near, smooth, span, type Now } from "./motion";
import { makePinch } from "./pinch";
import type { Fine } from "./props";
import type { Forms } from "./shapes";

/* --------------------------------------------------------------------------
   PINCH, HOLDING UP THE FULL STOP.

   He drops out of the sky last and lands on the ball, and from then on he goes
   wherever it goes: all the way down, and off the top as it hits the lens.
   -------------------------------------------------------------------------- */

const SIZE = 0.0058;
const FINGER = (-16 * Math.PI) / 180;
/** how long he keeps a surprised face */
const GASP = 0.75;
const DROP = 0.36;

export function makeGuard(forms: Forms, tall: boolean, q: Fine) {
  const pinch = makePinch(forms, q);
  /** a spring: how far up he is, and how fast he is going */
  const hop = { at: 0, by: 0 };
  let shock = -9;
  let landed = false;

  function step({ t, dt, intro, clock, look, dive }: Now, ball: Ball["is"]) {
    const drop = intro ? span(clock, TIME.land - DROP, TIME.land) : 1;
    if (intro && drop === 1 && !landed) {
      landed = true;
      hop.by = -2.4;
    }
    hop.by += (-hop.at * 120 - hop.by * 9) * dt;
    hop.at += hop.by * dt;

    const { group, claws, eyes, smile, gape } = pinch;
    const riding = dive < DOWN.words[2];
    /** how much he would rather be somewhere else, 0 to 1 */
    const fear = Math.max(ball.air, ball.slip, riding ? smooth(span(dive, 0, 0.05)) : 0, ball.go ? 1 : 0);
    group.visible = drop > 0 && ball.go < 0.9;
    group.position.set(
      ball.x - ball.sway * 0.45,
      ball.y + BALL * 2 * ball.flat + 0.74 + (1 - drop * drop) * 8 + Math.max(-0.12, hop.at) + ball.air * 0.6 + ball.go * ball.go * 26,
      /* upright, he comes down past the front of the Y and not through its arm */
      ball.z - Math.max(ball.slip * 0.62, ball.tease * 0.4) * 0.25 + 0.1 + (tall ? (1 - drop * drop) * 4.4 : 0),
    );
    group.rotation.set(ball.air * 0.15 - ball.slip * 0.19, 0, ball.sway * 1.1 + Math.sin(t * 15) * 0.05 * fear);
    group.scale.set(SIZE * (1 - hop.at * 0.12), SIZE * (1 + hop.at * 0.3), SIZE);

    const since = t - shock;
    const shocked = since < GASP || fear > 0.35 || drop < 1;
    gape.visible = shocked;
    smile.visible = !shocked;
    const blink = t % 5.2 > 5.05 && !shocked;
    const down = Math.max(fear, ball.tease * 0.8);
    /* he watches Jay come in, write, and catch it */
    const watch = intro ? smooth(span(clock, TIME.write[0], TIME.write[0] + 0.3)) * (1 - smooth(span(clock, TIME.grab + 0.4, TIME.end))) : 0;
    for (const { eye, look: gaze } of eyes) {
      const wide = near(eye.scale.x, shocked ? 1.1 : 1, 16, dt);
      eye.scale.set(wide, wide * (blink ? 0.12 : 1), wide);
      /* at the reader, or at what he is standing on */
      gaze.rotation.set(lerp(-look.y * 0.38, 0.5, down) - watch * 0.3, lerp(look.x * 0.42 - 0.1, 0, down) - watch * 0.45, 0);
    }
    claws.forEach(({ arm, finger, side }, i) => {
      arm.rotation.z = side * (Math.sin(t * 1.8 + i * 1.9) * 0.07 + Math.min(0.5, Math.abs(hop.at)) * 0.8 + fear * (0.45 + Math.sin(t * 20 + i * 3) * 0.16));
      finger.rotation.z = side * (FINGER + (since < 0.5 ? Math.abs(Math.sin(since * 18)) * 0.42 : 0));
    });
  }
  /** him, for a finger: round his shell and his claws */
  const box = new THREE.Box3(new THREE.Vector3(-190, -150, -95), new THREE.Vector3(190, 205, 95));
  return {
    group: pinch.group,
    box,
    step,
    /** well caught */
    cheer: () => void (hop.by = 3.4),
    poke(t: number) {
      hop.by = 5.5;
      shock = t;
    },
  };
}
