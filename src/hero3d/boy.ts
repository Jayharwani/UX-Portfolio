import * as THREE from "three";
import { makeFace, SKIN } from "./face";
import { roundBox, turned } from "./forms";
import { Pile, TOKENS as T, put } from "./kit";
import { hoses, pill, sweep, type Point, type Hose } from "./limb";
import { clay, gloss, mix } from "./paint";
import type { Fine } from "./props";

/* --------------------------------------------------------------------------
   JAY, AS A VINYL TOY.

   Big head, small body, arms and legs like a rubber hose. 0, 0 is the seat of
   his trousers. Nothing here moves by itself: jay.ts says where his hands and
   feet are, and limbs() gets them there.
   -------------------------------------------------------------------------- */

const { PI } = Math;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const SIDES = [-1, 1] as const;
/** the outline of a hoodie, from the hem to the neck */
const EGG = [[0.001, 0], [0.4, 0], [0.52, 0.07], [0.555, 0.22], [0.53, 0.45], [0.46, 0.68], [0.36, 0.86], [0.24, 0.98], [0.001, 1.02]];

function hoodie(q: Fine) {
  const [cloth, trim, string] = [clay(T.paper, { rough: 0.72 }), clay(mix(T.paper, T.ink, 0.16), { rough: 0.75 }), clay(T.red)];
  const line = new THREE.CatmullRomCurve3(EGG.map(([x, y]) => V(x, y)), false, "centripetal").getPoints(q(24)).map((p) => [Math.max(0, p.x), p.y]);
  const p = new Pile()
    .add(turned(line, q(32)), cloth, put([0, 0, 0], [0, 0, 0], [1, 1, 0.86]))
    .add(new THREE.TorusGeometry(0.5, 0.075, q(10), q(32)), trim, put([0, 0.07, 0], [PI / 2, 0, 0], [1, 0.86, 1]))
    .add(new THREE.TorusGeometry(0.31, 0.135, q(12), q(30)), cloth, put([0, 0.93, -0.03], [PI / 2 - 0.22, 0, 0], [1.12, 1, 1]))
    .add(roundBox(0.56, 0.3, 0.12, 0.06), trim, put([0, 0.33, 0.43], [-0.1, 0, 0]));
  for (const s of SIDES) p.add(sweep([[0.1 * s, 0.84, 0.36], [0.115 * s, 0.72, 0.45], [0.12 * s, 0.58, 0.48]], pill(0.028), q(12), q(8)), string);
  return p.mesh();
}

/** an arm or a leg: where it starts, where it ends and what it bends towards */
function limb(s: number, root: THREE.Vector3, end: THREE.Mesh, { bend }: Hose, thick: [number, number]) {
  const [at, by, way] = [V(), V(), V()];
  /** into its new shape, and which way the end of it points */
  const pull = () => {
    bend(root, by, at, ...thick);
    end.position.copy(at);
    return way.subVectors(at, by).normalize();
  };
  /* too small for anybody to miss its shadow */
  end.castShadow = false;
  /* `kept` is where it was when he let go of the pencil */
  return { s, at, by, kept: { at: V(), by: V() }, end, pull };
}

export function makeBoy(q: Fine) {
  const ball = (r: number, n: number) => new THREE.SphereGeometry(r, q(n), q(n * 0.72));
  const root = new THREE.Group();
  const body = new THREE.Group();
  const head = new THREE.Group();
  const face = makeFace(q);
  head.position.set(0, 0.98, 0.02);
  face.group.position.y = 0.6;
  head.add(face.group);
  root.add(body);
  body.add(hoodie(q), head);

  const [skin, sleeve, jeans, cuff] = [clay(SKIN, { rough: 0.5 }), clay(T.paper, { rough: 0.72 }), clay(T.blue, { rough: 0.7 }), clay(mix(T.paper, T.ink, 0.16), { rough: 0.75 })];
  const { mesh: soft, all: hose } = hoses([sleeve, sleeve, jeans, jeans], q(16), q(13));
  const arms = SIDES.map((s, i) => {
    const hand = new Pile()
      .add(new THREE.TorusGeometry(0.14, 0.055, q(10), q(22)), cuff, put([0, -0.02, 0], [PI / 2, 0, 0]))
      .add(ball(0.17, 24), skin, put([0, 0.13, 0], [0, 0, 0], [1, 1.05, 0.86]))
      .add(ball(0.075, 16), skin, put([-0.13 * s, 0.13, 0.07], [0, 0, 0.5 * s], [0.9, 1.35, 0.9]));
    return limb(s, V(0.37 * s, 0.76), hand.mesh(), hose[i], [0.165, 0.15]);
  });
  const lace: Point[] = [[-0.09, -0.02, 0.25], [0, 0.005, 0.27], [0.09, -0.02, 0.25]];
  const shoe = new Pile()
    .add(new THREE.TorusGeometry(0.15, 0.05, q(10), q(22)), clay(mix(T.blue, T.paper, 0.12)), put([0, 0.02, 0], [PI / 2, 0, 0]))
    .add(ball(0.21, 24), clay(T.red, { rough: 0.5 }), put([0, -0.11, 0.1], [0.12, 0, 0], [0.84, 0.74, 1.32]))
    .add(ball(0.22, 24), clay(T.paper, { rough: 0.5 }), put([0, -0.225, 0.11], [0.06, 0, 0], [0.9, 0.36, 1.42]))
    .add(sweep(lace, pill(0.02), q(8), q(8)), gloss(T.ink))
    .mesh();
  const legs = SIDES.map((s, i) => ({ ...limb(s, V(0.2 * s, 0.2, 0.14), shoe.clone(), hose[i + 2], [0.21, 0.165]), tilt: 0, turn: 0 }));
  body.add(soft, ...[...arms, ...legs].map((l) => l.end));

  return {
    root,
    body,
    head,
    face,
    /** his right, which is on your left and has the pencil, and the other one */
    arms,
    legs,
    /** once everything is where it should be */
    limbs() {
      for (const a of arms) a.end.quaternion.setFromUnitVectors(UP, a.pull());
      for (const l of legs) {
        l.pull();
        l.end.rotation.set(l.tilt, l.turn, 0);
      }
    },
  };
}
export type Boy = ReturnType<typeof makeBoy>;

/** A small one, for his lap. The dot on the lid is the full stop, and there is
 *  a light in it. */
export function laptop(q: Fine) {
  const ink = clay(T.ink, { rough: 0.45 });
  const group = new THREE.Group().add(new Pile().add(roundBox(0.84, 0.05, 0.54, 0.024, 2), ink).mesh());
  const lid = new Pile()
    .add(roundBox(0.84, 0.56, 0.045, 0.022, 2), ink, put([0, 0.28, 0]))
    .add(new THREE.SphereGeometry(0.085, q(22), q(14)), gloss(T.lilac, { glow: 0.3 }), put([0, 0.29, 0.02], [0, 0, 0], [1, 1, 0.3]))
    .add(roundBox(0.76, 0.48, 0.01, 0.004, 1), clay(T.glass, { glow: 0.7 }), put([0, 0.29, -0.024]))
    .mesh();
  lid.position.set(0, 0.02, 0.27);
  group.add(lid);
  for (const m of group.children) m.castShadow = false;
  return { group, open: (u: number) => void (lid.rotation.x = -PI / 2 + u * (PI / 2 + 0.28)) };
}
