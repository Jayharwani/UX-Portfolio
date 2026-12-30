import * as THREE from "three";
import { BALL, sphere } from "../hero3d/ball";
import { clamp01, lerp, near, smooth, span, spring } from "../hero3d/motion";
import { makePinch } from "../hero3d/pinch";
import type { Fine } from "../hero3d/props";
import type { Forms } from "../hero3d/shapes";
import { ENTER, FIT, SOCKET, STOP, TOP } from "./plan";
import type { Moment } from "./night";

/* --------------------------------------------------------------------------
   THE FULL STOP, AND WHO IS STANDING ON IT.

   They wait on the roof. When he is in, Pinch hops off, and it rolls over the
   edge, down past the windows and into the last hole there is.
   -------------------------------------------------------------------------- */

const { PI, sin, abs, max, exp } = Math;
const SIZE = 0.0041;
/** how far his middle is above what he is standing on */
const FEET = 0.56;
/** how long he dances, before it dies away */
const DANCE = 3;

export function makeRoof(forms: Forms, house: THREE.Vector3, q: Fine) {
  const ball = sphere(q);
  const { group: crab, claws, eyes, smile, gape } = makePinch(forms, q);
  const up = new THREE.Vector3(house.x + 4.35, TOP + 0.33 + STOP, -0.5);
  const socket = new THREE.Vector3(house.x + SOCKET.x, SOCKET.y, 0.12);
  const out = socket.clone().setZ(2);
  const hop = { at: 0, by: 0 };
  /** 0 to 1: how far down from the ball he has got, and how much of the way back up
   *  the ball still has to go when Jay is taken out again */
  let [down, below] = [0, 0];
  let last = -1;

  function roll({ t, age, fit, clunk }: Moment) {
    const f = span(fit, FIT.drop, FIT.stop - 0.16);
    const sway = sin(t * 1.3) * 0.09 * (1 - span(fit, FIT.slot, FIT.drop));
    const at = ball.position.copy(up);
    at.x += sway;
    if (f > 0) {
      at.x = lerp(up.x, socket.x, smooth(clamp01(f * 1.15)));
      at.y = f < 0.3 ? up.y + 2 * (f / 0.6) * (1 - f / 0.6) : lerp(up.y + 0.5, socket.y, ((f - 0.3) / 0.7) ** 2);
      at.z = lerp(lerp(up.z, 1.75, smooth(clamp01(f * 1.6))), socket.z, span(fit, FIT.stop - 0.16, FIT.stop) ** 2);
    } else at.lerp(out, below);
    const risen = clamp01(spring(age - ENTER.rooms - 0.25));
    if (fit < 0) at.y -= 3 * (1 - risen);
    ball.visible = risen > 0.01;
    ball.scale.setScalar((STOP / BALL) * max(0.001, risen) * (1 + clunk * 0.06));
    ball.rotation.set(0.5 + (at.z - up.z) * 0.9 + f * 3.2, 0, -(at.x - up.x) / STOP);
    return sway;
  }

  function step(m: Moment) {
    const { t, dt, age, fit, close, look } = m;
    if (last < FIT.slot && fit >= FIT.slot) hop.by = 4.6;
    /* taken out again: it goes back up, and he gets back on */
    if (last >= 0 && fit < 0) hop.by = 5;
    last = fit;
    below = fit >= FIT.stop ? 1 : near(below, 0, 5, dt);
    down = fit >= 0 ? smooth(span(fit, FIT.drop, FIT.drop + 0.22)) : near(down, 0, 9, dt);
    const sway = roll(m);

    hop.by += (-hop.at * 130 - hop.by * 9) * dt;
    hop.at += hop.by * dt;
    const joy = fit < FIT.stop ? 0 : span(fit, FIT.stop, FIT.stop + 0.3) * exp(-max(0, fit - FIT.stop - DANCE));
    const jump = sin(PI * span(fit, FIT.drop - 0.12, FIT.drop + 0.32)) * 0.9 + abs(sin(t * 5.2)) * 0.34 * joy;
    const fall = 1 - smooth(span(age, ENTER.rooms + 0.35, ENTER.rooms + 0.95));
    crab.visible = age > ENTER.rooms + 0.35;
    crab.position.set(up.x + sway * 0.6 * (1 - down), lerp(up.y + STOP, up.y - STOP, down) + FEET + max(-0.1, hop.at) + jump + fall * 9, up.z + 0.1);
    crab.rotation.z = sway * 0.9 * (1 - down);
    crab.scale.set(SIZE, SIZE * (1 + hop.at * 0.25), SIZE);

    /* he can see it is going to fit before anybody else can */
    const gasp = close > 0.4 && fit < FIT.stop;
    gape.visible = gasp;
    smile.visible = !gasp;
    const watch = fit >= FIT.stop ? 0 : close;
    for (const { eye, look: gaze } of eyes) {
      gaze.rotation.set(lerp(-look.y * 0.3 + 0.16, 0.5, watch), lerp(look.x * 0.42 - 0.1, -0.3, watch), 0);
      eye.scale.y = t % 5.2 > 5.05 ? 0.12 : 1;
    }
    claws.forEach(({ arm, side }, i) => {
      const [wave, glad] = [sin(t * 1.8 + i * 1.9) * 0.07, joy * (0.35 + sin(t * 9 + i * 3) * 0.2)];
      arm.rotation.z = side * (wave + 0.35 * +gasp + glad);
    });
  }
  return { group: new THREE.Group().add(ball, crab), step };
}
