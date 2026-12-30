import * as THREE from "three";
import { TOKENS as T, put, Pile } from "./kit";
import type { Lens, Places } from "./lens";
import { middleOf } from "./lens";
import { KEYS, lettersFor, type Key } from "./letters";
import { TIME, clamp01, lerp, near, smooth, span, type Now } from "./motion";
import { gloss } from "./paint";
import type { Stage } from "./stage";
import type { Fine } from "./props";
import type { Way } from "./way";

/* --------------------------------------------------------------------------
   THE FULL STOP.

   It opens the page by falling off the lens, wakes every letter, and stops at
   the end of his name. On scroll it rolls off the front of the stage and all the
   way down to the end of "Enough about me", and there it opens into the first
   chapter. Everything else on the stage is reacting to it.
   -------------------------------------------------------------------------- */

export const BALL = 1.05;
/** turned like this it shows the lens a plain side, not the white band */
const FACE = 1.07;

/** one landing, or the top of a throw, and the jump that comes after it */
interface Hop {
  t: number;
  x: number;
  y: number;
  z: number;
  lift?: number;
  /** thrown from here, and not a landing */
  top?: boolean;
  /** how far it swings out to the front on the way to the next one */
  out?: number;
}

export function sphere(q: Fine) {
  const skin = gloss(T.lilac, { rough: 0.22 });
  const band = Array.from({ length: 9 }, (_, i) => {
    const a = -0.16 + (i / 8) * 0.32;
    const r = BALL + 0.012 * Math.sin((i / 8) * Math.PI) + 0.002;
    return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
  });
  return new Pile()
    .add(new THREE.SphereGeometry(BALL, q(64), q(48)), skin)
    .add(new THREE.LatheGeometry(band, q(64)), gloss(T.paper), put([0, 0, 0], [0.5, 0, 0.35]))
    .mesh();
}

/** Where it stands. Upright it is close to the Y, and in front of it, or Pinch
 *  would have a claw through the side */
export const homeOf = (tall: boolean, at: Places) => new THREE.Vector3(at.dot + 1.05, 0, tall ? 1.3 : 0);

