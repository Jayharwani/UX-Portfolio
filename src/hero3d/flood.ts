import * as THREE from "three";
import { TOKENS as T, color } from "./kit";
import { LETTERS, type Key } from "./letters";
import { clamp01, lerp, near, type Now } from "./motion";
import { mix } from "./paint";

/* --------------------------------------------------------------------------
   THE ROOM FILLS THE PAGE.

   Look at a letter and the sky, the pool of light on the back wall and the
   shadows on the floor all turn the colour of its project, which is also the
   colour of the page behind it. The shadows have to come too: a warm brown one
   on lilac or green looks like dirt.
   -------------------------------------------------------------------------- */

/** at night it is only a hint, or white text could not be read over it */
const AT_NIGHT = 0.2;

/** A soft pool of light on the back wall, or the daytime is one flat yellow.
 *  Any larger and the corners would stop being the page's own colour. */
function lightPool(tall: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const c = canvas.getContext("2d")!;
  const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [at, a] of [[0, 1], [0.35, 0.72], [0.7, 0.2], [0.92, 0]]) g.addColorStop(at, `rgb(255 255 255 / ${a})`);
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 256);
  const material = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false, toneMapped: false, dithering: true });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  /* the middle of what the camera sees that far back, not of the letters */
  mesh.position.set(tall ? 0.35 : 0.95, tall ? 5.6 : 2.4, -9);
  mesh.scale.set(tall ? 21 : 35, tall ? 26 : 18, 1);
  mesh.renderOrder = -1;
  return { mesh, material };
}

interface Painted {
  /** the sky, already set for the time of day */
  sky: THREE.Color;
  /** the sun's shadows, and the soft dark under things */
  floor: THREE.Color;
  shade: THREE.Color;
}

export function makeFlood(scene: THREE.Scene, tall: boolean, { sky, floor, shade }: Painted) {
  const pool = lightPool(tall);
  scene.add(pool.mesh);
  const paints = Object.fromEntries(Object.entries(LETTERS).map(([k, l]) => [k, color(l.paint)])) as Record<Key, THREE.Color>;
  const day = { floor: color(mix(T.sunDeep, T.ink, 0.45)), shade: color(mix(T.sunDeep, T.ink, 0.5)), pool: color(T.sunPale) };
  const [ink, white, dark] = [color(T.ink), color(T.paper), color(mix(T.night, T.ink, 0.9))];
  const [tint, own] = [new THREE.Color(), new THREE.Color()];
  /** how much of it is the room's colour */
  let full = 0;

  return ({ dt, pick, night, dive }: Now) => {
    /* inside a letter there is no sky to see, so it can change back unseen */
    full = dive < 1 ? near(full, +!!pick, 6, dt) : 0;
    /* from one letter to the next it blends, and never by way of yellow */
    if (pick) tint.lerp(paints[pick], full < 0.12 ? 1 : 1 - Math.exp(-8 * dt));
    const much = full * lerp(1, AT_NIGHT, night);
    sky.lerp(tint, much);
    own.copy(tint).lerp(ink, 0.55);
    floor.copy(day.floor).lerp(own, much);
    shade.copy(day.shade).lerp(own, much * (1 - night)).lerp(dark, night);
    pool.material.color.copy(day.pool).lerp(own.copy(tint).lerp(white, 0.42), much);
    pool.material.opacity = lerp(0.95, 0, clamp01(night * 1.6));
  };
}
