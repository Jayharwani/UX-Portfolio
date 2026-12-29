import * as THREE from "three";
import { Pile, type Solid } from "./kit";
import type { Finish } from "./paint";

/* --------------------------------------------------------------------------
   SOFT TUBES.

   A lock of hair, the arm of a pair of glasses and a smile are the same shape:
   a round thing pulled along a curve. An arm and a leg are too, except that
   they are pulled again every frame, which is why he has no elbows.
   -------------------------------------------------------------------------- */

export type Point = [x: number, y: number, z: number];
type Thick = (u: number) => number;

/** fat in the middle, round at the root and a point at the tip */
export const lock = (k: number): Thick => (u) => k * Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, u * 5)) ** 2)) * (1 - Math.max(0, (u - 0.35) / 0.65) ** 1.7 * 0.99);
/** the same all along, and round at both ends */
export const pill = (k: number): Thick => (u) => k * Math.sqrt(Math.max(0.0001, 1 - Math.max(0, Math.abs(u - 0.5) * 2 - 0.86) ** 2 / 0.0196));

const corners = (along: number, around: number) => {
  const index: number[] = [];
  for (let i = 0; i < along; i++)
    for (let j = 0; j < around; j++) {
      const a = i * (around + 1) + j;
      const b = a + around + 1;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  return index;
};

/** One that keeps its shape. Its normals lean with its thickness, so a lock of
 *  hair is as smooth as it can be with very little in it. */
export function sweep(points: Point[], thick: Thick, along: number, around: number): Solid {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  /* three measures it in 200 places, and most of these are an inch long */
  curve.arcLengthDivisions = along * 2;
  const { tangents, normals, binormals } = curve.computeFrenetFrames(along);
  const long = curve.getLength();
  const [position, normal] = [[], []] as number[][];
  const [out, at] = [new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i <= along; i++) {
    const u = i / along;
    curve.getPointAt(u, at);
    const k = thick(u);
    const [before, after] = [Math.max(0, u - 0.02), Math.min(1, u + 0.02)];
    const slope = (thick(after) - thick(before)) / ((after - before) * long);
    for (let j = 0; j <= around; j++) {
      const a = (j / around) * Math.PI * 2;
      out.set(0, 0, 0).addScaledVector(normals[i], Math.cos(a)).addScaledVector(binormals[i], Math.sin(a));
      position.push(at.x + out.x * k, at.y + out.y * k, at.z + out.z * k);
      out.addScaledVector(tangents[i], -slope).normalize();
      normal.push(out.x, out.y, out.z);
    }
  }
  return { position, normal, index: corners(along, around) };
}

/** Some that are pulled into new shapes every frame, one for each finish. They
 *  are one mesh between them, so four limbs are sent and drawn as one thing. */
export function hoses(finishes: Finish[], along: number, around: number) {
  const points = (along + 1) * (around + 1);
  const blank: Solid = { position: new Float32Array(points * 3), normal: new Float32Array(points * 3), index: corners(along, around) };
  const mesh = finishes.reduce((p, f) => p.add(blank, f), new Pile()).mesh();
  /* it is never where it was made */
  mesh.frustumCulled = false;
  const [place, face] = [mesh.geometry.attributes.position, mesh.geometry.attributes.normal] as THREE.BufferAttribute[];
  for (const a of [place, face]) a.setUsage(THREE.DynamicDrawUsage);
  const [p, next, last, n, b] = [0, 0, 0, 0, 0].map(() => new THREE.Vector3());

  /** `at` is where it goes, and `thick` how thick it is on the way there */
  const through = (first: number, at: (u: number, out: THREE.Vector3) => void, thick: Thick) => {
    n.set(0.31, 0.2, 0.93);
    for (let i = 0; i <= along; i++) {
      const u = i / along;
      at(u, p);
      at(Math.min(1, u + 0.01), next);
      at(Math.max(0, u - 0.01), last);
      next.sub(last).normalize();
      n.addScaledVector(next, -n.dot(next)).normalize();
      b.crossVectors(next, n);
      const k = thick(u);
      for (let j = 0; j <= around; j++) {
        const a = (j / around) * Math.PI * 2;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const [x, y, z] = [n.x * c + b.x * s, n.y * c + b.y * s, n.z * c + b.z * s];
        const o = first + i * (around + 1) + j;
        face.setXYZ(o, x, y, z);
        place.setXYZ(o, p.x + x * k, p.y + y * k, p.z + z * k);
      }
    }
    place.needsUpdate = face.needsUpdate = true;
  };
  const all = finishes.map((_, k) => ({
    through: (at: (u: number, out: THREE.Vector3) => void, thick: Thick) => through(k * points, at, thick),
    /** from here to there in one soft bend, thinner as it goes */
    bend: (from: THREE.Vector3, by: THREE.Vector3, to: THREE.Vector3, r0: number, r1: number) =>
      through(
        k * points,
        (u, out) => void out.set(0, 0, 0).addScaledVector(from, (1 - u) ** 2).addScaledVector(by, 2 * u * (1 - u)).addScaledVector(to, u * u),
        (u) => r0 + (r1 - r0) * u,
      ),
  }));
  return { mesh, all };
}
export type Hose = ReturnType<typeof hoses>["all"][number];
