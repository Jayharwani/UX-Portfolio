import type { ReactNode } from "react";

/** One frame of a strip. `cut` names the edges that lean, so neighbours share
 *  a slanted gutter the way frames on a comic page do.
 *
 *  `out` is drawn over the frame instead of inside it. Letting one thing per
 *  page break its border is the oldest trick a comic has for depth. */
export function Panel({
  say,
  cut,
  tone,
  out,
  children,
}: {
  say: string;
  cut?: "right" | "left" | "both";
  tone?: "paper" | "sun" | "sky" | "ink";
  out?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="cx-panel" data-cut={cut} data-tone={tone}>
      <div className="cx-cell">
        <p className="cx-caption">{say}</p>
        {children}
      </div>
      {out}
    </div>
  );
}

/** the spiky one, for a number worth shouting */
export function Burst({ big, small, tone = "red" }: { big: string; small: string; tone?: "red" | "sun" }) {
  return (
    <div className="cx-burst" data-tone={tone}>
      <svg viewBox="0 0 220 200" aria-hidden="true" focusable="false">
        <path d="M110 6L128 44L166 20L164 62L210 58L182 94L216 122L172 130L182 176L142 154L122 194L100 156L58 182L62 136L10 138L42 104L6 72L52 66L42 22L84 46Z" />
      </svg>
      <p>
        <b>{big}</b>
        <span>{small}</span>
      </p>
    </div>
  );
}
