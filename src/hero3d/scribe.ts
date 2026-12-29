import * as THREE from "three";
import type { Places } from "./lens";
import { TIME, lerp, smooth, span, type Now } from "./motion";
import { pencil, type Fine } from "./props";

/* --------------------------------------------------------------------------
   THE PENCIL.

   It leans on the J, or on an upright screen holds the shelf up. Once, at the
   end of the intro, it hops up and writes the greeting, and goes back. The
   words are uncovered by the page, in step with its tip.
   -------------------------------------------------------------------------- */

export function makeScribe(tall: boolean, at: Places, q: Fine) {
  const post = pencil(tall ? 6.08 : 3.1, q);
  if (tall) post.position.set(4.3, 0, 0.2);
  else {
    post.position.set(at.J[0] - 0.62, 0.02, 1);
    post.rotation.set(-0.2, 0.2, -0.17);
  }
  const home = post.position.clone();
  const turn = post.rotation.z;
  const tip = new THREE.Vector3();

  /** `moved` is how far the J is from its place, and `greeting` is where the
   *  first letter of the words stands */
  function step(now: Now, moved: THREE.Vector3, greeting: THREE.Vector3) {
    const { intro, clock, wide } = now;
    const [begin, done] = TIME.write;
    now.wrote = intro ? span(clock, begin, done) : 1;
    post.position.copy(home);
    if (!tall) post.position.add(moved);
    const up = intro ? smooth(span(clock, begin - 0.4, begin)) * (1 - smooth(span(clock, done, TIME.end))) : 0;
    /* leaning on a J that is not there yet would give the game away */
    post.visible = tall || !intro || clock > begin - 0.4;
    if (up) {
      tip.set(greeting.x + wide * now.wrote, greeting.y + 0.36 + Math.sin(now.wrote * 30) * 0.22, 1.6);
      post.position.lerp(tip, up);
      post.position.y += Math.sin(up * Math.PI) * 0.5;
      post.position.z += Math.sin(up * Math.PI) * 1.4;
    }
    post.rotation.z = lerp(turn, -0.55, up);
  }
  return { post, step };
}
