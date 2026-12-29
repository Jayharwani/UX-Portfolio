import * as THREE from "three";
import { Pile, TOKENS as T, type Solid } from "./kit";
import { hoses } from "./limb";
import { clay } from "./paint";
import type { Fine } from "./props";

/* --------------------------------------------------------------------------
   THREE LITTLE THINGS A CARTOON WOULD DRAW.

   A streak of paper behind the pencil while it is in the air, short lines of
   ink where it is caught, and a glint on his glasses once they are straight.
   -------------------------------------------------------------------------- */

const RAYS = 7;
const BURST = 0.26;

/** four points, and flat. Drawn by hand: a shape of three's is 5 kB of download */
function star(): Solid {
  const [position, normal, index] = [[0, 0, 0], [0, 0, 1], []] as number[][];
  for (let i = 0; i < 8; i++) {
    const [r, a] = [i % 2 ? 0.05 : 0.24, (i / 4) * Math.PI];
    position.push(Math.cos(a) * r, Math.sin(a) * r, 0);
    normal.push(0, 0, 1);
    index.push(0, i + 1, ((i + 1) % 8) + 1);
  }
  return { position, normal, index };
}

export function makeSparks(q: Fine) {
  const paper = clay(T.paper, { rough: 1, glow: 0.35 });
  const { mesh: tail, all: [trail] } = hoses([paper], q(28), 8);
  const ray = new Pile().add(new THREE.CapsuleGeometry(0.036, 0.2, 4, 10), clay(T.ink, { rough: 1 })).mesh();
  const rays = Array.from({ length: RAYS }, (_, i) => (i ? ray.clone() : ray));
  const group = new THREE.Group().add(tail, ...rays);

  const glint = new Pile().add(star(), paper).mesh();
  glint.position.set(0.5, 0.26, 0.86);
  for (const m of [tail, ...rays, glint]) m.castShadow = m.receiveShadow = false;

  return {
    group,
    glint,
    /** from where the pencil was to where it is, thin at the old end */
    streak(at: (u: number, out: THREE.Vector3) => void, thick: number) {
      tail.visible = thick > 0;
      if (tail.visible) trail.through(at, (u) => 0.006 + thick * u);
    },
    /** this long after a catch, here */
    burst(since: number, at: THREE.Vector3) {
      const u = since / BURST;
      const far = 0.42 + 0.42 * (1 - (1 - Math.min(1, u)) ** 3);
      rays.forEach((m, i) => {
        m.visible = u > 0 && u < 1;
        const a = (i / RAYS) * Math.PI * 2 + 0.3;
        m.position.set(at.x + Math.cos(a) * far, at.y + Math.sin(a) * far, at.z + 0.1);
        m.rotation.z = a - Math.PI / 2;
        m.scale.setScalar(Math.max(0.001, 1 - u * u));
      });
    },
    /** 0 to 1, once */
    shine(u: number) {
      glint.visible = u > 0 && u < 1;
      glint.scale.setScalar(Math.max(0.001, Math.sin(Math.PI * u) * 1.25));
      glint.rotation.z = u * 1.6;
    },
  };
}
