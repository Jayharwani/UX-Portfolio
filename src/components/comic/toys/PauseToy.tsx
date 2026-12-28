import { useState } from "react";
import { Pinch } from "../Pinch";
import { WaitSign } from "../Held";

type Step = "want" | "wait" | "slept" | "bought";

const SAYS: Record<Step, string> = {
  want: "Go on. It's right there.",
  wait: "That's 45% of your Tokyo flight. Still want it?",
  slept: "Good choice. Pack light.",
  bought: "Fair enough. I only ask once.",
};

/** The product, played straight: one question before you pay, and no guilt
 *  whichever way you answer it. */
export function PauseToy() {
  const [step, setStep] = useState<Step>("want");
  const over = step === "slept" || step === "bought";
  return (
    <div className="cx-pause" data-step={step}>
      <Pinch
        mouth={step === "wait" ? "oh" : step === "bought" ? "flat" : step === "slept" ? "grin" : "smile"}
        bored={step === "bought"}
        right={step === "wait" ? 20 : step === "want" ? 26 : -8}
        left={step === "wait" ? -10 : 8}
        holdRight={step === "wait" ? <WaitSign /> : undefined}
      />
      <p className="cx-bubble" role="status">
        {SAYS[step]}
      </p>
      <div className="cx-pause-row">
        {step === "want" && (
          <button type="button" className="cx-btn cx-btn-red cx-btn-big" onClick={() => setStep("wait")}>
            Buy now &middot; $279
          </button>
        )}
        {step === "wait" && (
          <>
            <button type="button" className="cx-btn cx-btn-sun" onClick={() => setStep("slept")}>
              Sleep on it
            </button>
            <button type="button" className="cx-btn" onClick={() => setStep("bought")}>
              Buy anyway
            </button>
          </>
        )}
        {over && (
          <button type="button" className="cx-btn" onClick={() => setStep("want")}>
            Try again
          </button>
        )}
      </div>
    </div>
  );
}
