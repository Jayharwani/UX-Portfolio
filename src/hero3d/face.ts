import * as THREE from "three";
import { Pile, TOKENS as T, put } from "./kit";
import { lock, pill, sweep, type Point } from "./limb";
import { clay, gloss, mix } from "./paint";
import type { Fine } from "./props";

/* --------------------------------------------------------------------------
   HIS HEAD.

   The lenses of his glasses are the whites of his eyes. Pinch is drawn the same
   way, so they belong together. His hair is one big wave on a joint of its own,
   and gets where it is going a moment after he does.
   -------------------------------------------------------------------------- */

const { PI } = Math;
/** every colour of him is a mix of the comic's own */
export const SKIN = mix(mix(T.brown, T.coral, 0.42), T.sunPale, 0.34);
const HAIR = mix(T.ink, T.night, 0.35);
const SIDES = [-1, 1] as const;

/** A round head with a little more jaw than brow. Its normals are worked out
 *  from the shape itself, which is quicker than from its triangles and leaves no
 *  seam at the back. */
function skull(q: Fine) {
  const g = new THREE.SphereGeometry(0.7, q(38), q(24)).rotateY(-PI / 2);
  const { position: p, normal: n } = g.attributes;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [n.getX(i), n.getY(i), n.getZ(i)];
    const jaw = (1 - y) * 1.35;
    const wide = 1 + 0.07 * Math.max(0, Math.sin(jaw)) - 0.05 * Math.max(0, y);
    const slope = -0.0945 * Math.cos(jaw) * +(Math.sin(jaw) > 0) - 0.05 * +(y > 0);
    p.setXYZ(i, 0.735 * wide * x, 0.644 * y, 0.672 * z);
    n.setXYZ(i, x / (1.05 * wide), (y - (x * x * slope) / wide) / 0.92, z / 0.96);
  }
  return g;
}

