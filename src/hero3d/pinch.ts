import * as THREE from "three";
import { Pile, TOKENS as T, put } from "./kit";
import { clay, gloss } from "./paint";
import type { Forms } from "./shapes";
import type { Fine } from "./props";

/* Pinch, from his own drawing. Coordinates are the ones in
   src/components/comic/Pinch.tsx, with y turned over; he is moved so that the
   middle of him is at 0, 0 at the end. */

type Spot = [x: number, y: number, z?: number];
const LEGS: Spot[][] = [
  [[112, 268], [74, 296], [62, 344]],
  [[146, 290], [120, 322], [112, 362]],
  [[180, 300], [168, 332], [164, 370]],
];

export function makePinch(forms: Forms, q: Fine) {
  const tube = (spots: Spot[], thick: number) =>
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spots.map(([x, y, z = 0]) => new THREE.Vector3(x, -y, z))), q(16), thick, q(8));
  const ball = (r: number, n = 24) => new THREE.SphereGeometry(r, q(n), q(n * 0.7));
  const [blue, red, white, black, blush] = [gloss(T.blue), gloss(T.red), gloss(T.paper), gloss(T.ink), clay(T.red)];
  const middle = put([-200, 210, 0]);
  const here = (x: number, y: number, z: number, turn?: [number, number, number], size?: number | [number, number, number]) => middle.clone().multiply(put([x, -y, z], turn, size));

  /** how far forward the shell is at a point on him */
  const shell = new THREE.Mesh(new Pile().add(forms.shell, blue).shape());
  const ray = new THREE.Raycaster();
  const onShell = (x: number, y: number) => {
    ray.set(new THREE.Vector3(x, -y, 400), new THREE.Vector3(0, 0, -1));
    return ray.intersectObject(shell)[0]?.point.z ?? 0;
  };

  const body = new Pile().add(forms.shell, blue, middle);
  for (const side of [1, -1])
    for (const l of LEGS) {
      const leg = l.map(([x, y]): Spot => [side > 0 ? x : 400 - x, y]);
      body.add(tube(leg, 8), blue, middle).add(ball(8, 12), blue, here(leg[2][0], leg[2][1], 0));
    }
  for (const s of [1, -1]) {
    const out = (x: number) => 200 - s * x;
    body.add(tube([[out(36), 140, 10], [out(42), 110, 22], [out(46), 80, 30]], 11), blue, middle);
    body.add(ball(1), blush, here(out(88), 218, onShell(out(88), 218) + 1, [0, -s * 0.5, 0], [22, 13, 7]));
  }

  const grin = ([[164, 204, 2], [182, 220, 3], [200, 224, 3], [218, 220, 3], [236, 204, 2]] as const).map(([x, y, up]): Required<Spot> => [x, y, onShell(x, y) + up]);
  const smile = new Pile()
    .add(tube(grin, 4.6), black, middle)
    .add(ball(4.6, 12), black, here(...grin[0]))
    .add(ball(4.6, 12), black, here(...grin[4]))
    .add(new THREE.BoxGeometry(20, 16, 8), white, here(200, 231, onShell(200, 231) + 1))
    .mesh();
  const gape = new Pile()
    .add(ball(1, 28), black, here(200, 226, onShell(200, 226), [0, 0, 0], [21, 25, 8]))
    .add(ball(1), blush, here(200, 238, onShell(200, 238) + 5, [0, 0, 0], [12, 9, 6]))
    .mesh();
  gape.visible = smile.castShadow = gape.castShadow = false;

  const upper = new Pile()
    .add(tube([[0, 0], [18, -6], [34, -24], [40, -46]], 13), blue)
    .add(forms.pincer, blue, put([42, 56, 0], [0, 0, 0], 1.12))
    .add(forms.tip, red, put([42, 56, 2.8], [0, 0, 0], [1.12, 1.12, 1.4]));
  const claws = [1, -1].map((side) => {
    /* his left one is his right one in a mirror */
    const flip = put([0, 0, 0], [0, 0, 0], [side, 1, 1]);
    const arm = new THREE.Group();
    arm.position.set(side * 138, 38, 18);
    const finger = new Pile().add(forms.finger, red, put([0, 0, 0], [0, 0, 0], 1.12)).under(flip).mesh();
    finger.position.set(side * 42, 56, 0);
    arm.add(upper.under(flip).mesh(), finger);
    return { arm, finger, side };
  });

  const eyes = [1, -1].map((s) => {
    const eye = new THREE.Group();
    eye.position.set(-s * 47, 152, 34);
    /* a flattened ball resting on the eye, turned to face out from it */
    const pupil = new Pile();
    const at = new THREE.Object3D();
    const spot = (lift: number, size: number, x: number, y: number, f: typeof black) => {
      at.position.set(x, y, Math.sqrt(Math.max(0, lift * lift - x * x - y * y)));
      at.lookAt(at.position.clone().multiplyScalar(2));
      at.scale.set(1, 1, 0.22);
      at.updateMatrix();
      pupil.add(ball(size, size > 20 ? 28 : 14), f, at.matrix.clone());
    };
    const k = s * 2;
    spot(43.5, 22, k, -2, black);
    spot(48.5, 8, k + 8, 7, white);
    spot(47.5, 3.8, k - 8, -12, white);
    const look = pupil.mesh();
    look.castShadow = false;
    eye.add(new Pile().add(ball(45, 40), white).mesh(), look);
    return { eye, look };
  });

  const group = new THREE.Group();
  group.add(body.mesh(), smile, gape, ...claws.map((c) => c.arm), ...eyes.map((e) => e.eye));
  /* he is all curves, and his own shadow on himself only ever looks like dirt */
  group.traverse((o) => (o.receiveShadow = false));
  shell.geometry.dispose();
  return { group, claws, eyes, smile, gape };
}
export type Pinch3D = ReturnType<typeof makePinch>;
