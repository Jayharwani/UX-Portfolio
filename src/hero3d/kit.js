import * as THREE from 'three';
import Delaunator from 'delaunator';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';

/** The site's existing .cx tokens. Nothing else is allowed on screen except mixes of these. */
export const T = {
  ink: '#141833',
  inkSoft: '#565e9c',
  paper: '#fffdf7',
  sun: '#ffc93c',
  sunPale: '#ffe08a',
  sunDeep: '#f3a92b',
  blue: '#3e74ff',
  blueDeep: '#2452d6',
  red: '#ff5d3d',
  coral: '#ff9478',
  glass: '#c4f0ff',
  sea: '#2fbccb',
  seaDeep: '#0f6f8a',
};
// Colors stay in display space from here to the screen, so tokens render as their exact hex.
export const col = (h) => (h.isColor ? h : new THREE.Color().setStyle(h, THREE.LinearSRGBColorSpace));
export const mix = (a, b, t) => col(a).clone().lerp(col(b), t);

/** One shared set of uniforms drives the flat-to-3D pop in every material. Units are device pixels. */
export const POP = {
  popC: { value: new THREE.Vector2() },
  popR: { value: 1e6 },
  wipe: { value: 1e6 },
  dpr: { value: 1 },
  res: { value: new THREE.Vector2(1, 1) },
};
export const POP_GLSL = `
  uniform vec2 popC; uniform float popR, wipe, dpr;
  const vec3 PAPER = vec3(1., .99216, .96863); const vec3 INK = vec3(.07843, .09412, .2);
  vec3 popMix(vec3 full, vec3 line) {
    vec2 p = gl_FragCoord.xy; float d = distance(p, popC);
    vec3 c = mix(PAPER, line, smoothstep(wipe + 60. * dpr, wipe, p.x + p.y * .35));   // the drawing arrives left to right
    c = mix(c, full, smoothstep(popR + 1., popR - 1., d));                             // inside the circle the world is real
    float e = popR - d, w = (8. + popR / dpr * .03) * dpr;                             // shock ring: ink line, then paper band
    c = mix(c, PAPER, step(0., e) * step(e, w)); return mix(c, INK, step(0., e) * step(e, 5. * dpr));
  }`;

const LIGHT = new THREE.Vector3(-0.5, 0.78, 0.62).normalize();

/** Soft vinyl: a smooth two-color ramp, a tinted bounce from the sea, one clean highlight. No lights needed. */
export function vinyl(
  lit,
  shade,
  { gloss = 0, bounce = null, flat = null, faceted = false, side = THREE.FrontSide, soft = 0.55 } = {},
) {
  return new THREE.ShaderMaterial({
    side,
    uniforms: {
      ...POP,
      lit: { value: col(lit) },
      shade: { value: col(shade) },
      bounce: { value: col(bounce || shade) },
      line: { value: col(flat || T.paper) },
      gloss: { value: gloss },
      soft: { value: soft },
      L: { value: LIGHT },
    },
    vertexShader: `varying vec3 vN, vV, vP;
      void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vV = cameraPosition - w.xyz;
        vN = transpose(inverse(mat3(modelMatrix))) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${POP_GLSL} uniform vec3 lit, shade, bounce, line, L; uniform float gloss, soft; varying vec3 vN, vV, vP;
      void main() {
        vec3 v = normalize(vV), n = ${faceted ? 'normalize(cross(dFdx(vP), dFdy(vP)))' : 'normalize(vN) * (gl_FrontFacing ? 1. : -1.)'};
        float d = dot(n, L); vec3 c = mix(shade, lit, smoothstep(-soft, soft, d));
        c = mix(c, bounce, .55 * smoothstep(.15, 1., -n.y));
        if (gloss > 0.) { float s = dot(n, normalize(L + v)); c = mix(c, PAPER, gloss * smoothstep(.955, .985, s)); c = mix(c, PAPER, gloss * .28 * pow(1. - max(dot(n, v), 0.), 3.)); }
        gl_FragColor = vec4(popMix(c, line), 1.);
      }`,
  });
}

/** Ink outline with a constant width in CSS pixels. */
export function ink(px = 4) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { ...POP, px: { value: px } },
    vertexShader: `uniform float px; uniform vec2 res;
      void main() { vec4 m = modelViewMatrix * vec4(position, 1.), p = projectionMatrix * m;
        m.z -= length(modelMatrix[2].xyz) * 6.; vec4 b = projectionMatrix * m; p.z = b.z / b.w * p.w;   // depth only: sit just behind the fill
        vec3 n = normalize(normalMatrix * normal); float l = length(n.xy);
        vec2 d = l > 1e-4 ? n.xy / l * smoothstep(0., .45, l) : vec2(0.);   // fade where the surface faces us, or triangles flip
        p.xy += d * px * 2. / res * p.w; gl_Position = p; }`,
    fragmentShader: `${POP_GLSL} void main() { gl_FragColor = vec4(popMix(INK, INK), 1.); }`,
  });
}
export const solid = (c, flat = c, side = THREE.DoubleSide) =>
  new THREE.ShaderMaterial({
    side,
    uniforms: { ...POP, c: { value: col(c) }, line: { value: col(flat) } },
    vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `${POP_GLSL} uniform vec3 c, line; void main() { gl_FragColor = vec4(popMix(c, line), 1.); }`,
  });
