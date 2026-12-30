import * as THREE from "three";
import { puck, roundBox, smoothed, turned } from "./forms";
import { Pile, TOKENS as T, put, solid, stand, toy, type Solid } from "./kit";
import { clay, gloss, mix } from "./paint";
import { takePhoto, type Photo } from "./photo";
import { ball, type Fine } from "./props";
import { BUY } from "./words";

/* --------------------------------------------------------------------------
   THE TOYS THAT FALL INTO THE CHAPTERS, one for each project.

   They are never on the stage. Each is built for as long as it takes to have
   its picture taken, so what is here is how it looks in the picture. None of it
   is in the download that the cover waits for: it is sent for once the intro is
   over and nothing is moving.
   -------------------------------------------------------------------------- */

const { PI } = Math;

/** a flat plate with round corners, facing you: the printing on the banknote */
function plate(w: number, h: number, d: number, r: number): Solid {
  const ring: number[][] = [];
  for (const [sx, sy, from] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]])
    for (let i = 0; i <= 6; i++) {
      const a = ((from + i / 6) * Math.PI) / 2;
      ring.push([sx * (w / 2 - r) + Math.cos(a) * r, sy * (h / 2 - r) + Math.sin(a) * r, Math.cos(a), Math.sin(a)]);
    }
  const n = ring.length;
  const position = [0, 0, d, ...ring.flatMap(([x, y]) => [x, y, d]), ...ring.flatMap(([x, y]) => [x, y, d]), ...ring.flatMap(([x, y]) => [x, y, 0])];
  const normal = [...Array.from({ length: n + 1 }, () => [0, 0, 1]).flat(), ...ring.flatMap(([, , x, y]) => [x, y, 0]), ...ring.flatMap(([, , x, y]) => [x, y, 0])];
  const index = ring.flatMap((_, i) => {
    const j = (i + 1) % n;
    const [a, b, c, e] = [1 + n + i, 1 + n + j, 1 + n * 2 + i, 1 + n * 2 + j];
    return [0, 1 + i, 1 + j, a, c, b, b, c, e];
  });
  return { position, normal, index };
}

/** a leaf of lettuce: a disc whose edge goes up and down, seen from both sides */
function leaf(around: number): Solid {
  const position: number[] = [];
  const index: number[] = [];
  const rings = [[0.3, 0], [0.62, 0.25], [0.79, 0.65], [0.89, 1]];
  for (let i = 0; i <= around; i++) {
    const a = (i / around) * Math.PI * 2;
    for (const [r, k] of rings) {
      const out = r + 0.03 * k * Math.sin(a * 5);
      position.push(Math.cos(a) * out, Math.sin(a * 11) * 0.075 * k * k - 0.05 * k, Math.sin(a) * out);
    }
  }
  const k = rings.length;
  for (let i = 0; i < around; i++)
    for (let j = 0; j < k - 1; j++) {
      const q = i * k + j;
      index.push(q, q + 1, q + k, q + 1, q + k + 1, q + k);
    }
  const normal = Array.from(smoothed(position, index).normal);
  /* the seam: both ends of the ring face the same way */
  for (let j = 0; j < k * 3; j++) normal[around * k * 3 + j] = normal[j] = (normal[j] + normal[around * k * 3 + j]) / 2;
  const points = position.length / 3;
  return {
    position: [...position, ...position],
    normal: [...normal, ...normal.map((x) => -x)],
    index: [...index, ...index.flatMap((_, i) => (i % 3 ? [] : [index[i] + points, index[i + 2] + points, index[i + 1] + points]))],
  };
}

