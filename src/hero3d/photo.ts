import * as THREE from "three";
import { TOKENS as T } from "./kit";

/* --------------------------------------------------------------------------
   A CUT-OUT OF ONE TOY.

   Taken from the running scene and in its own light, so there is no picture to
   download and none to keep up to date. The page drops these into the
   chapters. Take one just before a normal frame: that frame paints over it, in
   the same turn, and nobody sees a flash.
   -------------------------------------------------------------------------- */

export interface Photo {
  canvas: HTMLCanvasElement;
  /** how much of the picture is toy, across and down: the rest is its shadow */
  wide: number;
  high: number;
}
const SPAN = 0.76;

export function takePhoto(renderer: THREE.WebGLRenderer, scene: THREE.Scene, toy: THREE.Object3D[], px: number): Photo {
  const { width, height } = renderer.domElement;
  const dpr = renderer.getPixelRatio();
  const side = Math.min(px, width, height);

  const box = new THREE.Box3();
  for (const part of toy) {
    part.updateWorldMatrix(true, true);
    box.expandByObject(part);
  }
  const size = box.getSize(new THREE.Vector3());
  const middle = box.getCenter(new THREE.Vector3());
  const eye = new THREE.PerspectiveCamera(20, 1, 0.1, 80);
  const far = (Math.max(size.x, size.y) * 0.56) / Math.tan(Math.PI / 18) + size.z / 2;
  eye.position.copy(middle).add(new THREE.Vector3(-0.16 * far, 0.2 * far, far));
  eye.lookAt(middle);
  eye.updateMatrixWorld();

  /* what of the picture the toy fills, from its own points: a box round it is
     a good deal bigger than it is */
  const seen = new THREE.Box2();
  const at = new THREE.Vector3();
  const place = new THREE.Matrix4();
  const mine = new Set<THREE.Object3D>();
  for (const part of toy) {
    part.traverse((o) => {
      mine.add(o);
      if (!(o instanceof THREE.Mesh)) return;
      const points = o.geometry.attributes.position;
      const many = o instanceof THREE.InstancedMesh ? o.count : 1;
      for (let n = 0; n < many; n++) {
        place.copy(o.matrixWorld);
        if (o instanceof THREE.InstancedMesh) {
          o.getMatrixAt(n, place);
          place.premultiply(o.matrixWorld);
        }
        for (let i = 0; i < points.count; i += 3) {
          at.fromBufferAttribute(points, i).applyMatrix4(place).project(eye);
          seen.expandByPoint(at as unknown as THREE.Vector2);
        }
      }
    });
  }

  /* only meshes. Hiding a light would have every shader made again */
  const hidden: THREE.Object3D[] = [];
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !o.visible || mine.has(o)) return;
    o.visible = false;
    hidden.push(o);
  });
  const sky = scene.background;
  scene.background = null;
  renderer.setClearColor(0, 0);
  renderer.setViewport(0, 0, side / dpr, side / dpr);
  renderer.setScissor(0, 0, side / dpr, side / dpr);
  renderer.setScissorTest(true);
  /* or it would be standing in the shadow of a letter that is not there */
  renderer.shadowMap.needsUpdate = true;
  renderer.render(scene, eye);
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, width / dpr, height / dpr);
  scene.background = sky;
  for (const o of hidden) o.visible = true;

  const [w, h] = [(seen.max.x - seen.min.x) / 2, (seen.max.y - seen.min.y) / 2];
  const whole = Math.max(w, h) / SPAN;
  const out = Math.round(whole * side);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = out;
  const c = canvas.getContext("2d")!;
  c.shadowColor = `${T.ink}40`;
  c.shadowBlur = out * 0.045;
  c.shadowOffsetY = out * 0.05;
  const left = ((seen.min.x + seen.max.x) / 4 + 0.5 - whole / 2) * side;
  const top = (0.5 - (seen.min.y + seen.max.y) / 4 - whole / 2) * side;
  /* the corner that was drawn in is the bottom left one */
  c.drawImage(renderer.domElement, 0, height - side, side, side, -left, -top, side, side);
  return { canvas, wide: w / whole, high: h / whole };
}
