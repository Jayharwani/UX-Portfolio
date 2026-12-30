import * as THREE from "three";
import { frame, type Room } from "../components/comic/frame";
import { LETTERS, type Key } from "./letters";
import { TIME, clamp01, lerp, rail, smooth, span, type Now, type Pick } from "./motion";
import type { Way } from "./way";

/** Where everything stands: its left foot. Upright the letters are closer, and
 *  the full stop is tucked in under the arm of the Y. */
export type Places = Record<Pick, number>;
export const placesFor = (tall: boolean): Places => (tall ? { J: -5.85, A: -2.1, Y: 1.65, dot: 4.78 } : { J: -7.35, A: -3.6, Y: 0.75, dot: 6.05 });
export const middleOf = (at: Places, k: Key) => at[k] + LETTERS[k].wide / 2;

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const SLOPE = Math.tan((13 * Math.PI) / 180);
/** upright, how high up the middle of the picture is: half way up to the globe */
const MIDDLE = 6.1;

/** the way down is worked out in this many pieces, and blurred over this many of
 *  them to either side */
const CELLS = 500;
const BLUR = 34;

export function makeLens(tall: boolean, at: Places, way: Way, edge: number) {
  const camera = new THREE.PerspectiveCamera(26, 1, 0.05, 160);
  /** where the camera is, and what it looks at, at rest and in the intro. Then the
   *  way down: what it looks at, how far back it is, and where from */
  let rest = [V(), V()];
  let intro = [rail([0, 1], rest), rail([0, 1], rest)];
  let ride: number[][] = [];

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

    /* on the way down it goes after a blurred copy of where the ball goes, so that
       it drifts where the ball turns, and ends on the finished sentence */
    const [settle, begin] = tall ? [11, 12] : [15, 24];
    const end = see(way.wide * (tall ? 1.1 : 1.08), tall ? 15 : 11);
    /* upright there is a lot of picture, and more to see above the words */
    const over = tall ? 0.8 + end * SLOPE * 0.3 : 1.75;
    const close = tall ? Math.min(rest[0].z, see(12.5, 0)) : rest[0].z;
    const own = V();
    const rows = Array.from({ length: CELLS + 1 }, (_, i) => {
      const s = (i / CELLS) * way.long;
      /* a little behind it in the middle, so as to look where it is going */
      way.where(Math.max(0, s - (tall ? 0.6 : 1.4) * span(s, 3, 8) * (1 - span(s, way.long - 14, way.long - 6))), own);
      const a = smooth(span(s, 0, settle));
      const b = smooth(span(s, way.long - begin, way.long - (tall ? 1 : 3)));
      return [
        lerp(lerp(rest[1].x, own.x * (tall ? 0.5 : 0.42), a), way.middle, b),
        lerp(lerp(rest[1].y, own.y + (tall ? 3 : 1), a), way.top + over, b),
        lerp(lerp(rest[0].z, close + edge, a), end + edge, b),
        lerp(lerp(rest[0].x - rest[1].x, -0.6, a), 0, b),
        lerp(lerp(rest[0].y - rest[1].y, 2.6, a), tall ? 6.4 : 5.6, b),
      ];
    });
    const soft = rows.map((_, i) => {
      const sum = [0, 0, 0, 0, 0];
      let all = 0;
      for (let j = -BLUR; j <= BLUR; j++) {
        const w = Math.exp(-4.5 * (j / BLUR) ** 2);
        all += w;
        rows[Math.max(0, Math.min(CELLS, i + j))].forEach((v, c) => (sum[c] += v * w));
      }
      return sum.map((v) => v / all);
    });
    /* a blur moves the two ends, which are not allowed to move */
    const [first, last] = [0, CELLS].map((i) => rows[i].map((v, c) => v - soft[i][c]));
    ride = soft.map((row, i) => row.map((v, c) => v + first[c] * (1 - smooth(clamp01((i / CELLS) * 4))) + last[c] * smooth(clamp01((i / CELLS - 0.75) * 4))));
  };

  /** where the camera is once the ball has rolled this far */
  const now = [0, 0, 0, 0, 0];
  const follow = (far: number) => {
    const x = clamp01(far / way.long) * CELLS;
    const i = Math.min(CELLS - 1, Math.floor(x));
    for (let c = 0; c < 5; c++) now[c] = lerp(ride[i][c], ride[i + 1][c], x - i);
    const [ax, ay, z, dx, dy] = now;
    aim.set(ax, ay, lerp(0, edge, smooth(x / CELLS)));
    pos.set(ax + dx, ay + dy, z);
  };

  const [pos, aim] = [V(), V()];
  const step = ({ intro: opening, clock, look, dive, far }: Now) => {
    if (opening) {
      intro[0](clock, pos);
      intro[1](clock, aim);
    } else {
      follow(far);
      const free = 1 - smooth(span(dive, 0, 0.12));
      pos.x += look.x * 2.4 * free;
      pos.y += look.y * free;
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
    /** a point this far in front of the glass, at the very start of the intro */
    first: (far: number, out: THREE.Vector3) => {
      intro[0](0, out);
      return out.add(intro[1](0, sight).sub(out).setLength(far));
    },
    /** how far the view has gone from where it rests: the sun goes with it */
    gone: (out: THREE.Vector3) => out.set(aim.x - rest[1].x, aim.y - rest[1].y, Math.max(0, aim.z)),
  };
}
export type Lens = ReturnType<typeof makeLens>;
