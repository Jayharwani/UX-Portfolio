import * as THREE from "three";
import glyphs from "./glyphs.json";
import { TOKENS as T, flatGlyph, mix, solid, vinyl } from "./kit";
import { lerp } from "./motion";

/* The paper boat: ten points, flat faces, ink on the folds. */
const POINTS: Record<string, [number, number, number]> = {
  bow: [-300, 150, 0],
  stern: [300, 150, 0],
  frontLeft: [-160, 100, 78],
  frontRight: [160, 100, 78],
  backLeft: [-160, 100, -78],
  backRight: [160, 100, -78],
  keelLeft: [-172, -80, 22],
  keelRight: [172, -80, 22],
  underLeft: [-172, -80, -22],
  underRight: [172, -80, -22],
};
const FOLDS = [
  ["bow", "frontLeft"],
  ["frontLeft", "frontRight"],
  ["frontRight", "stern"],
  ["bow", "keelLeft"],
  ["keelLeft", "keelRight"],
  ["keelRight", "stern"],
  ["frontLeft", "keelLeft"],
  ["frontRight", "keelRight"],
  ["bow", "backLeft"],
  ["backLeft", "backRight"],
  ["backRight", "stern"],
];

export function makeBoat(crew: THREE.Group) {
  const group = new THREE.Group();
  const black = solid(T.ink);
  const side = THREE.DoubleSide;
  const front = vinyl(T.paper, mix(T.paper, T.inkSoft, 0.18), { faceted: true, side });
  const flank = vinyl(mix(T.paper, T.inkSoft, 0.14), mix(T.paper, T.inkSoft, 0.34), { faceted: true, side });
  const inner = solid(mix(T.paper, T.inkSoft, 0.36), T.paper);
  const faces: [string[], THREE.Material][] = [
    [["keelLeft", "keelRight", "frontRight", "frontLeft"], front],
    [["bow", "keelLeft", "frontLeft"], flank],
    [["keelRight", "stern", "frontRight"], flank],
    [["underRight", "underLeft", "backLeft", "backRight"], inner],
    [["bow", "backLeft", "underLeft"], inner],
    [["stern", "underRight", "backRight"], inner],
  ];
  for (const [corners, fill] of faces) {
    const spots: number[] = [];
    for (let i = 1; i < corners.length - 1; i++) spots.push(...POINTS[corners[0]], ...POINTS[corners[i]], ...POINTS[corners[i + 1]]);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
    g.computeVertexNormals();
    group.add(new THREE.Mesh(g, fill));
  }
  for (const [a, b] of FOLDS) {
    const from = new THREE.Vector3(...POINTS[a]);
    const to = new THREE.Vector3(...POINTS[b]);
    const fold = new THREE.Mesh(new THREE.CapsuleGeometry(3.6, from.distanceTo(to), 4, 8), black);
    fold.position.lerpVectors(from, to, 0.5);
    fold.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
    group.add(fold);
  }

  /* "by Friday.", lying on the slope of the hull */
  const plate = new THREE.Group();
  const words = new THREE.Group();
  const fit = 268 / glyphs.hull.width;
  for (const g of glyphs.hull.glyphs) {
    if (g.ch === " ") continue;
    words.add(new THREE.Mesh(flatGlyph(g.d).translate(g.x - glyphs.hull.width / 2, -30, 0), black));
  }
  plate.position.set(0, 38, 61);
  plate.rotation.x = Math.atan2(56, 180);
  plate.add(words);
  group.add(plate, crew);

  return {
    group,
    /** 0 is off the hull and in the air, 1 is on it */
    stamp(p: number) {
      plate.visible = p > 0;
      words.scale.setScalar(fit * lerp(2.6, 1, p ** 2));
      words.position.z = lerp(160, 0, p ** 2);
    },
  };
}
