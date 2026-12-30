import * as THREE from "three";
import { TOKENS as T, color, roomLight } from "../hero3d/kit";
import type { Made } from "../hero3d/make.worker";
import { lerp, smooth } from "../hero3d/motion";
import { mix } from "../hero3d/paint";
import type { Fine } from "../hero3d/props";
import { makeOffice, lightsOn, thuds } from "./building";
import { makeCarry } from "./carry";
import type { Cut } from "./cut.worker";
import { makeOutside } from "./outside";
import { makePaper, makePuff } from "./paper";
import { makePiece } from "./piece";
import { ENTER, FIT, ROOM, ROOMS } from "./plan";
import { makeRoof } from "./roof";

/* --------------------------------------------------------------------------
   THE OTHER END OF THE PAGE.

   An office at night, with a hole in it the shape of his name, and him outside.
   One step(t, dt) moves everything: where he is first, and then everybody who
   has something to say about it. Units are the cover's, with the street at 0.
   -------------------------------------------------------------------------- */

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const LENS = 26;
const HALF = Math.tan((LENS * Math.PI) / 360);
/** the plane he is carried in */
const REACH = 2.2;

/** everything that is true right now */
export interface Moment {
  t: number;
  dt: number;
  /** seconds since it came into view, and since he was let go of near enough:
   *  less than nothing until then */
  age: number;
  fit: number;
  /** 0 to 1: how close to the gap he is */
  close: number;
  /** the room somebody is pointing at, or -1 */
  hover: number;
  /** where the pointer is, -1 to 1, eased */
  look: { x: number; y: number };
  /** he lands in it, and then the full stop does */
  thud: number;
  clunk: number;
}

/** Where everything is. `see` is how much of it has to be in the picture, across
 *  and up, whichever of the two needs the camera further away */
const WIDE = { house: V(7.35), park: V(-7.1, 0, 1.7), edge: 4.3, low: -9, moon: V(12.05, 12.6, -11), see: [29.4, 19.4], from: [-1.4, 7.3], to: V(0, 5.7) };
const TALL = { house: V(), park: V(0, -5.05, 5.2), edge: 3.4, low: -5.05, moon: V(4.1, 12.4, -11), see: [14.6, 22.2], from: [-0.4, 5.2], to: V(0, 3.95) };

