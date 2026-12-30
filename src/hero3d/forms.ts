import * as THREE from "three";
import type { Solid } from "./kit";

/* --------------------------------------------------------------------------
   THE FEW SHAPES THREE HAS NOT GOT. A toy has no sharp edges.
   -------------------------------------------------------------------------- */

const lathe = (line: number[][], around: number) => new THREE.LatheGeometry(line.map(([x, y]) => new THREE.Vector2(x, y)), around);
/** a dome or any other turned shape, from its outline */
export const turned = lathe;

/** a box with round edges: `n` steps to each corner */
export function roundBox(w: number, h: number, d: number, r: number, n = 3): Solid {
  const half = [w / 2, h / 2, d / 2];
  r = Math.min(r, ...half.map((x) => x * 0.995));
  const position: number[] = [];
  const normal: number[] = [];
  const index: number[] = [];
  const side = n * 2 + 2;
  /* along an edge: round one corner, straight across, round the other */
  const lean = Array.from({ length: side }, (_, i) => (i <= n ? [-1, Math.tan(((n - i) / n) * (Math.PI / 4))] : [1, Math.tan(((i - n - 1) / n) * (Math.PI / 4))]));
  for (let axis = 0; axis < 3; axis++)
    for (const way of [1, -1]) {
      const first = position.length / 3;
      const [a, b] = [(axis + 1) % 3, (axis + 2) % 3];
      for (const [sa, ta] of lean)
        for (const [sb, tb] of lean) {
          const out = [0, 0, 0];
          [out[axis], out[a], out[b]] = [way, sa * ta, sb * tb];
          const long = Math.hypot(...out);
          const at = [0, 0, 0];
          for (const [k, s] of [[axis, way], [a, sa], [b, sb]]) at[k] = s * (half[k] - r) + (out[k] / long) * r;
          position.push(...at);
          normal.push(...out.map((x) => x / long));
        }
      for (let i = 0; i < side - 1; i++)
        for (let j = 0; j < side - 1; j++) {
          const q = first + i * side + j;
          index.push(...(way > 0 ? [q, q + side, q + 1, q + 1, q + side, q + side + 1] : [q, q + 1, q + side, q + 1, q + side + 1, q + side]));
        }
    }
  return { position, normal, index };
}

/** a disc with a rolled edge, standing on its own middle: `n` steps to roll it */
export function puck(r: number, h: number, edge = 0.06, around = 48, n = 5): THREE.BufferGeometry {
  const line = [[0, -h / 2]];
  for (const [y, from] of [[-h / 2 + edge, 0], [h / 2 - edge, 1]])
    for (let i = 0; i <= n; i++) {
      const a = ((i / n) * Math.PI) / 2;
      line.push(from ? [r - edge + Math.cos(a) * edge, y + Math.sin(a) * edge] : [r - edge + Math.sin(a) * edge, y - Math.cos(a) * edge]);
    }
  return lathe([...line, [0, h / 2]], around);
}

/** a sheet of points, facing whichever way its triangles do */
export function smoothed(position: number[], index: number[]): Solid {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return { position, normal: g.attributes.normal.array as Float32Array, index };
}
