import * as THREE from "three";
import { roundBox } from "../hero3d/forms";
import { makeJay } from "../hero3d/jay";
import { Pile, TOKENS as T, put } from "../hero3d/kit";
import { KEYS, LETTERS } from "../hero3d/letters";
import { clay, gloss } from "../hero3d/paint";
import type { Fine } from "../hero3d/props";
import type { Cut } from "./cut.worker";
import { AT, K } from "./plan";
import type { Moment } from "./night";

/* The piece that is missing: his name in one piece, solid this time, and him on
   the hook of the J with everything he had on the cover. */

/** nothing is going on around him here */
const QUIET = { hi: { x: 0, y: 0, wide: 1 }, worry: 0, pulled: 99, bump: 99, give: new THREE.Vector3(1, 1, 1) };

export function makePiece(cut: Cut, q: Fine) {
  const name = new Pile();
  for (const k of KEYS) name.add(cut[k], gloss(LETTERS[k].paint, { rough: 0.34, glow: 0.12 }), put([AT[k] * K, 0, 0], [0, 0, 0], K));
  /* what holds the three of them together, behind */
  for (const y of [1, 3.9]) name.add(roundBox(9.4 * K, 0.2, 0.2, 0.08), clay(T.ink), put([-1.3 * K, y * K, -0.62 * K]));
  const jay = makeJay(false, q);
  const seat = new THREE.Group().add(jay.group);
  seat.position.x = AT.J * K;
  seat.scale.setScalar(K);
  const group = new THREE.Group().add(name.mesh(), seat);
  return {
    group,
    play: jay.play,
    /** `hold` is how hard he has to hold on, 0 to 1: the end of the cover is where
     *  he learned to do that */
    step: ({ t, dt, look }: Moment, hold: number, still: boolean) => jay.step({ t, dt, look, still, intro: false, clock: 0, dive: 0.03 + 0.09 * hold }, QUIET),
  };
}