export function makeFace(q: Fine) {
  const ball = (r: number, n: number) => new THREE.SphereGeometry(r, q(n), q(n * 0.72));
  const group = new THREE.Group();
  /** a part of him that moves by itself. Too small to have a shadow */
  const part = (m: THREE.Mesh, parent: THREE.Object3D = group) => {
    m.castShadow = m.receiveShadow = false;
    parent.add(m);
    return m;
  };
  const [skin, ink, white, hair] = [clay(SKIN, { rough: 0.5 }), gloss(T.ink), gloss(T.paper), clay(HAIR, { rough: 0.42, coat: 0.3 })];
  const blush = clay(mix(T.coral, SKIN, 0.25), { rough: 0.7 });

  const flesh = new Pile().add(skull(q), skin).add(ball(0.075, 20), skin, put([0, -0.12, 0.69], [0, 0, 0], [1.15, 0.85, 0.8]));
  for (const s of SIDES)
    flesh
      .add(ball(0.16, 16), skin, put([0.74 * s, -0.04, -0.02], [0, 0, 0], [0.62, 1, 0.8]))
      .add(ball(0.105, 16), blush, put([0.46 * s, -0.27, 0.52], [0.1, 0.72 * s, 0], [1, 0.62, 0.3]));
  group.add(flesh.mesh());

  /* ── the glasses, and what is looking out of them ── */
  const specs = new THREE.Group();
  specs.position.set(0, 0.03, 0.6);
  group.add(specs);
  const frame = new Pile().add(sweep([[-0.05, 0.05, 0.075], [0, 0.075, 0.09], [0.05, 0.05, 0.075]], () => 0.036, q(8), q(8)), ink);
  const [lens, dark, cover] = [
    new Pile().add(ball(0.262, 24), white, put([0, 0, 0], [0, 0, 0], [1, 1, 0.34])).mesh(),
    new Pile()
      .add(ball(0.118, 24), ink, put([0, 0, 0.074], [0, 0, 0], [1, 1.12, 0.28]))
      .add(ball(0.038, 14), white, put([0.04, 0.052, 0.1], [0, 0, 0], [1, 1, 0.4]))
      .add(ball(0.017, 10), white, put([-0.042, -0.05, 0.1], [0, 0, 0], [1, 1, 0.4]))
      .mesh(),
    new Pile().add(new THREE.SphereGeometry(0.274, q(28), q(10), 0, PI * 2, 0, PI / 2), skin).mesh(),
  ];
  const eyes = SIDES.map((s) => {
    const eye = new THREE.Group();
    eye.position.x = 0.3 * s;
    eye.rotation.y = 0.24 * s;
    specs.add(eye);
    /* half a ball that rolls down over it, flattened like the lens is */
    const flat = new THREE.Group();
    flat.scale.z = 0.36;
    eye.add(flat);
    part(lens.clone(), eye);
    const [pupil, lid] = [part(dark.clone(), eye), part(cover.clone(), flat)];
    lid.rotation.x = -0.52;
    frame
      .add(new THREE.TorusGeometry(0.278, 0.046, q(10), q(36)), ink, put([0.3 * s, 0, 0.015], [0, 0.24 * s, 0]))
      .add(sweep([[0.565 * s, 0.03, -0.06], [0.7 * s, 0.035, -0.26], [0.74 * s, 0.02, -0.52]], () => 0.032, q(10), q(8)), ink);
    return { pupil, lid };
  });
  part(frame.mesh(), specs);

  const brow = new Pile().add(sweep([[-0.13, -0.012, 0], [0, 0.03, 0.025], [0.13, -0.012, 0]], pill(0.042), q(14), q(10)), hair).mesh();
  const brows = SIDES.map((s) => {
    const m = part(brow.clone());
    m.position.set(0.3 * s, 0.4, 0.6);
    return m;
  });
  const smile = part(new Pile().add(sweep([[-0.15, -0.33, 0.615], [-0.02, -0.395, 0.622], [0.17, -0.31, 0.61]], pill(0.026), q(20), q(8)), ink).mesh());
  const gape = part(
    new Pile()
      .add(ball(0.15, 26), ink, put([0, 0, 0], [-0.1, 0, 0], [1, 0.95, 0.5]))
      .add(ball(0.09, 18), blush, put([0, -0.07, 0.045], [0, 0, 0], [1, 0.6, 0.4]))
      .mesh(),
  );
  gape.position.set(0.01, -0.36, 0.565);

  /* ── the wave: two caps, four locks, and something in front of his ears ── */
  const wave = new Pile()
    .add(new THREE.SphereGeometry(0.755, q(32), q(12), 0, PI * 2, 0, PI * 0.5), hair, put([0, 0.05, -0.07], [-0.5, 0, 0], [1.05, 0.98, 1]))
    .add(ball(0.6, 20), hair, put([0, 0, -0.26], [0, 0, 0], [1.14, 1.05, 0.92]));
  const locks: [Point[], number][] = [
    [[[-0.52, 0.3, 0.4], [-0.56, 0.76, 0.54], [-0.1, 0.98, 0.52], [0.5, 0.86, 0.48]], 0.27],
    [[[-0.12, 0.4, 0.52], [0, 0.84, 0.62], [0.42, 0.9, 0.58], [0.82, 0.62, 0.46]], 0.25],
    [[[-0.5, 0.34, 0.02], [-0.5, 0.9, 0.08], [0.04, 1.12, 0.1], [0.66, 0.92, 0.1]], 0.32],
    [[[-0.44, 0.4, -0.34], [-0.36, 0.86, -0.3], [0.14, 0.98, -0.28], [0.62, 0.74, -0.24]], 0.32],
  ];
  for (const [line, k] of locks) wave.add(sweep(line, lock(k), q(24), q(14)), hair);
  for (const s of SIDES) wave.add(sweep([[0.68 * s, 0.3, 0.12], [0.73 * s, 0.12, 0.14], [0.71 * s, -0.04, 0.15]], (u) => 0.1 * (1 - u * 0.75), q(8), q(8)), hair);
  const root = 0.62;
  const mop = wave.under(put([0, -root, 0])).mesh();
  mop.position.y = root;
  group.add(mop);

  return { group, specs, eyes, brows, smile, gape, hair: mop };
}
