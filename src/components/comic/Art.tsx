import type { ReactNode } from "react";
import { Pinch } from "./Pinch";
import { Fork, Lens } from "./Held";

/* --------------------------------------------------------------------------
   THE QUIET FRAMES.

   The first frame of every page is the mess and the last is where it landed.
   These are the drawings for those; the frame in the middle is always the one
   you can play with.
   -------------------------------------------------------------------------- */

/** Each layer is in two groups, because there are two ways for it to arrive:
 *  the outer one when it falls in by itself, the inner one when the 3D burger
 *  has brought them all and only has to open. */
const Layer = ({ children }: { children: ReactNode }) => (
  <g className="cx-layer">
    <g>{children}</g>
  </g>
);

/** a burger that will not say what is in it, bottom up, so it can be built */
export function Burger() {
  return (
    <svg className="cx-art cx-burger" viewBox="0 0 300 300" aria-hidden="true" focusable="false">
      <Layer>
        <path className="ob ob-sun" d="M46 224H254V240Q254 264 226 264H74Q46 264 46 240Z" />
      </Layer>
      <Layer>
        <path className="ob ob-brown" d="M46 190H254Q264 190 264 206T254 222H46Q36 222 36 206T46 190Z" />
        <path className="ob ob-orange" d="M52 188H248L212 216L176 190L150 206L120 188Z" />
      </Layer>
      <Layer>
        <path className="ob ob-green" d="M36 170Q56 192 76 174T116 176T156 174T196 176T236 174T264 172Q264 190 246 190H54Q36 190 36 170Z" />
      </Layer>
      <Layer>
        <path className="ob ob-sun" d="M46 158Q46 88 150 88T254 158Q254 168 242 168H58Q46 168 46 158Z" />
        <path className="ob-seed" d="M104 124l8-6M146 112l9-2M186 122l9 4M126 142l8-3M168 142l8 2" />
      </Layer>
      <Layer>
        <path className="ob-line" d="M150 92V34" />
        <path className="ob ob-paper" d="M150 26H236L220 48L236 70H150Z" />
        <text className="ob-word ob-word-ink" x="186" y="58" textAnchor="middle">???</text>
      </Layer>
    </svg>
  );
}

const PILE: [x: number, y: number, w: number, mark: string][] = [
  [-6, 44, 36, "!?"], [68, 46, 36, "help"], [20, 56, 34, "ugh"], [47, 54, 34, "crash"],
  [-3, 66, 34, "slow"], [28, 72, 36, "why"], [63, 70, 36, "again"], [8, 86, 34, "no"], [46, 88, 32, "!!"], [78, 88, 30, "ugh"], [-14, 88, 28, "hm"],
];

/** Pinch, somewhere under ten thousand reviews */
export function Buried() {
  return (
    <div className="cx-art cx-buried" aria-hidden="true">
      <Pinch mouth="oh" left={-14} right={-14} />
      {PILE.map(([x, y, w, mark], i) => (
        <span key={i} style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, rotate: `${(i % 3) * 7 - 7}deg` }}>
          {mark}
        </span>
      ))}
    </div>
  );
}

/** your balance, and what its nose is doing */
export function Liar() {
  return (
    <svg className="cx-art cx-liar" viewBox="0 0 340 260" aria-hidden="true" focusable="false">
      <path className="ob ob-green" d="M30 74H224V214H30Z" />
      <path className="ob-thin" d="M44 88H210V200H44Z" />
      <circle className="ob ob-paper" cx="98" cy="128" r="22" />
      <circle className="ob ob-paper" cx="154" cy="128" r="22" />
      <circle className="ob-ink" cx="88" cy="126" r="10" />
      <circle className="ob-ink" cx="144" cy="126" r="10" />
      <path className="ob ob-sun cx-nose" d="M126 142L318 124Q328 134 318 144L126 164Q116 152 126 142Z" />
      <path className="ob-line" d="M90 178Q126 204 162 176" />
      <text className="ob-word ob-word-ink" x="106" y="62" textAnchor="middle">$2,500</text>
      <g className="cx-yes">
        <path className="ob ob-paper" d="M206 8H308Q326 8 326 26V54Q326 72 308 72H236L204 96L212 70Q190 68 190 54V26Q190 8 206 8Z" />
        <text className="ob-word ob-word-ink" x="258" y="53" textAnchor="middle">Yes!</text>
      </g>
    </svg>
  );
}

/** an impulse, going downhill */
export function Runaway() {
  return (
    <div className="cx-art cx-runaway" aria-hidden="true">
      <div className="cx-roll">
      <div className="cx-runaway-ride">
        <Pinch mouth="grin" left={-34} right={-34} />
        <svg viewBox="0 0 300 220" focusable="false">
          <path className="ob-line ob-line-l" d="M6 22H44L84 148H236" />
          <path className="ob ob-glass" d="M52 40H286L254 126H78Z" />
          <path className="ob-thin" d="M66 68H276M72 98H264M118 44L128 122M170 44V122M222 44L210 122" />
          <circle className="ob ob-red" cx="106" cy="182" r="21" />
          <circle className="ob ob-red" cx="220" cy="182" r="21" />
        </svg>
      </div>
      </div>
    </div>
  );
}

export const Chef = () => <Pinch className="cx-art cx-solo" mouth="grin" holdRight={<Fork />} left={6} right={-4} />;
export const Finder = () => <Pinch className="cx-solo cx-finder" mouth="smile" holdLeft={<Lens />} left={-8} right={14} />;

/** forty-five per cent of the way to Tokyo */
export function Plane() {
  return (
    <svg className="cx-art cx-plane" viewBox="0 0 320 200" aria-hidden="true" focusable="false">
      <path className="ob-dash" d="M4 190Q90 180 140 120" />
      <path className="ob ob-paper" d="M112 118Q126 88 168 78L276 44Q306 38 308 54T286 82L186 122Q140 140 112 118Z" />
      <path className="ob ob-red" d="M112 116L96 70L118 66L146 96Z" />
      <path className="ob ob-blue" d="M184 92L148 34L176 26L236 74ZM196 116L204 172L228 164L240 98Z" />
      <circle className="ob ob-glass" cx="272" cy="62" r="8" />
    </svg>
  );
}