export function makeBall(tall: boolean, at: Places, stage: Stage, lens: Lens, way: Way, q: Fine) {
  /* the outer one is squashed and the inner one rolls, or it would be squashed
     whichever way up it happened to be */
  const group = new THREE.Group();
  const roller = sphere(q);
  group.add(roller);
  const { x: home, z: fore } = homeOf(tall, at);
  const foot = stage.under(new THREE.Group(), 0, 0, 0, 2.6, 2.6);

  const letters = lettersFor(tall);
  const up = letters.J.tall + 0.3;
  /** upright, the last hop is down past the front of the arm of the Y */
  const front = tall ? 2.3 : 0.3;
  const wake = 0.15;
  const mid = (k: Key) => middleOf(at, k);
  const opening: Hop[] = [
    { t: TIME.J, x: mid("J"), y: 0, z: 0.3 },
    { t: TIME.J + wake, x: mid("J"), y: up, z: 0.3, lift: 2.4, top: true },
    { t: TIME.A, x: mid("A"), y: 0, z: 0.3 },
    { t: TIME.A + wake, x: mid("A"), y: up, z: 0.3, lift: 2.4, top: true },
    { t: TIME.Y, x: mid("Y"), y: 0, z: tall ? 1.6 : 0.3 },
    { t: TIME.Y + wake, x: mid("Y"), y: up, z: front, lift: tall ? 0.7 : 2.4, top: true, out: tall ? 0.9 : 0 },
    { t: TIME.dot, x: home, y: 0, z: fore, lift: 1 },
    { t: TIME.dot + 0.34, x: home, y: 0, z: fore, lift: 0.22 },
    { t: TIME.dot + 0.5, x: home, y: 0, z: fore },
  ];

  /** what whoever is riding on it needs to know */
  const is = { x: home, y: 0, z: fore, flat: 1, sway: 0, slip: 0, tease: 0, landings: "" };
  /** how fast it is going up */
  let rate = 0;
  const follow = (t: number) => {
    let i = 0;
    while (i < opening.length - 2 && t > opening[i + 1].t) i++;
    const [a, b] = [opening[i], opening[i + 1]];
    const u = span(t, a.t, b.t);
    const lift = a.lift ?? 0;
    rate = b.y - a.y + 4 * lift * (1 - 2 * u);
    is.x = lerp(a.x, b.x, u);
    is.y = lerp(a.y, b.y, u) + 4 * lift * u * (1 - u);
    is.z = lerp(a.z, b.z, u) + (a.out ?? 0) * 4 * u * (1 - u);
  };
  const hits = (t: number) => opening.reduce((m, h) => (h.top ? m : Math.max(m, smooth(clamp01(1 - Math.abs(t - h.t) / 0.06)))), 0);

  /** how much it is turning: not at all until it is well off the lens, or the
   *  first thing it did would be to show it the white band */
  let turning = 1;
  const [start, spot, from] = [new THREE.Vector3(), new THREE.Vector3(), lens.first(1.2, new THREE.Vector3())];
  const turned = new THREE.Quaternion();
  /** how much of its idling is going on */
  let quiet = 0;
  const rollX = (z: number) => FACE + ((z - from.z) / BALL) * turning;
  const rollZ = (x: number) => (-(x - from.x) / BALL) * turning;

  /** `high` is how much of each letter has come up out of the floor */
  function step({ t, dt, intro, clock: c, dive, far, pick, still }: Now, high: (k: Key) => number) {
    let squash = 0;
    turning = intro ? smooth(span(c, TIME.fall + 0.05, TIME.J - 0.2)) : 1;
    if (intro && c < TIME.J) {
      const f = span(c, TIME.fall, TIME.J);
      lens.first(1.2, start);
      is.x = lerp(start.x, opening[0].x, f);
      is.y = lerp(start.y - BALL, opening[0].y, f * f);
      is.z = lerp(start.z, opening[0].z, 1 - (1 - f) ** 1.6);
      rate = -12 * f;
      squash = hits(c);
    } else if (intro) {
      follow(c);
      /* it rides the letter up, and then rolls off the corner of it */
      const k = KEYS.filter((l) => c >= TIME[l]).pop()!;
      const roof = letters[k].tall * high(k);
      const off = Math.max(0, Math.abs(is.x - mid(k)) - letters[k].wide * 0.45);
      if (c < TIME[k] + wake) is.y = roof;
      else if (off < BALL && !(tall && k === "Y")) is.y = Math.max(is.y, roof - BALL + Math.sqrt(BALL * BALL - off * off));
      /* and it gives a little when somebody lands on it */
      squash = Math.max(hits(c), 0.45 * smooth(clamp01(1 - Math.abs(c - TIME.land - 0.03) / 0.09)));
      is.landings = `i${opening.filter((h) => !h.top && h.t <= c).length}`;
    } else {
      way.where(far, spot, turned);
      [is.x, is.y, is.z, rate] = [spot.x, spot.y - BALL, spot.z, 0];
      is.landings = "";
    }
    /* it never quite balances, and every few seconds it nearly goes */
    quiet = intro || still ? 0 : near(quiet, +!dive, 7, dt);
    const beat = t % 7;
    is.slip = quiet * smooth(span(beat, 4.6, 5.3)) * (1 - smooth(span(beat, 5.7, 6.2)));
    is.tease = near(is.tease, +(pick === "dot" && quiet > 0.5), 6, dt);
    is.sway = quiet * (Math.sin(t * 1.25) * 0.13 + Math.sin(t * 7) * 0.05 * (is.tease + is.slip));
    is.x += is.sway;
    const ahead = quiet * Math.max(is.slip * 0.62, is.tease * 0.4);
    is.z += ahead;
    /* flat where it lands and long where it is falling fastest */
    const long = Math.min(0.13, Math.abs(rate) * 0.011) * (1 - squash) * +intro;
    is.flat = 1 - squash * 0.3 + long;
    const wide = 1 + squash * 0.2 - long * 0.5;
    group.scale.set(wide, is.flat, wide);
    group.position.set(is.x, is.y + BALL * is.flat, is.z);
    /* on the way down it turns as far as it has gone, whichever way that was */
    if (intro) roller.rotation.set(rollX(group.position.z), 0, rollZ(group.position.x));
    else {
      roller.rotation.set(rollX(fore + ahead), 0, rollZ(home + is.sway));
      if (far) roller.quaternion.premultiply(turned);
    }

    /* the dark under it, on the stage and on the sill: on the wall and in the pipe
       there is nothing for it to lie on */
    const outside = far > way.hidden[1] + 0.4;
    const under = outside ? way.top : 0;
    const lift = clamp01((is.y - under) / 5);
    foot.position.set(is.x, under + 0.02, is.z);
    foot.scale.set(lerp(2.7, 1.2, lift), 1, lerp(2.7, 1.2, lift));
    foot.visible = intro ? c >= TIME.J - 0.2 : outside ? far < way.long - 1 : fore + far < stage.edge - 1.2;
  }
  return { group, foot, is, step, home };
}
export type Ball = ReturnType<typeof makeBall>;