/** Made a piece at a time, with a breath in between: somebody is scrolling. */
export async function makeNight(renderer: THREE.WebGLRenderer, { forms, cursor }: Made, cut: Cut, { tall, light, still }: { tall: boolean; light: boolean; still: boolean }, breathe: () => Promise<void>) {
  const { house, park, edge, low, moon, see, from, to } = tall ? TALL : WIDE;
  const q: Fine = (n) => (light ? Math.max(6, Math.round(n * 0.62)) : n);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(LENS, 1, 1, 160);

  /* ── a cool moon, and a warm lamp that is off until he fits ── */
  scene.environment = roomLight();
  const sun = new THREE.DirectionalLight(color(mix(T.paper, T.blue, 0.14)), 1.7);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(light ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 14, bottom: -9, near: 1, far: 60 });
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.position.set(-8, 15, 17);
  sun.target.position.set(0, 3, 0);
  const rim = new THREE.DirectionalLight(color(T.lilac), 1.1);
  rim.position.set(10, 6, -6);
  const lamp = new THREE.PointLight(color(T.sunPale), 0, 40, 1.2);
  lamp.position.set(house.x - 2, 8, 12);
  scene.add(sun, sun.target, rim, lamp, new THREE.HemisphereLight(color(T.blue), color(T.night), 0.7));

  const office = await makeOffice(cut.front, cursor, q, breathe);
  office.group.position.copy(house);
  await breathe();
  const piece = makePiece(cut, q);
  await breathe();
  const roof = makeRoof(forms, house, q);
  await breathe();
  const outside = makeOutside(tall, edge, low, moon, q);
  const [paper, puff] = [makePaper(house), makePuff(q)];
  scene.add(office.group, piece.group, roof.group, outside.group, paper.mesh, puff.group);
  const carry = makeCarry(tall, house, park, edge, { land: ({ x, y, z }) => puff.at(x, y, z + 0.4), hop: piece.play });

  const now: Moment = { t: 0, dt: 0, age: -1, fit: -1, close: 0, hover: -1, look: { x: 0, y: 0 }, thud: 0, clunk: 0 };
  let [width, height] = [1, 1];
  const rest = V();
  const spot = V();
  const toScreen = (x: number, y: number, z: number) => {
    spot.set(x, y, z).project(camera);
    return [(spot.x / 2 + 0.5) * width, (0.5 - spot.y / 2) * height];
  };
  const ray = new THREE.Raycaster();
  /** where a place on the canvas is, this far forward */
  const reach = (x: number, y: number, z: number) => {
    ray.setFromCamera(new THREE.Vector2((x / width) * 2 - 1, 1 - (y / height) * 2), camera);
    const { origin, direction } = ray.ray;
    return origin.addScaledVector(direction, (z - origin.z) / direction.z);
  };

  function step(t: number, dt: number) {
    const { is, at } = carry;
    if (now.age >= 0) now.age += dt;
    carry.step(now.age, dt);
    Object.assign(now, { t, dt, fit: is.fit, close: is.close }, thuds(is.fit));
    const { age, fit, look, thud } = now;

    piece.group.visible = age > ENTER.slide[0];
    piece.group.position.copy(at).setY(at.y + is.hop);
    piece.group.scale.set(1 + is.squash * 0.5 + thud * 0.03, 1 - is.squash - thud * 0.04, 1);
    piece.group.rotation.set(0, is.twist, is.lean);
    piece.step(now, is.hold, still);
    office.step(now);
    roof.step(now);
    outside.step(now);
    paper.step(fit);
    puff.step(dt);

    const lit = smooth(lightsOn(fit));
    lamp.intensity = lerp(0, 26, lit);
    sun.intensity = lerp(1.7, 2.15, lit);
    scene.environmentIntensity = lerp(0.34, 0.5, lit);
    /* it leans with the pointer, comes in a little when he fits, and feels it */
    camera.position.set(rest.x + look.x * 1.7, rest.y + look.y * 0.7 - thud * 0.09, rest.z * (1 - 0.022 * lit));
    camera.lookAt(spot.copy(to).setY(to.y - thud * 0.05));
  }

  return {
    now,
    carry,
    scene,
    camera,
    step,
    draw() {
      renderer.shadowMap.needsUpdate = true;
      renderer.render(scene, camera);
    },
    /** `clear` says whether nothing is written over a place on the canvas */
    fit(w: number, h: number, clear: (x: number, y: number) => boolean) {
      [width, height] = [w, h];
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      rest.set(from[0], from[1], Math.max(see[0] / 2 / HALF / camera.aspect, see[1] / 2 / HALF));
      camera.position.copy(rest);
      camera.lookAt(to);
      camera.updateMatrixWorld();
      outside.fit((x, y, z) => clear(...(toScreen(x, y, z) as [number, number])));
    },
    hand: (x: number, y: number) => reach(x, y, REACH),
    /** which room is there, or -1 */
    roomAt(x: number, y: number) {
      const p = reach(x, y, 0);
      return ROOMS.findIndex((r) => Math.abs(p.x - house.x - r.x) < ROOM.wide / 2 && p.y > r.y && p.y < r.y + ROOM.high);
    },
    /** a box round him, for the button that stands in for him. Once it is all in,
     *  the full stop is part of it */
    box() {
      const { x, y, z } = carry.at;
      const [l, top] = toScreen(x - 5.75, y + 3.75, z + 0.6);
      const [r, bottom] = toScreen(x + (now.fit >= FIT.stop ? 5.1 : 3.4), y - 0.05, z + 0.6);
      return { x: l, y: top, wide: r - l, high: bottom - top };
    },
    /** a smaller shadow, for a machine that is not keeping up */
    simpler() {
      sun.shadow.mapSize.setScalar(1024);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    },
  };
}
export type Night = Awaited<ReturnType<typeof makeNight>>;
