import { useCallback, useEffect, useRef, useState } from "react";
import type { Moment } from "../../hero3d/mountHero";

/* What Pinch says on the cover. One bubble at a time, none while he is busy,
   and a pause after each, or he turns into a pop-up. */

export const HELLO = "Hi, I'm Pinch! Please mind the claws.";
const POPPED = ["Feedback applied.", "final_v7_FINAL.", "Can we see the first one again?"];
const POKED = "Could this have been an email?";
const AGAIN = "Nice. Can it pop more?";

const LASTS = 2600;
const PAUSE = 3000;

export function useSpeech() {
  const [said, setSaid] = useState<{ line: string; lasts: number } | null>(null);
  const quiet = useRef(0);
  const pops = useRef(0);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const say = useCallback((moment: Moment) => {
    const now = performance.now();
    if (now < quiet.current) return;
    /* the lines are a sequence, so one he had no chance to say still comes next */
    const line = moment === "hello" ? HELLO : moment === "poke" ? POKED : moment === "again" ? AGAIN : POPPED[Math.min(pops.current++, 2)];
    const lasts = moment === "hello" ? 3800 : LASTS;
    quiet.current = now + lasts + PAUSE;
    setSaid({ line, lasts });
    timer.current = window.setTimeout(() => setSaid(null), lasts);
  }, []);
  return { said, say };
}
