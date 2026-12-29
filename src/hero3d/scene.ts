import * as THREE from "three";
import { makeBoat } from "./boat";
import { makeHeadline, type Balloon } from "./headline";
import { POP, TOKENS as T } from "./kit";
import { layoutFor, type Layout } from "./layout";
import { FLAT, TIME, clamp01, lerp, outBack, smooth, span, thing, type Beat } from "./motion";
import { makePinch } from "./pinch";
import { makeScraps } from "./scraps";
import { makeSea, waveAt } from "./sea";
import type { Forms } from "./shapes";
import { makeSky } from "./sky";
import { makeStrings } from "./strings";

/* --------------------------------------------------------------------------
   MAKE IT POP.

   One step(t, dt) moves everything, in order: the circle, the camera, what the
   circle has reached, the boat, Pinch, the two beats of the joke, then the
   balloons and their strings. Sea level is y = 0 and the camera looks down
   negative z.
   -------------------------------------------------------------------------- */

const BOAT_Z = 1.6;
const DEG = Math.PI / 180;

export function createScene(canvas: HTMLCanvasElement, forms: Forms, size: { width: number; height: number; dpr: number; light: boolean }) {
  const context = canvas.getContext("webgl2", { alpha: false, antialias: true, stencil: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: true });
  if (!context) throw new Error("no fast WebGL 2");
  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true });
  /* the shaders write display values themselves; any conversion after them
     washes the palette out */
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  /* asking after errors makes the browser stop and finish every shader there
     and then, which costs a third of a second at the worst possible moment */
  renderer.debug.checkShaderErrors = import.meta.env.DEV;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 200);
  const sky = makeSky(scene, forms);
  const sea = makeSea(scene, size.light);
  const pinch = makePinch(forms);
  const boat = makeBoat(pinch.group);
  const headline = makeHeadline(scene, forms);
  const strings = makeStrings(scene, headline.letters);
  const scraps = makeScraps(scene);
  scene.add(boat.group);
  const hull = thing(0, 0.4);
  const things = [...sky.clouds, ...headline.letters, hull];

  let l: Layout;
  let dpr = 1;
  /** the canvas in device pixels, and a circle that covers all of it */
  let [W, H, whole] = [0, 0, 0];
  const resize = (width: number, height: number, ratio = dpr) => {
    dpr = ratio;
    [W, H] = [width * dpr, height * dpr];
    whole = Math.hypot(W, H) * 1.05;
    l = layoutFor(width, height);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    POP.res.value.set(width, height);
    POP.dpr.value = dpr;
    camera.aspect = width / height;
    sky.layout(l);
    headline.layout(l);
  };
  resize(size.width, size.height, size.dpr);

  const st = {
    clock: 0,
    intro: true,
    /** the boat: where, how fast, and where it has been asked to go */
    x: 0,
    speed: 0,
    goal: 0,
    /** stop where it is */
    hold: false,
    /** a jolt up or down, sprung */
    lift: 0,
    lifting: 0,
    /** the same for Pinch */
    hop: 0,
    hopping: 0,
    /** when he was last shocked, and last snapped his claws */
    shock: -9,
    snap: -9,
    /** 0 at the surface, 1 under it */
    dive: 0,
    look: new THREE.Vector2(),
    pointer: new THREE.Vector2(99, 99),
    snapped: false,
    stamped: false,
  };
  const spot = new THREE.Vector3();
  const tip = new THREE.Vector3();
  const knots = [new THREE.Vector3(), new THREE.Vector3()];
  const onScreen = (v: THREE.Vector3): [number, number] => {
    spot.copy(v).project(camera);
    return [(spot.x * 0.5 + 0.5) * W, (spot.y * 0.5 + 0.5) * H];
  };
  const aimAtClaw = () => {
    pinch.claws[0].claw.localToWorld(tip.set(0, 50, 20));
    POP.popAt.value.set(...onScreen(tip));
  };

  /** straight to the finished picture */
  const skip = () => {
    if (!st.intro) return;
    Object.assign(st, { intro: false, clock: 99, hop: 0, hopping: 0, shock: -9 });
    sea.amp.value = 1;
    for (const o of things) Object.assign(o, { on: true, at: -9 });
    headline.settle();
  };
  /** flatten the world, then snap it back */
  const replay = () => {
    if (st.intro) return false;
    aimAtClaw();
    Object.assign(st, { intro: true, clock: -0.5, snapped: false, stamped: false });
    return true;
  };
  const pop = (o: Balloon, t: number) => {
    /* three down at most, or it stops being a headline */
    if (t - o.popped < 1.6 || headline.letters.filter((other) => t - other.popped < 1.2).length >= 3) return false;
    o.popped = st.shock = t;
    scraps.burst(o.at3.x, o.at3.y, 0.3, 16, o.red ? [T.red, T.coral, T.paper] : [T.paper, T.sunPale, T.glass], 3.2, 2.4);
    return true;
  };
  const poke = (t: number) => {
    st.hopping = 7;
    st.snap = t;
  };

  function circleAndLens(c: number) {
    /* on a replay it closes first, then opens again from the claw */
    const wave = c < 0 ? (-c / 0.5) ** 2 : span(c, TIME.snap, TIME.snap + TIME.wave);
    POP.popR.value = !st.intro ? 1e6 : c < 0 ? whole * wave : c < TIME.snap ? -1e3 : whole * (1 - (1 - wave) ** 2);
    POP.wipe.value = c < 0 ? 1e6 : lerp(-80 * dpr, W + H * 0.35 + 80 * dpr, smooth(span(c, ...TIME.wipe)));
    /* almost no perspective while it is a drawing; the pop opens the lens as
       the camera swings past the balloons and back */
    const lens = !st.intro ? 1 : c < 0 ? wave : smooth(span(c, TIME.snap, TIME.snap + 1.35));
    const swing = c > 0 && st.intro ? Math.sin(Math.PI * smooth(span(c, TIME.snap, TIME.end - 0.1))) : 0;
    const under = st.dive * st.dive * (3 - 2 * st.dive);
    camera.fov = lerp(5, 30, lens);
    const back = l.viewHeight / 2 / Math.tan((camera.fov * DEG) / 2);
    /* the near plane travels with it: everything flat is 3 percent deep, and
       a fixed one leaves too little precision to keep it from flickering */
    camera.near = back * 0.4;
    camera.far = back + 70;
    camera.updateProjectionMatrix();
    camera.position.set((st.look.x * 0.9 - swing * 4.2) * (1 - under), lerp(1.7 + st.look.y * 0.35 + swing * 0.7, -9, under), back - under * 2);
    camera.lookAt(0, lerp(2.2, -9, under), 0);
    camera.updateMatrixWorld();
    return back;
  }

  function inflate(t: number) {
    for (const o of things) {
      const [x, y] = onScreen(tip.set(o.x, o.y, 0));
      const on = POP.popR.value > Math.hypot(x - POP.popAt.value.x, y - POP.popAt.value.y);
      if (on !== o.on) {
        o.on = on;
        o.at = st.intro ? t : -9;
      }
      o.full = on ? Math.max(FLAT, outBack((t - o.at) / 0.6, 2.4)) : Math.max(FLAT, 1 - (t - o.at) / 0.16);
    }
  }

  function float({ t, dt }: Beat) {
    const live = st.intro ? clamp01(hull.full) : 1;
    sea.amp.value = lerp(sea.amp.value, hull.on ? 1 : 0, 1 - Math.exp(-dt * 5));
    const amp = sea.amp.value;
    if (st.hold) st.goal = st.x;
    st.speed += ((st.goal * live - st.x) * 5 - st.speed * (st.hold ? 14 : 3.2)) * dt;
    st.x += st.speed * dt;
    st.lifting += (-st.lift * 60 - st.lifting * 6) * dt;
    st.lift += st.lifting * dt;
    const tilt = ((waveAt(st.x + 1.2, BOAT_Z, t) - waveAt(st.x - 1.2, BOAT_Z, t)) / 2.4) * amp;
    boat.group.position.set(st.x, waveAt(st.x, BOAT_Z, t) * amp + 0.27 + st.lift, BOAT_Z * live);
    boat.group.rotation.set(0.04 * Math.sin(t * 1.1) * amp, st.speed * 0.13, tilt * 0.6 - st.speed * 0.05);
    boat.group.scale.set(l.boat, l.boat, l.boat * hull.full);
    sea.boat.value.set(st.x, live, BOAT_Z);
  }

  function act({ t, dt, intro, clock: c }: Beat) {
    st.hopping += (-st.hop * 90 - st.hopping * 7) * dt;
    st.hop += st.hopping * dt;
    const rise = c < 0 ? 1 : outBack(span(c, ...TIME.crew), 1.7);
    const wind = intro && c > 0 ? smooth(span(c, 0.93, 1.13)) * (1 - smooth(span(c, TIME.snap, TIME.snap + 0.08))) : 0;
    pinch.group.visible = c < 0 || c > TIME.crew[0];
    pinch.group.position.set(0, -200 + 350 * rise + st.hop * 70 - wind * 14, -6);
    pinch.group.scale.set(0.98 * (1 - st.hop * 0.1 + wind * 0.03), 0.98 * (1 + st.hop * 0.14 - wind * 0.06), 0.98);

    const shocked = t - st.shock < 0.75;
    pinch.gape.visible = shocked;
    pinch.smile.visible = !shocked;
    const blink = t % 5.2 > 5.02 && !shocked;
    const wide = shocked ? 1.12 : 1;
    const quick = 1 - Math.exp(-dt * 17);
    /* up at the headline, then at you; and down at the deadline when it lands */
    const [gx, gy] = intro && c > 0 && c < TIME.snap ? [0, 0.9 * (1 - span(c, 0.9, 1.05))] : intro && c > TIME.stamp ? [0, -0.9] : [st.look.x, st.look.y];
    for (const { eye, pupil } of pinch.eyes) {
      eye.scale.set(wide, wide * (blink ? 0.12 : 1), wide);
      pupil.rotation.y += (gx * 0.42 - pupil.rotation.y) * quick;
      pupil.rotation.x += (-gy * 0.38 - pupil.rotation.x) * quick;
    }
    const since = t - st.snap;
    pinch.claws.forEach(({ arm, finger }, i) => {
      arm.rotation.z = Math.sin(t * 1.8 + i * 1.9) * 0.05 * sea.amp.value - wind * 0.25;
      finger.rotation.z = (-16 - wind * 16 + (since < 0.5 ? Math.abs(Math.sin(since * 18)) * 24 : 0)) * DEG;
    });
    boat.group.updateWorldMatrix(true, true);
  }

  function joke({ t, intro, clock: c }: Beat) {
    if (intro && !st.snapped && c >= TIME.snap) {
      st.snapped = true;
      st.snap = t;
      st.hopping = 5;
      aimAtClaw();
      scraps.burst(tip.x, tip.y, 1.8, 20, [T.red, T.paper, T.sun], 4, 3);
    }
    if (intro && !st.stamped && c >= TIME.stamp + 0.14) {
      st.stamped = true;
      st.lifting = -2.6;
      st.shock = t;
      scraps.burst(st.x, 0.5, 2.3, 14, [T.paper, T.glass], 3.4, 2.2);
    }
    boat.stamp(intro ? (c < 0 ? +(c < -0.15) : span(c, TIME.stamp, TIME.stamp + 0.14)) : 1);
  }

  function step(t: number, delta: number) {
    const dt = clamp01(delta * 30) / 30;
    sea.time.value = t;
    if (st.intro) {
      const was = st.clock;
      st.clock += dt;
      /* a replay has everything drawn already, so it starts at the wind-up */
      if (was < 0 && st.clock >= 0) st.clock = TIME.crew[1];
      if (st.clock >= TIME.end) {
        st.intro = false;
        st.clock = 99;
      }
    }
    const beat: Beat = { t, dt, intro: st.intro, clock: st.clock };
    const back = circleAndLens(st.clock);
    inflate(t);
    float(beat);
    act(beat);
    joke(beat);
    pinch.claws.forEach(({ claw }, i) => claw.localToWorld(knots[i].set(0, -8, 0)));
    headline.step(beat, { drag: st.x, jolt: st.lift, pointer: st.pointer, lean: st.look.x * l.viewWidth * 0.005 });
    strings(beat, knots[1], knots[0], l.portrait ? 0.017 : 0.014);
    sky.step(t, l, back);
    scraps.step(dt);
  }

  return {
    st,
    camera,
    renderer,
    letters: headline.letters,
    pinch: pinch.group,
    get layout() {
      return l;
    },
    step,
    render: () => renderer.render(scene, camera),
    /** compiled, uploaded and drawn once with everything in it, so that
     *  nothing is left to do for the first time half way through the intro */
    async ready(by: number) {
      await renderer.compileAsync(scene, camera);
      const hidden: THREE.Object3D[] = [];
      scene.traverse((o) => {
        if (!o.visible) hidden.push(o);
        o.visible = true;
      });
      renderer.render(scene, camera);
      for (const o of hidden) o.visible = false;
      /* the card does all that in its own time. Start before it has finished
         and the intro stands still for a quarter of a second. That is worth
         waiting for only while there is time: a stutter beats no 3D at all */
      const done = context.fenceSync(context.SYNC_GPU_COMMANDS_COMPLETE, 0);
      context.flush();
      while (done && performance.now() < by && !context.isContextLost() && context.getSyncParameter(done, context.SYNC_STATUS) !== context.SIGNALED) await new Promise((r) => setTimeout(r, 8));
      context.deleteSync(done);
    },
    resize,
    skip,
    replay,
    pop,
    poke,
    /** has the circle got to this point yet? CSS pixels, y down */
    covered: (x: number, y: number) => POP.popR.value > Math.hypot(x * dpr - POP.popAt.value.x, H - y * dpr - POP.popAt.value.y),
    /** the box his 2D drawing would be in, in CSS pixels, for the DOM parts
     *  that belong to him: the button and what he says */
    crewBox() {
      const wide = (600 * l.boat * l.height * l.rest) / (l.viewHeight * (l.rest - BOAT_Z));
      const [x, y] = onScreen(boat.group.localToWorld(tip.set(0, 365, 0)));
      return { x: x / dpr - wide / 2, y: (H - y) / dpr, wide };
    },
    dispose() {
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        for (const each of [m.material ?? []].flat()) each.dispose();
      });
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
export type HeroScene = ReturnType<typeof createScene>;
