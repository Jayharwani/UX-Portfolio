import * as THREE from "three";
import { TIME, glide, knock, lerp, smooth, span } from "./motion";

/* --------------------------------------------------------------------------
   THE RIDE.

   He comes out of the sky hanging on to the pencil, it writes "Hi, I'm" with
   him kicking underneath, and at the end of the m he vaults off it, turns over
   once and lands on the J. The pencil is thrown, and gets smaller all the way to
   his hand.

   Only where the two of them are. Everything is in the space of the J, and at
   the moment he lets go both of them carry on at the speed they were going.
   -------------------------------------------------------------------------- */

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { PI, sin, cos } = Math;

/** Where he sits, and how big he is. Next to a taller J he is bigger, and a
 *  little further on to it, because the edge of a phone is right behind him. */
export const seatFor = (tall: boolean) => (tall ? { seat: V(0.26, 2.64, 0.46), size: 1.08 } : { seat: V(0.1, 2.64, 0.46), size: 0.92 });
/** the pencil: up from its tip to its middle and to where he holds it, how
 *  small it gets next to him, and which way up it is in the end */
export const MIDDLE = 1.96;
export const GRIP = 2.5;
export const SMALL = 0.386;
export const HELD = PI + 0.42;
/** how far in front of the letters it writes */
export const NEAR = 1.55;

/** the greeting: where its first letter stands, and how long it is */
export interface Words {
  x: number;
  y: number;
  wide: number;
}
/** How much of it is written. Slow at both ends, so the pencil never starts or
 *  stops dead. */
export const written = (c: number) => {
  const w = span(c, ...TIME.write);
  return lerp(w, w * w * (3 - 2 * w), 0.9);
};
/** How far along the words the ink has got. The stylesheet uncovers them by the
 *  same sum, so it is always exactly at the tip. */
const ink = (w: number) => w * 1.12 - 0.08;

const along = (tip: THREE.Vector3, lean: number, far: number, out: THREE.Vector3) => out.set(tip.x - sin(lean) * far, tip.y + cos(lean) * far, tip.z);

export function makeRide(tall: boolean) {
  const { seat: SEAT, size } = seatFor(tall);
  /** how far his middle is above his seat, and his hands */
  const [WAIST, ARMS] = [1.15 * size, 2.196 * size];
  /** In the air: how far past the end of the words he goes before he comes down,
   *  how much higher than he would by himself, how fast he lands, and by when he
   *  is all the way across. Then how much bigger than on a laptop he has to
   *  write. */
  const [clear, up, fall, by, big] = tall ? [-0.4, 2.2, -46, 0.62, 1.7] : [-0.4, 0.4, -27, 0.74, 1];
  const tip = V();
  const grip = V();

  /** the tip of the pencil while he has hold of the other end. Returns its lean */
  const flight = (c: number, hi: Words, out: THREE.Vector3) => {
    const w = written(c);
    const away = 1 - smooth(span(c, TIME.drop, TIME.write[0]));
    const vault = span(c, TIME.write[1], TIME.vault);
    const busy = 1 - smooth(span(c, TIME.write[1], TIME.write[1] + 0.12));
    /* at the end of the vault it comes up off the page with him */
    out.set(
      hi.x + hi.wide * ink(w) - away * 3.2 + 0.32 * vault ** 5,
      hi.y + (0.34 + sin(w * 30) * 0.2 * busy) * big + away * 7.5 + 0.9 * vault ** 5,
      NEAR,
    );
    return lerp(-1.08 - away * 0.4, 0.78, vault * vault * (1.7 - 0.7 * vault)) + sin(w * 30 + 1) * 0.04 * busy;
  };
  const swing = (c: number) => {
    const [begin, done] = TIME.write;
    return (
      lerp(-1.5, -0.42, smooth(span(c, TIME.drop + 0.1, begin + 0.12))) +
      knock(c - begin, 9, 3.4) * 0.5 * smooth(span(c, begin, begin + 0.22)) +
      1.35 * span(c, done, TIME.vault) ** 2
    );
  };
  const hang = (c: number, hi: Words, out: THREE.Vector3) => {
    along(tip, flight(c, hi, tip), GRIP, grip);
    const a = swing(c);
    return out.set(grip.x + sin(a) * ARMS, grip.y - cos(a) * ARMS, NEAR + 0.5);
  };
  /** his middle, which is what he turns over round */
  const waist = (seat: THREE.Vector3, a: number) => seat.set(seat.x - sin(a) * WAIST, seat.y + cos(a) * WAIST, seat.z);

  /* the moment he lets go: where everything is, and how fast it is going */
  const him = { at: V(), by: V(), turn: 0, turning: 0 };
  const it = { at: V(), by: V(), turn: 0, turning: 0 };
  let free = false;
  const letGo = (hi: Words) => {
    free = true;
    const [c, h] = [TIME.vault, 0.002];
    const was = V();
    him.turn = swing(c);
    him.turning = (him.turn - swing(c - h)) / h;
    waist(hang(c, hi, him.at), him.turn);
    him.by.subVectors(him.at, waist(hang(c - h, hi, was), swing(c - h))).divideScalar(h);
    const before = flight(c - h, hi, tip);
    along(tip, before, MIDDLE, was);
    it.turn = flight(c, hi, tip);
    it.turning = (it.turn - before) / h;
    along(tip, it.turn, MIDDLE, it.at);
    it.by.subVectors(it.at, was).divideScalar(h);
  };

  /** Him, any time before he is sitting down. */
  function jay(c: number, hi: Words, root: THREE.Object3D) {
    const { position: at, rotation } = root;
    if (c < TIME.vault) {
      hang(c, hi, at);
      rotation.z = swing(c);
      return;
    }
    if (!free) letGo(hi);
    const long = TIME.seat - TIME.vault;
    const u = span(c, TIME.vault, TIME.seat);
    /* all the way across first, and then down, or he would go through the words */
    const over = Math.min(1, u / by);
    const x = glide(him.at.x, him.by.x, SEAT.x + clear, 0, long * by, over) - clear * smooth(span(u, 0.7, 1));
    const y = glide(him.at.y, him.by.y, SEAT.y + WAIST, fall, long, u) + up * 16 * (u * (1 - u)) ** 2;
    const a = (rotation.z = glide(him.turn, him.turning, PI * 2, 1.5, long, u));
    at.set(x + sin(a) * WAIST, y - cos(a) * WAIST, lerp(him.at.z, SEAT.z, u * u));
  }

  /** The pencil in the air, from his hands to `palm`, which is his open one. */
  function toss(u: number, palm: THREE.Vector3, out: THREE.Vector3) {
    const long = TIME.grab - TIME.vault;
    return out.set(glide(it.at.x, it.by.x, palm.x, 2.2, long, u), glide(it.at.y, it.by.y, palm.y, -11, long, u), lerp(it.at.z, palm.z, u));
  }
  return {
    flight,
    jay,
    toss,
    /** how far round it is, from letting go of it until it is still */
    turn: (c: number) => glide(it.turn, it.turning, HELD + PI * 6, 0, TIME.still - TIME.vault, span(c, TIME.vault, TIME.still)),
    along,
  };
}
