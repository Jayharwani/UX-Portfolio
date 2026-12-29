import * as THREE from "three";
import { TIME, smooth, span, type Now } from "./motion";
import { pencil, type Fine } from "./props";

/* --------------------------------------------------------------------------
   THE PENCIL.

   Once, near the end of the intro, it comes down out of nowhere and writes the
   greeting. The words are uncovered by the page, in step with its tip. Then it
   goes to whoever has his hand up for it, and is the size of a pencil by the
   time it gets there.
   -------------------------------------------------------------------------- */

const TALL = 3.1;
/** from the tip of it to the middle, which is what it turns round */
const MIDDLE = (TALL + 0.83) / 2;
const SLANT = -0.55;
const Z = new THREE.Vector3(0, 0, 1);

export function makeScribe(tall: boolean, q: Fine) {
  /** how hard it is thrown upwards. Upright, the words are level with his head */
  const up = tall ? 3.7 : 2;
  const post = pencil(TALL, q);
  const [tip, middle, hand, size] = [0, 0, 0, 0].map(() => new THREE.Vector3());
  const [held, slant, turn] = [new THREE.Quaternion(), new THREE.Quaternion().setFromAxisAngle(Z, SLANT), new THREE.Quaternion()];
  /** from the middle of it to its tip, the way round it is now */
  const toTip = (much: number) => tip.set(0, -MIDDLE * much, 0).applyQuaternion(post.quaternion);

  /** `greeting` is where the first letter of the words stands, and `grip` is
   *  where the pencil goes afterwards: a place, a turn and a size */
  function step(now: Now, greeting: THREE.Vector3, grip: THREE.Object3D) {
    const { intro, clock, wide } = now;
    const [begin, done] = TIME.write;
    now.wrote = intro ? span(clock, begin, done) : 1;
    grip.matrixWorld.decompose(hand, held, size);
    const fly = intro ? span(clock, done, TIME.catch) : 1;
    if (fly === 1) {
      post.visible = true;
      post.position.copy(hand);
      post.quaternion.copy(held);
      post.scale.copy(size);
      return;
    }
    post.visible = clock > begin - 0.42;
    if (!post.visible) return;
    /* thrown: up a little and over his head, and then down into his hand */
    const go = fly ** 1.2;
    post.quaternion.copy(slant).slerp(held, go).premultiply(turn.setFromAxisAngle(Z, go * Math.PI * 2));
    const much = size.x ** go;
    post.scale.setScalar(much);
    middle.set(greeting.x + wide * now.wrote, greeting.y + 0.36 + Math.sin(now.wrote * 30) * 0.22, 1.6);
    middle.y += (1 - smooth(span(clock, begin - 0.42, begin))) * 9;
    middle.add(tip.set(0, MIDDLE, 0).applyQuaternion(slant));
    hand.add(tip.set(0, MIDDLE * size.x, 0).applyQuaternion(held));
    const from = middle.y;
    middle.lerp(hand, 1 - (1 - go) ** 1.6);
    middle.y = from + up * go + (hand.y - from - up) * go ** 3;
    post.position.copy(middle).add(toTip(much));
  }
  return { post, step };
}
