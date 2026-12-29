import { carve, soften } from "./carve";
import { outlines } from "./outline";
import { puff, type Air, type Form } from "./puff";
import { SENTENCE } from "./sentence";

/** the parts of Pinch that are blown up from a drawing */
export type Forms = Record<"shell" | "pincer" | "tip" | "finger", Form>;

/* Pinch's own outlines, the same ones src/components/comic/Pinch.tsx draws */
const DRAWN: Record<keyof Forms, [d: string, air: Air]> = {
  shell: [
    "M200 106C268 106 318 130 340 168C352 182 374 190 396 187C383 208 364 219 350 223C342 278 278 314 200 314C122 314 58 278 50 223C36 219 17 208 4 187C26 190 48 182 60 168C82 130 132 106 200 106Z",
    { step: 7, reach: 104, depth: 92 },
  ],
  pincer: ["M-34 8C-56-26-50-84-8-108C6-116 18-106 12-94C2-74 4-56 14-44C34-34 40-6 24 12C8 28-22 28-34 8Z", { step: 6, reach: 34, depth: 30 }],
  tip: ["M-8-108C6-116 18-106 12-94C7-84 4-75 4-66C-8-66-24-74-32-84C-26-94-18-102-8-108Z", { step: 4, reach: 18, depth: 19 }],
  finger: ["M2-10C30-14 58-34 60-74C62-86 52-88 46-80C36-62 18-46-4-40Z", { step: 5, reach: 18, depth: 17 }],
};

/** `light` is the coarser mesh a phone gets: a third fewer points across */
export function inflate(light: boolean): Forms {
  return Object.fromEntries(Object.entries(DRAWN).map(([name, [d, air]]) => [name, puff(outlines(d)[0], { ...air, step: air.step! * (light ? 1.5 : 1) })])) as Forms;
}

/** one letter of the sentence, an em tall. It stands on 0, 0, and `x` is where
 *  that is from the middle of its word */
export interface Glyph extends Form {
  x: number;
}
/** the words, a list of letters each */
export function spell(light: boolean): Glyph[][] {
  return SENTENCE.map(({ wide, letters }) =>
    letters.map((d) => {
      const shapes = outlines(d, light ? 3 : 5);
      const across = shapes[0].outer.filter((_, i) => i % 2 === 0);
      const middle = (Math.min(...across) + Math.max(...across)) / 2;
      const move = (l: number[]) => l.map((v, i) => (i % 2 ? v : v - middle) / 1000);
      const form = carve(shapes.map((s) => ({ outer: move(s.outer), holes: s.holes.map(move) })), { deep: 0.27, round: 0.034, grow: 0.014 });
      return { ...form, x: (middle - wide / 2) / 1000 };
    }),
  );
}

/** The cursor, white on black. Its tip is at 0, 0. */
export function point(): { back: Form; front: Form } {
  const arrow = soften([[0, 0], [0, 1.42], [0.34, 1.12], [0.57, 1.62], [0.85, 1.49], [0.62, 1.01], [1.05, 0.97]], 0.055);
  return { back: carve([arrow], { deep: 0.2, round: 0.07, grow: 0.11 }), front: carve([arrow], { deep: 0.14, round: 0.06 }) };
}
