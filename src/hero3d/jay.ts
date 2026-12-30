import * as THREE from "three";
import { laptop, makeBoy } from "./boy";
import { TIME, clamp01, knock, lerp, smooth, span, type Now } from "./motion";
import { PALM, face, hangOn, sit, type Feeling } from "./pose";
import { pencil, type Fine } from "./props";
import { GRIP, HELD, MIDDLE, SMALL, makeRide, seatFor, type Words } from "./ride";
import { makeSparks } from "./sparks";

/* --------------------------------------------------------------------------
   JAY.

   He writes the greeting with a pencil bigger than he is, vaults off it onto
   the hook of the J, and catches it without looking, by which time it is the
   size of a pencil. It is the same one all the way through: never swapped,
   never stopped. After that he sits there with a laptop and swings his legs.

   He belongs to the J, so whatever happens to that happens to him.
   -------------------------------------------------------------------------- */

const { PI, sin, min, max, abs } = Math;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** a throw: when it leaves his hand and when it is back, and then he may have
 *  another go */
const THROW = { up: 0.1, back: 0.8, over: 1.1, high: 1.7 };
/** how often he turns it once through his fingers, and how long that takes */
const FIDGET = { every: 9, lasts: 0.9 };
/** long over */
const DONE = 99;

/** what he takes notice of */
type Seen = Pick<Now, "t" | "dt" | "intro" | "clock" | "still" | "look" | "dive">;
/** and what is going on around him */
export interface Around {
  /** the greeting, or null when there is nowhere to write it yet */
  hi: Words;
  /** 0 to 1: Pinch is about to fall */
  worry: number;
  /** seconds since the J was taken by the corner, and since it was tapped */
  pulled: number;
  bump: number;
  /** how the J is squashed at the moment */
  give: THREE.Vector3;
}

