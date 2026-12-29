import * as THREE from "three";
import { TIME, knock, lerp, near, smooth, span, twang, type Now } from "./motion";
import { DECK, HIPS, makeBoy } from "./boy";
import type { Figure } from "./figure";
import type { Fine } from "./props";

/* --------------------------------------------------------------------------
   JAY, AND WHAT HE DOES.

   He rides in as the pencil finishes the greeting, jumps, and has it out of the
   air. After that he stands by the J, or on it when the page is upright, keeps
   an eye on whoever is there, and does a kickflip for anybody who asks.
   -------------------------------------------------------------------------- */

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { PI, sin } = Math;
/** there and back again */
const arc = (x: number) => 4 * x * (1 - x);

/** a kickflip, in seconds: off the ground, and on it again */
const [POP, TOUCH, OVER] = [0.2, 0.84, 1.5];
/** where his free hand is, from the hips: standing about, and reaching */
const [REST, REACH] = [V(-0.96, 1.16, 0.52), V(-0.93, 1.74, 0.38)];
const PEN = V(-0.34, 0.93, 0.12).normalize();
/** and the other one, with the laptop on it */
const HOLD = V(0.72, 0.4, 0.5);
/** how often he plays with the pencil */
const FIDGET = 6.5;
/** he is made about as tall as a letter, and has to fit under the top row when
 *  he is standing on one */
export const sizeOf = (tall: boolean) => (tall ? 0.64 : 0.96);

/** a hand turned so that `across` goes through the fist and it faces `to` */
const facing = (across: THREE.Vector3, to: THREE.Vector3) => {
  const z = to.clone().addScaledVector(across, -across.dot(to)).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, V().crossVectors(z, across), z));
};

