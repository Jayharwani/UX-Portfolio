import type { ReactNode } from "react";
import { Pencil } from "./Held";

/* --------------------------------------------------------------------------
   THE PAPER BOAT.

   The whole pitch in one object: a design, folded into something that sails.
   The sheet it is folded from is drawn in the same box as the hull, so the
   last fold of the title sequence lands on exactly the outline the hull has
   and one can be swapped for the other without anybody seeing it happen.
   -------------------------------------------------------------------------- */

/** each step is [the sheet, the flap in front of it], point for point */
export const FOLDS = {
  sheet: ["110,40 300,40 300,40 490,40 490,330 110,330", "110,40 236,40 363,40 490,40 490,41 110,41"],
  half: ["110,190 300,186 300,186 490,190 490,336 110,336", "110,190 236,190 363,190 490,190 490,322 110,322"],
  hat: ["130,300 300,96 300,96 470,300 470,346 130,346", "84,286 233,286 366,286 516,286 516,346 84,346"],
  boat: ["200,262 300,104 300,104 400,262 400,320 200,320", "0,205 140,255 460,255 600,205 470,400 130,400"],
} as const;

export function Boat({ says, sheet, children }: { says?: string; sheet?: boolean; children: ReactNode }) {
  return (
    <>
      <div className="cx-crew">
        <div className="cx-crew-in">{children}</div>
      </div>
      <svg className="cx-hull" viewBox="0 0 600 400" aria-hidden="true" focusable="false">
        <g>
          <path className="cx-base" d="M0 205L140 255H460L600 205L470 400H130Z" />
          <path className="cx-fold-shade" d="M0 205L140 255L130 400ZM600 205L460 255L470 400Z" />
          <path className="cx-crease" d="M140 255L130 400M460 255L470 400" />
          <path className="cx-edge-line" d="M0 205L140 255H460L600 205L470 400H130Z" />
          {says ? (
            <text className="cx-hull-says" x="300" y="307" textAnchor="middle">
              {says}
            </text>
          ) : null}
        </g>
      </svg>
      {sheet ? (
        <svg className="cx-sheet" viewBox="0 0 600 400" aria-hidden="true" focusable="false">
          <polygon className="cx-paper" points={FOLDS.sheet[0]} />
          <polygon className="cx-paper cx-flap" points={FOLDS.sheet[1]} />
          <g className="cx-wire">
            <path pathLength="1" d="M112 92H488" />
            <path pathLength="1" d="M146 128H282V234H146Z" />
            <path pathLength="1" d="M320 140H452" />
            <path pathLength="1" d="M320 176H410" />
            <path pathLength="1" className="cx-wire-btn" d="M330 208H414Q428 208 428 222T414 236H330Q316 236 316 222T330 208Z" />
          </g>
          <g className="cx-nib">
            <g transform="translate(76 -97) scale(1.4)">
              <Pencil />
            </g>
          </g>
        </svg>
      ) : null}
    </>
  );
}
