import { edge, TAU } from "./spring.js";

/** the outline of one of them, 100 across */
const OUTLINE = `M${Array.from({ length: 72 }, (_, i) => {
  const a = (i / 72) * TAU;
  const r = edge(a, [1.7, 0, 0]) * 0.25;
  return `${(50 + r * Math.cos(a)).toFixed(1)} ${(50 - r * Math.sin(a)).toFixed(1)}`;
}).join("L")}Z`;

/** A hundred of them, and forty-three in coral, for a browser with no 3D. */
export function FlatGrid() {
  return (
    <svg viewBox="0 0 1000 1000" aria-hidden="true" focusable="false">
      {Array.from({ length: 100 }, (_, i) => (
        <path key={i} d={OUTLINE} className={i < 43 ? "coral" : ""} transform={`translate(${(i % 10) * 100} ${Math.floor(i / 10) * 100})`} />
      ))}
    </svg>
  );
}
