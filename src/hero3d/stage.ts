import * as THREE from "three";
import { TOKENS as T, color } from "./kit";
import { LETTERS } from "./letters";
import { clamp01, lerp, near, smooth, span, type Now } from "./motion";
import { mix } from "./paint";

/* --------------------------------------------------------------------------
   THE STAGE, AND THE WALL UNDER IT.

   One colour is the sky, the floors and the wall, so the page is a single sheet
   of it and everything on the stage stands out. It fills with the colour of
   whatever letter is being looked at, goes dark at night, and on the way down
   turns from yellow to orange to coral.
   -------------------------------------------------------------------------- */

/** where the stage ends and the wall goes down */
export const edgeOf = (tall: boolean) => (tall ? 2.6 : 2.7);
const ACROSS = 60;
/** at night a letter's colour is only a hint, or white could not be read on it */
const AT_NIGHT = 0.12;

const FLOOR = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

export function glowing(stops: [number, number][], size = 128, middle = size / 2) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d")!;
  const g = c.createRadialGradient(size / 2, middle, 0, size / 2, size / 2, size / 2);
  for (const [at, a] of stops) g.addColorStop(at, `rgb(255 255 255 / ${a})`);
  c.fillStyle = g;
  c.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}
/** a picture lying on a floor */
export function patch(parent: THREE.Object3D, material: THREE.Material, [x, y, z]: [number, number, number], wide: number, deep: number, order = 1) {
  const m = new THREE.Mesh(FLOOR, material);
  m.position.set(x, y, z);
  m.scale.set(wide, 1, deep);
  m.renderOrder = order;
  parent.add(m);
  return m;
}

/** A soft pool of light on the back wall, or the daytime is one flat yellow.
 *  Any larger and the corners would stop being the page's own colour. */
function lightPool(tall: boolean) {
  const material = new THREE.MeshBasicMaterial({ map: glowing([[0, 1], [0.35, 0.72], [0.7, 0.2], [0.92, 0]], 256), transparent: true, depthWrite: false, toneMapped: false, dithering: true });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.position.set(tall ? 0.35 : 0.8, tall ? 6.4 : 3, -9);
  mesh.scale.set(tall ? 22 : 36, tall ? 28 : 19, 1);
  mesh.renderOrder = -1;
  return { mesh, material };
}

/** flat sheets, `ACROSS` either way, as one mesh. Each is two edges of itself, and
 *  is either a floor or a wall */
export function sheets(...edges: [y0: number, z0: number, y1: number, z1: number][]) {
  const g = new THREE.BufferGeometry();
  const at = edges.flatMap(([y0, z0, y1, z1]) => [-ACROSS, y0, z0, ACROSS, y0, z0, -ACROSS, y1, z1, ACROSS, y1, z1]);
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(edges.flatMap(([, z0, , z1]) => Array.from({ length: 4 }, () => (z0 === z1 ? [0, 0, 1] : [0, 1, 0])).flat()), 3));
  g.setIndex(edges.flatMap((_, i) => [0, 1, 2, 1, 3, 2].map((n) => n + i * 4)));
  return g;
}

/** The wall is not lit, on purpose. That is what keeps the floor and the sky one
 *  seamless colour, with an edge in it. It is a little darker close under the
 *  stage and close to the floor. */
export const front = (tall: boolean, foot: number) =>
  new THREE.ShaderMaterial({
    uniforms: { tint: { value: new THREE.Color() }, dark: { value: new THREE.Color() }, top: { value: new THREE.Color(1, 1, 1) }, lip: { value: 0.3 } },
    vertexShader: "varying float y; void main() { y = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `
      uniform vec3 tint, dark, top; uniform float lip; varying float y;
      void main() {
        float e = fwidth(y) * 0.75;
        float shade = 0.2 + 0.36 * exp(y * 0.55) + 0.16 * exp((${foot.toFixed(2)} - y) * 1.1);
        gl_FragColor = vec4(mix(mix(tint, dark, shade), mix(tint, top, lip), smoothstep(-e, e, y + ${tall ? "0.26" : "0.1"})), 1.0);
        #include <colorspace_fragment>
        gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
      }`,
  });

/** `foot` is how low the wall goes */
export function makeStage(scene: THREE.Scene, tall: boolean, foot: number) {
  const edge = edgeOf(tall);
  const sky = color(T.sun);
  scene.background = sky;
  const pool = lightPool(tall);
  scene.add(pool.mesh);

  const floor = new THREE.ShadowMaterial();
  /* and shadows fall on the wall as well, a hair in front of it. Any closer and on
     a phone, which looks from further off, the two of them show through each other */
  const hair = edge + 0.03;
  const ground = new THREE.Mesh(sheets([0, edge, 0, -50], [foot, edge + 60, foot, edge], [foot, hair, 0, hair]), floor);
  ground.receiveShadow = true;
  const wall = front(tall, foot);
  scene.add(ground, new THREE.Mesh(sheets([foot, edge, 0, edge]), wall));

  /* the soft dark under a thing, which is what stands it on the floor */
  const shade = new THREE.MeshBasicMaterial({ map: glowing([[0, 1], [0.55, 0.45], [1, 0]]), transparent: true, depthWrite: false });
  const under = (parent: THREE.Object3D, x: number, y: number, z: number, wide: number, deep: number) => patch(parent, shade, [x, y + 0.006, z], wide, deep);

  const [sun, orange, coral, violet, dark, ink, pale, white] = [T.sun, T.orange, T.coral, mix(T.lilac, T.night, 0.45), T.night, T.ink, T.sunPale, T.paper].map(color);
  const paints = { J: color(LETTERS.J.paint), A: color(LETTERS.A.paint), Y: color(LETTERS.Y.paint) };
  const [tint, own] = [paints.J.clone(), new THREE.Color()];
  /** how much of it is the letter's colour */
  let full = 0;

  const step = ({ dt, pick, night: asked, dive }: Now) => {
    const k = pick === "dot" || dive ? null : pick;
    full = near(full, +!!k, 6, dt);
    /* from one letter to the next it blends, and never by way of yellow */
    if (k) tint.lerp(paints[k], full < 0.12 ? 1 : 1 - Math.exp(-8 * dt));
    /* going down is going into daylight, whatever time it was */
    const night = asked * (1 - span(dive, 0.03, 0.22));
    const day = own.copy(sun).lerp(orange, smooth(span(dive, 0.08, 0.4))).lerp(coral, smooth(span(dive, 0.32, 0.7)));
    /* by way of coral and violet: navy mixed straight into yellow is brown */
    const stops = [day, coral, violet, dark];
    const i = Math.min(2, Math.floor(night * 3));
    sky.copy(stops[i]).lerp(stops[i + 1], night * 3 - i).lerp(tint, full * lerp(1, AT_NIGHT, night));

    const { uniforms } = wall;
    uniforms.tint.value.copy(sky);
    uniforms.dark.value.setRGB(sky.r * 0.86, sky.g * 0.7, sky.b * 0.62);
    uniforms.lip.value = lerp(0.34, 0.1, night);
    floor.color.copy(sky).lerp(ink, 0.5);
    floor.opacity = lerp(0.42, 0, night);
    shade.color.copy(sky).lerp(ink, lerp(0.45, 0.7, night));
    shade.opacity = lerp(0.5, 0.8, night);
    pool.material.color.copy(pale).lerp(own.copy(sky).lerp(white, 0.42), Math.max(full, span(dive, 0.05, 0.2)));
    pool.material.opacity = lerp(0.95, 0, clamp01(night * 1.6));
    return night;
  };
  return { step, under, edge };
}
export type Stage = ReturnType<typeof makeStage>;
