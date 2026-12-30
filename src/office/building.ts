import * as THREE from "three";
import { roundBox } from "../hero3d/forms";
import { Pile, TOKENS as T, color, geometry, put, toy } from "../hero3d/kit";
import type { Letters } from "../hero3d/make.worker";
import { clamp01, knock, lerp, near, span, spring } from "../hero3d/motion";
import { clay, linear, mix } from "../hero3d/paint";
import type { Fine } from "../hero3d/props";
import type { Cut } from "./cut.worker";
import { ICONS, type Icon } from "./icons";
import { BASE, ENTER, FIT, MIDDLE, ROOM, ROOMS, TOP, UPPER, WIDE } from "./plan";
import type { Moment } from "./night";

/* --------------------------------------------------------------------------
   THE OFFICE.

   A cream front with six rooms behind it, each with one thing in it and its
   light off, and a floor in the middle that somebody is missing from.
   -------------------------------------------------------------------------- */

const { exp, max, min, abs, sin } = Math;

/** One room: five walls and no front, darker towards the corners. */
function walls(paint: string): THREE.Mesh {
  const [wide, high, deep] = [ROOM.wide + 0.12, ROOM.high + 0.1, ROOM.deep];
  const [position, normal, tint, index] = [[], [], [], []] as number[][];
  const [light, dark] = [linear(paint), mix(paint, T.ink, 0.5)];
  const N = 8;
  const wall = (corner: number[], across: number[], up: number[], face: number[]) => {
    const first = position.length / 3;
    for (let i = 0; i <= N; i++)
      for (let j = 0; j <= N; j++) {
        const [x, y, z] = [0, 1, 2].map((k) => corner[k] + (across[k] * i) / N + (up[k] * j) / N);
        position.push(x, y, z);
        normal.push(...face);
        /* how far it is to the nearest corner: the second nearest of the walls */
        const edge = [wide / 2 - abs(x), min(y, high - y), z + deep].sort((a, b) => a - b)[1];
        const shade = 0.62 * exp(-edge / 0.32) + 0.12 * (1 - y / high);
        tint.push(...light.map((v, k) => lerp(v, dark[k], shade)));
        if (i < N && j < N) {
          const a = first + i * (N + 1) + j;
          index.push(a, a + N + 1, a + 1, a + N + 1, a + N + 2, a + 1);
        }
      }
  };
  const w = wide / 2;
  wall([-w, 0, -deep], [wide, 0, 0], [0, high, 0], [0, 0, 1]);
  wall([-w, 0, 0], [wide, 0, 0], [0, 0, -deep], [0, 1, 0]);
  wall([-w, high, -deep], [wide, 0, 0], [0, 0, deep], [0, -1, 0]);
  wall([-w, 0, 0], [0, 0, -deep], [0, high, 0], [1, 0, 0]);
  wall([w, 0, -deep], [0, 0, deep], [0, high, 0], [-1, 0, 0]);
  const points = position.length / 3;
  const finish = Uint8Array.from({ length: points * 4 }, (_, i) => [217, 0, 0, 255][i % 4]);
  /* each has a light of its own, so each has a material of its own */
  const mesh = new THREE.Mesh(geometry({ position: new Float32Array(position), normal: new Float32Array(normal), color: new Float32Array(tint), finish, index: new Uint32Array(index) }), toy());
  mesh.receiveShadow = true;
  return mesh;
}