export function makeJay(tall: boolean, q: Fine) {
  const boy = makeBoy(q);
  const { root, body } = boy;
  const ride = makeRide(tall);
  const { seat, size: big } = seatFor(tall);
  const small = SMALL * big;
  const sparks = makeSparks(q);
  const post = pencil(3.1, q);
  const group = new THREE.Group().add(root, post, sparks.group);
  boy.face.group.add(sparks.glint);
  const lap = laptop(q);
  lap.group.position.set(0.12, 0.42, 0.62);
  lap.group.rotation.x = 0.1;
  body.add(lap.group);

  /* the first turn is a little after the catch, not on top of it */
  let [thrown, fidget] = [DONE, FIDGET.lasts];
  /** a spring that his hair and his head trail on */
  const lag = { at: 0, by: 0, was: 0 };
  const [tip, mid, palm, hand] = [V(), V(), V(), V()];
  const hands: [THREE.Vector3, THREE.Vector3] = [V(), V()];
  const Z = V(0, 0, 1);
  /** from the space of the J to his own, and back */
  const inside = (v: THREE.Vector3) => v.sub(root.position).applyAxisAngle(Z, -root.rotation.z).divide(root.scale);
  const outside = (v: THREE.Vector3) => v.multiply(root.scale).applyAxisAngle(Z, root.rotation.z).add(root.position);

  /** the pencil, off the page and not in his hand yet. The J gives as he lands on
   *  it, and what is in the air must not */
  const air = (u: number, out: THREE.Vector3, give: THREE.Vector3) => {
    ride.toss(u, hand, out);
    const loose = 1 - smooth(span(u, 0.55, 1));
    out.x *= lerp(1, 1 / give.x, loose);
    out.y *= lerp(1, 1 / give.y, loose);
    return out;
  };

  function step(now: Seen, { hi, worry, pulled, bump, give }: Around) {
    const { t, dt, intro: film, clock, still, look } = now;
    const c = film ? clock : DONE;
    group.visible = c > TIME.drop;
    if (!group.visible) return;
    const sat = c - TIME.seat;
    const down = smooth(span(now.dive, 0.03, 0.12));
    const calm = smooth(span(sat, 0.2, 1.2));

    /* ── him ── */
    if (sat < 0) ride.jay(c, hi, root);
    else {
      root.position.copy(seat);
      root.rotation.z = 0;
    }
    lag.by += (-(lag.at - min(0.35, max(-0.35, (-(root.position.x - lag.was) / max(dt, 0.004)) * 0.03))) * 190 - lag.by * 13) * dt;
    lag.at = min(0.5, max(-0.5, lag.at + lag.by * dt));
    lag.was = root.position.x;

    const thud = sat < 0 ? 0 : knock(sat, 18, 6) * 1.45;
    const hop = abs(knock(bump, 9, 4)) * 0.35;
    /* the J is being stretched with him on it, and then let go of */
    const tug = pulled < 0.8 ? smooth(span(pulled, 0.3, 0.7)) : (1 - smooth(span(pulled, 0.8, 1.3))) * +(pulled < 1.3);
    /* long on the way down, and flat where he lands */
    const flat = 1 - thud * 0.2 - max(0, 0.2 - abs(bump - 0.36)) * 0.4 + (sat < 0 ? 0.13 * sin(PI * span(c, TIME.seat - 0.3, TIME.seat)) ** 2 : 0);
    root.position.y += hop;
    root.scale.set(big * (1 + (1 - flat) * 0.55), big * flat, big * (1 + (1 - flat) * 0.55));
    body.scale.y = 1 + sin(t * 2.1) * 0.012 * calm;

    /* ── the pencil ── */
    thrown += dt;
    fidget += dt;
    const free = !film && !worry && !down && !still && thrown > THROW.over;
    if (free && fidget > FIDGET.every) fidget = 0;
    const up = span(thrown, THROW.up, THROW.back);
    const round = smooth(span(fidget, 0, FIDGET.lasts));
    const flick = thrown < 0.14 ? 0.16 * sin((thrown / 0.14) * PI) : 0;
    /* his hand goes down with it, and comes back */
    const dip = knock(c - TIME.grab, 17, 7) * 0.5 + knock(thrown - THROW.back, 17, 7) * 0.36 - flick;
    /* and is held a little further out while it is turning, clear of his glasses,
       or a little less when the edge of a phone is right there */
    const spinning = film ? 1 - smooth(span(c, TIME.still - 0.5, TIME.still + 0.1)) : max(sin(PI * up), sin(PI * round));
    palm.set(PALM.x - spinning * (tall ? 0.05 : 0.14), PALM.y + sin(t * 1.6) * 0.025 * calm - dip - spinning * 0.06, PALM.z);
    let [lean, size] = [HELD, small];
    if (c < TIME.vault) {
      lean = ride.flight(c, hi, tip);
      size = 1;
      ride.along(tip, lean, MIDDLE, mid);
    } else {
      if (film) {
        lean = ride.turn(c);
        size = lerp(1, small, smooth(span(c, TIME.vault + 0.02, TIME.grab - 0.06)));
      }
      lean -= PI * 2 * (round + 2 * smooth(up));
      outside(hand.copy(palm)).add(tip.set(0, 0.13, 0.2));
      const u = span(c, TIME.vault, TIME.grab);
      if (u < 1) air(u, mid, give);
      else mid.copy(hand);
      mid.y += 4 * THROW.high * up * (1 - up) + sin(PI * round) * 0.12;
    }
    post.scale.setScalar(size);
    post.rotation.z = lean;
    ride.along(mid, lean, -MIDDLE * size, post.position);

    /* ── and what he makes of it ── */
    const feeling: Feeling = {
      t,
      dt,
      look,
      sat,
      film,
      flip: span(c, TIME.vault, TIME.seat),
      loose: film ? 1 - smooth(span(c, TIME.vault, TIME.vault + 0.2)) : 0,
      calm,
      worry,
      down,
      tug,
      cool: film ? smooth(span(sat, 0.42, 0.56)) * (1 - smooth(span(sat, 1.15, 1.42))) : smooth(span(thrown, 0.05, 0.25)) * (1 - smooth(span(thrown, 0.8, 1.05))),
      thud,
      flat,
      lag: lag.at,
      hop,
    };
    if (c < TIME.vault) {
      hands.forEach((h, i) => inside(ride.along(tip, lean, GRIP + (i ? 0.2 : -0.22), h)));
      hangOn(boy, hands, c * 21, smooth(span(c, TIME.write[1] + 0.05, TIME.vault)));
    } else sit(boy, feeling, palm);
    boy.limbs();
    face(boy, feeling, root.rotation.z);
    lap.open(smooth(span(sat, 0.7, 1.1)));
    lap.group.scale.setScalar(max(0.001, 0.95 * smooth(span(sat, 0.55, 0.8))));

    const [head, tail] = [span(c, TIME.vault, TIME.grab), span(c, TIME.vault + 0.2, TIME.grab + 0.16)];
    sparks.streak((u, out) => void (air(lerp(tail, head, u), out, give).z -= 0.12), film ? 0.13 * lerp(1, small, head) * clamp01((head - tail) * 8) : 0);
    sparks.burst(film ? c - TIME.grab : thrown - THROW.back, hand);
    sparks.shine(film ? span(sat, 0.46, 0.86) : 0);
  }

  return {
    group,
    root,
    /** him, for a finger, in his own space */
    box: new THREE.Box3(V(-0.95, -0.85, -0.7), V(0.95, 2.95, 1.3)),
    step,
    /** up it goes, round twice, and back into his hand */
    play() {
      if (thrown > THROW.over) thrown = 0;
    },
  };
}
