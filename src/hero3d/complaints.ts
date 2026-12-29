import * as THREE from "three";
import { roundBox } from "./forms";
import { Pile, TOKENS as T, put, solid, stand, toy } from "./kit";
import { gloss } from "./paint";
import { CRASH, SLOW, UGH, WHY } from "./words";

/* --------------------------------------------------------------------------
   WHAT PEOPLE SAY, AND WHAT CATCHES IT.

   The A is Friction: ten thousand reviews sifted to the complaints that keep
   coming back. Four of them fall into the sieve, big enough to read, and they
   are the ones its own page uses.
   -------------------------------------------------------------------------- */

const SAID = [[CRASH, T.paper], [SLOW, T.lilac], [UGH, T.sun], [WHY, T.glass]] as const;
const [WIDE, HIGH] = [1.2, 0.54];
/** the lettering's share of the picture, and the picture's size per word */
const [ACROSS, DOWN] = [384, 172];

/** all four words in ink on white, one above another, so the paint of the
 *  bubble shows through and it is one picture to upload */
function print() {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [ACROSS, DOWN * SAID.length];
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#fff";
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.fillStyle = T.ink;
  SAID.forEach(([{ middle, d }], i) => {
    c.setTransform(1.06, 0, 0, 1.06, ACROSS / 2, (i + 0.5) * DOWN);
    c.translate(-middle[0], -middle[1]);
    c.fill(new Path2D(d));
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

/** `parent` is the A. Give what comes back a number that keeps growing. */
export function complaints(parent: THREE.Group) {
  const material = toy(print());
  const said = SAID.map(([, paint], i) => {
    const skin = gloss(paint, { rough: 0.5, coat: 0.25, glow: 0.08 });
    const shape = new Pile()
      .add(roundBox(WIDE, HIGH, 0.26, 0.12, 4), skin)
      .add(solid(new THREE.ConeGeometry(0.15, 0.36, 4), true), skin, put([-0.28, -0.33, 0], [0, Math.PI / 4, Math.PI + 0.35], [1, 1, 0.7]))
      .shape();
    /* straight on, and never off the edge of its own word into the next one */
    const at = shape.attributes.position;
    const inside = (x: number) => Math.min(0.97, Math.max(0.03, x + 0.5));
    const uv = Array.from({ length: at.count }, (_, n) => [inside(at.getX(n) / WIDE), 1 - (i + 1 - inside(at.getY(n) / HIGH)) / SAID.length]);
    shape.setAttribute("uv", new THREE.Float32BufferAttribute(uv.flat(), 2));
    const bubble = stand(new THREE.Mesh(shape, material));
    parent.add(bubble);
    return { bubble, side: i % 2 ? 1 : -1 };
  });

  return (fall: number) =>
    said.forEach(({ bubble, side }, i) => {
      const f = (fall * 0.62 + i / said.length) % 1;
      bubble.position.set(2.1 + side * (0.1 + 0.16 * Math.sin(f * 5 + i)), 6.2 - 2.85 * (0.8 * f + 0.2 * f * f), 1);
      bubble.rotation.set(0.05, side * 0.26 * Math.sin(f * 4), side * (0.24 - f * 0.44));
      bubble.scale.setScalar(Math.min(1, f * 9, (1 - f) * 7));
    });
}
