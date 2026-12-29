import { outlines } from "./outline";
import { puff, type Air, type Form } from "./puff";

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
