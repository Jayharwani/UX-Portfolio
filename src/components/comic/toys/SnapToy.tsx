import { useEffect, useState } from "react";
import { Pinch } from "../Pinch";

/* the money on the app's own first screen, and in its case study: 2,500 less
   the bills is 1,195, and that over the 14 days until payday is 85 */
const BALANCE = 2500;
const TODAY = 85;
/** each is a piece of the shape, from one angle to another. Rent is its true
 *  48 percent. The other is bigger than its 4, or nobody would see it */
const BILLS = [
  { name: "Rent", cost: 1200, from: -112, to: 61 },
  { name: "Wifi, phone", cost: 105, from: 22, to: 74 },
];
const usd = (n: number) => `$${n.toLocaleString("en-US")}`;

/** the app's nine-sided shape, or the part of it between two angles */
function edge(from: number, to: number) {
  const steps = Math.round((to - from) / 4);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
    const r = 100 + 7 * Math.cos(9 * a);
    return `${(r * Math.cos(a)).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)}`;
  }).join("L");
}
const WHOLE = `M${edge(0, 356)}Z`;
const PIECES = BILLS.map(({ from, to }) => ({ off: `M0 0L${edge(from, to)}Z`, rest: `M0 0L${edge(to, from + 360)}Z` }));
/** how long a piece hangs in the air before the shape closes, and how long what
 *  is left stays up before it is shared out */
const [SNAP, SHARE] = [620, 1500];

/** Take the bills off the balance, and see what a day is really worth. */
export function SnapToy() {
  const [gone, setGone] = useState<number[]>([]);
  const [off, setOff] = useState<number | null>(null);
  const [shared, setShared] = useState(false);
  const all = gone.length === BILLS.length;

  useEffect(() => {
    if (off === null && (!all || shared)) return;
    const next = window.setTimeout(() => (off === null ? setShared(true) : setOff(null)), off === null ? SHARE : SNAP);
    return () => clearTimeout(next);
  }, [off, all, shared]);

  const take = (i: number) => {
    setOff(i);
    setGone((g) => [...g, i]);
  };
  const again = () => {
    setGone([]);
    setShared(false);
  };
  const left = gone.reduce((n, i) => n - BILLS[i].cost, BALANCE);
  const [sum, says] = shared ? [TODAY, "to spend today"] : all ? [left, "for 14 days"] : gone.length ? [left, "left so far"] : [left, "in your account"];
  const shape = off === null ? WHOLE : PIECES[off].rest;

  return (
    <div className="cx-snap" data-left={BILLS.length - gone.length + (off === null ? 0 : 1)} data-off={off === null ? undefined : ""}>
      <div className="cx-snap-stage">
        <div className="cx-snap-shape">
          <svg viewBox="-116 -116 232 232" aria-hidden="true" focusable="false">
            <path className="ob ob-moss" d={shape} />
            <path className="ob-green" d={shape} transform="translate(-3 -5) scale(0.9)" />
            <path className="ob-shine" d="M-70 -26Q-62 -56 -34 -68" />
          </svg>
          {off === null ? null : (
            <svg className="cx-snap-off" key={off} viewBox="-116 -116 232 232" aria-hidden="true" focusable="false">
              <path className="ob ob-mint" d={PIECES[off].off} />
            </svg>
          )}
          <p role="status" key={sum}>
            <b className="cx-letters">{usd(sum)}</b>
            <span>{says}</span>
          </p>
        </div>
      </div>
      <div className="cx-snap-row">
        {shared ? (
          <>
            <Pinch className="cx-snapper" mouth="grin" left={-12} right={-12} snap={1} />
            <button type="button" className="cx-again" onClick={again}>
              Put them back
            </button>
          </>
        ) : (
          BILLS.map((b, i) => (
            <button type="button" key={b.name} className="cx-btn cx-bill" data-gone={gone.includes(i) ? "" : undefined} disabled={gone.includes(i) || off !== null} onClick={() => take(i)}>
              <span>{b.name}</span>
              <b>&minus;{usd(b.cost)}</b>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