export function inked(geo, mat, px = 4) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(geo, ink(px)), new THREE.Mesh(geo, mat));
  return g;
}

const inside = (p, poly) => {
  let r = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i],
      b = poly[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) r = !r;
  }
  return r;
};
const segment = (p, a, b) => {
  const x = b.x - a.x,
    y = b.y - a.y,
    t = Math.max(0, Math.min(1, ((p.x - a.x) * x + (p.y - a.y) * y) / (x * x + y * y || 1)));
  return Math.hypot(p.x - a.x - t * x, p.y - a.y - t * y);
};
const resample = (pts, s) =>
  pts.flatMap((a, i) => {
    const b = pts[(i + 1) % pts.length],
      L = a.distanceTo(b);
    if (L < 1e-6) return [];
    const n = Math.max(1, Math.round(L / s));
    return Array.from({ length: n }, (_, k) => a.clone().lerp(b, k / n));
  });

/** Inflate a flat shape into a smooth closed balloon. step: mesh density. R: how far in the curve reaches. H: half depth. */
export function puff(shape, { step = 6, R = 40, H = 26, smooth = 12 } = {}) {
  const outer = resample(shape.getPoints(24), step),
    holes = shape.holes.map((h) => resample(h.getPoints(24), step)),
    loops = [outer, ...holes];
  const pts = loops.flat(),
    D = pts.map(() => 0),
    edge = pts.length,
    box = new THREE.Box2().setFromPoints(outer);
  const isIn = (p) => inside(p, outer) && !holes.some((h) => inside(p, h));
  const dist = (p) => {
    let m = 1e9;
    for (const l of loops) for (let i = 0; i < l.length; i++) m = Math.min(m, segment(p, l[i], l[(i + 1) % l.length]));
    return m;
  };
  for (let y = box.min.y, row = 0; y <= box.max.y; y += step * 0.866, row++)
    for (let x = box.min.x + ((row % 2) * step) / 2; x <= box.max.x; x += step) {
      const p = new THREE.Vector2(x, y);
      if (!isIn(p)) continue;
      const d = dist(p);
      if (d > step * 0.55) {
        pts.push(p);
        D.push(d);
      }
    }
  const tri = Delaunator.from(
      pts,
      (p) => p.x,
      (p) => p.y,
    ).triangles,
    N = pts.length,
    near = pts.map(() => new Set()),
    keep = [];
  for (let i = 0; i < tri.length; i += 3) {
    const [a, b, c] = [tri[i], tri[i + 1], tri[i + 2]];
    if (!isIn(new THREE.Vector2((pts[a].x + pts[b].x + pts[c].x) / 3, (pts[a].y + pts[b].y + pts[c].y) / 3))) continue;
    keep.push([a, b, c]);
    near[a].add(b).add(c);
    near[b].add(a).add(c);
    near[c].add(a).add(b);
  }
  let z = D.map((d, i) => {
    if (i < edge) return 0;
    const t = Math.min(1, d / R);
    return H * Math.sqrt(1 - (1 - t) ** 2);
  });
  for (let n = 0; n < smooth; n++)
    z = z.map((v, i) => {
      if (i < edge || !near[i].size) return v;
      let s = 0;
      near[i].forEach((j) => (s += z[j]));
      return v * 0.4 + (s / near[i].size) * 0.6;
    });
  const pos = pts.flatMap((p, i) => [p.x, p.y, z[i]]),
    back = pts.map((p, i) => {
      if (i < edge) return i;
      pos.push(p.x, p.y, -z[i]);
      return pos.length / 3 - 1;
    }),
    idx = [];
  for (const [a, b, c] of keep) {
    const A = (pts[b].x - pts[a].x) * (pts[c].y - pts[a].y) - (pts[c].x - pts[a].x) * (pts[b].y - pts[a].y);
    if (Math.abs(A) < 1e-6) continue;
    const [p, q, r] = A > 0 ? [a, b, c] : [a, c, b];
    idx.push(p, q, r, back[p], back[r], back[q]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Relax the normals so shading flows like vinyl instead of showing the mesh.
  const nr = g.attributes.normal,
    v = new THREE.Vector3(),
    a = new THREE.Vector3();
  for (let n = 0; n < 6; n++) {
    const src = nr.array.slice();
    for (let i = edge; i < N; i++) {
      v.set(0, 0, 0);
      near[i].forEach((j) => v.add(a.fromArray(src, j * 3).setZ(j < edge ? Math.abs(src[j * 3 + 2]) + 0.15 : src[j * 3 + 2])));
      v.normalize();
      nr.setXYZ(i, v.x, v.y, v.z);
      nr.setXYZ(back[i], v.x, v.y, -v.z);
    }
  }
  return g;
}
export const shapesFrom = (d) =>
  new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`).paths.flatMap((p) => p.toShapes());
/** SVG y points down. Mirror geometry, winding and normals without recomputing the relaxed normals. */
export const flipY = (g) => {
  g.scale(1, -1, 1);
  const i = g.index.array;
  for (let k = 0; k < i.length; k += 3) [i[k], i[k + 1]] = [i[k + 1], i[k]];
  return g;
};
