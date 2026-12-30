import * as THREE from "three";
import { TOKENS as T, put, Pile } from "./kit";
import type { Lens, Places } from "./lens";
import { middleOf, wordsFor } from "./lens";
import { KEYS, lettersFor, type Key } from "./letters";
import { DOWN, TIME, clamp01, lerp, near, smooth, span, type Now } from "./motion";
import { gloss } from "./paint";
import { RUN, type Stage } from "./stage";
import type { Fine } from "./props";

/* --------------------------------------------------------------------------
   THE FULL STOP.

   It opens the page by falling off the lens, wakes every letter, and stops at
   the end of his name. On scroll it goes off the front of the stage, down the
   three words, stops at the end of those as well, and jumps back at the lens.
   Everything else on the stage is reacting to it.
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

function sphere(q: Fine) {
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

export function makeBall(tall: boolean, at: Places, stage: Stage, lens: Lens, resting: (word: number, x: number) => number, q: Fine) {
  /* the outer one is squashed and the inner one rolls, or it would be squashed
     whichever way up it happened to be */
  const group = new THREE.Group();
  const roller = sphere(q);
  group.add(roller);
  const home = at.dot + 1.05;
  /** upright it is close to the Y, and in front of it, or Pinch would have a claw
   *  through the side */
  const fore = tall ? 1.3 : 0;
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

  const words = wordsFor(tall);
  const [first, second, third] = words.at;
  const land = [first.x + (tall ? 0.6 : 1.5), second.x - (tall ? 0.5 : 0.9), third.x + words.em * 0.8 + BALL * 1.22];
  const last = { x: land[2], y: third.y, z: third.z };
  const lip = { x: home - 0.75, y: 0, z: stage.edge - 0.2 };
  const down: Hop[] = [
    { t: DOWN.go, x: home, y: 0, z: fore, lift: 0.9 },
    /* right on the edge. For a moment it might not */
    { t: 0.125, ...lip, lift: tall ? 0.5 : 0.7 },
    { t: DOWN.words[0], x: land[0], y: first.y + resting(0, land[0]), z: first.z, lift: tall ? 3.3 : 1.6 },
    { t: DOWN.words[1], x: land[1], y: second.y + resting(1, land[1]), z: second.z, lift: tall ? 3.3 : 1.6 },
    { t: DOWN.words[2], ...last, lift: 0.5 },
    { t: DOWN.hold, ...last },
  ];

  /** what whoever is riding on it needs to know */
  const is = { x: home, y: 0, z: fore, flat: 1, sway: 0, slip: 0, tease: 0, air: 0, go: 0, landings: "" };
  /** how far it is through the hop it is in, and how fast it is going up */
  let [u, rate] = [0, 0];
  const follow = (hops: Hop[], t: number, rush: boolean) => {
    let i = 0;
    while (i < hops.length - 2 && t > hops[i + 1].t) i++;
    const [a, b] = [hops[i], hops[i + 1]];
    u = span(t, a.t, b.t);
    const lift = a.lift ?? 0;
    rate = b.y - a.y + 4 * lift * (1 - 2 * u);
    is.x = lerp(a.x, b.x, u);
    is.y = lerp(a.y, b.y, u) + 4 * lift * u * (1 - u);
    is.z = lerp(a.z, b.z, rush ? 1 - (1 - u) ** 1.35 : u) + (a.out ?? 0) * 4 * u * (1 - u);
  };
  const hits = (hops: Hop[], t: number, width: number) => hops.reduce((m, h) => (h.top ? m : Math.max(m, smooth(clamp01(1 - Math.abs(t - h.t) / width)))), 0);
  const count = (hops: Hop[], t: number) => hops.filter((h) => !h.top && h.t <= t).length;

  /** how much it is turning: not at all until it is well off the lens, or the
   *  first thing it did would be to show it the white band */
  let turning = 1;
  const [start, spot, from] = [new THREE.Vector3(), new THREE.Vector3(), lens.first(1.2, new THREE.Vector3())];
  const rollX = (z: number) => FACE + ((z - from.z) / BALL) * turning;
  const rollZ = (x: number) => (-(x - from.x) / BALL) * turning;
  /** the nearest whole number of turns from here to a plain side */
  const whole = (a: number, face: number) => face + Math.PI * 2 * Math.round((a - face) / (Math.PI * 2));

  /** before the camera moves: where it is. `high` is how much of each letter
   *  has come up out of the floor */
  function step({ t, dt, intro, clock: c, dive, pick, still }: Now, high: (k: Key) => number) {
    let squash = 0;
    turning = intro ? smooth(span(c, TIME.fall + 0.05, TIME.J - 0.2)) : 1;
    if (intro && c < TIME.J) {
      const f = span(c, TIME.fall, TIME.J);
      lens.first(1.2, start);
      is.x = lerp(start.x, opening[0].x, f);
      is.y = lerp(start.y - BALL, opening[0].y, f * f);
      is.z = lerp(start.z, opening[0].z, 1 - (1 - f) ** 1.6);
      rate = -12 * f;
      squash = hits(opening, c, 0.06);
    } else if (intro) {
      follow(opening, c, false);
      /* it rides the letter up, and then rolls off the corner of it */
      const k = KEYS.filter((l) => c >= TIME[l]).pop()!;
      const roof = letters[k].tall * high(k);
      const off = Math.max(0, Math.abs(is.x - mid(k)) - letters[k].wide * 0.45);
      if (c < TIME[k] + wake) is.y = roof;
      else if (off < BALL && !(tall && k === "Y")) is.y = Math.max(is.y, roof - BALL + Math.sqrt(BALL * BALL - off * off));
      /* and it gives a little when somebody lands on it */
      squash = Math.max(hits(opening, c, 0.06), 0.45 * smooth(clamp01(1 - Math.abs(c - TIME.land - 0.03) / 0.09)));
      is.landings = `i${count(opening, c)}`;
    } else if (dive <= DOWN.go) {
      [is.x, is.y, is.z, rate, u] = [home, 0, fore, 0, 0];
      squash = smooth(span(dive, 0, DOWN.go)) * 0.7;
      is.landings = "";
    } else {
      follow(down, Math.min(dive, DOWN.hold), true);
      /* and over the edge of every step the same way, never through it */
      for (let k = 0; k < 3; k++) {
        const past = is.z - stage.edge - RUN * k;
        if (past < BALL && past > -RUN) is.y = Math.max(is.y, stage.floors[k] - BALL + Math.sqrt(BALL * BALL - Math.max(0, past) ** 2));
      }
      squash = Math.max(hits(down.slice(0, 5), dive, 0.026), dive > DOWN.hold ? smooth(clamp01(1 - Math.abs(dive - DOWN.hold - 0.02) / 0.03)) : 0);
      is.landings = `d${count(down.slice(1), dive)}`;
    }
    /* it never quite balances, and every few seconds it nearly goes */
    const quiet = +!(intro || dive || still);
    const beat = t % 7;
    is.slip = quiet * smooth(span(beat, 4.6, 5.3)) * (1 - smooth(span(beat, 5.7, 6.2)));
    is.tease = near(is.tease, +(pick === "dot" && !!quiet), 6, dt);
    is.sway = quiet * (Math.sin(t * 1.25) * 0.13 + Math.sin(t * 7) * 0.05 * (is.tease + is.slip));
    is.x += is.sway;
    is.z += quiet * Math.max(is.slip * 0.62, is.tease * 0.4);
    is.air = dive > 0.125 && dive < DOWN.words[2] ? Math.sin(Math.PI * u) : 0;
    /* flat where it lands and long where it is falling fastest */
    const long = Math.min(0.13, Math.abs(rate) * 0.011) * (1 - squash) * +(intro || is.air > 0);
    is.flat = 1 - squash * 0.3 + long;
    const wide = 1 + squash * 0.2 - long * 0.5;
    group.scale.set(wide, is.flat, wide);
    group.position.set(is.x, is.y + BALL * is.flat, is.z);
    group.visible = dive < 0.99;
  }

  /** and after it: the last jump is at wherever the camera ended up */
  function jump({ intro, clock, dive }: Now) {
    const go = (is.go = span(dive, DOWN.hold + 0.02, DOWN.lens));
    if (go) {
      group.position.lerp(lens.before(1.15, spot), go * go * (1.6 - 0.6 * go));
      group.position.y += Math.sin(Math.PI * go) * 1.6 * (1 - go);
      group.scale.setScalar(1);
      const [a, b, e] = [rollX(last.z), rollZ(last.x), smooth(go)];
      roller.rotation.set(lerp(a, whole(a - 6, FACE), e), 0, lerp(b, whole(b, 0), e));
    } else roller.rotation.set(rollX(group.position.z), 0, rollZ(group.position.x));

    /* the floor under it, which on the way down is a different one each time */
    const steps = dive > DOWN.go ? Math.min(3, Math.max(0, Math.ceil((is.z - stage.edge) / RUN))) : 0;
    const under = stage.floors[steps];
    const lift = clamp01((is.y - under) / 5);
    foot.position.set(is.x, under + 0.012, is.z);
    foot.scale.set(lerp(2.7, 1.2, lift), 1, lerp(2.7, 1.2, lift));
    foot.visible = !go && !(intro && clock < TIME.J - 0.2);
  }
  return { group, foot, is, step, jump, home, land };
}
export type Ball = ReturnType<typeof makeBall>;