/** Healthy Switch: a burger. */
function burger(q: Fine) {
  const bun = gloss(T.sun, { rough: 0.42, coat: 0.4, glow: 0.12 });
  const rim = Array.from({ length: 6 }, (_, i) => [0.68 + Math.sin((i / 12) * PI) * 0.1, 0.1 - Math.cos((i / 12) * PI) * 0.1]);
  const dome = [[0, 0], ...rim, ...Array.from({ length: 15 }, (_, i) => [Math.cos((i / 28) * PI) * 0.78, 0.1 + Math.sin((i / 28) * PI) * 0.46])];
  const lid = new Pile().add(turned(dome, q(72)), bun);
  const seed = solid(new THREE.SphereGeometry(0.036, 8, 6));
  const face = new THREE.Object3D();
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4;
    const r = 0.13 + 0.5 * Math.sqrt(i / 26);
    const y = 0.1 + 0.46 * Math.sqrt(1 - (r / 0.78) ** 2);
    face.position.set(Math.cos(a) * r, y + 0.005, Math.sin(a) * r);
    face.lookAt(face.position.x * 3, y * 3, face.position.z * 3);
    face.scale.set(0.8, 1.45, 0.6);
    face.updateMatrix();
    lid.add(seed, clay(T.paper), face.matrix.clone());
  }
  const filling = new Pile()
    .add(puck(0.74, 0.32, 0.13, q(72)), bun, put([0, 0.16, 0]))
    .add(puck(0.78, 0.24, 0.1, q(72)), clay(T.brown, { rough: 0.8, glow: 0.16 }), put([0, 0.43, 0]))
    .add(roundBox(1.22, 0.06, 1.22, 0.03), gloss(T.orange, { glow: 0.12 }), put([0, 0.585, 0], [0, 0.5, 0]))
    .add(leaf(q(168)), gloss(T.green, { rough: 0.5, glow: 0.1 }), put([0, 0.7, 0]));
  return [filling.mesh(), lid.under(put([0, 0.74, 0])).mesh()];
}

/** Friction: a sieve, full of complaints in five colours. */
function sieve(q: Fine) {
  const wire = clay(T.orange, { rough: 0.4 });
  const p = new Pile().add(new THREE.TorusGeometry(0.72, 0.065, q(16), q(60)), gloss(T.red), put([0, 0, 0], [PI / 2, 0, 0]));
  const rib = solid(new THREE.TorusGeometry(0.7, 0.018, q(8), q(32), PI));
  for (let i = 0; i < 7; i++) p.add(rib, wire, put([0, 0, 0], [0, (i / 7) * PI, PI]));
  for (const [y, r] of [[-0.24, 0.657], [-0.46, 0.527], [-0.62, 0.325]]) p.add(new THREE.TorusGeometry(r, 0.018, q(8), q(44)), wire, put([0, y, 0], [PI / 2, 0, 0]));
  p.add(new THREE.CapsuleGeometry(0.075, 0.75, 8, q(16)), gloss(T.red), put([1.15, 0.03, 0.15], [0, -0.15, PI / 2]));

  const tile = roundBox(0.27, 0.205, 0.205, 0.054, 2);
  const shades = [T.lilac, T.sun, T.paper, T.glass, T.sea].map((c) => gloss(c, { rough: 0.4 }));
  let seed = 5;
  const any = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 34; i++) {
    const a = any() * PI * 2;
    const r = 0.54 * Math.sqrt(any());
    p.add(tile, shades[i % 5], put([Math.cos(a) * r, -0.11 + (i / 34) * 0.76 * (1.1 - r), Math.sin(a) * r], [any() * 3, any() * 3, any() * 3]));
  }
  return [p.mesh()];
}