export async function makeOffice(front: Cut["front"], arrow: Letters["cursor"], q: Fine, breathe: () => Promise<void>) {
  const cream = clay(T.paper, { rough: 0.55 });
  const shell = new Pile()
    .add(front, cream, put([0, 0, -0.32]))
    .add(roundBox(WIDE + 0.5, 0.42, 3.5, 0.16), cream, put([0, TOP + 0.12, -1.35]))
    .add(roundBox(WIDE - 0.4, 0.3, 2.9, 0.1), cream, put([0, 0.16, -1.7]))
    .add(roundBox(WIDE + 0.3, 0.34, 0.4, 0.1), cream, put([0, 0.12, 0.04]));
  for (const s of [-1, 1]) shell.add(roundBox(0.3, TOP - 0.2, 2.9, 0.1), cream, put([(WIDE / 2 - 0.2) * s, TOP / 2, -1.7]));
  for (const y of [MIDDLE - 0.12, UPPER - 0.16]) shell.add(roundBox(WIDE + 0.24, 0.17, 0.34, 0.07), cream, put([0, y, 0.06]));
  const group = new THREE.Group().add(shell.mesh());

  /* what you see through the hole that is his name: nothing, until he is near */
  const sheet = new THREE.PlaneGeometry(1, 1);
  const [empty, faint, warm] = [color(T.ink), color(T.inkSoft), color(T.sunPale)];
  const hollow = new THREE.MeshBasicMaterial({ color: empty.clone(), toneMapped: false });
  const back = new THREE.Mesh(sheet, hollow);
  back.position.set(0, BASE + 1.75, -1.05);
  back.scale.set(WIDE - 0.7, 3.95, 1);
  group.add(back);

  const rooms: { icon: Icon; dark: THREE.MeshBasicMaterial; light: THREE.MeshPhysicalMaterial; on: number }[] = [];
  for (const [i, { x, y }] of ROOMS.entries()) {
    await breathe();
    const [make, paint] = ICONS[i];
    const icon = make(q, arrow);
    icon.group.position.set(0, 0.02, -0.95);
    const inside = walls(paint);
    /* the dark is a pane of it, across the front */
    const dark = new THREE.MeshBasicMaterial({ color: color(T.night), transparent: true, depthWrite: false, toneMapped: false });
    const pane = new THREE.Mesh(sheet, dark);
    pane.position.set(0, ROOM.high / 2, 0.06);
    pane.scale.set(ROOM.wide + 0.1, ROOM.high + 0.1, 1);
    pane.renderOrder = 3;
    const room = new THREE.Group().add(inside, icon.group, pane);
    room.position.set(x, y - 0.02, -0.5);
    group.add(room);
    rooms.push({ icon, dark, light: inside.material as THREE.MeshPhysicalMaterial, on: 0 });
  }

  const glow = new THREE.Color();
  function step({ t, dt, age, fit, close, hover, look, thud, clunk }: Moment) {
    /* it gets up floor by floor, and gives when he lands in it */
    const up = spring(age - ENTER.house, 0.82);
    group.visible = up > 0.004;
    group.scale.set(1 + clamp01(1 - up) * 0.12 + thud * 0.012 + clunk * 0.008, max(0.004, up * (1 - thud * 0.022 - clunk * 0.014)), 1);

    const full = fit > FIT.slot;
    if (fit < 0 && close < 0.02) glow.copy(empty).lerp(faint, 0.2 + 0.2 * sin(t * 2.2));
    else glow.copy(empty).lerp(warm, full ? 1 : close * (0.55 + sin(t * 6) * 0.1));
    hollow.color.lerp(glow, 1 - exp(-14 * dt));

    rooms.forEach((room, i) => {
      const { x } = ROOMS[i];
      const mine = hover === i;
      /* from the middle out, and the upper floor last */
      const lit = fit > FIT.slot + 0.12 + (abs(x) / 4 + +(i < 3)) * 0.12;
      const flicker = lit ? 1 - exp(-(fit - FIT.slot) * 5) * max(0, sin((fit - FIT.slot) * 40)) : 1;
      room.on = near(room.on, +(lit || mine) * flicker, mine ? 11 : 9, dt);
      room.dark.opacity = 0.6 * (1 - room.on);
      room.light.emissiveIntensity = (mine && lit ? 0.5 : 0.34) * room.on;
      room.icon.play(room.on, t + i * 1.7, look);
      room.icon.group.scale.setScalar(max(0.001, spring(age - ENTER.rooms - i * 0.07, 1.1)) * (0.98 + 0.06 * +mine));
    });
  }
  return { group, step };
}
/** how lit the whole of it is */
export const lightsOn = (fit: number) => span(fit, FIT.slot, FIT.stop + 0.2);
/** he lands in it, and then the full stop does */
export const thuds = (fit: number) => (fit < 0 || fit > 6 ? { thud: 0, clunk: 0 } : { thud: knock(fit - FIT.slot, 24, 7), clunk: knock(fit - FIT.stop, 26, 8) });
