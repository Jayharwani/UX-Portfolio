import * as THREE from "three";
import { TOKENS as T, color, roomLight } from "./kit";
import { GROW, KEYS, LETTERS, type Key } from "./letters";
import type { Places } from "./lens";
import { lerp } from "./motion";
import { mix } from "./paint";
import { edgeOf, glowing, patch } from "./stage";

/* --------------------------------------------------------------------------
   DAY AND NIGHT.

   By day the sun does the work and the shadows are warm. By night the letters
   are the lamps: the shells go cool and each colour spills onto the floor.
   -------------------------------------------------------------------------- */

/** just inside each letter, and behind its front edge: any further forward and
 *  they light the white fronts instead, and the glow is gone */
const LAMP: Record<Key, [number, number, number]> = { J: [2.4, 3.3, 0.95], A: [2.1, 3.7, 1.25], Y: [1.75, 3, 1.3] };

export function makeLamps(scene: THREE.Scene, tall: boolean, letters: Record<Key, THREE.Group>, walls: Record<Key, THREE.MeshPhysicalMaterial>, at: Places, map: number) {
  scene.environment = roomLight();

  const sun = new THREE.DirectionalLight("#fff3da", 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(map, map);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 14, bottom: -10, near: 1, far: 46 });
  sun.shadow.radius = 6;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.045;
  const rim = new THREE.DirectionalLight(0xffffff, 1);
  rim.position.set(9, 4, -4);
  const [warm, cool] = [color(T.coral), color(T.blue)];
  const moon = new THREE.HemisphereLight(color(T.blue), color(T.night), 0);
  scene.add(sun, sun.target, rim, moon);

  const pool = glowing([[0, 0.75], [0.5, 0.22], [1, 0]], 128, 44);
  const lamps = {} as Record<Key, THREE.PointLight>;
  const spill = {} as Record<Key, THREE.MeshBasicMaterial>;
  for (const k of KEYS) {
    const { wide, paint } = LETTERS[k];
    lamps[k] = new THREE.PointLight(color(mix(paint, T.paper, 0.55)), 0, 7, 1.6);
    /* It is not in the letter, but goes where the letter goes. A letter that is
       not up yet is hidden, and a hidden lamp is one fewer: every shader is
       made again for it, which is half a second in the middle of the intro */
    scene.add(lamps[k]);
    spill[k] = new THREE.MeshBasicMaterial({ map: pool, color: color(paint), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    /* as far as the edge of the stage */
    patch(scene, spill[k], [at[k] + wide / 2, 0.012, edgeOf(tall) - 1.6], wide + 2.6, 3.2, 2);
  }

  const rise = tall ? GROW / 2 : 0;
  let saving = false;
  /** `power` is how brightly each letter is lit, and `aim` is what the camera
   *  is looking at: the sun goes with it, all the way down */
  const step = (night: number, power: Record<Key, number>, aim: THREE.Vector3) => {
    scene.environmentIntensity = lerp(0.62, 0.12, night);
    sun.intensity = lerp(2.7, 0, night);
    sun.target.position.copy(aim);
    sun.position.set(lerp(-7, -12, night), lerp(11, 2, night), 10).add(aim);
    rim.intensity = lerp(0.8, 1.1, night);
    rim.color.copy(warm).lerp(cool, night);
    moon.intensity = 1.5 * night;
    for (const k of KEYS) {
      const { position, quaternion, scale } = letters[k];
      lamps[k].position.set(...LAMP[k]).setY(LAMP[k][1] + rise).multiply(scale).applyQuaternion(quaternion).add(position);
      lamps[k].intensity = saving && !night ? 0 : lerp(3.2, 26, night) * power[k];
      spill[k].opacity = 0.5 * night * power[k];
      walls[k].emissiveIntensity = lerp(0.25, 1, night) * power[k];
    }
  };
  return {
    step,
    sun,
    /** by day the letters can do without their own lamps, on a machine that needs it */
    save: () => void (saving = true),
  };
}
