import { useState } from "react";
import { Pinch } from "../Pinch";

/* the balance and the bills in the app's own first screen: 2,500 less 650
   less 120 is the 1,730 it shows */
const BALANCE = 2500;
const BILLS = [
  { name: "Rent", cost: 650 },
  { name: "Wifi", cost: 120 },
];
const usd = (n: number) => `$${n.toLocaleString("en-US")}`;

/** Snip off what is already spoken for and see what is really yours. */
export function SnipToy() {
  const [cut, setCut] = useState<string[]>([]);
  const left = BILLS.reduce((n, b) => (cut.includes(b.name) ? n - b.cost : n), BALANCE);
  const done = cut.length === BILLS.length;
  return (
    <div className="cx-snip">
      <p className="cx-note" role="status" data-done={done ? "" : undefined}>
        <span>{done ? "What's safe to spend" : "What your bank says"}</span>
        <b className="cx-letters">{usd(left)}</b>
      </p>
      <div className="cx-tags">
        {done ? <Pinch className="cx-snipper" mouth="grin" left={-12} right={-12} snap={1} /> : null}
        {BILLS.map((b) => (
          <button
            type="button"
            key={b.name}
            className="cx-tag"
            data-cut={cut.includes(b.name) ? "" : undefined}
            disabled={cut.includes(b.name)}
            onClick={() => setCut((c) => [...c, b.name])}
          >
            <span>{b.name}</span>
            <b>{usd(b.cost)}</b>
            <em>Snip</em>
          </button>
        ))}
      </div>
      <button type="button" className="cx-again" onClick={() => setCut([])} disabled={!cut.length}>
        Tape them back on
      </button>
    </div>
  );
}
