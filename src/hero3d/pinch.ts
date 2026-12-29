import * as THREE from "three";
import { TOKENS as T, geometry, ink, inked, mix, solid, vinyl } from "./kit";
import type { Forms } from "./shapes";

/* Pinch, from his own drawing. Coordinates are the ones in
   src/components/comic/Pinch.tsx, with y turned over; he is moved so that the
   middle of him is at 0, 0 at the end. */

type Spot = [x: number, y: number, z?: number];
const tube = (spots: Spot[], thick: number) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spots.map(([x, y, z = 0]) => new THREE.Vector3(x, -y, z))), 20, thick, 10);
const ball = (across = 24, down = 16) => new THREE.SphereGeometry(1, across, down);

const LEGS: Spot[][] = [
  [[112, 268], [74, 296], [62, 344]],
  [[146, 290], [120, 322], [112, 362]],
  [[180, 300], [168, 332], [164, 370]],
];

export function makePinch(forms: Forms) {
  const body = new THREE.Group();
  const line = ink(4);
  const blue = vinyl(T.blue, T.blueDeep, { gloss: 1, bounce: mix(T.blueDeep, T.sea, 0.45) });
  const red = vinyl(T.red, mix(T.red, T.ink, 0.28), { gloss: 0.9 });
  const white = vinyl(T.paper, mix(T.paper, T.inkSoft, 0.3));
  const leg = vinyl(T.blueDeep, T.blueDeep);
  const black = solid(T.ink);
  const blush = solid(T.red, T.paper);
  const form = (name: string) => geometry(forms[name][0]);

  const shell = inked(form("shell"), blue, line);
  body.add(shell);
  shell.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  /** how far forward the shell is at a point on him */
  const onShell = (x: number, y: number) => {
    ray.set(new THREE.Vector3(x, -y, 400), new THREE.Vector3(0, 0, -1));
    return ray.intersectObject(shell.children[1])[0]?.point.z ?? 0;
  };

  const parts = { pincer: form("pincer"), finger: form("finger"), tip: form("tip"), arm: tube([[0, 0], [18, -6], [34, -24], [40, -46]], 13) };
  const claws = [1, -1].map((side) => {
    const arm = new THREE.Group();
    arm.position.set(side > 0 ? 338 : 62, -172, 18);
    arm.scale.x = side;
    const claw = new THREE.Group();
    claw.position.set(42, 56, 0);
    claw.scale.setScalar(1.12);
    const finger = inked(parts.finger, red, line);
    const tip = inked(parts.tip, red, line);
    tip.position.z = 2.5;
    tip.scale.z = 1.25;
    claw.add(finger, inked(parts.pincer, blue, line), tip);
    arm.add(inked(parts.arm, blue, line), claw);
    body.add(arm);
    return { arm, claw, finger };
  });

  const eyes = [153, 247].map((x) => {
    const left = x < 200;
    body.add(inked(tube([[left ? 164 : 236, 140, 10], [left ? 158 : 242, 110, 22], [left ? 154 : 246, 80, 30]], 11), blue, line));
    const eye = new THREE.Group();
    eye.position.set(x, -58, 34);
    const pupil = new THREE.Group();
    /* a flattened ball resting on the eye, turned to face out from it */
    const spot = (lift: number, size: number, px: number, py: number, fill: THREE.Material, order: number) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(size, 28, 18), fill);
      m.position.set(px, py, Math.sqrt(Math.max(0, lift * lift - px * px - py * py)));
      m.scale.z = 0.22;
      m.lookAt(m.position.clone().multiplyScalar(2));
      m.renderOrder = order;
      return m;
    };
    const k = left ? 2 : -2;
    pupil.add(spot(43.5, 22, k, -2, black, 1), spot(48.5, 8, k + 8, 7, white, 2), spot(47.5, 3.8, k - 8, -12, white, 2));
    eye.add(inked(new THREE.SphereGeometry(45, 40, 28), white, line), pupil);
    body.add(eye);
    return { eye, pupil };
  });

  for (const x of [112, 288]) {
    const cheek = new THREE.Mesh(ball(), blush);
    cheek.scale.set(22, 13, 7);
    cheek.position.set(x, -218, onShell(x, 218) + 1);
    cheek.rotation.y = (x < 200 ? -1 : 1) * 0.5;
    body.add(cheek);
  }

  const smile = new THREE.Group();
  const curve = ([[164, 204, 2], [182, 220, 3], [200, 224, 3], [218, 220, 3], [236, 204, 2]] as [number, number, number][]).map(([x, y, up]): Spot => [x, y, onShell(x, y) + up]);
  const tooth = inked(new THREE.BoxGeometry(20, 16, 8), white, ink(2.8));
  tooth.position.set(200, -231, onShell(200, 231) + 1);
  smile.add(new THREE.Mesh(tube(curve, 4.6), black), tooth);

  const gape = new THREE.Group();
  const mouth = new THREE.Mesh(ball(28, 18), black);
  mouth.scale.set(21, 25, 8);
  mouth.position.set(200, -226, onShell(200, 226));
  const tongue = new THREE.Mesh(ball(), blush);
  tongue.scale.set(12, 9, 6);
  tongue.position.set(200, -238, onShell(200, 238) + 5);
  gape.add(mouth, tongue);
  body.add(smile, gape);

  for (const side of [1, -1]) for (const l of LEGS) body.add(inked(tube(l.map(([x, y]): Spot => [side > 0 ? x : 400 - x, y]), 8), leg, line));

  for (const c of body.children) {
    c.position.x -= 200;
    c.position.y += 210;
  }
  return { group: new THREE.Group().add(body), claws, eyes, smile, gape };
}
export type Pinch3D = ReturnType<typeof makePinch>;
