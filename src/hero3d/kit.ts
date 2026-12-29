import * as THREE from "three";
import { LIGHT } from "./light";
import { TOKENS, linear, type Finish, type Paint } from "./paint";

/* --------------------------------------------------------------------------
   WHAT EVERYTHING IS MADE OF.

   One material. Colour, roughness, lacquer and glow travel with the vertices
   (see Finish in paint.ts), so a burger with five materials is one mesh, and
   the graphics card compiles one big shader before the first frame instead of
   a dozen. That is most of the difference between a hero that is up in a
   second and one that is up in five.
   -------------------------------------------------------------------------- */

export const color = (p: Paint) => new THREE.Color().setRGB(...linear(p));

type Where = [x: number, y: number, z: number];
const spin = new THREE.Euler();
/** a place, a turn and a size, as one matrix */
export function put(at: Where = [0, 0, 0], turn: Where = [0, 0, 0], size: number | Where = 1): THREE.Matrix4 {
  const s = typeof size === "number" ? [size, size, size] : size;
  return new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(spin.set(...turn)), new THREE.Vector3(...s));
}

/** the least a shape has to have to be put in a pile */
export interface Solid {
  position: ArrayLike<number>;
  normal: ArrayLike<number>;
  index: ArrayLike<number>;
}
/** three's own shapes, as numbers. `flat` gives every triangle its own face,
 *  for a thing with facets */
export function solid(g: THREE.BufferGeometry, flat = false): Solid {
  let from = g;
  if (flat) {
    from = g.index ? g.toNonIndexed() : g;
    from.computeVertexNormals();
  }
  const { position, normal } = from.attributes;
  return { position: position.array, normal: normal.array, index: from.index?.array ?? Uint32Array.from({ length: position.count }, (_, i) => i) };
}

/** Everything that moves as one piece, however many colours it is. */
export class Pile {
  private parts: { s: Solid; f: Finish; m: THREE.Matrix4 }[] = [];

