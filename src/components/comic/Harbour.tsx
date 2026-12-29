/* --------------------------------------------------------------------------
   BALTIMORE, AS A BACKDROP.

   A row of rowhouses along the harbour: flat roofs, a cornice, three windows,
   white marble steps. It is scenery, so it is drawn in two tones and a thinner
   line than anything in front of it: the street after dark, with some of the
   lights on.
   -------------------------------------------------------------------------- */

/** width, height, tone, and which windows are lit after dark */
const HOUSES: [w: number, h: number, tone: "a" | "b" | "c", lit: number[]][] = [
  [104, 150, "a", [1]],
  [96, 172, "b", [0, 4]],
  [110, 142, "c", [2, 3]],
  [98, 164, "a", [5]],
  [104, 184, "b", [1, 2]],
  [92, 150, "c", [0]],
  [112, 168, "a", [3, 4]],
  [98, 140, "b", [2]],
  [104, 178, "c", [0, 5]],
  [96, 156, "a", [1, 3]],
  [108, 170, "b", [4]],
  [98, 146, "c", [0, 2]],
  [104, 160, "a", [5]],
  [100, 176, "b", [1, 4]],
];

const FLOOR = 200;
const WIDE = HOUSES.reduce((n, [w]) => n + w, 0);

function House({ x, w, h, tone, lit }: { x: number; w: number; h: number; tone: string; lit: number[] }) {
  const top = FLOOR - h;
  const cols = [0.2, 0.5, 0.8].map((f) => x + w * f);
  return (
    <g>
      <path className={`hb hb-${tone}`} d={`M${x} ${top}h${w}V${FLOOR}h${-w}Z`} />
      <path className="hb hb-trim" d={`M${x - 3} ${top - 9}h${w + 6}v11h${-w - 6}Z`} />
      {[0, 1].map((row) =>
        cols.map((cx, c) => {
          const n = row * 3 + c;
          /* the ground floor's middle opening is the front door */
          if (row === 1 && c === 1) return null;
          return (
            <path
              key={n}
              className={lit.includes(n) ? "hb hb-win hb-lit" : "hb hb-win"}
              d={`M${cx - 9} ${top + 22 + row * (h * 0.42)}h18v28h-18Z`}
            />
          );
        }),
      )}
      <path className="hb hb-door" d={`M${cols[1] - 10} ${FLOOR - 46}h20V${FLOOR - 8}h-20Z`} />
      <path className="hb hb-trim" d={`M${cols[1] - 16} ${FLOOR - 8}h32v8h-32Z`} />
    </g>
  );
}

export function Harbour() {
  let x = 0;
  return (
    <svg
      className="cx-harbour"
      viewBox={`0 0 ${WIDE} ${FLOOR}`}
      aria-hidden="true"
      focusable="false"
    >
      <g id="cx-row">
        {HOUSES.map(([w, h, tone, lit], i) => {
          const at = x;
          x += w;
          return <House key={i} x={at} w={w} h={h} tone={tone} lit={lit} />;
        })}
      </g>
      {/* the same row again on either side, for a screen wider than one of
          them. A window that lights up in the middle lights up in all three */}
      <use href="#cx-row" x={-WIDE} />
      <use href="#cx-row" x={WIDE} />
    </svg>
  );
}