/** Headroom: the balance that lies, and its nose. */
function note(q: Fine) {
  const green = gloss(mix(T.green, T.paper, 0.72), { rough: 0.45, coat: 0.5 });
  const p = new Pile()
    .add(roundBox(1.9, 1.12, 0.2, 0.09, 4), green)
    .add(plate(1.66, 0.88, 0.014, 0.09), clay(mix(T.green, T.ink, 0.35)), put([0, 0, 0.098]))
    .add(plate(1.58, 0.8, 0.02, 0.06), green, put([0, 0, 0.1]))
    .add(new THREE.TorusGeometry(0.2, 0.03, 10, q(24), PI * 0.8), gloss(T.ink), put([0, -0.42, 0.12], [0, 0, PI * 0.1]))
    .add(new THREE.CapsuleGeometry(0.085, 0.6, q(10), q(20)), gloss(T.sun), put([0, -0.08, 0.12], [0.1, 0.55, 0]).multiply(put([0, 0, 0.3], [PI / 2, 0, 0])));
  /* the ends of his mouth */
  for (const a of [0.1, 0.9]) p.add(ball(0.03, q, 12), gloss(T.ink), put([Math.cos(a * PI) * 0.2, -0.42 + Math.sin(a * PI) * 0.2, 0.12]));
  for (const x of [-0.3, 0.3]) p.add(ball(0.22, q, 32), gloss(T.paper), put([x, 0.12, 0.12], [0, 0, 0], [1, 1, 0.55])).add(ball(0.1, q, 24), gloss(T.ink), put([x + 0.04, 0.11, 0.225], [0, 0, 0], [1, 1, 0.4]));
  return [p.under(put([0, 0, 0], [-0.06, -0.12, -0.05])).mesh()];
}

/** Bumper: the impulse-buy button, with the lettering painted on. */
function buyButton(q: Fine) {
  const ring = new Pile().add(puck(0.64, 0.2, 0.06, q(48)), gloss(T.ink), put([0, 0, 0], [PI / 2, 0, 0])).mesh();
  const wide = 0.52;
  const line = [[0, 0], [wide, 0], ...Array.from({ length: 13 }, (_, i) => [wide * Math.cos((i / 24) * PI) ** 0.6, 0.1 + 0.24 * Math.sin((i / 24) * PI)])];
  const shape = new Pile().add(turned(line, q(48)), gloss([1, 1, 1], { glow: 0.22 }), put([0, 0, 0.06], [PI / 2, 0, 0])).shape();
  const at = shape.attributes.position;
  shape.setAttribute("uv", new THREE.Float32BufferAttribute(Array.from({ length: at.count }, (_, i) => [at.getX(i) / wide / 2 + 0.5, at.getY(i) / wide / 2 + 0.5]).flat(), 2));

  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const c = canvas.getContext("2d")!;
  c.fillStyle = T.red;
  c.fillRect(0, 0, 512, 512);
  c.translate(256, 256);
  c.scale(330 / BUY.wide, 330 / BUY.wide);
  c.translate(-BUY.middle[0], -BUY.middle[1]);
  c.fillStyle = T.paper;
  c.fill(new Path2D(BUY.d));
  const print = new THREE.CanvasTexture(canvas);
  print.colorSpace = THREE.SRGBColorSpace;
  print.anisotropy = 8;
  return [ring, stand(new THREE.Mesh(shape, toy(print)))];
}

const TOYS = { healthy: burger, friction: sieve, headroom: note, bumper: buyButton };
export type ToyOf = keyof typeof TOYS;

/** Cut-outs of all of them, one after the other. Ask again and again: each is
 *  built one time, photographed the next and then thrown away, and either of
 *  those is most of a frame. */
export function openStudio(renderer: THREE.WebGLRenderer, scene: THREE.Scene, q: Fine) {
  const left = Object.keys(TOYS) as ToyOf[];
  let model: THREE.Group | null = null;
  return (): { key: ToyOf; photo: Photo } | null => {
    const [key] = left;
    if (!key) return null;
    if (!model) {
      model = new THREE.Group().add(...TOYS[key](q));
      model.position.y = 1.2;
      return null;
    }
    const made = model;
    model = null;
    left.shift();
    scene.add(made);
    /* the burger sets off nearest to you */
    const photo = takePhoto(renderer, scene, [made], key === "healthy" ? 900 : 640);
    scene.remove(made);
    made.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      if (key === "bumper") (o.material as THREE.MeshPhysicalMaterial).map?.dispose();
    });
    return { key, photo };
  };
}
export type Studio = ReturnType<typeof openStudio>;
