import * as THREE from "three";
import type { Ball } from "./ball";
import { Pile, TOKENS as T } from "./kit";
import { clamp01, type Now } from "./motion";
import { clay } from "./paint";
import type { Fine } from "./props";

/** A puff of dust wherever something lands. */
const BITS = 9;
const LASTS = 0.5;

export function makeDust(q: Fine) {
  const first = new Pile().add(new THREE.SphereGeometry(0.2, q(18), q(14)), clay(T.paper, { glow: 0.12 })).mesh();
  first.receiveShadow = false;
  const bits = Array.from({ length: BITS }, (_, i) => (i ? first.clone() : first));
  const group = new THREE.Group().add(...bits);
  let since = LASTS;
  let last = "";

  function step({ dt }: Now, ball: Ball["is"]) {
    if (ball.landings !== last) {
      if (last && ball.landings && dt) {
        since = 0;
        group.scale.setScalar(1);
        group.position.set(ball.x, ball.y, ball.z);
      }
      last = ball.landings;
    }
    since += dt;
    const a = clamp01(since / LASTS);
    group.visible = a < 1;
    if (!group.visible) return;
    const far = 0.7 + 1.5 * (1 - (1 - a) ** 3);
    bits.forEach((m, i) => {
      const round = (i / BITS) * Math.PI * 2 + 0.3;
      m.position.set(Math.cos(round) * far, 0.16 + 0.35 * Math.sin(Math.PI * a) * (i % 2 ? 1 : 0.5), Math.sin(round) * far * 0.8);
      m.scale.setScalar((1 - a) * (i % 3 ? 1 : 1.5));
    });
  }
  return {
    group,
    step,
    /** and here is one */
    at(x: number, y: number, z: number, size: number) {
      since = 0;
      group.scale.setScalar(size);
      group.position.set(x, y, z);
    },
  };
}
