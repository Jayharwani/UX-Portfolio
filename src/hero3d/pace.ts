/** The first second after the intro says whether this machine can keep up. If
 *  not, the picture gets one step simpler and is asked again: fewer pixels,
 *  then a smaller shadow, then no lacquer, then no lamps by day. */
const SLOW = 22;
const STEPS = 4;

export function keepPace(simpler: (level: number) => void) {
  let [time, frames, level, done] = [0, 0, 0, false];
  return {
    level: () => level,
    frame(ms: number) {
      if (done) return;
      time += ms;
      frames++;
      if (time < 1000) return;
      done = time / frames < SLOW || level === STEPS;
      if (!done) simpler(++level);
      time = frames = 0;
    },
  };
}
