import * as THREE from 'three';
import { T, vinyl, solid, inked, puff, flipY, shapesFrom, mix } from './kit.js';
// Every silhouette below is Pinch's own SVG path from the current site.
const SHELL =
  'M200 106C268 106 318 130 340 168C352 182 374 190 396 187C383 208 364 219 350 223C342 278 278 314 200 314C122 314 58 278 50 223C36 219 17 208 4 187C26 190 48 182 60 168C82 130 132 106 200 106Z';
const PINCER = 'M-34 8C-56-26-50-84-8-108C6-116 18-106 12-94C2-74 4-56 14-44C34-34 40-6 24 12C8 28-22 28-34 8Z';
const TIP = 'M-8-108C6-116 18-106 12-94C7-84 4-75 4-66C-8-66-24-74-32-84C-26-94-18-102-8-108Z';
const FINGER = 'M2-10C30-14 58-34 60-74C62-86 52-88 46-80C36-62 18-46-4-40Z';
const P = (d, o) => flipY(puff(shapesFrom(d)[0], o));
const tube = (pts, r) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], -p[1], p[2] || 0))), 20, r, 10);
export function pinch(px = 4) {
  const root = new THREE.Group(),
    blue = vinyl(T.blue, T.blueDeep, { gloss: 1, bounce: mix(T.blueDeep, T.sea, 0.45) }),
    red = vinyl(T.red, mix(T.red, T.ink, 0.28), { gloss: 0.9 }),
    white = vinyl(T.paper, mix(T.paper, T.inkSoft, 0.3)),
    inkM = solid(T.ink),
    blush = solid(T.red, T.paper);
  const shell = inked(P(SHELL, { step: 7, R: 104, H: 92, smooth: 12 }), blue, px);
  root.add(shell);
  const claws = [];
  for (const s of [1, -1]) {
    const arm = new THREE.Group();
    arm.position.set(s > 0 ? 338 : 62, -172, 18);
    arm.scale.x = s;
    root.add(arm);
    const a = inked(
      tube(
        [
          [0, 0],
          [18, -6],
          [34, -24],
          [40, -46],
        ],
        13,
      ),
      blue,
      px,
    );
    arm.add(a);
    const claw = new THREE.Group();
    claw.position.set(42, 56, 0);
    claw.scale.setScalar(1.12);
    arm.add(claw);
    const finger = inked(P(FINGER, { step: 5, R: 18, H: 17 }), red, px);
    finger.rotation.z = (-16 * Math.PI) / 180;
    claw.add(finger);
    claw.add(inked(P(PINCER, { step: 6, R: 34, H: 30 }), blue, px));
    const t = inked(P(TIP, { step: 4, R: 18, H: 19 }), red, px);
    t.position.z = 2.5;
    t.scale.z = 1.25;
    claw.add(t);
    claws.push({ arm, claw, finger });
  }
  const eyes = new THREE.Group();
  root.add(eyes);
  const pupils = [];
  for (const x of [153, 247]) {
    root.add(
      inked(
        tube(
          [
            [x < 200 ? 164 : 236, 140, 10],
            [x < 200 ? 158 : 242, 110, 22],
            [x < 200 ? 154 : 246, 80, 30],
          ],
          11,
        ),
        blue,
        px,
      ),
    );
    const e = new THREE.Group();
    e.position.set(x, -58, 34);
    eyes.add(e);
    e.add(inked(new THREE.SphereGeometry(45, 40, 28), white, px));
    const pu = new THREE.Group();
    e.add(pu);
    pupils.push(pu);
    const cap = (r, rr, x, y, m, lift) => {
      const g = new THREE.Mesh(new THREE.SphereGeometry(rr, 28, 18), m);
      const v = new THREE.Vector3(x, y, 0);
      v.z = Math.sqrt(Math.max(0, r * r - x * x - y * y));
      g.position.copy(v);
      g.scale.z = 0.22;
      g.lookAt(v.clone().multiplyScalar(2));
      g.renderOrder = lift;
      return g;
    };
    const k = x < 200 ? 2 : -2;
    pu.add(cap(43.5, 22, k, -2, inkM, 1), cap(48.5, 8, k + 8, 7, white, 2), cap(47.5, 3.8, k - 8, -12, white, 2));
  }
  const ray = new THREE.Raycaster(),
    body = shell.children[1];
  body.updateMatrixWorld(true);
  const onShell = (x, y) => {
    ray.set(new THREE.Vector3(x, -y, 400), new THREE.Vector3(0, 0, -1));
    const h = ray.intersectObject(body)[0];
    return h ? h.point.z : 0;
  };
  for (const x of [112, 288]) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), blush);
    b.scale.set(22, 13, 7);
    b.position.set(x, -218, onShell(x, 218) + 1);
    b.rotation.y = (x < 200 ? -1 : 1) * 0.5;
    root.add(b);
  }
  const smile = new THREE.Group(),
    gape = new THREE.Group();
  root.add(gape);
  gape.visible = false;
  {
    const o = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), inkM);
    o.scale.set(21, 25, 8);
    o.position.set(200, -226, onShell(200, 226));
    const tg = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), blush);
    tg.scale.set(12, 9, 6);
    tg.position.set(200, -238, onShell(200, 238) + 5);
    gape.add(o, tg);
  }
  root.add(smile);
  smile.add(
    new THREE.Mesh(
      tube(
        [
          [164, 204, onShell(164, 204) + 2],
          [182, 220, onShell(182, 220) + 3],
          [200, 224, onShell(200, 224) + 3],
          [218, 220, onShell(218, 220) + 3],
          [236, 204, onShell(236, 204) + 2],
        ],
        4.6,
      ),
      inkM,
    ),
  );
  const tooth = inked(new THREE.BoxGeometry(20, 16, 8), white, px * 0.7);
  tooth.position.set(200, -231, onShell(200, 231) + 1);
  smile.add(tooth);
  const legs = [
    [
      [112, 268],
      [74, 296],
      [62, 344],
    ],
    [
      [146, 290],
      [120, 322],
      [112, 362],
    ],
    [
      [180, 300],
      [168, 332],
      [164, 370],
    ],
  ];
  for (const s of [1, -1])
    for (const l of legs)
      root.add(
        inked(
          tube(
            l.map(([x, y]) => [s > 0 ? x : 400 - x, y, 0]),
            8,
          ),
          vinyl(T.blueDeep, T.blueDeep),
          px,
        ),
      );
  const kids = root.children;
  kids.forEach((c) => {
    c.position.x -= 200;
    c.position.y += 210;
  });
  const wrap = new THREE.Group();
  wrap.add(root);
  wrap.userData = { root, eyes, pupils, claws, smile, gape };
  return wrap;
}
