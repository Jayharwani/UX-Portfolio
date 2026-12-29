import * as THREE from "three";
import { Pile, TOKENS as T, geometry, put, stand, toy } from "./kit";
import type { Room } from "./letters";
import { clamp01, lerp, smooth } from "./motion";
import { clay, gloss } from "./paint";
import { ball, plane, type Fine } from "./props";

/* --------------------------------------------------------------------------
   THE TRIP: Ahmedabad to Baltimore, on a globe that sits in the fork of the Y.
   Everything here is on a ball of radius 1.
   -------------------------------------------------------------------------- */

const onGlobe = (lon: number, lat: number) => {
  const [a, b] = [(lon * Math.PI) / 180, (lat * Math.PI) / 180];
  return new THREE.Vector3(Math.cos(b) * Math.cos(a), Math.sin(b), -Math.cos(b) * Math.sin(a));
};
const FROM = onGlobe(72.57, 23.02);
const TO = onGlobe(-76.61, 39.29);
const APART = FROM.angleTo(TO);
const DOTS = 25;
/** seconds each way, and on the ground */
const [OUT, WAIT] = [8, 1.6];

/** where the flight is, the short way round, and a good way up in the middle */
const along = (t: number, out: THREE.Vector3) =>
  out
    .copy(FROM)
    .multiplyScalar(Math.sin((1 - t) * APART))
    .addScaledVector(TO, Math.sin(t * APART))
    .setLength(1.08 + 0.32 * Math.sin(Math.PI * t));

export function makeTrip(earth: Room, picture: THREE.Texture, q: Fine) {
  const world = new THREE.Group().add(stand(new THREE.Mesh(geometry(earth), toy(picture))));

  /* turned so that all of it faces the visitor, home on the right */
  const middle = FROM.clone().add(TO).normalize();
  const side = FROM.clone().addScaledVector(middle, -FROM.dot(middle)).normalize();
  const tilt = 0.62;
  const faces = new THREE.Matrix4().makeBasis(side, middle, side.clone().cross(middle)).transpose();
  const wanted = new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, Math.sin(tilt), Math.cos(tilt)), new THREE.Vector3(0, -Math.cos(tilt), Math.sin(tilt)));
  world.quaternion.setFromRotationMatrix(wanted.multiply(faces));

  const [a, b, zed] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const marks = new Pile();
  for (const [place, paint] of [[FROM, T.red], [TO, T.blue]] as const) marks.add(ball(0.085, q, 20), gloss(paint), put(a.copy(place).setLength(1.07).toArray()));
  for (let i = 1; i <= DOTS; i++) marks.add(ball(0.024, q, 10), clay(T.ink), put(along(i / (DOTS + 1), a).toArray()));
  const jet = plane(q);
  jet.scale.setScalar(0.62);
  world.add(marks.mesh(), jet);

  const facing = new THREE.Matrix4();
  /** where it is, 0 at home and 1 in Baltimore, and which way it is pointing:
   *  1 is back the way it came */
  const is = { at: 1, turned: 0 };
  const place = () => {
    const ahead = Math.min(is.at, 0.99);
    along(ahead, a);
    along(ahead + 0.01, b).sub(a).normalize();
    zed.copy(b).cross(a).normalize();
    jet.quaternion.setFromRotationMatrix(facing.makeBasis(b, a.copy(zed).cross(b), zed));
    jet.rotateY(is.turned * Math.PI);
    along(is.at, jet.position);
  };

  let cruise = OUT;
  let left = 1;
  return {
    group: new THREE.Group().add(world),
    /** the trip he made, for whoever is looking. `since` is how long ago that
     *  began: wherever the plane had got to, it is home again first */
    show(t: number, since: number) {
      if (!since) left = is.at;
      const go = smooth(clamp01(since / 0.25));
      is.at = lerp(left, t, go);
      is.turned *= 1 - go;
      cruise = OUT;
      place();
    },
    /** and the rest of the time it goes there and back */
    cruise(dt: number) {
      cruise = (cruise + dt) % (2 * (OUT + WAIT));
      const back = cruise >= OUT + WAIT;
      const c = cruise % (OUT + WAIT);
      const t = smooth(clamp01(c / OUT));
      is.at = back ? 1 - t : t;
      is.turned = smooth(clamp01((c - OUT) / WAIT)) + +back;
      place();
    },
  };
}
