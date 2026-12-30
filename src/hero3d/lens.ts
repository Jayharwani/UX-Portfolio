import * as THREE from "three";
import { frame, type Room } from "../components/comic/frame";
import { LETTERS, type Key } from "./letters";
import { DOWN, TIME, clamp01, rail, smooth, span, type Now, type Pick } from "./motion";
import { RUN, edgeOf, floorOf } from "./stage";

/** Where everything stands: its left foot. Upright the letters are closer, and
 *  the full stop is tucked in under the arm of the Y. */
export type Places = Record<Pick, number>;
export const placesFor = (tall: boolean): Places => (tall ? { J: -5.85, A: -2.1, Y: 1.65, dot: 4.78 } : { J: -7.35, A: -3.6, Y: 0.75, dot: 6.05 });
export const middleOf = (at: Places, k: Key) => at[k] + LETTERS[k].wide / 2;

/** the words, one to a step: how tall an em is, and where each one stands */
export const wordsFor = (tall: boolean) => {
  const em = tall ? 1.5 : 2.15;
  const across = tall ? [0.5, -0.5, -0.9] : [1.7, -2.5, -0.5];
  return { em, at: across.map((x, k) => new THREE.Vector3(x, floorOf(tall, k + 1), edgeOf(tall) + RUN * k + 2.5)) };
};
/** and how wide each of them is, in ems */
const WIDE = [4.07, 3.1, 1.61];

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const SLOPE = Math.tan((13 * Math.PI) / 180);
/** upright, how high up the middle of the picture is: half way up to the globe */
const MIDDLE = 6.1;

export function makeLens(tall: boolean, at: Places) {
  const camera = new THREE.PerspectiveCamera(26, 1, 0.05, 160);
  const { em, at: words } = wordsFor(tall);
  /** where the camera is, and what it looks at: at rest, in the intro, and on
   *  the way down */
  let rest = [V(), V()];
  let intro = [rail([0, 1], rest), rail([0, 1], rest)];
  let down = intro;

  /** Fit the name to the window. Cheap, so it can run on every resize. */
  const fit = (width: number, height: number, room: Room) => {
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    /** how far back to stand so that this much fits */
    const see = (wide: number, high: number) => Math.max(wide / 2 / SLOPE / camera.aspect, high / 2 / SLOPE);
    const { unit, lift } = frame(width, height, room);
    const far = see(0, height / unit);
    /* it stands a long way off an upright one, and has to go further round it to
       see as much of the insides of the letters */
    rest = tall ? [V(far * -0.06, far * 0.075 + MIDDLE - lift, far), V(0, MIDDLE - lift)] : [V(-2.2, 4.6 - lift, far), V(0, 2.5 - lift)];

    const [J, A, Y] = [middleOf(at, "J"), middleOf(at, "A"), middleOf(at, "Y")];
    /* while Jay is in the air it stands back and looks up, and settles once he
       has the pencil */
    const flip = frame(width, height, room, true);
    const raise = lift - flip.lift;
    const air = [V(rest[0].x, rest[0].y + raise, see(0, height / flip.unit)), V(rest[1].x, rest[1].y + raise)];
    const times = [TIME.J - 0.1, TIME.A, TIME.Y, TIME.dot, TIME.write[0], TIME.vault + 0.3, TIME.grab + 0.5];
    intro = [
      tall
        ? [V(J - 1.6, 4, see(6, 16)), V((J + A) / 2 - 1.6, 5, see(9.6, 16)), V((J + Y) / 2 - 2, 6.5, see(13, 16)), V(far * -0.05, far * 0.07 + MIDDLE, far * 0.96), air[0], air[0], rest[0]]
        : [V(J - 1.6, 2, see(6, 9.4)), V((J + A) / 2 - 1.2, 2.3, see(10, 9.8)), V((J + Y) / 2 - 1, 2.9, see(14.5, 10.2)), V(-1.6, 3.8, far * 0.96), air[0], air[0], rest[0]],
      tall
        ? [V(J, 6), V((J + A) / 2, 6), V((J + Y) / 2, 6), V(0, MIDDLE), air[1], air[1], rest[1]]
        : [V(J, 3.7), V((J + A) / 2, 3.7), V((J + Y) / 2, 3.6), V(-0.2, 2.9), air[1], air[1], rest[1]],
    ].map((stops) => rail(times, stops));

    /* a close look at each word as the ball gets to it, and then back until
       the whole sentence is there, one word to a line */
    const close = words.map((w, k) => {
      const x = k === 2 ? w.x + 1.2 : w.x * (tall ? 1 : 0.45);
      const back = Math.max(17, see(WIDE[k] * em * 1.3 + (k === 2 ? 3 : 0), 0));
      return [V(x, w.y + 4.2, w.z + back), V(x, w.y + 2.1, w.z)];
    });
    const middle = V(tall ? 0.1 : 0.2, words[1].y + (tall ? 1.6 : -0.4), words[1].z);
    const whole = [V(middle.x - (tall ? 0 : 1.5), middle.y + (tall ? 9 : 8), middle.z + see(tall ? 8.2 : 15, tall ? 22 : 17)), middle];
    down = [0, 1].map((n) => rail([0, ...DOWN.words, DOWN.hold], [rest[n], ...close.map((c) => c[n]), whole[n]]));
  };

  const [pos, aim, to] = [V(), V(), V()];
  const step = ({ intro: opening, clock, look, dive }: Now) => {
    if (opening) {
      intro[0](clock, pos);
      intro[1](clock, aim);
    } else {
      pos.copy(rest[0]);
      pos.x += look.x * 2.4;
      pos.y += look.y;
      aim.copy(rest[1]);
      if (dive) {
        /* a little behind the ball, or it leaves by the top between words */
        const late = dive - 0.04 * (1 - span(dive, DOWN.words[2] - 0.02, DOWN.hold));
        const much = smooth(clamp01(dive / 0.12));
        pos.lerp(down[0](late, to), much);
        aim.lerp(down[1](late, to), much);
      }
    }
    camera.position.copy(pos);
    camera.lookAt(aim);
    camera.updateMatrixWorld();
  };
  const sight = V();
  return {
    camera,
    aim,
    fit,
    step,
    /** where it stands when nobody is pointing at anything */
    settle() {
      camera.position.copy(rest[0]);
      camera.lookAt(rest[1]);
      camera.updateMatrixWorld();
    },
    /** a point this far in front of the glass, now */
    before: (far: number, out: THREE.Vector3) => out.copy(aim).sub(pos).setLength(far).add(pos),
    /** and the same thing at the very start of the intro */
    first: (far: number, out: THREE.Vector3) => {
      intro[0](0, out);
      return out.add(intro[1](0, sight).sub(out).setLength(far));
    },
    /** how far the view has gone from where it rests: the sun goes with it */
    gone: (out: THREE.Vector3) => out.set(0, aim.y - rest[1].y, Math.max(0, aim.z)),
  };
}
export type Lens = ReturnType<typeof makeLens>;
