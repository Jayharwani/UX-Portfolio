import * as THREE from "three";
import { outlines } from "./outline";
import type { Form } from "./puff";

/* --------------------------------------------------------------------------
   WHAT EVERYTHING IS MADE OF.

   Soft vinyl with an ink line round it. There are no lights, shadows or
   textures: the shading is two tokens and a highlight, worked out here, so a
   colour on screen is a colour in comic.css and nothing in between.
   -------------------------------------------------------------------------- */

/** The .cx tokens from comic.css. scripts/check-tokens.mjs fails if the two
 *  ever disagree. Nothing else is allowed on screen but mixes of these. */
export const TOKENS = {
  ink: "#141833",
  inkSoft: "#565e9c",
  paper: "#fffdf7",
  sun: "#ffc93c",
  sunPale: "#ffe08a",
  blue: "#3e74ff",
  blueDeep: "#2452d6",
  red: "#ff5d3d",
  coral: "#ff9478",
  glass: "#c4f0ff",
  sea: "#2fbccb",
  seaDeep: "#0f6f8a",
};
export type Paint = string | THREE.Color;
/* kept in display space from here to the screen, which is what makes a token
   come out as its own hex and not a washed-out neighbour of it */
export const color = (c: Paint) => (c instanceof THREE.Color ? c : new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace));
export const mix = (a: Paint, b: Paint, t: number) => color(a).clone().lerp(color(b), t);
const vec3 = (c: Paint) => {
  const { r, g, b } = color(c);
  return `vec3(${[r, g, b].map((v) => v.toFixed(5)).join(", ")})`;
};

/** THE POP. One circle, shared by every material. Outside it a surface draws
 *  as paper and ink; inside it, as itself. Units are device pixels. It is
 *  module state, so only one hero can be up at a time. */
export const POP = {
  popAt: { value: new THREE.Vector2() },
  popR: { value: 1e6 },
  wipe: { value: 1e6 },
  dpr: { value: 1 },
  res: { value: new THREE.Vector2(1, 1) },
};
/* board() is the dotted artboard. The page paints the same dots in CSS while
   it waits, so what the wipe has not reached has to match them exactly. */
export const POP_GLSL = `
  uniform vec2 popAt; uniform float popR, wipe, dpr;
  const vec3 PAPER = ${vec3(TOKENS.paper)}; const vec3 INK = ${vec3(TOKENS.ink)};
  vec3 board() { vec2 g = mod(gl_FragCoord.xy / dpr, 26.) - 13.; return mix(${vec3(mix(TOKENS.paper, TOKENS.inkSoft, 0.3))}, PAPER, smoothstep(.9, 1.7, length(g))); }
  vec3 popMix(vec3 full, vec3 line) {
    vec2 p = gl_FragCoord.xy; float d = distance(p, popAt);
    vec3 c = mix(board(), line, smoothstep(wipe + 60. * dpr, wipe, p.x + p.y * .35));  // the drawing arrives left to right
    c = mix(c, full, smoothstep(popR + 1., popR - 1., d));                              // inside the circle the world is real
    float e = popR - d, w = (8. + popR / dpr * .03) * dpr;                              // its edge: an ink line, then a band of paper
    c = mix(c, PAPER, step(0., e) * step(e, w)); return mix(c, INK, step(0., e) * step(e, 5. * dpr));
  }`;

const LIGHT = new THREE.Vector3(-0.5, 0.78, 0.62).normalize();

interface Vinyl {
  gloss?: number;
  /** what the sea throws back up at it */
  bounce?: Paint;
  /** one normal per face, for folded paper */
  faceted?: boolean;
  side?: THREE.Side;
}
export function vinyl(lit: Paint, shade: Paint, { gloss = 0, bounce = shade, faceted = false, side = THREE.FrontSide }: Vinyl = {}) {
  return new THREE.ShaderMaterial({
    side,
    uniforms: { ...POP, lit: { value: color(lit) }, shade: { value: color(shade) }, bounce: { value: color(bounce) }, gloss: { value: gloss }, L: { value: LIGHT } },
    vertexShader: `varying vec3 vN, vV, vP;
      void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vV = cameraPosition - w.xyz;
        vN = transpose(inverse(mat3(modelMatrix))) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${POP_GLSL} uniform vec3 lit, shade, bounce, L; uniform float gloss; varying vec3 vN, vV, vP;
      void main() {
        vec3 v = normalize(vV), n = ${faceted ? "normalize(cross(dFdx(vP), dFdy(vP)))" : "normalize(vN) * (gl_FrontFacing ? 1. : -1.)"};
        float d = dot(n, L); vec3 c = mix(shade, lit, smoothstep(-.55, .55, d));
        c = mix(c, bounce, .55 * smoothstep(.15, 1., -n.y));
        if (gloss > 0.) { float s = dot(n, normalize(L + v)); c = mix(c, PAPER, gloss * smoothstep(.955, .985, s)); c = mix(c, PAPER, gloss * .28 * pow(1. - max(dot(n, v), 0.), 3.)); }
        gl_FragColor = vec4(popMix(c, PAPER), 1.);
      }`,
  });
}

/** An ink line of a constant width in CSS pixels. The shell is pushed back in
 *  depth only, and thins out where the surface faces us; moving it back for
 *  real makes the line uneven, and not thinning it leaves black slits. */
export function ink(px: number) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { ...POP, px: { value: px } },
    vertexShader: `uniform float px; uniform vec2 res;
      void main() { vec4 m = modelViewMatrix * vec4(position, 1.), p = projectionMatrix * m;
        m.z -= length(modelMatrix[2].xyz) * 6.; vec4 b = projectionMatrix * m; p.z = b.z / b.w * p.w;
        vec3 n = normalize(normalMatrix * normal); float l = length(n.xy);
        vec2 d = l > 1e-4 ? n.xy / l * smoothstep(0., .45, l) : vec2(0.);
        p.xy += d * px * 2. / res * p.w; gl_Position = p; }`,
    fragmentShader: `${POP_GLSL} void main() { gl_FragColor = vec4(popMix(INK, INK), 1.); }`,
  });
}

/** one flat colour, and what it is while it is still a drawing */
export const solid = (c: Paint, drawn: Paint = c) =>
  new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...POP, c: { value: color(c) }, drawn: { value: color(drawn) } },
    vertexShader: "void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `${POP_GLSL} uniform vec3 c, drawn; void main() { gl_FragColor = vec4(popMix(c, drawn), 1.); }`,
  });

/** the thing, with its line behind it. The fill is always the second child. */
export function inked(geometry: THREE.BufferGeometry, fill: THREE.Material, line: THREE.Material) {
  return new THREE.Group().add(new THREE.Mesh(geometry, line), new THREE.Mesh(geometry, fill));
}

export function geometry({ position, normal, index }: Form) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(position, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  return g;
}

/** flat lettering, for the side of the boat */
export function flatGlyph(d: string) {
  const points = (loop: number[]) => Array.from({ length: loop.length / 2 }, (_, i) => new THREE.Vector2(loop[i * 2], -loop[i * 2 + 1]));
  return new THREE.ShapeGeometry(
    outlines(d, 8).map(({ outer, holes }) => {
      const shape = new THREE.Shape(points(outer));
      shape.holes.push(...holes.map((h) => new THREE.Path(points(h))));
      return shape;
    }),
  );
}
