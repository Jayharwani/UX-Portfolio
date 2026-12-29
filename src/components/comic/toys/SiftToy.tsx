import { useState } from "react";

/* the bands Friction's own case study publishes, and how many bubbles stand
   for each: the count is the fact, the bubbles are only the feeling of it */
const BANDS = [
  { n: "10,000", what: "app reviews a week", left: 23 },
  { n: "3,000", what: "after the first shake", left: 13 },
  { n: "150", what: "after the second", left: 6 },
  { n: "25", what: "problems that keep repeating", left: 3 },
];

const pile = (count: number, from = 0) => Array.from({ length: count }, (_, i) => <i key={i + from} data-paint={(i + from) % 5} />);

/** Shake the sieve and the noise falls through it, a band at a time. */
export function SiftToy() {
  const [step, setStep] = useState(0);
  const band = BANDS[step];
  const lost = step ? BANDS[step - 1].left - band.left : 0;
  const done = step === BANDS.length - 1;
  return (
    <div className="cx-sift">
      {/* what the 3D one lands on, so it has to stay the same element */}
      <div className="cx-sieve-place">
        {/* the key is what replays the shake: same sieve, new element */}
        <div className="cx-sieve" key={step} data-shake={step ? "" : undefined} data-done={done ? "" : undefined} aria-hidden="true">
          <div className="cx-pile cx-pile-lost">{pile(lost, band.left)}</div>
          <div className="cx-pile">{pile(band.left)}</div>
          <span className="cx-mesh" />
        </div>
      </div>
      <p className="cx-sift-count" role="status">
        <b className="cx-letters">{band.n}</b>
        <span>{band.what}</span>
      </p>
      <button type="button" className="cx-btn cx-btn-sun" onClick={() => setStep(done ? 0 : step + 1)}>
        {done ? "Pour it back" : "Shake the sieve"}
      </button>
    </div>
  );
}
