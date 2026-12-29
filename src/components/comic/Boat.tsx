import type { ReactNode } from "react";

/** The paper boat, drawn. `says` is written on the side of it. */
export function Boat({ says, children }: { says?: string; children: ReactNode }) {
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
    </>
  );
}
