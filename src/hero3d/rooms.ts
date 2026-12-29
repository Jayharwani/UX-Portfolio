import * as THREE from "three";
import { complaints } from "./complaints";
import { geometry, stand, toy } from "./kit";
import { DEPTH, KEYS, LETTERS, type Key, type Room } from "./letters";
import type { Places } from "./lens";
import { TIME, lerp, near, smooth, span, type Now } from "./motion";
import { burger, buyButton, coins, note, nuggets, sieve, tiles, toggle, type Fine } from "./toys";

/* --------------------------------------------------------------------------
   THE NAME, AND WHO LIVES IN IT.

   J is Healthy Switch, A is Friction, Y is Headroom and the full stop is
   Bumper. A letter that is being looked at, by the pointer or by the intro's
   camera, has its toy do the one thing the project does.
   -------------------------------------------------------------------------- */

export function makeRooms(rooms: Record<Key, Room>, at: Places, q: Fine, light: boolean) {
  const letters = {} as Record<Key, THREE.Group>;
  const walls = {} as Record<Key, THREE.MeshPhysicalMaterial>;
  for (const k of KEYS) {
    const r = rooms[k];
    const picture = new THREE.DataTexture(r.picture.data, r.picture.width, r.picture.height);
    picture.colorSpace = THREE.SRGBColorSpace;
    picture.magFilter = THREE.LinearFilter;
    picture.minFilter = THREE.LinearMipmapLinearFilter;
    picture.generateMipmaps = true;
    picture.anisotropy = 8;
    picture.needsUpdate = true;
    walls[k] = toy(picture);
    letters[k] = new THREE.Group().add(stand(new THREE.Mesh(geometry(r), walls[k])));
  }

  const lunch = burger(q);
  lunch.group.position.set(1.55, 0.2, 0.55);
  lunch.group.scale.setScalar(1.05);
  const lever = toggle(q);
  lever.group.position.set(2.6, 3, -0.35);
  lever.group.scale.setScalar(1.12);
  letters.J.add(lunch.group, lever.group);

  const net = sieve(q);
  net.position.set(2.1, 2.78, 0.95);
  net.scale.setScalar(1.12);
  const caught = light ? 18 : 34;
  const pile = tiles(caught);
  letters.A.add(net, pile, nuggets());
  const speak = complaints(letters.A);
  let seed = 5;
  const any = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const each = Array.from({ length: caught }, (_, i) => {
    const a = any() * 6.28;
    const r = 0.6 * Math.sqrt(any());
    return { x: 2.1 + Math.cos(a) * r, y: 2.66 + (i / caught) * 0.85 * (1.1 - r), z: 0.95 + Math.sin(a) * r, turn: [any() * 3, any() * 3, any() * 3] as const, beat: any() * 6 };
  });

  const liar = note(q);
  liar.group.position.set(2.1, 2.95, 0.62);
  liar.group.scale.setScalar(1.02);
  letters.Y.add(liar.group, coins(q, [[1.78, 0.2, 0.15, 9], [2.42, 0.2, 0.45, 5], [3.45, 0, 1.25, 3]]));

  const stop = buyButton(q);
  stop.group.position.set(1.05, 1.05, 0.12);
  stop.group.scale.setScalar(1.12);
  letters.dot.add(stop.group);

  const is = { open: 0, nose: 0.6, shake: 0, press: 0, fall: 0 };
  /** how far each has stepped forward, and back out of the way of another */
  const pull: Record<Key, number> = { J: 0, A: 0, Y: 0, dot: 0 };
  const away: Record<Key, number> = { J: 0, A: 0, Y: 0, dot: 0 };
  const o = new THREE.Object3D();

  /** the name jumps when somebody lands on the end of it: the Y, then the A,
   *  then the J */
  const hop = (k: Key, clock: number) => {
    const since = clock - TIME.land - 0.38 - (at.dot[0] - at[k][0]) * 0.016;
    return since > 0 && k !== "dot" ? Math.abs(Math.sin(since * 13)) * Math.exp(-since * 6.5) * 0.3 : 0;
  };

  function step({ t, dt, intro, clock, pick, look, wantNight }: Now) {
    for (const k of KEYS) {
      pull[k] = near(pull[k], +(pick === k), 9, dt);
      away[k] = near(away[k], +(!!pick && pick !== k), 7, dt);
      const [x, y] = at[k];
      letters[k].position.set(x, y + pull[k] * 0.12 + (intro ? hop(k, clock) : 0), pull[k] * 1.25 - away[k] * 0.8);
      letters[k].rotation.y = -pull[k] * 0.05 * Math.sign(x + LETTERS[k].wide / 2) + look.x * 0.02;
    }
    /** how much a room is being looked at */
    const seen = (k: Key, stop: number) => (intro ? Math.exp(-(((clock - TIME.stops[stop]) / 0.42) ** 2)) : +(pick === k));
    is.open = near(is.open, seen("J", 1), 7, dt);
    is.shake = near(is.shake, seen("A", 2), 8, dt);
    is.nose = near(is.nose, 0.6 + 1.5 * seen("Y", 3), 6, dt);
    is.press = near(is.press, seen("dot", 4), 14, dt);
    is.fall += dt * (0.22 + 0.4 * is.shake);

    const up = intro ? smooth(span(clock, TIME.flip, TIME.flip + 0.14)) : +!wantNight;
    lever.knob.position.y = intro ? lerp(-0.36, 0.36, up) : near(lever.knob.position.y, lerp(-0.36, 0.36, up), 16, dt);

    lunch.layers.forEach(({ m, y }, i) => {
      m.position.y = y + is.open * i * 0.17;
      m.rotation.y = is.open * i * 0.25;
    });
    lunch.group.rotation.y = Math.sin(t * 0.5) * 0.25;

    net.rotation.z = Math.sin(t * 22) * 0.06 * is.shake + Math.sin(t * 2) * 0.012;
    each.forEach((e, i) => {
      const j = Math.sin(t * 22 + e.beat) * 0.05 * is.shake;
      o.position.set(e.x + j, e.y + Math.abs(j) * 1.6, e.z);
      o.rotation.set(...e.turn);
      o.updateMatrix();
      pile.setMatrixAt(i, o.matrix);
    });
    pile.instanceMatrix.needsUpdate = true;
    speak(is.fall);

    liar.nose.scale.z = is.nose;
    liar.group.rotation.set(-0.06 + look.y * 0.05, -0.12 + look.x * 0.12, -0.05 + Math.sin(t * 0.8) * 0.02);
    for (const { x, pupil } of liar.eyes) pupil.position.set(x + 0.04 + look.x * 0.07, 0.11 + look.y * 0.05, 0.225);
    stop.cap.position.z = -0.12 * is.press;
  }
  /** what a finger can hit: the whole letter, gaps and all */
  const box = (k: Key) => new THREE.Box3(new THREE.Vector3(0, 0, -DEPTH / 2), new THREE.Vector3(LETTERS[k].wide, LETTERS[k].tall, DEPTH / 2));
  const boxes = { J: box("J"), A: box("A"), Y: box("Y"), dot: box("dot") };
  const from = new THREE.Vector3();
  /** how far a letter is from where it stands */
  const moved = (k: Key) => from.set(letters[k].position.x - at[k][0], letters[k].position.y - at[k][1], letters[k].position.z);
  /** the thing in each room that is worth a picture of its own */
  const toys: Record<Key, THREE.Object3D[]> = { J: [lunch.group], A: [net, pile], Y: [liar.group], dot: [stop.group] };
  return { letters, walls, toys, lever: lever.group, boxes, moved, step };
}
