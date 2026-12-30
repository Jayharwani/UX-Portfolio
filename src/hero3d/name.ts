import * as THREE from "three";
import { geometry, stand, toy } from "./kit";
import { DEPTH, GROW, KEYS, lettersFor, type Key, type Room } from "./letters";
import type { Places } from "./lens";
import type { Made } from "./make.worker";
import { TIME, clamp01, knock, lerp, near, smooth, span, spring, twang, type Now } from "./motion";
import { braces, cursor, selection, suitcase, toggle, type Fine } from "./props";
import type { Stage } from "./stage";
import { makeTrip } from "./trip";

/* --------------------------------------------------------------------------
   THE NAME.

   J is a product designer, A is a coder and Y is a human. Each has something
   in it that says so, and acts it out once when it is pointed at: a cursor
   that gets hold of the J by the corner, a semicolon the A cannot stand up
   without, and a plane that flies the trip.
   -------------------------------------------------------------------------- */

const texture = ({ picture: { data, width, height } }: Room) => {
  const t = new THREE.DataTexture(data, width, height);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
};
const each = <V>(of: (k: Key) => V) => Object.fromEntries(KEYS.map((k) => [k, of(k)])) as Record<Key, V>;
/** how long an act is. Once it has begun it is played to the end, whether or
 *  not anybody is still pointing */
const ACT: Record<Key, number> = { J: 1.9, A: 2.1, Y: 2.4 };
/** long over */
const DONE = 99;

