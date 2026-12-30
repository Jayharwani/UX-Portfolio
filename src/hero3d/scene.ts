import * as THREE from "three";
import type { Room } from "../components/comic/frame";
import { BALL, makeBall } from "./ball";
import { makeDust } from "./dust";
import { makeSentence } from "./enough";
import { makeGuard } from "./guard";
import { makeJay } from "./jay";
import { setCoat } from "./kit";
import { makeLamps } from "./lamps";
import { makeLens, middleOf, placesFor } from "./lens";
import { DEPTH, KEYS, lettersFor, type Key } from "./letters";
import type { Made } from "./make.worker";
import { TIME, clamp01, lerp, near, type Now, type Pick } from "./motion";
import { makeName } from "./name";
import { takePhoto, type Photo } from "./photo";
import type { Fine } from "./props";
import { NEAR, seatFor, written } from "./ride";
import { makeStage } from "./stage";
import { TOYS, type ToyOf } from "./toys";

/** everything on the stage that does something when it is pressed */
export type Thing = Pick | Spot;
/** and the three of those that a keyboard needs a button for */
export type Spot = "switch" | "pinch" | "jay";

/* --------------------------------------------------------------------------
   HI, I'M JAY.

   The full stop is the star of it. One step(t, dt) moves everything, in order:
   the clock, the page's colour, the ball, the letters it wakes, the camera
   that follows it, and whoever is holding on. The stage is y = 0, a letter is
   5 tall, and the camera looks down negative z.
   -------------------------------------------------------------------------- */

/** `alpha` is for the cut-outs in photo.ts: every normal frame is opaque.
 *
 *  One renderer for as long as there is a canvas. A second one on the same
 *  canvas believes everything the first one uploaded is still there. */
export function createRenderer(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true, stencil: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: true });
  if (!context) throw new Error("no fast WebGL 2");
  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  /* asking after errors makes the browser stop and finish every shader there
     and then, which costs seconds at the worst possible moment */
  renderer.debug.checkShaderErrors = import.meta.env.DEV;
  setCoat(true);
  return renderer;
}

