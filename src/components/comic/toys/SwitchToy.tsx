import { useState } from "react";

/** The real prototype, photographed with its real switch off and then on. The
 *  second screen wipes over the first on a diagonal, the way a page turns. */
export function SwitchToy() {
  const [on, setOn] = useState(false);
  return (
    <div className="cx-switch" data-on={on ? "" : undefined}>
      <div className="cx-phone">
        <img src="/comic/switch-off.webp" width="640" height="1210" alt="The delivery app with Healthy off: a smash burger and no nutrition." />
        <img
          className="cx-phone-over"
          src="/comic/switch-on.webp"
          width="640"
          height="1210"
          alt={on ? "The same app with Healthy on: a burrito bowl scored 79, with 52 grams of protein." : ""}
        />
      </div>
      <div className="cx-switch-side">
        <button type="button" role="switch" aria-checked={on} aria-label="Healthy mode" className="cx-toggle" onClick={() => setOn((v) => !v)}>
          <span />
        </button>
        <p aria-hidden="true">{on ? "Healthy: on" : "Flip me"}</p>
      </div>
    </div>
  );
}
