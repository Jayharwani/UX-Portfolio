import { useCallback, useEffect, useRef, useState } from "react";
import type { Moment } from "../../hero3d/mountHero";

/* What Pinch says on the cover. One bubble at a time. Something you did gets
   an answer there and then; something you only pointed at waits its turn. */

const LINES: Record<Moment, string> = {
  hello: "Hi, I’m Pinch. I guard the buy button.",
  poke: "Could this have been an email?",
  night: "Working late? Must be due tomorrow.",
  day: "Morning. Is it Friday yet?",
  stop: "Sleep on it.",
};
const LASTS = 2600;

export interface Said {
  line: string;
  /** a new one each time, so that saying a thing twice shows it twice */
  no: number;
}

export function useSpeech() {
  const [said, setSaid] = useState<Said | null>(null);
  const timer = useRef(0);
  const count = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const say = useCallback((moment: Moment) => {
    if (moment === "stop" && timer.current) return;
    window.clearTimeout(timer.current);
    setSaid({ line: LINES[moment], no: ++count.current });
    timer.current = window.setTimeout(() => {
      timer.current = 0;
      setSaid(null);
    }, LASTS);
  }, []);
  return { said, say };
}
