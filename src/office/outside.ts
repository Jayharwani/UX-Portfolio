import * as THREE from "three";
import { Pile, TOKENS as T, color } from "../hero3d/kit";
import { lerp, smooth, span } from "../hero3d/motion";
import { clay, mix, type Paint, linear } from "../hero3d/paint";
import { ball, type Fine } from "../hero3d/props";
import { front, sheets } from "../hero3d/stage";
import type { Moment } from "./night";

/* --------------------------------------------------------------------------
   THE STREET.

   Row houses with a few people still up, a big moon and small stars. The houses
   and the stars are flat, and lit by nothing: they are scenery.
   -------------------------------------------------------------------------- */

const { sin, sqrt, max } = Math;

/** flat shapes in one mesh, each in its own colour */
function flats(shapes: { points: number[][]; paint: Paint }[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(shapes.flatMap((s) => s.points.flat()), 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(shapes.flatMap((s) => s.points.flatMap(() => linear(s.paint))), 3));
  g.setIndex(shapes.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map((n) => n + i * 4)));
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  mesh.frustumCulled = false;
  return mesh;
}

/** Baltimore. The same houses every time, whatever `any` says about it */
function rowHouses() {
  const all: { points: number[][]; paint: Paint }[] = [];
  let seed = 16807 * 16807 * 7;
  const any = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const box = (wide: number, high: number, x: number, y: number, z: number, paint: Paint) => all.push({ paint, points: [[x - wide / 2, y - high / 2, z], [x + wide / 2, y - high / 2, z], [x + wide / 2, y + high / 2, z], [x - wide / 2, y + high / 2, z]] });
  const [lamp, dark, eaves] = [mix(T.sun, T.night, 0.12), mix(T.night, T.ink, 0.35), mix(T.night, T.inkSoft, 0.5)];
  for (let x = -34; x < 34; ) {
    const wide = 2.5 + any() * 0.7;
    const high = 3.5 + any() * 1.7;
    box(wide - 0.06, high, x + wide / 2, high / 2, 0, mix(T.night, T.inkSoft, 0.2 + any() * 0.12));
    box(wide + 0.1, 0.24, x + wide / 2, high, 0.02, eaves);
    for (let row = 0; row < 3; row++) for (let n = 0; n < 3; n++) box(0.36, 0.62, x + wide * (0.22 + n * 0.28), high - 0.85 - row * 1.2, 0.02, any() > 0.8 ? lamp : dark);
    x += wide;
  }
  return flats(all);
}

const STARS = 46;
/** small, and none of them behind the words */
function makeStars(tall: boolean) {
  const mesh = flats(Array.from({ length: STARS }, () => ({ paint: T.paper, points: [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]] })));
  const at = mesh.geometry.attributes.position as THREE.BufferAttribute;
  at.setUsage(THREE.DynamicDrawUsage);
  const stars = Array.from({ length: STARS }, (_, i) => ({
    x: (((i * 0.754878 + 0.3) % 1) - 0.5) * (tall ? 25 : 54),
    y: 5.6 + ((i * 0.56984) % 1) * 11,
    size: 0.04 + ((i * 0.37) % 1) * 0.075,
    on: true,
  }));
  return {
    mesh,
    /** `clear` says whether a place has nothing written over it */
    fit: (clear: (x: number, y: number, z: number) => boolean) => stars.forEach((s) => (s.on = clear(s.x, s.y, -14))),
    step(t: number) {
      stars.forEach(({ x, y, size, on }, i) => {
        const r = on ? size * (0.75 + 0.45 * sin(t * 1.3 + i * 2.4)) : 0;
        [[-r, 0], [0, -r * 1.5], [r, 0], [0, r * 1.5]].forEach(([dx, dy], k) => at.setXYZ(i * 4 + k, x + dx, y + dy, -14));
      });
      at.needsUpdate = true;
    },
  };
}

function makeMoon(q: Fine) {
  const p = new Pile().add(ball(3.1, q, 56), clay(T.sunPale, { rough: 0.8, glow: 0.42 }));
  const crater = clay(mix(T.sunPale, T.sunDeep, 0.5), { rough: 0.9, glow: 0.36 });
  const face = new THREE.Object3D();
  for (const [x, y, r] of [[-0.5, 0.35, 0.62], [0.35, -0.3, 0.42], [0.15, 0.62, 0.3], [-0.2, -0.45, 0.34], [0.62, 0.25, 0.26]]) {
    face.position.set(x, y, sqrt(max(0.05, 1 - x * x - y * y))).multiplyScalar(3);
    face.lookAt(face.position.clone().multiplyScalar(3));
    face.scale.set(1, 1, 0.42);
    face.updateMatrix();
    p.add(ball(r, q, 24), crater, face.matrix.clone());
  }
  const mesh = p.mesh();
  mesh.castShadow = mesh.receiveShadow = false;
  return mesh;
}

/** `edge` is how far forward the pavement goes, and `low` how far down it is from
 *  there: upright there is another one below it, and that is the one he is on */
export function makeOutside(tall: boolean, edge: number, low: number, moonAt: THREE.Vector3, q: Fine) {
  const kerb = front(false, low);
  kerb.uniforms.tint.value.copy(color(mix(T.night, T.ink, 0.6)));
  kerb.uniforms.dark.value.copy(color(T.ink));
  kerb.uniforms.top.value.copy(color(T.inkSoft));
  kerb.uniforms.lip.value = 0.6;
  const hair = edge + 0.03;
  const floor = sheets([0, edge, 0, -9], ...(tall ? ([[low, edge + 40, low, edge], [low, hair, 0, hair]] as [number, number, number, number][]) : []));
  const ground = new THREE.Mesh(floor, new THREE.ShadowMaterial({ color: color(T.ink), opacity: 0.5 }));
  ground.receiveShadow = true;
  const houses = rowHouses();
  houses.position.z = -9;
  const stars = makeStars(tall);
  const moon = makeMoon(q);
  return {
    group: new THREE.Group().add(new THREE.Mesh(sheets([low, edge, 0, edge]), kerb), ground, houses, stars.mesh, moon),
    fit: stars.fit,
    step({ t, age, look }: Moment) {
      moon.position.copy(moonAt).setY(lerp(moonAt.y - 9, moonAt.y, smooth(span(age, 0, 2.2))));
      moon.rotation.set(0.05 * look.y, 0.14 * look.x, 0);
      stars.step(t);
    },
  };
}