  add(s: Solid | THREE.BufferGeometry, f: Finish, m = new THREE.Matrix4()): this {
    this.parts.push({ s: s instanceof THREE.BufferGeometry ? solid(s) : s, f, m });
    return this;
  }
  /** the same pile, moved, turned or in a mirror */
  under(m: THREE.Matrix4): Pile {
    const p = new Pile();
    p.parts = this.parts.map((o) => ({ ...o, m: m.clone().multiply(o.m) }));
    return p;
  }
  /** into one geometry */
  shape(): THREE.BufferGeometry {
    const points = this.parts.reduce((n, p) => n + p.s.position.length / 3, 0);
    const corners = this.parts.reduce((n, p) => n + p.s.index.length, 0);
    const [position, normal, paint] = [0, 0, 0].map(() => new Float32Array(points * 3));
    const finish = new Uint8Array(points * 4);
    const index = new Uint32Array(corners);
    /* a letter's worth of points goes through here before the first frame, so it
       is written out in numbers: an object for each of them takes three times as
       long */
    const turn = new THREE.Matrix3();
    let [at, into] = [0, 0];
    for (const { s, f, m } of this.parts) {
      const n = s.position.length / 3;
      const [e, t] = [m.elements, turn.getNormalMatrix(m).elements];
      const [red, green, blue] = f.paint;
      const [rough, metal, coat, glow] = [f.rough, f.metal, f.coat, f.glow].map((x) => Math.round(x * 255));
      for (let i = 0; i < n; i++) {
        const from = i * 3;
        const to = (at + i) * 3;
        const four = (at + i) * 4;
        const x = s.position[from];
        const y = s.position[from + 1];
        const z = s.position[from + 2];
        position[to] = e[0] * x + e[4] * y + e[8] * z + e[12];
        position[to + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
        position[to + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        const u = s.normal[from];
        const v = s.normal[from + 1];
        const w = s.normal[from + 2];
        const a = t[0] * u + t[3] * v + t[6] * w;
        const b = t[1] * u + t[4] * v + t[7] * w;
        const c = t[2] * u + t[5] * v + t[8] * w;
        const long = Math.sqrt(a * a + b * b + c * c) || 1;
        normal[to] = a / long;
        normal[to + 1] = b / long;
        normal[to + 2] = c / long;
        paint[to] = red;
        paint[to + 1] = green;
        paint[to + 2] = blue;
        finish[four] = rough;
        finish[four + 1] = metal;
        finish[four + 2] = coat;
        finish[four + 3] = glow;
      }
      /* a mirrored part is inside out until its triangles go round the other way */
      const back = m.determinant() < 0 ? 1 : 0;
      for (let i = 0; i < s.index.length; i += 3) {
        index[into + i] = at + s.index[i];
        index[into + i + 1] = at + s.index[i + 1 + back];
        index[into + i + 2] = at + s.index[i + 2 - back];
      }
      at += n;
      into += s.index.length;
    }
    return geometry({ position, normal, color: paint, finish, index });
  }
  mesh(material = TOY): THREE.Mesh {
    return stand(new THREE.Mesh(this.shape(), material));
  }
}
export function stand<T extends THREE.Mesh>(m: T): T {
  m.castShadow = m.receiveShadow = true;
  return m;
}
export function geometry(a: { position: Float32Array; normal: Float32Array; color: Float32Array; finish: Uint8Array; index: Uint32Array; uv?: Float32Array }): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(a.position, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(a.normal, 3));
  g.setAttribute("color", new THREE.BufferAttribute(a.color, 3));
  g.setAttribute("finish", new THREE.BufferAttribute(a.finish, 4, true));
  if (a.uv) g.setAttribute("uv", new THREE.BufferAttribute(a.uv, 2));
  g.setIndex(new THREE.BufferAttribute(a.index, 1));
  return g;
}

/* ── the material ── */
const swap = (from: string, pairs: [string, string][]) =>
  pairs.reduce((s, [a, b]) => {
    if (import.meta.env.DEV && !s.includes(a)) throw new Error(`three has moved: ${a}`);
    return s.replace(a, b);
  }, from);

/** Two small savings on top of the finish. A matte surface does not work out a
 *  lacquer it has not got, and a lamp that is off, or too far away to reach,
 *  costs nothing: neither needs a second shader. */
const LIT = swap(THREE.ShaderChunk.lights_physical_pars_fragment, [
  ["clearcoatSpecularDirect += ccIrradiance", "if ( material.clearcoat > 0.0 ) clearcoatSpecularDirect += ccIrradiance"],
]);
const LAMPS = swap(THREE.ShaderChunk.lights_fragment_begin, [["RE_Direct( directLight", "if ( directLight.visible ) RE_Direct( directLight"]]);

/** how much of the lacquer is on: a slow machine takes it off */
const COAT = { value: 1 };
export const setCoat = (on: boolean) => void (COAT.value = +on);

const BLANK = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
BLANK.colorSpace = THREE.SRGBColorSpace;
BLANK.needsUpdate = true;

export function toy(map: THREE.Texture = BLANK): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({ map, vertexColors: true, clearcoat: 1, clearcoatRoughness: 0.18, emissive: 0xffffff });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.lacquer = COAT;
    shader.vertexShader = swap(shader.vertexShader, [
      ["#include <common>", "#include <common>\nattribute vec4 finish; varying vec4 vFinish;"],
      ["#include <uv_vertex>", "#include <uv_vertex>\nvFinish = finish;"],
    ]);
    shader.fragmentShader = swap(shader.fragmentShader, [
      ["#include <common>", "#include <common>\nvarying vec4 vFinish; uniform float lacquer;"],
      ["#include <roughnessmap_fragment>", "float roughnessFactor = vFinish.x;"],
      ["#include <metalnessmap_fragment>", "float metalnessFactor = vFinish.y;"],
      ["#include <emissivemap_fragment>", "totalEmissiveRadiance *= diffuseColor.rgb * vFinish.w;"],
      /* a smoothed normal at the edge of a round thing can point away from you,
         and the light on it comes out black: a dirty line round every toy */
      ["#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nvec3 eye = normalize( vViewPosition ); normal = nonPerturbedNormal = normalize( normal + eye * max( 0.0, 0.06 - dot( normal, eye ) ) );"],
      ["#include <lights_physical_pars_fragment>", LIT],
      ["#include <lights_physical_fragment>", "#include <lights_physical_fragment>\nmaterial.clearcoat = vFinish.z * lacquer;"],
      ["#include <lights_fragment_begin>", LAMPS],
    ]);
  };
  m.customProgramCacheKey = () => "toy";
  return m;
}
export const TOY = toy();

/* ── the room they all reflect ── */
export function roomLight(): THREE.Texture {
  const { size, levels, floor, top, data } = LIGHT;
  const bytes = atob(data);
  const half = Uint16Array.from({ length: 256 }, (_, i) => THREE.DataUtils.toHalfFloat(2 ** (floor + ((top - floor) * i) / 255)));
  const one = THREE.DataUtils.toHalfFloat(1);
  const faces = Array.from({ length: 6 }, () => ({ width: size, height: size, mipmaps: [] as { width: number; height: number; data: Uint16Array }[] }));
  const pixels = (wide: number, at: (x: number, y: number) => number) => {
    const out = new Uint16Array(wide * wide * 4);
    for (let y = 0, o = 0; y < wide; y++) for (let x = 0; x < wide; x++, o += 4) out.fill(half[bytes.charCodeAt(at(x, y))], o, o + 3)[o + 3] = one;
    return { width: wide, height: wide, data: out };
  };
  let from = 0;
  for (let level = 1; level < levels; level++) {
    const wide = size >> level;
    for (const face of faces) {
      const start = from;
      /* the sharpest copy is not in the file: nothing here is smooth enough to
         look at it, so the next one down stands in for it */
      if (level === 1) face.mipmaps.push(pixels(size, (x, y) => start + (y >> 1) * wide + (x >> 1)));
      face.mipmaps.push(pixels(wide, (x, y) => start + y * wide + x));
      from += wide * wide;
    }
  }
  const t = new THREE.CompressedCubeTexture(faces as unknown as THREE.CompressedTexture[], THREE.RGBAFormat as unknown as THREE.CompressedPixelFormat, THREE.HalfFloatType);
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  /* already filtered by roughness, which is what this tells three */
  (t as THREE.Texture & { isPMREMTexture: boolean }).isPMREMTexture = true;
  return t;
}
export { TOKENS };
