import * as THREE from "three";
import { BALL, type Ball } from "./ball";
import { TIME, clamp01, glide, lerp, near, smooth, span, type Now } from "./motion";
import { makePinch } from "./pinch";
import type { Fine } from "./props";
import type { Forms } from "./shapes";
import type { Way } from "./way";

/* --------------------------------------------------------------------------
   PINCH, HOLDING UP THE FULL STOP.

   He drops out of the sky last and lands on the ball, and from then on he goes
   wherever it goes. He will not go through a pipe: he jumps it, and is back on
   the ball as it comes out. When it opens he is carried up and away on it.
   -------------------------------------------------------------------------- */

const SIZE = 0.0058;
const FINGER = (-16 * Math.PI) / 180;
/** how long he keeps a surprised face */
const GASP = 0.75;
const DROP = 0.36;

export function makeGuard(forms: Forms, tall: boolean, way: Way, edge: number, q: Fine) {
  const pinch = makePinch(forms, q);
  /** a spring: how far up he is, and how fast he is going */
  const hop = { at: 0, by: 0 };
  let shock = -9;
  let landed = false;

  /* The jump over the pipe. He leaves the ball at the speed it is going and comes
     down on it at the speed it is going by then, or it would be a jolt */
  const [off, on] = [way.hidden[0] - 0.8, way.hidden[1] + 1.5];
  const long = on - off;
  const [from, to] = [off, on].map((far) => {
    const at = way.where(far, new THREE.Vector3());
    return { at, by: way.where(far + 0.1, new THREE.Vector3()).sub(at).multiplyScalar(10) };
  });
  const glideOver = (axis: "x" | "y", f: number) => glide(from.at[axis], from.by[axis], to.at[axis], to.by[axis], long, f);

  /** `open` is how open the first chapter is, and `lift` how much taller the ball
   *  he is standing on has got by then */
  function step({ t, dt, intro, clock, look, dive, far }: Now, ball: Ball["is"], open: number, lift: number) {
    const drop = intro ? span(clock, TIME.land - DROP, TIME.land) : 1;
    if (intro && drop === 1 && !landed) {
      landed = true;
      hop.by = -2.4;
    }
    hop.by += (-hop.at * 120 - hop.by * 9) * dt;
    hop.at += hop.by * dt;

    const { group, claws, eyes, smile, gape } = pinch;
    /** how far through the jump he is */
    const f = span(far, off, on);
    const over = f > 0 && f < 1;
    /** how much he would rather be somewhere else, 0 to 1: until it is over the
     *  edge and going nicely, and in the air */
    const fear = Math.max(ball.slip, 0.9 * smooth(span(dive, 0, 0.02)) * (1 - smooth(span(far, edge + 1, edge + 4))), over ? Math.sin(Math.PI * f) : 0, smooth(span(open, 0, 0.1)));
    /** and then he rather likes it */
    const glee = smooth(span(far, 1, 4)) * (1 - smooth(span(far, way.long - 3, way.long)));
    group.visible = drop > 0 && open < 0.92;
    group.position.set(
      ball.x - ball.sway * 0.45,
      ball.y + BALL * 2 * ball.flat,
      /* upright, he comes down past the front of the Y and not through its arm.
         On the wall he stands well out from it, and on the sill he need not */
      ball.z - Math.max(ball.slip * 0.62, ball.tease * 0.4) * 0.25 + 0.1 + (tall ? (1 - drop * drop) * 4.4 : 0) + (far < on ? 0.55 * smooth(span(far, edge, edge + 2)) : 0),
    );
    if (over) group.position.set(glideOver("x", f), glideOver("y", f) + BALL + 24 * f * f * (1 - f) ** 2, lerp(from.at.z + 0.65, to.at.z + 0.1, f * f * (3 - 2 * f)));
    group.position.y += 0.74 + (1 - drop * drop) * 8 + Math.max(-0.12, hop.at) + lift;
    group.rotation.set(ball.slip * -0.19, 0, ball.sway * 1.1 + Math.sin(t * 15) * 0.05 * fear + Math.sin(far * 1.5) * 0.045 * glee + (over ? 0.16 * Math.sin(Math.PI * 2 * f) * Math.sin(Math.PI * f) : 0));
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
      arm.rotation.z = side * (Math.sin(t * 1.8 + i * 1.9) * 0.07 + Math.min(0.5, Math.abs(hop.at)) * 0.8 + fear * (0.45 + Math.sin(t * 20 + i * 3) * 0.16) + clamp01(glee - fear) * 0.22);
      finger.rotation.z = side * (FINGER + (since < 0.5 ? Math.abs(Math.sin(since * 18)) * 0.42 : 0));
    });
  }
  /** him, for a finger: round his shell and his claws */
  const box = new THREE.Box3(new THREE.Vector3(-190, -150, -95), new THREE.Vector3(190, 205, 95));
  return {
    group: pinch.group,
    box,
    step,
    /** well caught, or well rolled */
    cheer: (much = 3.4) => void (hop.by = much),
    poke(t: number) {
      hop.by = 5.5;
      shock = t;
    },
  };
}