export function makeRider(figure: Figure, tall: boolean, q: Fine) {
  const boy = makeBoy(figure, q);
  const { group, board, body, legs, torso, head, eyes, brows, mouth, hand, fist, open, palm, grip, laptop, arms } = boy;
  const size = sizeOf(tall);
  /** how high he jumps, coming in and for a kickflip */
  const jump = tall ? [0.55, 0.3] : [1.35, 1.3];
  group.scale.setScalar(size);
  hand.quaternion.copy(facing(PEN, V(0.35, 0.1, 1)));
  /* flat, palm up, with the fingers under the far edge of the laptop */
  const fingers = V(0.75, 0.05, 0.55).normalize();
  const flat = V(0, 1, 0).addScaledVector(fingers, -fingers.y).normalize();
  palm.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(fingers, flat), fingers, flat));
  laptop.rotation.set(0.04, -0.72, 0.03);
  const held = grip.rotation.z;

  const reach = V();
  /** which way he is looking, how surprised he is, and how long since a trick */
  const gaze = { x: 0, y: 0, wow: 0, wave: 0 };
  let trick = 99;
  let down = true;

  /** `floor` is what he is standing on, `aside` is how far the J has made him
   *  step back, and `edge` is how far it is to the side of the screen */
  function step(now: Now, floor: THREE.Vector3, aside: number, edge: number, onLand: (at: THREE.Vector3) => void) {
    const { t, dt, intro, clock, look, dive, pick } = now;
    trick += dt;
    const flip = trick < OVER;
    /** how far through the air he is, 0 to 1 */
    const air = intro ? span(clock, tall ? TIME.ride + 0.3 : TIME.pop, TIME.touch) : span(trick, POP, TOUCH);
    const up = arc(air);
    const since = intro ? clock - TIME.touch : trick - TOUCH;
    const landing = since > 0 && since < 0.7 ? twang(since, 13, 6.5) : 0;
    const ready = intro ? smooth(span(clock, TIME.pop - 0.3, TIME.pop - 0.06)) * +!tall : smooth(span(trick, 0, POP * 0.8));
    const crouch = (air === 0 && (intro || flip) ? 0.85 * ready : 0) + 0.5 * up + 0.75 * landing;

    /* along: he comes in fast and lets the board run out */
    const [in_, idle] = [intro ? span(clock, TIME.ride, TIME.touch + 0.2) : 1, sin(t * 0.8)];
    const coming = tall ? 1 - span(clock, TIME.ride + 0.3, TIME.touch) : (1 - in_) ** 3;
    const away = intro ? coming * (edge + 2.2 * size + floor.x) : 0;
    /* and once he is off the top of the screen there is nobody to draw */
    group.visible = intro ? clock > TIME.ride : dive < (tall ? 0.3 : 0.45);
    group.position.copy(floor);
    group.position.x += -away - aside * 0.08 + idle * (tall ? 0.04 : 0.09);
    group.position.z -= aside * 1.1;
    if (tall && intro) group.position.y -= coming * 1.6;
    group.position.y += up * jump[intro ? 0 : 1];
    group.rotation.y = lerp(0.2, 0.5, coming) + look.x * 0.08;

    /* the board: its nose comes up first, and in a kickflip it goes right round */
    board.rotation.z = sin(PI * air) * (0.62 - air) * (intro ? 1 : 0.7);
    board.rotation.x = flip && !intro ? -2 * PI * smooth(span(trick, POP + 0.03, TOUCH - 0.1)) : 0;
    body.position.y = DECK + up * (intro ? 0.06 : 0.42);
    body.rotation.z = (intro ? 0.3 * smooth(span(clock, TIME.touch - 0.05, TIME.touch + 0.12)) * (1 - smooth(span(clock, TIME.touch + 0.12, TIME.end))) - 0.12 * coming : 0) - idle * 0.02 + aside * 0.06;
    body.rotation.x = smooth(span(dive, 0.04, 0.16)) * 0.16;

    /* sitting down into it, and getting up again */
    const hips = HIPS - 0.3 * crouch;
    legs.scale.set(1 + crouch * 0.1, hips / HIPS, 1 + crouch * 0.1);
    torso.position.y = hips;
    torso.rotation.x = crouch * 0.16;
    torso.scale.y = 1 + sin(t * 1.9) * 0.008;

    /* he watches the pencil come, then you, and at the end the ball go */
    const watching = intro && clock < TIME.catch;
    const leaving = dive > 0.02;
    const [x, y] = watching ? [0.42, 0.42] : leaving ? [0.75, -0.12] : pick === "dot" ? [0.6, -0.1] : pick === "J" ? [0.45, 0] : [look.x * 0.62 + 0.04, look.y * 0.34];
    gaze.x = near(gaze.x, x, 7, dt);
    gaze.y = near(gaze.y, y, 7, dt);
    gaze.wow = near(gaze.wow, +((intro && clock > TIME.pop) || flip || leaving), 12, dt);
    gaze.wave = near(gaze.wave, +leaving, 7, dt);
    head.rotation.set(-gaze.y * 0.8 - crouch * 0.12, gaze.x, sin(t * 0.9) * 0.025 - gaze.x * 0.08);
    eyes.position.x = gaze.x * 0.045;
    eyes.position.y = 0.82 + gaze.y * 0.05;
    eyes.scale.y = !intro && t % 4.3 > 4.17 ? 0.12 : 1 + gaze.wow * 0.08;
    brows.position.y = 1.17 + gaze.wow * 0.06;
    mouth.scale.set(1 + gaze.wow * 0.08, 1 + gaze.wow * 0.32, 1);

    /* his arms */
    const wants = intro ? smooth(span(clock, TIME.pop - 0.12, TIME.catch - 0.04)) * (1 - smooth(span(clock, TIME.touch, TIME.end))) : 0;
    const caught = !intro || clock >= TIME.catch;
    reach.copy(REST).lerp(REACH, Math.max(wants, gaze.wave * 0.8));
    reach.x += sin(t * 9.5) * 0.17 * gaze.wave - up * (intro ? 0 : 0.12);
    reach.y += sin(t * 1.9 + 0.6) * 0.02 + up * (intro ? 0 : 0.3) - (intro ? knock(clock - TIME.catch, 15, 6) * 0.2 : 0);
    arms.free.reach(reach);
    fist.visible = caught;
    open.visible = !caught;
    const fidget = t % FIDGET;
    grip.rotation.z = held + (!intro && !flip && !leaving && fidget < 0.7 ? 2 * PI * smooth(fidget / 0.7) : 0);
    const lift = sin(t * 1.9 + 1.2) * 0.016 + up * 0.16 - landing * 0.05;
    arms.laptop.reach(reach.copy(HOLD).setY(HOLD.y + lift));
    laptop.position.set(1.02, 0.51 + lift, 0.72);

    group.updateMatrixWorld(true);
    if (since > 0 && !down && (intro || flip)) onLand(group.position);
    down = since > 0 || (!intro && !flip);
  }

  return {
    group,
    /** what the pencil is to follow */
    grip,
    step,
    /** him, for a finger */
    box: new THREE.Box3(V(-1.2, 0, -0.5), V(1.25, 4.35, 0.8)),
    trick() {
      if (trick > OVER) trick = 0;
    },
  };
}
