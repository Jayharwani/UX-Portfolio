import * as THREE from "three";
import type { Key } from "./letters";
import { TIME, clamp01, lerp, rail, smooth, span, type Now } from "./motion";

/** where every letter stands: its left foot */
export type Places = Record<Key, [x: number, y: number]>;
export const placesFor = (tall: boolean): Places =>
  tall ? { J: [-3.95, 5.62], A: [-0.25, 5.62], Y: [-4.1, 0], dot: [0.95, 0] } : { J: [-7.15, 0], A: [-3.45, 0], Y: [0.72, 0], dot: [5.35, 0] };

/** the part of each room the camera flies into: a stretch of bare wall */
const WALL: Record<Key, [number, number]> = { J: [1.85, 4.3], A: [0.95, 1.6], Y: [2.1, 1.7], dot: [1.05, 1.05] };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function makeLens(tall: boolean, at: Places) {
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 120);
  let rest = [V(), V()];
  let path = rail([0, 1], rest);
  let gaze = path;
  const spot = (k: Key, x: number, y: number, z: number) => V(at[k][0] + x, at[k][1] + y, z);

  /** Fit the name to the window. Cheap, so it can run on every resize. */
  const fit = (width: number, height: number) => {
    camera.aspect = width / height;
    const slope = Math.tan((13 * Math.PI) / 180);
    const back = Math.max((tall ? 9.6 : 17.4) / 2 / slope / camera.aspect, (tall ? 15.5 : 9.8) / 2 / slope);
    /* a narrow window stands further off in the close-ups, to get the toy in */
    const off = 1 / (clamp01(camera.aspect) * 0.45 + 0.55);
    /** at least this far, and far enough back for this much to fit across */
    const far = (z: number, across: number) => Math.max(z, across / 2 / Math.tan((17 * Math.PI) / 180) / camera.aspect);
    rest = tall ? [V(-1.2, 6.6, back), V(0, 5.35)] : [V(-2.2, 4.4, back), V(0, 2.55)];
    path = rail(TIME.stops, [spot("J", 2.6, 3.05, 2.9 * off), spot("J", 0.7, 1.6, far(3.5, 2.5)), spot("A", 1.5, 2.45, far(4, 2.5)), spot("Y", 1.3, 3.35, far(4.1, 2.7)), spot("dot", 0.6, 1.75, far(3.9, 2.3)), rest[0]]);
    gaze = rail(TIME.stops, [spot("J", 2.6, 3, -0.35), spot("J", 1.55, 0.95, 0.4), spot("A", 2.1, 2.85, 0.6), spot("Y", 2.15, 2.75, 0.4), spot("dot", 1.05, 1.2, 0.1), rest[1]]);
  };

  const [pos, aim, into, beyond] = [V(), V(), V(), V()];
  /** the intro's rail, then a gentle orbit, then the flight into a letter */
  const step = ({ intro, clock, look, dive, into: key }: Now) => {
    if (intro) {
      path(clock, pos);
      gaze(clock, aim);
      pos.z += (1 - span(clock, 0, TIME.stops[0])) * 0.5;
    } else {
      pos.copy(rest[0]);
      pos.x += look.x * 2.6;
      pos.y += look.y;
      aim.copy(rest[1]);
    }
    camera.fov = intro ? lerp(34, 26, smooth(span(clock, TIME.stops[4], TIME.stops[5]))) : 26;
    if (dive > 0) {
      const [x, y] = WALL[key];
      into.set(at[key][0] + x, at[key][1] + y, 0.35);
      beyond.copy(into).setZ(-2);
      const e = smooth(dive);
      pos.lerp(into, e);
      aim.lerp(beyond, e);
    }
    camera.position.copy(pos);
    camera.lookAt(aim);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  };
  /** where it stands when nobody is pointing at anything */
  const settle = () => {
    camera.fov = 26;
    camera.position.copy(rest[0]);
    camera.lookAt(rest[1]);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  };
  return { camera, fit, step, settle };
}