export function makeName({ rooms, earth, cursor: arrow }: Made, tall: boolean, at: Places, stage: Stage, scene: THREE.Scene, q: Fine) {
  const shapes = lettersFor(tall);
  /** how much higher the middle of a tall one is, and its top */
  const [mid, top] = tall ? [2.2, GROW] : [0, 0];
  const walls = each((k) => toy(texture(rooms[k])));
  const letters = each((k) => new THREE.Group().add(stand(new THREE.Mesh(geometry(rooms[k]), walls[k]))));
  const feet = each((k) => stage.under(scene, at[k] + shapes[k].wide / 2, 0, 0.15, 1, 1));

  const lever = toggle(q);
  lever.group.position.set(2.6, 3 + mid, -0.35);
  const hand = cursor(arrow);
  const box = selection(shapes.J.wide, shapes.J.tall);
  box.position.z = 0.98;
  letters.J.add(lever.group, hand, box);

  const { left, right, semi } = braces(q);
  left.position.set(1.02, 2.62 + mid, 0.98);
  right.position.set(3.18, 2.62 + mid, 0.98);
  letters.A.add(left, right, semi);

  const trip = makeTrip(earth, texture(earth), q);
  const bag = suitcase(q);
  letters.Y.add(trip.group, bag);

  /** seconds into each act, and since each was last pressed */
  const act = each(() => DONE);
  const pressed = each(() => DONE);
  const was = each(() => false);
  const pull = each(() => 0);
  const away = each(() => 0);
  /** how much of each has come up out of the floor, by its scale */
  const up = each(() => 1);
  const [grip, corner] = [new THREE.Vector3(1.08, 1.98, 0.95), new THREE.Vector3(shapes.J.wide, shapes.J.tall, 1.05)];

  /** what is in a letter comes in just after it does */
  const pop = ({ intro, clock }: Now, k: Key, late: number) => (intro ? Math.max(0.001, spring(clock - TIME[k] - late, 1.1)) : 1);

  /** before the ball, which rides them up */
  function rise({ intro, clock }: Now) {
    for (const k of KEYS) up[k] = intro ? spring(clock - TIME[k]) : 1;
  }

  function stands({ dt, pick, look, dive, still }: Now) {
    const others = !dive && pick !== null && pick !== "dot";
    for (const k of KEYS) {
      const on = pick === k && !dive;
      if (on && !was[k] && act[k] > ACT[k] && !still) act[k] = 0;
      was[k] = on;
      act[k] += dt;
      pressed[k] += dt;
      pull[k] = near(pull[k], +on, 9, dt);
      away[k] = near(away[k], +(others && !on), 7, dt);

      const x = at[k];
      const { wide } = shapes[k];
      const flat = 0.2 * knock(pressed[k], 18, 5);
      const fat = 1 + clamp01(1 - up[k]) * 0.25 + flat * 0.6;
      const g = letters[k];
      g.visible = up[k] > 0.004;
      g.scale.set(fat, Math.max(0.004, up[k] * (1 - flat)), fat);
      g.position.set(x + (wide / 2) * (1 - fat), pull[k] * 0.1, pull[k] * 1.25 - away[k] * 0.8);
      /* and they lean over to watch it go */
      g.rotation.set(smooth(span(dive, 0.06, 0.2)) * 0.2, -pull[k] * 0.05 * Math.sign(x + wide / 2) + look.x * 0.02, 0);
      const there = clamp01(up[k]);
      feet[k].scale.set((wide + 1.4) * there, 1, 3.2 * there);
    }
  }

  function designs(now: Now) {
    const { t, dt, wantNight } = now;
    const a = act.J;
    const hold = smooth(span(a, 0, 0.3)) * (1 - smooth(span(a, 1, 1.35)));
    const far = a < 0.8 ? smooth(span(a, 0.32, 0.78)) : twang(a - 0.8);
    letters.J.scale.x *= 1 + 0.16 * far;
    letters.J.scale.y *= 1 + 0.07 * far;
    hand.position.copy(grip).lerp(corner, hold);
    hand.position.y += Math.sin(t * 1.7) * 0.05 * (1 - hold);
    hand.rotation.z = 0.16 * (1 - hold) + Math.sin(t * 1.1) * 0.03;
    hand.scale.setScalar(1.02 * pop(now, "J", 0.24));
    box.visible = a < 1.5;
    box.scale.setScalar(lerp(1.05, 1, clamp01(a * 6)));
    lever.knob.position.y = near(lever.knob.position.y, wantNight ? -0.36 : 0.36, 16, dt);
    lever.group.scale.setScalar(1.12 * pop(now, "J", 0.16));
  }

  function codes(now: Now) {
    const { t } = now;
    const a = act.A;
    const [out, back] = [span(a, 0.08, 0.42), span(a, 1.05, 1.32)];
    const gone = out * (1 - back);
    const tip = a < 1.3 ? smooth(span(a, 0.2, 0.62)) : 0;
    const right_ = a > 1.3 ? twang(a - 1.3, 19, 6) : 0;
    /* a tall one has not so far to go before it is on the J */
    letters.A.rotation.z = tip * ((tall ? 0.075 : 0.17) + Math.sin(a * 13) * 0.018) - right_ * 0.06;
    semi.position.set(2.1 + gone * 1.1, 2.62 + mid - gone * (2.15 + mid) + Math.sin(Math.PI * (back || out)) * 1.3, 1 + gone * 1.3);
    semi.rotation.z = gone * 1.5 + Math.sin(t * 2.1) * 0.05;
    semi.scale.setScalar(1.1 * pop(now, "A", 0.3));
    const sway = Math.sin(t * 1.4) * 0.03;
    left.rotation.z = tip * 0.3 + sway;
    right.rotation.z = -tip * 0.34 - sway;
    left.position.x = 1.02 - 0.08 * right_;
    right.position.x = 3.18 + 0.08 * right_;
    for (const b of [left, right]) b.scale.setScalar(1.06 * pop(now, "A", 0.2));
  }

  function travels(now: Now) {
    const { t, intro, clock, look } = now;
    const a = act.Y;
    const [from, lands] = TIME.globe;
    const drop = intro ? span(clock, from, lands) : 1;
    const give = intro ? knock(clock - lands, 20, 6) : 0;
    const { group } = trip;
    group.visible = drop > 0;
    group.position.set(2.1, 5.72 + top + (1 - drop * drop) * 9 + Math.abs(give) * 0.22, 0);
    group.scale.set(1.02 * (1 + give * 0.08), 1.02 * (1 - give * 0.12), 1.02 * (1 + give * 0.08));
    group.rotation.set(look.y * -0.12, Math.sin(t * 0.45) * 0.12 + look.x * 0.2, 0);

    const flying = a < ACT.Y;
    if (flying) now.trip = smooth(span(a, 0.1, 1.7));
    else now.trip = intro ? smooth(span(clock, lands + 0.2, TIME.flown)) : 1;
    if (flying) trip.show(now.trip, a - now.dt);
    else if (intro) trip.show(now.trip, clock);
    else trip.cruise(now.dt);
    bag.scale.setScalar(0.92 * pop(now, "Y", 0.2));
    bag.rotation.z = flying ? knock(a, 15, 3) * 0.14 : 0;
    bag.position.set(2.1, 0.15 + (flying ? Math.abs(knock(a, 9, 3)) * 0.22 : 0), 0.2);
  }

  /** what a finger can hit: the whole letter, gaps and all */
  const boxes = each((k) => new THREE.Box3(new THREE.Vector3(0, 0, -DEPTH / 2), new THREE.Vector3(shapes[k].wide, shapes[k].tall, DEPTH / 2)));
  return {
    letters,
    walls,
    lever: lever.group,
    boxes,
    /** how high a letter is standing, 1 when it is all there */
    high: (k: Key) => up[k],
    away: (k: Key) => away[k],
    /** it gives like rubber, and does its act again if it had finished */
    press(k: Key) {
      pressed[k] = 0;
      if (act[k] > ACT[k]) act[k] = 0;
    },
    /** something has landed on it */
    bump: (k: Key) => void (pressed[k] = 0),
    /** how long it is since it was last pressed, and since its act began */
    since: (k: Key) => ({ press: pressed[k], act: act[k] }),
    rise,
    step(now: Now) {
      stands(now);
      designs(now);
      codes(now);
      travels(now);
    },
  };
}
export type Name = ReturnType<typeof makeName>;
