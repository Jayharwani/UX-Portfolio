import * as THREE from "three";
import glyphs from "./glyphs.json";
import { TOKENS as T, geometry, ink, inked, mix, vinyl } from "./kit";
import type { Layout } from "./layout";
import { FLAT, clamp01, lerp, outBack, smooth, span, thing, type Beat, type Thing } from "./motion";
import type { Forms } from "./shapes";

/* --------------------------------------------------------------------------
   THE HEADLINE.

   "Make it pop.", as balloons. Each letter is on a spring tied to its place on
   the arc, so it swings when it is nudged and when it first inflates, and
   nothing about the swinging is keyframed.
   -------------------------------------------------------------------------- */

const TITLE = glyphs.title.glyphs;
/** from this glyph on it is "pop.", which is red */
const RED = 8;
const TRACKING = 1.03;
/** out for this long, then blown up again */
export const GONE = 0.85;

export interface Balloon extends Thing {
  char: string;
  red: boolean;
  group: THREE.Group;
  /** where it is drawn while the world is flat, and where it floats after */
  home: THREE.Vector3;
  arc: THREE.Vector3;
  turn: number;
  at3: THREE.Vector3;
  speed: THREE.Vector3;
  tall: number;
  wide: number;
  phase: number;
  popped: number;
  /** how big it is this frame, as a share of itself */
  size: number;
}
export interface Air {
  /** the boat drags them along a little, and jolts them */
  drag: number;
  jolt: number;
  pointer: THREE.Vector2;
  /** they all turn a little toward whoever is looking */
  lean: number;
}

export function makeHeadline(scene: THREE.Scene, forms: Forms) {
  const line = ink(4);
  const paper = vinyl(T.paper, mix(T.paper, T.inkSoft, 0.34), { gloss: 1, bounce: mix(T.paper, T.sun, 0.32) });
  const red = vinyl(T.red, mix(T.red, T.ink, 0.24), { gloss: 1, bounce: T.coral });
  const shapes = new Map<string, THREE.BufferGeometry[]>();
  let scale = 0;

  const letters: Balloon[] = TITLE.flatMap(({ ch }, i) => {
    if (ch === " ") return [];
    if (!shapes.has(ch)) shapes.set(ch, forms[ch].map(geometry));
    const group = new THREE.Group();
    for (const g of shapes.get(ch)!) group.add(inked(g, i >= RED ? red : paper, line));
    scene.add(group);
    const v = () => new THREE.Vector3();
    return [{ ...thing(), char: ch, red: i >= RED, group, home: v(), arc: v(), turn: 0, at3: v(), speed: v(), tall: 0, wide: 0, phase: i * 1.7, popped: -9, size: 1 }];
  });

  return {
    letters,

    layout({ title, height, viewHeight }: Layout) {
      const wide = ([from, to]: [number, number]) => (TITLE[to - 1].x - TITLE[from].x) * TRACKING + TITLE[to - 1].bb[2] - TITLE[from].bb[0];
      scale = title.width / Math.max(...title.rows.map(wide));
      line.uniforms.px.value = Math.min(6.5, Math.max(2.6, ((scale * 100 * height) / viewHeight) * 0.034));
      let n = 0;
      title.rows.forEach((row, r) => {
        const first = TITLE[row[0]];
        for (let i = row[0]; i < row[1]; i++) {
          const { ch, x: across, bb } = TITLE[i];
          if (ch === " ") continue;
          const o = letters[n++];
          o.x = ((across - first.x) * TRACKING + (bb[0] + bb[2]) / 2 - first.bb[0] - wide(row) / 2) * scale;
          o.y = title.top - r * scale * 96 - ((bb[1] + bb[3]) / 2) * scale - scale * 34;
          const a = o.x / title.arc;
          o.home.set(o.x, o.y, 0);
          o.arc.set(Math.sin(a) * title.arc, o.y, (1 - Math.cos(a)) * title.arc);
          o.turn = -a * 0.75;
          o.tall = (bb[3] - bb[1]) * scale;
          o.wide = (bb[2] - bb[0]) * scale;
          o.at3.copy(o.arc);
          o.speed.setScalar(0);
        }
      });
    },

    /** straight to where they float, with nothing left swinging */
    settle() {
      for (const o of letters) {
        o.at3.copy(o.arc);
        o.speed.setScalar(0);
      }
    },

    step({ t, dt, intro }: Beat, { drag, jolt, pointer, lean }: Air) {
      for (const o of letters) {
        const v = clamp01(o.full);
        const x = lerp(o.home.x, o.arc.x, v) + drag * 0.1;
        const y = o.home.y + (Math.sin(t * 0.9 + o.phase) * 0.05 + jolt * 0.2) * v;
        const z = lerp(0, o.arc.z, v);
        if (!o.on) {
          o.at3.set(x, y, z);
          o.speed.setScalar(0);
        } else {
          if (t - o.at < dt * 1.5) o.speed.set(o.home.x * 0.18, 1.7, 2.6);
          const dx = o.at3.x - pointer.x;
          const dy = o.at3.y - pointer.y;
          const d = Math.hypot(dx, dy) + 0.01;
          const push = !intro && d < 1.6 ? ((1.6 - d) * 18) / d : 0;
          o.speed.x += ((x - o.at3.x) * 26 - o.speed.x * 3.6 + dx * push) * dt;
          o.speed.y += ((y - o.at3.y) * 26 - o.speed.y * 3.6 + dy * push) * dt;
          o.speed.z += ((z - o.at3.z) * 30 - o.speed.z * 4.5) * dt;
          o.at3.addScaledVector(o.speed, dt);
        }
        const since = t - o.popped;
        const refill = since < 1.5 ? Math.max(FLAT, outBack((since - GONE) / 0.42, 2.6)) : 1;
        o.size = since < 1.5 ? refill : 1 + Math.max(0, o.full - 1) * 0.4;
        o.group.visible = since >= GONE;
        o.group.scale.set(scale * o.size, scale * o.size, scale * Math.min(o.full, refill));
        o.group.position.copy(o.at3);
        o.group.rotation.set(
          (o.at3.y - y) * 0.25 * v,
          (o.turn + Math.sin(t * 0.6 + o.phase) * 0.07 + lean) * v,
          ((o.at3.x - x) * -0.22 + Math.sin(t * 0.8 + o.phase) * 0.018) * v,
        );
      }
    },
  };
}

/** how far a string has shot up from the claw to its letter */
export const reach = (o: Balloon, { t, intro }: Beat) => (intro ? (o.on ? smooth(span(t - o.at, 0.12, 0.5)) : 0) : 1);