export function createScene(renderer: THREE.WebGLRenderer, made: Made, size: { width: number; height: number; room: Room; light: boolean; still: boolean }) {
  let { width, height } = size;
  const { light, still } = size;
  const { tall } = made;
  const at = placesFor(tall);
  const q: Fine = (n) => (light ? Math.max(6, Math.round(n * 0.62)) : n);

  const scene = new THREE.Scene();
  const stage = makeStage(scene, tall);
  const lens = makeLens(tall, at);
  const { camera } = lens;
  const fit = (w: number, h: number, room: Room) => {
    [width, height] = [w, h];
    renderer.setSize(w, h, false);
    lens.fit(w, h, room);
  };
  fit(width, height, size.room);

  const name = makeName(made, tall, at, stage, scene, q);
  const { letters } = name;
  const lamps = makeLamps(scene, tall, letters, name.walls, at, light ? 1024 : 2048);
  const sentence = makeSentence(made.words, tall);
  const ball = makeBall(tall, at, stage, lens, sentence.resting, q);
  const guard = makeGuard(made.forms, tall, q);
  const dust = makeDust(q);
  const jay = makeJay(tall, q);
  letters.J.add(jay.group);
  scene.add(...KEYS.map((k) => letters[k]), ...sentence.groups, ball.group, ball.foot, guard.group, dust.group);

  const now: Now = { t: 0, dt: 0, intro: true, clock: 0, night: 0, wantNight: false, wrote: 0, wide: 0, pick: null, look: { x: 0, y: 0 }, dive: 0, trip: 0, still };
  /** straight to the finished picture */
  const skip = () => {
    if (now.intro) Object.assign(now, { intro: false, clock: 99 });
  };

  /** the words stand on top of the J, wherever that has got to, and clear of his
   *  hair */
  const greeting = new THREE.Vector3();
  const above = new THREE.Vector3(tall ? 0.8 : 1.05, lettersFor(tall).J.tall + 0.2, DEPTH / 2);
  /** and the same words from where the pencil is, which is in front of them: it
   *  is aimed along the line of sight, or its tip would be beside the ink */
  const hi = { x: 0, y: 0, wide: 0 };
  const aim = () => {
    const { x, y, z } = camera.position;
    const near = (z - NEAR) / (z - greeting.z);
    const unit = toScreen(greeting.x + 1, greeting.y)[0] - toScreen(greeting.x, greeting.y)[0];
    hi.x = x + (greeting.x - x) * near - letters.J.position.x;
    hi.y = y + (greeting.y - y) * near - letters.J.position.y;
    hi.wide = (now.wide / unit) * near;
  };
  /** he has sat down, and he has the pencil */
  const did = { sit: false, catch: false };
  const [spot, gone] = [new THREE.Vector3(), new THREE.Vector3()];
  const power = { J: 1, A: 1, Y: 1 };
  function step(t: number, delta: number) {
    now.t = t;
    now.dt = clamp01(delta * 30) / 30;
    if (now.intro) {
      now.clock += now.dt;
      if (now.clock >= TIME.end) skip();
    }
    const want = +now.wantNight;
    now.night = Math.abs(now.night - want) < 0.002 ? want : near(now.night, want, 4.5, now.dt);

    const night = stage.step(now);
    name.rise(now);
    ball.step(now, name.high);
    name.step(now);
    lens.step(now);
    ball.jump(now);
    guard.step(now, ball.is);
    sentence.step(now, ball.land);
    dust.step(now, ball.is);
    greeting.copy(letters.J.position).add(above);
    /* and they go down with it when he lands on it */
    if (!now.intro || now.clock > TIME.seat) greeting.y += lettersFor(tall).J.tall * (letters.J.scale.y - 1);
    now.wrote = now.intro ? written(now.clock) : 1;
    aim();
    const { press, act } = name.since("J");
    jay.step(now, { hi, worry: Math.max(ball.is.slip, ball.is.tease), pulled: act, bump: now.intro ? 99 : press, give: letters.J.scale });
    if (now.intro && !did.sit && now.clock >= TIME.seat) {
      did.sit = true;
      name.bump("J");
    }
    if (now.intro && !did.catch && now.clock >= TIME.grab) {
      did.catch = true;
      guard.cheer();
    }
    for (const k of KEYS) power[k] = lerp(1, lerp(0.7, 0.3, night), name.away(k));
    lamps.step(night, power, lens.gone(gone));
  }

  /** where a point in the world is on the page, in CSS pixels */
  const toScreen = (x: number, y: number, z = DEPTH / 2): [number, number] => {
    spot.set(x, y, z).project(camera);
    return [(spot.x * 0.5 + 0.5) * width, (0.5 - spot.y * 0.5) * height];
  };
  const inverse = new THREE.Matrix4();
  const ray = new THREE.Ray();
  /** how far along a ray it meets something, or infinity */
  const meets = (from: THREE.Ray, box: THREE.Box3, o: THREE.Object3D) => {
    ray.copy(from).applyMatrix4(inverse.copy(o.matrixWorld).invert());
    return ray.intersectBox(box, spot) ? spot.applyMatrix4(o.matrixWorld).distanceTo(from.origin) : Infinity;
  };
  /** on a phone the switch is thinner than a finger, so all of the J beside it
   *  counts */
  const finger = tall ? 1.8 : 1;
  const lever = new THREE.Box3(new THREE.Vector3(-0.46 * finger, -0.82, -0.3), new THREE.Vector3(0.46 * finger, 0.82, 0.6));
  const round = new THREE.Sphere(new THREE.Vector3(), BALL);
  let model: THREE.Group | null = null;

  return {
    now,
    tall,
    camera,
    step,
    fit,
    skip,
    greeting: () => toScreen(greeting.x, greeting.y, greeting.z),
    /** the free space above the J in the finished picture. Taken from that and
     *  not from this frame, or the greeting would change size with the mouse */
    air() {
      lens.settle();
      const [, y] = toScreen(at.J + above.x, above.y);
      lens.step(now);
      return y;
    },
    /** Where on the front of the stage the words about each of them go. The
     *  front is nearer than they are, so it is as far down as that is and as
     *  far across as they are, or it would not look like the middle. */
    sign(k: Pick) {
      const x = k === "dot" ? ball.home : middleOf(at, k);
      return [toScreen(x, 0, 0.3)[0], toScreen(x, -0.42, stage.edge)[1]];
    },
    render() {
      /* no sun, no shadows: nothing to draw them for */
      renderer.shadowMap.needsUpdate = now.night < 1 || now.dive > 0;
      renderer.render(scene, camera);
    },
    /** A cut-out of one of the chapters' toys. It is built the first time it is
     *  asked for, photographed the second time and then thrown away: either of
     *  them is most of a frame. */
    photograph(k: ToyOf): Photo | null {
      if (!model) {
        model = new THREE.Group().add(...TOYS[k](q));
        model.position.y = 1.2;
        return null;
      }
      const toy = model;
      model = null;
      scene.add(toy);
      /* the burger sets off nearest to you */
      const photo = takePhoto(renderer, scene, [toy], k === "healthy" ? 900 : 640);
      scene.remove(toy);
      toy.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        if (k === "bumper") (o.material as THREE.MeshPhysicalMaterial).map?.dispose();
      });
      return photo;
    },
    /** the switch and Pinch first: they are in front of what they are on */
    hit(from: THREE.Ray): Thing | null {
      if (meets(from, lever, name.lever) < Infinity) return "switch";
      if (meets(from, guard.box, guard.group) < Infinity) return "pinch";
      round.center.copy(ball.group.position);
      if (from.intersectsSphere(round)) return "dot";
      if (meets(from, jay.box, jay.root) < Infinity) return "jay";
      const [k, far] = KEYS.map((key) => [key, meets(from, name.boxes[key], letters[key])] as const).reduce((a, b) => (b[1] < a[1] ? b : a));
      return far < Infinity ? k : null;
    },
    /** a box round something, for the button that stands in for it */
    outline(what: Spot) {
      const x = what === "pinch" ? ball.home : at.J;
      const { min, max } = jay.box;
      const { seat, size } = seatFor(tall);
      const { y } = name.lever.position;
      const [l, b, r, t] = what === "switch" ? [2.6 - 0.5 * finger, y - 0.9, 2.6 + 0.5 * finger, y + 0.9] : what === "jay" ? [seat.x + min.x * size, seat.y + min.y * size, seat.x + max.x * size, seat.y + max.y * size] : [-1.05, 1.95, 1.05, 4.05];
      const [x0, y0] = toScreen(x + l, t);
      const [x1, y1] = toScreen(x + r, b);
      return { x: x0, y: y0, wide: x1 - x0, high: y1 - y0 };
    },
    poke: guard.poke,
    /** he throws the pencil up and catches it */
    play: jay.play,
    press: (k: Key) => name.press(k),
    /** compiled, uploaded and drawn once with everything in it, so that
     *  nothing is left to do for the first time half way through the intro */
    async ready(by: number) {
      renderer.shadowMap.needsUpdate = true;
      await renderer.compileAsync(scene, camera);
      const before: [THREE.Object3D, boolean, boolean][] = [];
      scene.traverse((o) => {
        before.push([o, o.visible, o.frustumCulled]);
        o.visible = true;
        o.frustumCulled = false;
      });
      renderer.render(scene, camera);
      for (const [o, visible, culled] of before) Object.assign(o, { visible, frustumCulled: culled });
      /* the card does all that in its own time. Start before it has finished
         and the intro stands still for a quarter of a second. That is worth
         waiting for only while there is time: a stutter beats no 3D at all */
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      while (done && performance.now() < by && !gl.isContextLost() && gl.getSyncParameter(done, gl.SYNC_STATUS) !== gl.SIGNALED) await new Promise((r) => setTimeout(r, 8));
      gl.deleteSync(done);
    },
    /** one step down for a machine that is not keeping up */
    ease(level: number) {
      if (level === 2) {
        lamps.sun.shadow.mapSize.set(1024, 1024);
        lamps.sun.shadow.map?.dispose();
        lamps.sun.shadow.map = null;
      }
      if (level === 3) setCoat(false);
      if (level === 4) lamps.save();
    },
    dispose() {
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        for (const each of [m.material ?? []].flat() as (THREE.Material & { map?: THREE.Texture })[]) {
          each.map?.dispose();
          each.dispose();
        }
        if (o instanceof THREE.Light) o.dispose();
      });
      scene.environment?.dispose();
    },
  };
}

export type HeroScene = ReturnType<typeof createScene>;
