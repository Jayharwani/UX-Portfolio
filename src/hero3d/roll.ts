import { clamp01 } from "./motion";

/* --------------------------------------------------------------------------
   THE WEIGHT OF THE BALL.

   It does not copy the scroll, it is pulled along by it, like something heavy
   on a string: it starts softly, goes on for about half a second after the wheel
   has stopped, and has a top speed, so that one hard flick is still a ride. For
   somebody who has scrolled on past the end of it there is no limit, and it is
   over at once.
   -------------------------------------------------------------------------- */

/** how hard the string pulls, and how much of the way it may go in a second:
 *  down, back up, and for somebody who has gone on ahead */
const PULL = { near: 5, past: 11 };
const FAST = { down: 0.27, up: 0.6, past: 4 };
/** in steps this long, however long a frame is, or a slow machine would have it
 *  bouncing on the end of the string */
const TICK = 0.008;
/** how long the page may take to find its place when it has just been opened */
const NEW = 0.6;

export function makeRoll(at: number) {
  let by = 0;
  let age = 0;
  let rush = false;
  const roll = {
    at,
    /** `to` is where the page is, 0 to 1, and `past` that it is further than that */
    step(to: number, past: boolean, dt: number) {
      age += dt;
      if (age < NEW) return roll.jump(to);
      past ||= rush;
      const pull = past ? PULL.past : PULL.near;
      const fast = past ? FAST.past : to < roll.at ? FAST.up : FAST.down;
      const n = Math.ceil(dt / TICK);
      const h = dt / n;
      for (let i = 0; i < n; i++) {
        by += ((to - roll.at) * pull * pull - 2 * pull * by) * h;
        by = Math.min(fast, Math.max(-fast, by));
        roll.at = clamp01(roll.at + by * h);
      }
      if (Math.abs(to - roll.at) < 0.0004 && Math.abs(by) < 0.004) roll.jump(to);
    },
    jump(to: number) {
      roll.at = to;
      by = 0;
      rush = false;
    },
    hurry: () => void (rush = true),
  };
  return roll;
}
