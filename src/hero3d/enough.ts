import * as THREE from "three";
import { BALL } from "./ball";
import { TOKENS as T, Pile, put } from "./kit";
import { wordsFor } from "./lens";
import { DOWN, knock, span, type Now } from "./motion";
import { clay } from "./paint";
import type { Glyph } from "./shapes";

/* --------------------------------------------------------------------------
   ENOUGH / ABOUT / ME

   The words the ball comes down, one to a step. A word stands up a letter at a
   time just before the ball gets to it, and gives under it when it lands. The
   ball is the full stop.
   -------------------------------------------------------------------------- */

const INK = clay(T.ink, { rough: 0.7 });
/** up, a little too far, and back */
const stand = (u: number) => (u <= 0 ? 0 : 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2);

export function makeSentence(spelled: Glyph[][], tall: boolean) {
  const { em, at } = wordsFor(tall);
  const words = spelled.map((glyphs, k) => {
    const group = new THREE.Group();
    group.position.copy(at[k]);
    const letters = glyphs.map((g) => {
      const mesh = new Pile().add(g, INK, put([0, 0, 0], [0, 0, 0], em)).mesh();
      /* a g stands on its tail, like any other letter made of wood */
      const foot = Math.min(...g.position.filter((_, i) => i % 3 === 1));
      mesh.position.set(g.x * em, foot < -0.1 ? -foot * em : 0, 0);
      group.add(mesh);
      return mesh;
    });
    return { group, letters };
  });

  /** how high off its step a ball comes to rest on a word, at x */
  const resting = (k: number, x: number) => {
    let top = 0;
    for (const { geometry, position } of words[k].letters) {
      const p = geometry.attributes.position;
      const from = at[k].x + position.x - x;
      for (let i = 0; i < p.count; i++) {
        const dx = p.getX(i) + from;
        if (Math.abs(dx) < BALL) top = Math.max(top, p.getY(i) + position.y + Math.sqrt(BALL * BALL - dx * dx) - BALL);
      }
    }
    return top;
  };

  /** `land` is where along each word the ball comes down */
  function step({ dive }: Now, land: number[]) {
    words.forEach(({ group, letters }, k) => {
      const q = DOWN.words[k];
      group.visible = dive > q - 0.18;
      if (!group.visible) return;
      const hit = k < 2 && dive > q ? knock(dive - q, 190, 42) : 0;
      letters.forEach((m, i) => {
        const up = stand(span(dive, q - 0.17 + i * 0.012, q - 0.1 + i * 0.012));
        const near = Math.exp(-(((at[k].x + m.position.x - land[k]) / 2.4) ** 2));
        m.visible = up > 0.004;
        m.scale.set(1 + hit * near * 0.07, Math.max(0.004, up * (1 - hit * near * 0.34)), 1);
      });
    });
  }
  return { groups: words.map((w) => w.group), resting, step };
}
