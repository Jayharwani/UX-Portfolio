import * as THREE from "three";
import { POP, POP_GLSL, TOKENS as T, color, mix } from "./kit";

/* The sea is sliced open at the front, like a diorama. The surface runs back to
   the horizon; the cut face runs off the bottom of the screen, carries the
   tagline, and is what the camera sinks through on scroll. */

export const FRONT = 3;
export const BACK = -45;

/* ONE wave function, written once and used on both sides: the boat floats on
   the JavaScript one and the water is drawn with the GLSL one. */
const WAVES = [
  { high: 0.1, across: 0.5, speed: 0.8, deep: 0.3 },
  { high: 0.05, across: 1.05, speed: -1.1, deep: 0.7 },
];
export const waveAt = (x: number, z: number, t: number) => WAVES.reduce((s, w) => s + w.high * Math.sin(x * w.across + z * w.deep + t * w.speed), 0);
const f = (n: number) => n.toFixed(3);
const WAVE_GLSL = `uniform float time, amp; float waveAt(vec2 p) { return amp * (${WAVES.map(
  (w) => `${f(w.high)} * sin(p.x * ${f(w.across)} + p.y * ${f(w.deep)} + time * ${f(w.speed)})`,
).join(" + ")}); }`;

export function makeSea(scene: THREE.Scene, light: boolean) {
  /* boat: where it is in x and z, and in y how much of a wake it gets */
  const uniforms = { time: { value: 0 }, amp: { value: 0 }, boat: { value: new THREE.Vector3(0, 0, 1.6) } };

  const top = new THREE.PlaneGeometry(130, FRONT - BACK, light ? 100 : 200, light ? 45 : 90);
  top.rotateX(-Math.PI / 2).translate(0, 0, (FRONT + BACK) / 2);
  const surface = new THREE.Mesh(
    top,
    new THREE.ShaderMaterial({
      uniforms: {
        ...POP,
        ...uniforms,
        a: { value: color(T.sea) },
        hi: { value: mix(T.sea, T.glass, 0.45) },
        lo: { value: mix(T.sea, T.seaDeep, 0.4) },
        glint: { value: color(T.sunPale) },
      },
      vertexShader: `${WAVE_GLSL} varying vec3 v; void main() { v = position; v.y += waveAt(v.xz) * smoothstep(-45., -4., v.z); gl_Position = projectionMatrix * viewMatrix * vec4(v, 1.); }`,
      fragmentShader: `${POP_GLSL} ${WAVE_GLSL} uniform vec3 a, hi, lo, glint, boat; varying vec3 v;
      float over(float x, float e) { float w = fwidth(x) + 1e-4; return smoothstep(e - w, e + w, x); }
      void main() {
        vec3 c = mix(a, hi, .5 * smoothstep(-10., -45., v.z));                              // calmer and lighter toward the horizon
        float n = sin(v.x * .5 + sin(v.z * .9 + time * .4) * 1.5) * sin(v.z * 1.5 - time * .45 + sin(v.x * .3) * 1.2);
        float near = smoothstep(-26., -4., v.z);
        c = mix(c, hi, over(n, .8) * near); c = mix(c, lo, over(-n, .86) * near * .7);
        float g = sin(v.z * 2.6 - time * .8 + sin(v.x * .8 + time * .5)); float m = 1. - smoothstep(1.5, 5.5 - v.z * .05, abs(v.x));
        c = mix(c, glint, over(g * m, .55) * smoothstep(2., -4., v.z));                     // the sun's path
        vec2 d = (v.xz - boat.xz) * vec2(.8, 1.25); float r = length(d);
        c = mix(c, lo, boat.y * smoothstep(2.6, 1.2, r) * .9); c = mix(c, PAPER, boat.y * (1. - over(abs(r - 1.95 - .1 * sin(time * 1.3)), .045)));
        float e = fwidth(v.z); vec3 line = mix(INK, PAPER, max(step(-44., v.z), smoothstep(e * 2., e * 3., v.z + 45.)));
        gl_FragColor = vec4(popMix(c, line), 1.);
      }`,
    }),
  );

  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(70, 1, 220, 1),
    new THREE.ShaderMaterial({
      uniforms: { ...POP, ...uniforms, a: { value: color(T.sea) }, d: { value: color(T.seaDeep) }, m: { value: mix(T.seaDeep, T.sea, 0.22) } },
      vertexShader: `${WAVE_GLSL} varying float y, x; void main() { x = position.x; y = uv.y > .5 ? 0. : 34.; gl_Position = projectionMatrix * viewMatrix * vec4(x, waveAt(vec2(x, ${FRONT.toFixed(1)})) - y + .02, ${FRONT.toFixed(1)}, 1.); }`,
      fragmentShader: `${POP_GLSL} uniform vec3 a, d, m; uniform float time; varying float y, x; void main() {
        float w = fwidth(y), e1 = .34 + .06 * sin(x * .8 + time * .7), e2 = 1.2 + .12 * sin(x * .5 - time * .4);
        vec3 c = mix(a, m, smoothstep(e1 - w, e1 + w, y)); c = mix(c, d, smoothstep(e2 - w, e2 + w, y));
        float k = smoothstep(w * 4.5, w * 5.5, y); gl_FragColor = vec4(popMix(mix(INK, c, k), mix(INK, PAPER, k)), 1.); }`,
    }),
  );
  face.frustumCulled = false;
  scene.add(surface, face);
  return uniforms;
}
