import * as THREE from "three";
import { clamp01, knock, lerp, near, smooth, span } from "../hero3d/motion";
import { BASE, ENTER, FIT } from "./plan";

/* --------------------------------------------------------------------------
   WHERE HE IS.

   On the street, in somebody's hand, or in his place. In a hand he is on a
   spring, so he leans with it, and the closer he gets to the gap the more it
   pulls. `fit` is how long ago he was let go of near enough to it, in seconds,
   and less than nothing for as long as he is outside.
   -------------------------------------------------------------------------- */

const { PI, sin, max, min, hypot } = Math;
/** near enough to go in by himself */
const CLOSE = 0.24;
/** every so often he hops twice, to say: me */
const HOP = { first: 1.7, every: 6.5, at: [0.2, 0.62], lasts: 0.38 };
/** how long it takes to get him clear of the hole when he is taken out of it
 *  without a hand to do it */
const CLEAR = 0.24;
const LONG_AGO = 99;

export function makeCarry(tall: boolean, house: THREE.Vector3, park: THREE.Vector3, edge: number, hears: { land(at: THREE.Vector3): void; hop(): void }) {
  const [home, before] = [0.1, 2.3].map((z) => new THREE.Vector3(house.x, BASE, z));
  const [speed, aim, off, from, want, was] = Array.from({ length: 6 }, () => new THREE.Vector3());
  const at = park.clone();
  const is = { held: false, fit: -1, close: 0, lean: 0, twist: 0, hold: 0, squash: 0, hop: 0 };
  let [leaning, fromLean, idle, landed, freed] = [0, 0, 0, LONG_AGO, LONG_AGO];

  /** the pavement is in the way of anything below the street that is not in front
   *  of its edge */
  const clear = (y: number, z: number) => (tall ? lerp(max(z, edge + 1.2), z, smooth(span(y, -1.6, 0.4))) : z);

  function follow(age: number, dt: number) {
    const slid = 1 - (1 - span(age, ...ENTER.slide)) ** 3;
    want.copy(park);
    want.x -= (1 - slid) * (tall ? 16 : 21);
    if (is.held) {
      is.close = near(is.close, 1 - span(hypot(aim.x - home.x, aim.y - home.y), 1.4, 8), 10, dt);
      const pull = smooth(is.close) * 0.72;
      want.set(lerp(aim.x, home.x, pull), max(park.y, lerp(aim.y, home.y, pull)), 0);
      want.z = clear(want.y, lerp(3, 2, pull));
    } else is.close = near(is.close, 0, 6, dt);
    if (freed < CLEAR) want.copy(before);
    if (age < ENTER.slide[1] + 0.05) {
      at.copy(want);
      is.lean = -0.12 * (1 - slid) * span(age, 0.5, 0.7) + 0.09 * knock(age - ENTER.slide[1] + 0.35, 9, 5);
      return;
    }
    const tight = is.held || freed < CLEAR;
    const [pull, drag] = tight ? [210, 23] : [95, 15];
    speed.addScaledVector(want.sub(at), pull * dt).multiplyScalar(max(0, 1 - drag * dt));
    at.addScaledVector(speed, dt);
    if (!tight && at.y < park.y) {
      at.y = park.y;
      if (speed.y < -3) {
        landed = 0;
        hears.land(at);
      }
      speed.y *= -0.32;
    }
    const lean = is.held ? min(0.42, max(-0.42, -speed.x * 0.035)) : 0;
    leaning += ((lean - is.lean) * 120 - leaning * 11) * dt;
    is.lean += leaning * dt;
  }

  function goIn(dt: number) {
    const last = is.fit;
    is.fit += dt;
    const a = smooth(span(is.fit, 0, FIT.line));
    at.lerpVectors(from, before, a);
    at.y += sin(PI * a) * 0.9 * (1 - is.close);
    at.z = lerp(at.z + (tall ? sin(PI * a) * 1.9 * clamp01(-from.y / 5) : 0), home.z, span(is.fit, FIT.line - 0.06, FIT.slot) ** 3);
    if (is.fit >= FIT.slot) at.copy(home);
    is.lean = lerp(fromLean, 0, a);
    is.close = near(is.close, 1, 8, dt);
    leaning = 0;
    speed.set(0, 0, 0);
    if (last < FIT.slot && is.fit >= FIT.slot && is.fit < LONG_AGO) hears.land(want.copy(home).setZ(0.6));
  }

  return {
    at,
    is,
    step(age: number, dt: number) {
      was.copy(at);
      landed += dt;
      freed += dt;
      if (is.fit >= 0) goIn(dt);
      else follow(age, dt);

      const waiting = is.fit < 0 && !is.held && age > ENTER.done;
      const last = idle;
      idle = waiting ? idle + dt : 0;
      const beat = idle > HOP.first ? (idle - HOP.first) % HOP.every : -1;
      is.hop = HOP.at.reduce((h, from) => h + 1.68 * span(beat, from, from + HOP.lasts) * (1 - span(beat, from, from + HOP.lasts)), 0);
      if (beat >= 0 && (last < HOP.first || (last - HOP.first) % HOP.every > beat)) hears.hop();
      is.squash = knock(landed, 22, 8) * 0.07 + knock(beat - 1, 24, 9) * 0.05;

      const fast = clamp01(at.distanceTo(was) / max(dt, 0.004) / 14);
      is.hold = near(is.hold, is.held ? max(0.25, fast) : is.fit >= 0 ? 0.9 * +(is.fit < FIT.slot + 0.3) : +(age < ENTER.slide[1]), 9, dt);
      is.twist = near(is.twist, is.held ? min(0.25, max(-0.25, speed.x * 0.012)) : 0, 20, dt);
    },
    /** taken hold of here, in or out */
    grab(x: number, y: number) {
      off.set(x - at.x, y - at.y, 0);
      aim.copy(at);
      speed.set(0, 0, 0);
      is.held = true;
      is.fit = -1;
    },
    drag: (x: number, y: number) => void aim.set(x - off.x, y - off.y, 0),
    /** let go of. He goes in if he is close enough, and otherwise falls */
    drop() {
      is.held = false;
      if (is.close > CLOSE) this.go();
    },
    /** in, from wherever he is */
    go() {
      is.held = false;
      is.fit = 0;
      from.copy(at);
      fromLean = is.lean;
    },
    /** and out again, with nobody holding him */
    out() {
      is.fit = -1;
      freed = 0;
    },
    /** as if it had all happened a while ago */
    settle: (inside: boolean) => void (is.fit = inside ? LONG_AGO : -1),
  };
}
