import * as THREE from "three";
import { TOKENS as T, solid } from "./kit";
import { GONE, reach, type Balloon } from "./headline";
import { clamp01, lerp, type Beat } from "./motion";

const POINTS = 22;

/** One ribbon per letter, from under it to the nearer claw, always facing the
 *  camera. A popped letter lets go of its string and it falls slack. */
export function makeStrings(scene: THREE.Scene, letters: Balloon[]) {
  const black = solid(T.ink);
  const end = new THREE.Vector3();
  const strings = letters.map(() => {
    const g = new THREE.BufferGeometry();
    const index: number[] = [];
    for (let i = 0; i < POINTS - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(POINTS * 6), 3));
    g.setIndex(index);
    const m = new THREE.Mesh(g, black);
    m.frustumCulled = false;
    scene.add(m);
    return m;
  });

  return (beat: Beat, left: THREE.Vector3, right: THREE.Vector3, half: number) =>
    letters.forEach((o, i) => {
      const grown = reach(o, beat);
      strings[i].visible = grown > 0;
      if (!grown) return;
      const { t } = beat;
      const since = t - o.popped;
      const slack = since < GONE;
      const knot = o.home.x >= 0 ? right : left;
      end.set(0, (-o.tall / 2 + 0.05) * o.size, -0.02).applyEuler(o.group.rotation).add(o.at3);
      if (slack) end.y -= 1.1 * clamp01(since / 0.5);
      const dx = end.x - knot.x;
      const dy = end.y - knot.y;
      const long = Math.hypot(dx, dy) || 1;
      const ox = (-dy / long) * half;
      const oy = (dx / long) * half;
      const spots = strings[i].geometry.attributes.position as THREE.BufferAttribute;
      for (let k = 0; k < POINTS; k++) {
        const s = (k / (POINTS - 1)) * grown;
        const x = lerp(knot.x, end.x, s) + (slack ? Math.sin(s * 9 - t * 9) * 0.12 * s : 0);
        const y = lerp(knot.y, end.y, s) - Math.sin(Math.PI * s) * (slack ? 0.5 : 0.06);
        const z = lerp(knot.z - 0.3, end.z - 0.25, s);
        spots.setXYZ(k * 2, x - ox, y - oy, z);
        spots.setXYZ(k * 2 + 1, x + ox, y + oy, z);
      }
      spots.needsUpdate = true;
    });
}
