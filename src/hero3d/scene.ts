import * as THREE from "three";
import { makeFlood } from "./flood";
import { makeGuard } from "./guard";
import { setCoat } from "./kit";
import { makeLamps } from "./lamps";
import { makeLens, placesFor } from "./lens";
import { DEPTH, KEYS, LETTERS, type Key } from "./letters";
import type { Made } from "./make.worker";
import { TIME, clamp01, lerp, near, smooth, span, type Now } from "./motion";
import { takePhoto } from "./photo";
import { makeRooms } from "./rooms";
import { makeScribe } from "./scribe";
import { shelf, type Fine } from "./toys";

/** everything on the stage that can be chosen */
export type Thing = Key | "switch" | "pinch";

/* --------------------------------------------------------------------------
   HI, I'M JAY.

   A name is a house and the work lives in it. One step(t, dt) moves
   everything, in order: the clock, the lights, the letters and their toys,
   Pinch, the camera. The floor is y = 0, a letter is 5 tall, and the camera
   looks down negative z.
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

export function createScene(renderer: THREE.WebGLRenderer, made: Made, size: { width: number; height: number; light: boolean }) {
  let { width, height } = size;
  const { light } = size;
  const tall = width < height;
  const at = placesFor(tall);
  const q: Fine = (n) => (light ? Math.max(6, Math.round(n * 0.62)) : n);

  const scene = new THREE.Scene();
  const rooms = makeRooms(made.rooms, at, q, light);
  const { letters } = rooms;
  for (const k of KEYS) scene.add(letters[k]);
  const lamps = makeLamps(scene, letters, rooms.walls, at, light ? 1024 : 2048);
  const guard = makeGuard(made.forms, q, at.dot);
  letters.dot.add(guard.group);
  const flood = makeFlood(scene, tall, lamps.paints);
  const { under } = lamps.shade;
  /* and the same soft dark inside the rooms, under what stands in them */
  under(letters.J, 1.62, 0.2, 0.55, 1.6, 1.7);
  under(letters.Y, 2.05, 0.2, 0.25, 2, 1.6);
  const scribe = makeScribe(tall, at, q);
  if (tall) {
    under(scene, 3.95, 0, 0.2, 1, 1);
    const plank = shelf();
    plank.position.y = 5.5;
    scene.add(plank);
  } else under(scene, at.J[0] - 0.55, 0, 1, 1.2, 1);
  scene.add(scribe.post, guard.jet);
  under(scene, at.dot[0] + 1, 0, 1.2, 2.4, 1.6);

  const lens = makeLens(tall, at);
  const { camera } = lens;
  const fit = (w: number, h: number) => {
    [width, height] = [w, h];
    renderer.setSize(w, h, false);
    lens.fit(w, h);
  };
  fit(width, height);

  const now: Now = {
    t: 0,
    dt: 0,
    intro: true,
    clock: 0,
    night: 1,
    wantNight: false,
    power: { J: 0, A: 0, Y: 0, dot: 0 },
    wrote: 0,
    wide: 0,
    pick: null,
    look: { x: 0, y: 0 },
    dive: 0,
    into: "J",
  };
  /** straight to the finished picture */
  const skip = () => {
    if (!now.intro) return;
    Object.assign(now, { intro: false, clock: 99, night: +now.wantNight, power: { J: 1, A: 1, Y: 1, dot: 1 } });
  };

  function brighten({ dt, clock: c }: Now) {
    for (const k of KEYS) {
      const since = c - TIME.lights[k];
      if (now.intro) now.power[k] = since < 0 ? 0 : since < 0.05 ? 0.7 : since < 0.1 ? 0.15 : 0.6 + 0.4 * span(since, 0.1, 0.3);
      else now.power[k] = near(now.power[k], now.pick === k ? 1.35 : now.pick ? lerp(0.7, 0.3, now.night) : 1, 8, dt);
    }
    const want = +now.wantNight;
    if (now.intro) now.night = clamp01(1 - smooth(span(c, ...TIME.dawn)));
    else now.night = Math.abs(now.night - want) < 0.002 ? want : near(now.night, want, 4.5, dt);
  }
  const spot = new THREE.Vector3();
  /** the words stand on top of the J, wherever that has got to */
  const greeting = new THREE.Vector3();
  const above = new THREE.Vector3(0.6, 5.2, DEPTH / 2);
  function step(t: number, delta: number) {
    now.t = t;
    now.dt = clamp01(delta * 30) / 30;
    if (now.intro) {
      now.clock += now.dt;
      if (now.clock >= TIME.end) skip();
    }
    brighten(now);
    lamps.step(now);
    flood(now);
    rooms.step(now);
    greeting.copy(letters.J.position).add(above);
    scribe.step(now, rooms.moved("J"), greeting);
    guard.step(now);
    lens.step(now);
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
  const lever = new THREE.Box3(new THREE.Vector3(-0.46, -0.82, -0.3), new THREE.Vector3(0.46, 0.82, 0.6));

  return {
    now,
    at,
    tall,
    camera,
    step,
    fit,
    skip,
    toScreen,
    greeting: () => toScreen(greeting.x, greeting.y, greeting.z),
    /** the free space above the J in the finished picture, and the size of a
     *  unit up there. Taken from that picture and not from this frame, or the
     *  greeting would change size with the mouse */
    air() {
      lens.settle();
      const [x, y] = toScreen(at.J[0] + 0.6, at.J[1] + 5.2);
      const [x1] = toScreen(at.J[0] + 1.6, at.J[1] + 5.2);
      lens.step(now);
      return { high: y, unit: x1 - x };
    },
    render() {
      /* no sun, no shadows: nothing to draw them for */
      renderer.shadowMap.needsUpdate = now.night < 1;
      renderer.render(scene, camera);
    },
    /** a cut-out of the toy in a room. The burger sets off nearest to you */
    photograph: (k: Key) => takePhoto(renderer, scene, rooms.toys[k], k === "J" ? 900 : 640),
    /** the switch, then Pinch, then the letters: the switch is inside the J */
    hit(from: THREE.Ray): Thing | null {
      if (meets(from, lever, rooms.lever) < Infinity) return "switch";
      if (meets(from, guard.box, guard.group) < Infinity) return "pinch";
      const [k, far] = KEYS.map((key) => [key, meets(from, rooms.boxes[key], letters[key])] as const).reduce((a, b) => (b[1] < a[1] ? b : a));
      return far < Infinity ? k : null;
    },
    /** a box round something, for the button that stands in for it */
    outline(what: Thing) {
      const [x, y] = what === "switch" ? at.J : what === "pinch" ? at.dot : at[what];
      const [l, b, r, t] = what === "switch" ? [2.1, 2.1, 3.1, 3.9] : what === "pinch" ? [0, 1.95, 2.1, 4.05] : [0, 0, LETTERS[what].wide, LETTERS[what].tall];
      const [x0, y0] = toScreen(x + l, y + t);
      const [x1, y1] = toScreen(x + r, y + b);
      return { x: x0, y: y0, wide: x1 - x0, high: y1 - y0 };
    },
    poke(t: number) {
      guard.jump(5.5);
      guard.gasp(t);
    },
    /** compiled, uploaded and drawn once with everything in it, so that
     *  nothing is left to do for the first time half way through the intro */
    async ready(by: number) {
      renderer.shadowMap.needsUpdate = true;
      await renderer.compileAsync(scene, camera);
      const hidden: THREE.Object3D[] = [];
      scene.traverse((o) => {
        if (!o.visible) hidden.push(o);
        o.visible = true;
        o.frustumCulled = false;
      });
      renderer.render(scene, camera);
      for (const o of hidden) o.visible = false;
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
        if (o instanceof THREE.InstancedMesh || o instanceof THREE.Light) o.dispose();
      });
      scene.environment?.dispose();
    },
  };
}

export type HeroScene = ReturnType<typeof createScene>;
