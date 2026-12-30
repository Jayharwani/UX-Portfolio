import * as THREE from "three";
import { Pile, TOKENS as T } from "../hero3d/kit";
import { clamp01 } from "../hero3d/motion";
import { clay, mix } from "../hero3d/paint";
import { ball, type Fine } from "../hero3d/props";
import { FIT, TOP, WIDE } from "./plan";

/* --------------------------------------------------------------------------
   PAPER, AND DUST.

   A hundred and thirty bits of paper are one mesh, and are moved by hand: that is
   a few thousand sums a frame for four seconds, and one thing to draw.
   -------------------------------------------------------------------------- */

const { sin, exp, min, max, PI } = Math;
const BITS = 130;
/** how long it is in the air */
const LASTS = 4.2;

export function makePaper(at: THREE.Vector3) {
  const colours = [T.sun, T.coral, T.green, T.sea, T.lilac, T.paper, T.red].map((c) => clay(c, { rough: 0.6, glow: 0.3 }));
  /* two sides to each, and thrown inwards from both ends of the roof */
  const [wide, high] = [0.12, 0.075];
  const corners = [[-wide, -high], [wide, -high], [wide, high], [-wide, high]];
  const both = [...corners, ...corners].flatMap(([x, y]) => [x, y, 0]);
  const facing = Array.from({ length: 8 }, (_, i) => [0, 0, i < 4 ? 1 : -1]).flat();
  const one = { position: both, normal: facing, index: [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6] };
  const pile = new Pile();
  for (let i = 0; i < BITS; i++) pile.add(one, colours[i % colours.length]);
  const mesh = pile.mesh();
  mesh.castShadow = mesh.frustumCulled = false;
  const [place, face] = [mesh.geometry.attributes.position, mesh.geometry.attributes.normal] as THREE.BufferAttribute[];
  for (const a of [place, face]) a.setUsage(THREE.DynamicDrawUsage);
  const bits = Array.from({ length: BITS }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    const [a, b, c] = [0.618034, 0.754878, 0.569841].map((k) => (i * k) % 1);
    return { x: at.x + side * (WIDE / 2 - 0.3), by: [-side * (0.8 + a * 5.6), 9.5 + b * 7.5, 0.5 + c * 4.2], turn: a * 9, spin: 3 + b * 7, late: c * 0.16 };
  });

  const bit = new THREE.Object3D();
  const v = new THREE.Vector3();
  return {
    mesh,
    step(fit: number) {
      const since = fit - FIT.stop;
      mesh.visible = since > 0 && since < LASTS;
      if (!mesh.visible) return;
      bits.forEach(({ x, by, turn, spin, late }, i) => {
        const u = max(0, since - late);
        /* thrown hard, stopped by the air, and then it drifts */
        const go = (1 - exp(-1.7 * u)) / 1.7;
        bit.position.set(x + by[0] * go + sin(u * spin * 0.6 + turn) * 0.28 * min(1, u), at.y + TOP + 0.4 + by[1] * go - 5.2 * (u - go), at.z + 0.4 + by[2] * go);
        bit.rotation.set(u * spin, turn + u * spin * 0.7, u * 2.1);
        bit.scale.setScalar(u ? min(1, (LASTS - since) * 2) : 0);
        bit.updateMatrix();
        for (let k = 0; k < 8; k++) {
          const [cx, cy] = corners[k % 4];
          v.set(cx, cy, 0).applyMatrix4(bit.matrix);
          place.setXYZ(i * 8 + k, v.x, v.y, v.z);
          v.set(0, 0, k < 4 ? 1 : -1).applyQuaternion(bit.quaternion);
          face.setXYZ(i * 8 + k, v.x, v.y, v.z);
        }
      });
      place.needsUpdate = face.needsUpdate = true;
    },
  };
}

const PUFFS = 10;
const GONE = 0.6;
/** a long low puff, as wide as his name, wherever he comes down */
export function makePuff(q: Fine) {
  const first = new Pile().add(ball(0.17, q, 14), clay(mix(T.paper, T.lilac, 0.25), { glow: 0.12 })).mesh();
  first.receiveShadow = false;
  const bits = Array.from({ length: PUFFS }, (_, i) => (i ? first.clone() : first));
  const group = new THREE.Group().add(...bits);
  let since = GONE;
  return {
    group,
    at(x: number, y: number, z: number) {
      since = 0;
      group.position.set(x, y, z);
    },
    step(dt: number) {
      since += dt;
      const a = clamp01(since / GONE);
      group.visible = a < 1;
      bits.forEach((m, i) => {
        const side = (i / (PUFFS - 1)) * 2 - 1;
        m.position.set(side * (4.6 + 1.6 * (1 - (1 - a) ** 3)), 0.14 + 0.5 * sin(PI * a) * (i % 2 ? 1 : 0.5), 0.3 + a * 0.6);
        m.scale.setScalar(max(0.001, (1 - a) * (i % 3 ? 1.1 : 1.7)));
      });
    },
  };
}
