import glyphs from "./glyphs.json";
import { outlines } from "./outline";
import { puff, type Air, type Form } from "./puff";

/** every balloon in the hero by name; a letter in two pieces is two forms */
export type Forms = Record<string, Form[]>;

/* Pinch's own outlines, the same ones src/components/comic/Pinch.tsx draws */
const DRAWN: Record<string, [d: string, air: Air]> = {
  shell: [
    "M200 106C268 106 318 130 340 168C352 182 374 190 396 187C383 208 364 219 350 223C342 278 278 314 200 314C122 314 58 278 50 223C36 219 17 208 4 187C26 190 48 182 60 168C82 130 132 106 200 106Z",
    { step: 7, reach: 104, depth: 92 },
  ],
  pincer: ["M-34 8C-56-26-50-84-8-108C6-116 18-106 12-94C2-74 4-56 14-44C34-34 40-6 24 12C8 28-22 28-34 8Z", { step: 6, reach: 34, depth: 30 }],
  tip: ["M-8-108C6-116 18-106 12-94C7-84 4-75 4-66C-8-66-24-74-32-84C-26-94-18-102-8-108Z", { step: 4, reach: 18, depth: 19 }],
  finger: ["M2-10C30-14 58-34 60-74C62-86 52-88 46-80C36-62 18-46-4-40Z", { step: 5, reach: 18, depth: 17 }],
  cloud: ["M20 60C-6 60-6 28 20 28C22 4 56-4 68 16C84 0 116 8 116 32C140 32 140 60 116 60Z", { step: 5, reach: 30, depth: 24, middle: [64, 30] }],
};

/** `light` is the coarser mesh a phone gets */
export function inflate(light: boolean): Forms {
  const forms: Forms = {};
  for (const [name, [d, air]] of Object.entries(DRAWN)) forms[name] = outlines(d).map((o) => puff(o, air));
  for (const { ch, d, bb } of glyphs.title.glyphs) {
    if (ch === " " || forms[ch]) continue;
    const middle: [number, number] = [(bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2];
    forms[ch] = outlines(d).map((o) => puff(o, { step: light ? 2.8 : 2, reach: 16, depth: 17, smooth: 16, middle }));
  }
  return forms;
}
