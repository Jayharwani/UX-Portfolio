import * as THREE from "three";
import { TOKENS as T, color, roomLight } from "./kit";
import { DEPTH, KEYS, LETTERS, type Key } from "./letters";
import type { Places } from "./lens";
import { clamp01, lerp, type Now } from "./motion";
import { mix } from "./paint";

/* --------------------------------------------------------------------------
   DAY AND NIGHT.

   By day the sun does the work and the shadows are warm. By night the rooms
   are the lamps: the shells go cool and each colour spills onto the floor. In
   between, the sky goes by way of violet and coral, because navy mixed
   straight into yellow is brown.
   -------------------------------------------------------------------------- */

/** just inside each room, and behind its front edge: any further forward and
 *  they light the white fronts instead, and the glow is gone */
const LAMP: Record<Key, [number, number, number]> = { J: [2.4, 3.3, 0.95], A: [2.1, 3.7, 1.25], Y: [1.75, 3.35, 1.3], dot: [1.05, 1.6, 1.15] };
/** how brightly the walls themselves glow. The finish has the rest */
const GLOW = 1;

function radial(stops: [number, number][], middle = 64) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const c = canvas.getContext("2d")!;
  const g = c.createRadialGradient(64, middle, 0, 64, 64, 64);
  for (const [at, a] of stops) g.addColorStop(at, `rgb(255 255 255 / ${a})`);
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}
const FLOOR = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

/** The soft dark under a thing, which is what stands it on the floor. */
export function makeShade() {
  const material = new THREE.MeshBasicMaterial({ map: radial([[0, 1], [0.55, 0.45], [1, 0]]), transparent: true, depthWrite: false });
  const under = (parent: THREE.Object3D, x: number, y: number, z: number, wide: number, deep: number) => {
    const m = new THREE.Mesh(FLOOR, material);
    m.position.set(x, y + 0.006, z);
    m.scale.set(wide, 1, deep);
    m.renderOrder = 1;
    parent.add(m);
  };
  return { material, under };
}

export function makeLamps(scene: THREE.Scene, letters: Record<Key, THREE.Group>, walls: Record<Key, THREE.MeshPhysicalMaterial>, at: Places, map: number) {
  const sky = [color(T.sun), color(T.coral), color(mix(T.lilac, T.night, 0.45)), color(T.night)];
  const back = sky[3].clone();
  scene.background = back;
  scene.environment = roomLight();

  const sun = new THREE.DirectionalLight("#fff3da", 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(map, map);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 13, bottom: -6, near: 1, far: 40 });
  sun.shadow.radius = 6;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.045;
  const rim = new THREE.DirectionalLight(0xffffff, 1);
  rim.position.set(9, 4, -4);
  const [warm, cool] = [color(T.coral), color(T.blue)];
  const moon = new THREE.HemisphereLight(color(T.blue), color(T.night), 0);
  scene.add(sun, rim, moon);

  const floor = new THREE.ShadowMaterial({ color: color(mix(T.sunDeep, T.ink, 0.45)) });
  const ground = new THREE.Mesh(FLOOR, floor);
  ground.scale.set(90, 1, 70);
  ground.receiveShadow = true;
  scene.add(ground);

  const shade = makeShade();
  const [dayShade, nightShade] = [color(mix(T.sunDeep, T.ink, 0.5)), color(mix(T.night, T.ink, 0.9))];
  const pool = radial([[0, 0.75], [0.5, 0.22], [1, 0]], 44);
  const lamps = {} as Record<Key, THREE.PointLight>;
  const spill = {} as Record<Key, THREE.MeshBasicMaterial>;
  for (const k of KEYS) {
    const [x, y] = at[k];
    const { wide, paint } = LETTERS[k];
    lamps[k] = new THREE.PointLight(color(mix(paint, T.paper, 0.55)), 0, 7, 1.6);
    lamps[k].position.set(...LAMP[k]);
    letters[k].add(lamps[k]);
    shade.under(scene, x + wide / 2, y, 0.15, wide + 1.4, DEPTH + 1.4);
    spill[k] = new THREE.MeshBasicMaterial({ map: pool, color: color(paint), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    if (y) continue;
    const light = new THREE.Mesh(FLOOR, spill[k]);
    light.position.set(x + wide / 2, 0.012, 2.5);
    light.scale.set(wide + 2.6, 1, 4.6);
    light.renderOrder = 2;
    scene.add(light);
  }

  let saving = false;
  const step = ({ night, power, intro }: Now) => {
    const lit = intro ? clamp01(0.25 + KEYS.reduce((s, k) => s + power[k], 0) / 4) : 1;
    const along = night * 3;
    const i = Math.min(2, Math.floor(along));
    back.copy(sky[i]).lerp(sky[i + 1], along - i);
    scene.environmentIntensity = lerp(0.62, 0.1 * lit, night);
    sun.intensity = lerp(2.7, 0, night);
    sun.position.set(lerp(-7, -12, night), lerp(11, 2, night), 10);
    rim.intensity = lerp(0.8, 1.1 * lit, night);
    rim.color.copy(warm).lerp(cool, night);
    moon.intensity = 1.5 * night * lit;
    floor.opacity = lerp(0.42, 0, night);
    shade.material.color.copy(dayShade).lerp(nightShade, night);
    shade.material.opacity = lerp(0.5, 0.8, night);
    for (const k of KEYS) {
      lamps[k].intensity = saving && !night ? 0 : lerp(3.2, 24, night) * power[k];
      spill[k].opacity = 0.55 * night * power[k];
      walls[k].emissiveIntensity = lerp(0.25, GLOW, night) * power[k];
    }
  };
  return {
    step,
    sun,
    shade,
    /** by day the rooms can do without their own lamps, on a machine that needs it */
    save: () => void (saving = true),
  };
}
