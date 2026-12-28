import { useEffect, useRef, type ReactNode } from "react";
import { watch } from "../../lib/look";

/* --------------------------------------------------------------------------
   PINCH.

   A blue crab, because that is Baltimore's animal and because a crab has two
   claws: one for designing and one for shipping. The whole headline is a pair
   of claws. The side points on the shell and the red claw tips are the real
   blue crab's, so it is a particular animal rather than a generic one.

   ONE DRAWING, POSED BY PROPS. Every page of the comic uses this component
   with a different mouth, a different lean and something else to hold, so it
   is always recognisably the same crab and a fix to the shell fixes all of
   them. The colours are the stylesheet's; there is not one in this file.
   -------------------------------------------------------------------------- */

export type Mouth = "smile" | "grin" | "oh" | "flat";

type Props = {
  mouth?: Mouth;
  /** degrees each arm is swung from rest; positive opens outward */
  left?: number;
  right?: number;
  /** what each claw is holding, drawn around its own grip point at 0,0 */
  holdLeft?: ReactNode;
  holdRight?: ReactNode;
  /** half-closed lids, for when it is not impressed */
  bored?: boolean;
  /** plays the snap once; change the value to play it again */
  snap?: number;
  className?: string;
};

function Claw({ holds }: { holds?: ReactNode }) {
  return (
    <>
      <path className="pc-line" d="M0 0C18-6 34-24 40-46" strokeWidth="42" />
      <path className="pc-arm" d="M0 0C18-6 34-24 40-46" strokeWidth="26" />
      <g transform="translate(42 -56) scale(1.12)">
        <g transform="rotate(16 4 -14)">
          <path className="pc-red pc-finger" d="M2-10C30-14 58-34 60-74C62-86 52-88 46-80C36-62 18-46-4-40Z" />
        </g>
        {holds ? <g transform="translate(20 -62)">{holds}</g> : null}
        <path
          className="pc-blue"
          d="M-34 8C-56-26-50-84-8-108C6-116 18-106 12-94C2-74 4-56 14-44C34-34 40-6 24 12C8 28-22 28-34 8Z"
        />
        <path className="pc-red" d="M-8-108C6-116 18-106 12-94C7-84 4-75 4-66C-8-66-24-74-32-84C-26-94-18-102-8-108Z" />
        <path className="pc-shine" d="M-33-28C-35-44-31-54-26-62" strokeWidth="7" />
      </g>
    </>
  );
}

const LEGS = [
  "M112 268Q74 296 62 344",
  "M146 290Q120 322 112 362",
  "M180 300Q168 332 164 370",
];

function Legs() {
  return (
    <>
      {LEGS.map((d) => (
        <g key={d}>
          <path className="pc-line" d={d} strokeWidth="27" />
          <path className="pc-shin" d={d} strokeWidth="12" />
        </g>
      ))}
    </>
  );
}

const MOUTHS: Record<Mouth, ReactNode> = {
  smile: (
    <>
      <path className="pc-line" d="M164 204Q200 242 236 204" strokeWidth="9" />
      <path className="pc-tooth" d="M189 221h22v14q-11 7-22 0Z" />
    </>
  ),
  grin: (
    <>
      <path className="pc-gape" d="M150 194Q200 204 250 194Q246 262 200 262Q154 262 150 194Z" />
      <path className="pc-tongue" d="M168 244Q200 218 232 244Q220 259 200 259Q180 259 168 244Z" />
      <path className="pc-teeth" d="M162 200Q200 207 238 200L236 213Q200 219 164 213Z" />
    </>
  ),
  oh: (
    <>
      <ellipse className="pc-gape" cx="200" cy="224" rx="17" ry="21" />
      <ellipse className="pc-tongue" cx="200" cy="235" rx="9" ry="8" />
    </>
  ),
  flat: <path className="pc-line" d="M170 218Q186 210 200 218T232 216" strokeWidth="9" />,
};

export function Pinch({ mouth = "smile", left = 0, right = 0, holdLeft, holdRight, bored, snap = 0, className }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  useEffect(() => (svg.current ? watch(svg.current) : undefined), []);

  return (
    <svg
      ref={svg}
      className={`pc${className ? ` ${className}` : ""}`}
      viewBox="-40 -30 480 416"
      aria-hidden="true"
      focusable="false"
    >
      <Legs />
      <g transform="translate(400 0) scale(-1 1)">
        <Legs />
      </g>

      <path className="pc-line" d="M164 140L154 80M236 140L246 80" strokeWidth="38" />
      <path className="pc-arm" d="M164 140L154 80M236 140L246 80" strokeWidth="21" />

      {/* the key is what restarts the snap: same claw, new element */}
      <g transform={`translate(330 214) rotate(${right})`}>
        <g className={snap ? "pc-claw pc-snap" : "pc-claw"} key={`r${snap}`}>
          <Claw holds={holdRight} />
        </g>
      </g>
      <g transform={`translate(70 214) scale(-1 1) rotate(${left})`}>
        <g className={snap ? "pc-claw pc-claw-2 pc-snap" : "pc-claw pc-claw-2"} key={`l${snap}`}>
          <Claw holds={holdLeft ? <g transform="scale(-1 1)">{holdLeft}</g> : undefined} />
        </g>
      </g>

      <path
        className="pc-blue pc-shell"
        d="M200 106C268 106 318 130 340 168C352 182 374 190 396 187C383 208 364 219 350 223C342 278 278 314 200 314C122 314 58 278 50 223C36 219 17 208 4 187C26 190 48 182 60 168C82 130 132 106 200 106Z"
      />
      <path className="pc-shade" d="M346 230C336 276 274 309 200 309C126 309 64 276 54 230C82 266 136 285 200 285C264 285 318 266 346 230Z" />
      <path className="pc-shine" d="M92 158C108 141 130 131 150 127" strokeWidth="10" />
      <ellipse className="pc-blush" cx="112" cy="218" rx="22" ry="13" />
      <ellipse className="pc-blush" cx="288" cy="218" rx="22" ry="13" />
      {MOUTHS[mouth]}

      <g className="pc-eyes">
        <circle className="pc-white" cx="153" cy="58" r="45" />
        <circle className="pc-white" cx="247" cy="58" r="45" />
        <g className="pc-pupils">
          <circle className="pc-ink" cx="155" cy="60" r="22" />
          <circle className="pc-ink" cx="245" cy="60" r="22" />
          <circle className="pc-glint" cx="163" cy="51" r="8" />
          <circle className="pc-glint" cx="253" cy="51" r="8" />
          <circle className="pc-glint" cx="147" cy="70" r="3.6" />
          <circle className="pc-glint" cx="237" cy="70" r="3.6" />
        </g>
        {bored ? (
          <>
            <path className="pc-blue" d="M108 58A45 45 0 0 1 198 58Q153 66 108 58Z" />
            <path className="pc-blue" d="M202 58A45 45 0 0 1 292 58Q247 66 202 58Z" />
          </>
        ) : null}
      </g>
    </svg>
  );
}
