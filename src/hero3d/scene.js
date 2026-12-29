import * as THREE from 'three';
import G from './glyphs.json';
import { T, POP, POP_GLSL, col, mix, vinyl, solid, inked, puff, flipY, shapesFrom } from './kit.js';
import { pinch } from './pinch.js';

// ---------- timing of the intro, in seconds ----------
export const TIME = { wipe: [0, 0.6], crew: [0.5, 0.9], snap: 1.2, wave: 1.1, stamp: 2.45, end: 3.2 };

// ---------- small math ----------
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const lerp = (a, b, t) => a + (b - a) * t;
const span = (t, a, b) => clamp01((t - a) / (b - a));
const smooth = (x) => x * x * x * (x * (x * 6 - 15) + 10);
const outBack = (x, k = 1.9) => {
  x = clamp01(x) - 1;
  return 1 + (k + 1) * x ** 3 + k * x ** 2;
};

// ---------- one wave function, used by JavaScript and by GLSL ----------
const WAVES = [
  [0.1, 0.5, 0.8, 0.3],
  [0.05, 1.05, -1.1, 0.7],
]; // amplitude, x frequency, speed, z frequency
const waveAt = (x, z, t) => WAVES.reduce((s, [a, f, v, q]) => s + a * Math.sin(x * f + z * q + t * v), 0);
const WAVE_GLSL = `uniform float time, amp; float waveAt(vec2 p) { return amp * (${WAVES.map((w) => {
  const [a, f, v, q] = w.map((n) => n.toFixed(3));
  return `${a} * sin(p.x * ${f} + p.y * ${q} + time * ${v})`;
}).join(' + ')}); }`;

const FRONT = 3,
  BACK = -45,
  FLAT = 0.03; // FLAT: depth of everything before the pop

export function build(canvas, { w, h, dpr = 1 }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  POP.res.value.set(w, h);
  POP.dpr.value = dpr;
  const portrait = w < h,
    short = !portrait && h < 480,
    W = w * dpr,
    H = h * dpr;
  const vh = portrait ? 10.2 : 9.1,
    vw = (vh * w) / h,
    scene = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(30, w / h, 1, 200);
  const sea = { time: { value: 0 }, amp: { value: 0 }, boat: { value: new THREE.Vector3(0, 0, 1.6) } };
  const mesh = (geo, mat, parent = scene) => {
    const m = new THREE.Mesh(geo, mat);
    parent.add(m);
    return m;
  };

  // Sky: the sun color once popped, a dotted artboard before that.
  const sky = mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: { ...POP, c: { value: col(T.sun) }, dot: { value: mix(T.paper, T.inkSoft, 0.3) } },
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 1., 1.); }',
      fragmentShader: `${POP_GLSL} uniform vec3 c, dot; void main() { vec2 g = mod(gl_FragCoord.xy / dpr, 26.) - 13.; float r = length(g); gl_FragColor = vec4(popMix(c, mix(dot, PAPER, smoothstep(.9, 1.7, r))), 1.); }`,
    }),
  );
  sky.renderOrder = -10;
  sky.frustumCulled = false;

  const sunR = portrait ? 8.2 : 11.5;
  const sun = mesh(
    new THREE.CircleGeometry(sunR, 96),
    new THREE.ShaderMaterial({
      uniforms: { ...POP, c: { value: col(T.sunPale) } },
      vertexShader:
        'varying vec2 u; void main() { u = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `${POP_GLSL} uniform vec3 c; varying vec2 u; void main() { float r = length(u), e = fwidth(r); gl_FragColor = vec4(popMix(c, mix(PAPER, INK, smoothstep(1. - e * 3., 1. - e * 2., r))), 1.); }`,
    }),
  );
  const sunY = portrait ? 6.4 : 5.4;
  sun.position.set(0, sunY, BACK + 1);

  // Sea surface and the cut face at the front.
  const top = new THREE.PlaneGeometry(130, FRONT - BACK, 200, 90);
  top.rotateX(-Math.PI / 2);
  top.translate(0, 0, (FRONT + BACK) / 2);
  mesh(
    top,
    new THREE.ShaderMaterial({
      uniforms: {
        ...POP,
        ...sea,
        a: { value: col(T.sea) },
        hi: { value: mix(T.sea, T.glass, 0.45) },
        lo: { value: mix(T.sea, T.seaDeep, 0.4) },
        glint: { value: col(T.sunPale) },
      },
      vertexShader: `${WAVE_GLSL} varying vec3 v; void main() { v = position; v.y += waveAt(v.xz) * smoothstep(-45., -4., v.z); gl_Position = projectionMatrix * viewMatrix * vec4(v, 1.); }`,
      fragmentShader: `${POP_GLSL} ${WAVE_GLSL} uniform vec3 a, hi, lo, glint, boat; varying vec3 v;
      float over(float x, float e) { float w = fwidth(x) + 1e-4; return smoothstep(e - w, e + w, x); }
      void main() {
        vec3 c = mix(a, hi, .5 * smoothstep(-10., -45., v.z));                                          // calm, slightly lighter toward the horizon
        float n = sin(v.x * .5 + sin(v.z * .9 + time * .4) * 1.5) * sin(v.z * 1.5 - time * .45 + sin(v.x * .3) * 1.2);
        float near = smoothstep(-26., -4., v.z);
        c = mix(c, hi, over(n, .8) * near); c = mix(c, lo, over(-n, .86) * near * .7);
        float g = sin(v.z * 2.6 - time * .8 + sin(v.x * .8 + time * .5)); float m = 1. - smoothstep(1.5, 5.5 - v.z * .05, abs(v.x));
        c = mix(c, glint, over(g * m, .55) * smoothstep(2., -4., v.z));                                 // sun path
        vec2 d = (v.xz - boat.xz) * vec2(.8, 1.25); float r = length(d);
        c = mix(c, lo, boat.y * smoothstep(2.6, 1.2, r) * .9); c = mix(c, PAPER, boat.y * (1. - over(abs(r - 1.95 - .1 * sin(time * 1.3)), .045)));
        float e = fwidth(v.z); vec3 line = mix(INK, PAPER, max(step(-44., v.z), smoothstep(e * 2., e * 3., v.z + 45.)));
        gl_FragColor = vec4(popMix(c, line), 1.);
      }`,
    }),
  );
  const face = mesh(
    new THREE.PlaneGeometry(70, 1, 220, 1),
    new THREE.ShaderMaterial({
      uniforms: {
        ...POP,
        ...sea,
        a: { value: col(T.sea) },
        d: { value: col(T.seaDeep) },
        m: { value: mix(T.seaDeep, T.sea, 0.22) },
      },
      vertexShader: `${WAVE_GLSL} varying float y, x; void main() { x = position.x; y = uv.y > .5 ? 0. : 34.; gl_Position = projectionMatrix * viewMatrix * vec4(x, waveAt(vec2(x, ${FRONT.toFixed(1)})) - y + .02, ${FRONT.toFixed(1)}, 1.); }`,
      fragmentShader: `${POP_GLSL} uniform vec3 a, d, m; uniform float time; varying float y, x; void main() {
        float w = fwidth(y), e1 = .34 + .06 * sin(x * .8 + time * .7), e2 = 1.2 + .12 * sin(x * .5 - time * .4);
        vec3 c = mix(a, m, smoothstep(e1 - w, e1 + w, y)); c = mix(c, d, smoothstep(e2 - w, e2 + w, y));
        float k = smoothstep(w * 4.5, w * 5.5, y); gl_FragColor = vec4(popMix(mix(INK, c, k), mix(INK, PAPER, k)), 1.); }`,
    }),
  );
  face.frustumCulled = false;

  const REST = vh / 2 / Math.tan(Math.PI / 12),
    hold = (z, Z) => REST / (REST - z) / (Z / (Z - z)); // keeps far objects still on screen while the lens opens

  const wide = (z) => (Math.min(vw, 20) / 2) * ((REST - z) / REST); // half the visible width at depth z

  // Everything that inflates is registered here. The pop circle turns it on when it reaches it.
  const things = [];
  const thing = (obj, x, y, depth, extra = {}) => {
    const o = { obj, x, y, depth, on: false, at: -9, inf: FLAT, ...extra };
    things.push(o);
    return o;
  };

  const cloudGeo = flipY(
    puff(shapesFrom('M20 60C-6 60-6 28 20 28C22 4 56-4 68 16C84 0 116 8 116 32C140 32 140 60 116 60Z')[0], {
      step: 5,
      R: 30,
      H: 24,
    }),
  );
  cloudGeo.translate(-64, 30, 0);
  const cloudMat = vinyl(T.paper, mix(T.sunPale, T.paper, 0.25), { bounce: T.sunPale });
  for (const [x, y, z, s] of portrait
    ? [[-3.6, 5.6, -9, 0.017]]
    : [
        [-0.775 * wide(-9), 2.9, -9, 0.021],
        [0.755 * wide(-12), 3.5, -12, 0.026],
      ]) {
    const c = inked(cloudGeo, cloudMat, 3);
    c.position.set(x, y, z);
    scene.add(c);
    thing(c, x, y, s, { scale: s, drift: x, far: z });
  }

  // Headline balloons, set on a gentle arc around the boat.
  const rows = portrait
      ? [
          [0, 7],
          [8, 12],
        ]
      : [[0, 12]],
    glyphs = G.title.glyphs,
    TRACK = 1.03;
  const rowWidth = ([a, b]) => (glyphs[b - 1].x - glyphs[a].x) * TRACK + glyphs[b - 1].bb[2] - glyphs[a].bb[0];
  const target = portrait ? vw * 0.84 : short ? vw * 0.52 : Math.min(vw * 0.72, 13),
    S = target / Math.max(...rows.map(rowWidth));
  const topY = portrait ? 5.75 - Math.max(0, w / h - 0.47) * 6 : short ? 4.5 : 4.55,
    line = Math.min(6.5, Math.max(2.6, ((S * 100 * h) / vh) * 0.034)),
    RADIUS = portrait ? 1e4 : 17;
  const white = vinyl(T.paper, mix(T.paper, T.inkSoft, 0.34), { gloss: 1, bounce: mix(T.paper, T.sun, 0.32) }),
    red = vinyl(T.red, mix(T.red, T.ink, 0.24), { gloss: 1, bounce: T.coral });
  const cache = new Map(),
    letters = [];
  rows.forEach((r, row) => {
    const width = rowWidth(r);
    for (let i = r[0]; i < r[1]; i++) {
      const g = glyphs[i];
      if (g.ch === ' ') continue;
      const cx = (g.bb[0] + g.bb[2]) / 2,
        cy = -(g.bb[1] + g.bb[3]) / 2;
      if (!cache.has(g.ch))
        cache.set(
          g.ch,
          shapesFrom(g.d).map((s) => {
            const geo = flipY(puff(s, { step: 2, R: 16, H: 17, smooth: 16 }));
            geo.translate(-cx, -cy, 0);
            return geo;
          }),
        );
      const obj = new THREE.Group();
      cache.get(g.ch).forEach((geo) => obj.add(inked(geo, i >= 8 ? red : white, line)));
      scene.add(obj);
      const x = ((g.x - glyphs[r[0]].x) * TRACK + cx - glyphs[r[0]].bb[0] - width / 2) * S,
        y = topY - row * S * 96 + cy * S - S * 34,
        a = x / RADIUS;
      letters.push(
        thing(obj, x, y, S, {
          ch: g.ch,
          home: new THREE.Vector3(x, y, 0),
          arc: new THREE.Vector3(Math.sin(a) * RADIUS, y, (1 - Math.cos(a)) * RADIUS),
          turn: -a * 0.75,
          pos: new THREE.Vector3(x, y, 0),
          vel: new THREE.Vector3(),
          h: (g.bb[3] - g.bb[1]) * S,
          phase: i * 1.7,
          popped: -9,
        }),
      );
    }
  });

  // Paper boat: ten named points, flat facets, ink on the folds.
  const boat = new THREE.Group(),
    B = portrait ? 0.0062 : short ? 0.0058 : 0.0066;
  scene.add(boat);
  const V = {
    B: [-300, 150, 0],
    S: [300, 150, 0],
    fl: [-160, 100, 78],
    fr: [160, 100, 78],
    bl: [-160, 100, -78],
    br: [160, 100, -78],
    kl: [-172, -80, 22],
    kr: [172, -80, 22],
    ml: [-172, -80, -22],
    mr: [172, -80, -22],
  };
  const D = THREE.DoubleSide,
    frontMat = vinyl(T.paper, mix(T.paper, T.inkSoft, 0.18), { faceted: true, side: D }),
    sideMat = vinyl(mix(T.paper, T.inkSoft, 0.14), mix(T.paper, T.inkSoft, 0.34), { faceted: true, side: D }),
    innerMat = solid(mix(T.paper, T.inkSoft, 0.36), T.paper);
  for (const [ids, mat] of [
    [['kl', 'kr', 'fr', 'fl'], frontMat],
    [['B', 'kl', 'fl'], sideMat],
    [['kr', 'S', 'fr'], sideMat],
    [['mr', 'ml', 'bl', 'br'], innerMat],
    [['B', 'bl', 'ml'], innerMat],
    [['S', 'mr', 'br'], innerMat],
  ]) {
    const p = [];
    for (let i = 1; i < ids.length - 1; i++) p.push(...V[ids[0]], ...V[ids[i]], ...V[ids[i + 1]]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.computeVertexNormals();
    mesh(g, mat, boat);
  }
  const inkMat = solid(T.ink),
    up = new THREE.Vector3(0, 1, 0);
  for (const [a, b] of [
    ['B', 'fl'],
    ['fl', 'fr'],
    ['fr', 'S'],
    ['B', 'kl'],
    ['kl', 'kr'],
    ['kr', 'S'],
    ['fl', 'kl'],
    ['fr', 'kr'],
    ['B', 'bl'],
    ['bl', 'br'],
    ['br', 'S'],
  ]) {
    const p = new THREE.Vector3(...V[a]),
      q = new THREE.Vector3(...V[b]),
      m = mesh(new THREE.CapsuleGeometry(3.6, p.distanceTo(q), 4, 8), inkMat, boat);
    m.position.lerpVectors(p, q, 0.5);
    m.quaternion.setFromUnitVectors(up, q.sub(p).normalize());
  }
  const plate = new THREE.Group(),
    words = new THREE.Group(),
    fit = 268 / G.hull.width;
  boat.add(plate);
  plate.add(words);
  G.hull.glyphs.forEach((g) => {
    if (g.ch === ' ') return;
    const geo = new THREE.ShapeGeometry(shapesFrom(g.d), 8);
    geo.scale(1, -1, 1);
    geo.translate(g.x - G.hull.width / 2, -30, 0);
    mesh(geo, inkMat, words);
  });
  plate.position.set(0, 38, 61);
  plate.rotation.x = Math.atan2(56, 180);
  const crew = pinch(4),
    P = crew.userData;
  crew.scale.setScalar(0.98);
  boat.add(crew);
  const hull = thing(boat, 0, 0.4, B);

  // Strings: camera-facing ribbons from each letter to one knot in Pinch's claws.
  const SEG = 22,
    strings = letters.map(() => {
      const g = new THREE.BufferGeometry(),
        idx = [];
      g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(SEG * 6), 3));
      for (let i = 0; i < SEG - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      g.setIndex(idx);
      const m = mesh(g, inkMat);
      m.frustumCulled = false;
      return m;
    });

  // Paper scraps, shared by every burst.
  const MAX = 120,
    bits = new THREE.InstancedMesh(
      new THREE.CircleGeometry(0.085, 5),
      new THREE.ShaderMaterial({
        side: D,
        vertexShader:
          'varying vec3 c; void main() { c = instanceColor; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }',
        fragmentShader: 'varying vec3 c; void main() { gl_FragColor = vec4(c, 1.); }',
      }),
      MAX,
    );
  const scraps = Array.from({ length: MAX }, () => ({
      p: new THREE.Vector3(0, -99, 0),
      v: new THREE.Vector3(),
      spin: 0,
      size: 0,
      live: false,
    })),
    dummy = new THREE.Object3D();
  let next = 0;
  for (let i = 0; i < MAX; i++) bits.setColorAt(i, col(T.paper));
  bits.frustumCulled = false;
  scene.add(bits);
  const burst = (x, y, z, n, colors, out, lift) => {
    for (let i = 0; i < n; i++) {
      const b = scraps[next],
        a = Math.random() * 6.283;
      b.p.set(x + Math.cos(a) * 0.3, y, z + 0.3);
      b.v.set(
        Math.cos(a) * out * (0.4 + Math.random()),
        lift * (0.5 + Math.random() * 0.8) + Math.sin(a) * out * 0.5,
        Math.random() * 1.5,
      );
      b.spin = Math.random() * 6;
      b.size = 0.6 + Math.random() * 1.2;
      b.live = true;
      bits.setColorAt(next, col(colors[i % colors.length]));
      next = (next + 1) % MAX;
    }
    bits.instanceColor.needsUpdate = true;
  };

  // ---------- state ----------
  const st = {
    clock: 0,
    intro: true,
    x: 0,
    vx: 0,
    target: 0,
    look: new THREE.Vector2(),
    lift: 0,
    vl: 0,
    hop: 0,
    vh: 0,
    shock: -9,
    snap: -9,
    dive: 0,
    snapped: false,
    stamped: false,
  };
  const pointer = new THREE.Vector2(99, 99),
    a3 = new THREE.Vector3(),
    b3 = new THREE.Vector3(),
    maxR = Math.hypot(W, H) * 1.05;
  const toPx = (v) => {
    a3.copy(v).project(cam);
    return [(a3.x * 0.5 + 0.5) * W, (a3.y * 0.5 + 0.5) * H];
  };
  const skip = () => {
    if (!st.intro) return;
    st.intro = false;
    st.clock = 99;
  };
  const replay = () => {
    if (st.intro) return;
    aimPop();
    st.intro = true;
    st.clock = -0.5;
    st.snapped = st.stamped = false;
  };
  const pop = (o, t) => {
    if (t - o.popped < 1.6 || letters.filter((l) => t - l.popped < 1.2).length >= 3) return false;
    o.popped = t;
    st.shock = t;
    burst(
      o.pos.x,
      o.pos.y,
      0.3,
      16,
      letters.indexOf(o) >= 6 ? [T.red, T.coral, T.paper] : [T.paper, T.sunPale, T.glass],
      3.2,
      2.4,
    );
    return true;
  };
  const poke = (t) => {
    st.vh = 7;
    st.snap = t;
  };

  const aimPop = () => {
    P.claws[0].claw.localToWorld(b3.set(0, 50, 20));
    POP.popC.value.set(...toPx(b3));
  };

  function step(t, dt) {
    dt = clamp01(dt * 30) / 30;
    sea.time.value = t;
    if (st.intro) {
      const was = st.clock;
      st.clock += dt;
      if (was < 0 && st.clock >= 0) st.clock = TIME.crew[1];
      if (st.clock >= TIME.end) skip();
    }
    const c = st.clock,
      wave = c < 0 ? (-c / 0.5) ** 2 : span(c, TIME.snap, TIME.snap + TIME.wave);
    // 1. The circle. On replay it first closes, then opens again from the claw.
    POP.popR.value = !st.intro ? 1e6 : c < 0 ? maxR * wave : c < TIME.snap ? -1e3 : maxR * (1 - (1 - wave) ** 2);
    POP.wipe.value = c < 0 ? 1e6 : lerp(-80 * dpr, W + H * 0.35 + 80 * dpr, smooth(span(c, ...TIME.wipe)));
    // 2. The lens. Flat phase is almost orthographic; the pop opens it up while the camera swings past the balloons.
    const lens = !st.intro ? 1 : c < 0 ? wave : smooth(span(c, TIME.snap, TIME.snap + 1.35)),
      swing = c > 0 && st.intro ? Math.sin(Math.PI * smooth(span(c, TIME.snap, TIME.end - 0.1))) : 0;
    const e = st.dive * st.dive * (3 - 2 * st.dive);
    cam.fov = lerp(5, 30, lens);
    const Z = vh / 2 / Math.tan((cam.fov * Math.PI) / 360);
    cam.near = Z * 0.4;
    cam.far = Z + 70;
    cam.updateProjectionMatrix();
    cam.position.set((st.look.x * 0.9 - swing * 4.2) * (1 - e), lerp(1.7 + st.look.y * 0.35 + swing * 0.7, -9, e), Z - e * 2);
    cam.lookAt(0, lerp(2.2, -9, e), 0);
    cam.updateMatrixWorld();
    // 3. What has the circle reached?
    for (const o of things) {
      a3.set(o.x, o.y, 0);
      const [px, py] = toPx(a3),
        on = POP.popR.value > Math.hypot(px - POP.popC.value.x, py - POP.popC.value.y);
      if (on !== o.on) {
        o.on = on;
        o.at = st.intro ? t : -9;
      }
      o.inf = on ? Math.max(FLAT, outBack((t - o.at) / 0.6, 2.4)) : Math.max(FLAT, 1 - (t - o.at) / 0.16);
    }
    const live = st.intro ? clamp01(hull.inf) : 1;
    sea.amp.value = lerp(sea.amp.value, hull.on ? 1 : 0, 1 - Math.exp(-dt * 5));
    // 4. Boat.
    st.vx += ((st.target * live - st.x) * 5 - st.vx * 3.2) * dt;
    st.x += st.vx * dt;
    st.vl += (-st.lift * 60 - st.vl * 6) * dt;
    st.lift += st.vl * dt;
    const bz = 1.6,
      amp = sea.amp.value,
      tilt = ((waveAt(st.x + 1.2, bz, t) - waveAt(st.x - 1.2, bz, t)) / 2.4) * amp;
    boat.position.set(st.x, waveAt(st.x, bz, t) * amp + 0.27 + st.lift, bz * live);
    boat.rotation.set(0.04 * Math.sin(t * 1.1) * amp, st.vx * 0.13, tilt * 0.6 - st.vx * 0.05);
    boat.scale.set(B, B, B * hull.inf);
    sea.boat.value.set(st.x, live, bz);
    // 5. Pinch.
    st.vh += (-st.hop * 90 - st.vh * 7) * dt;
    st.hop += st.vh * dt;
    const rise = c < 0 ? 1 : outBack(span(c, ...TIME.crew), 1.7),
      wind = st.intro && c > 0 ? smooth(span(c, 0.93, 1.13)) * (1 - smooth(span(c, TIME.snap, TIME.snap + 0.08))) : 0;
    crew.visible = c < 0 || c > TIME.crew[0];
    crew.position.set(0, -200 + 350 * rise + st.hop * 70 - wind * 14, -6);
    crew.scale.set(0.98 * (1 - st.hop * 0.1 + wind * 0.03), 0.98 * (1 + st.hop * 0.14 - wind * 0.06), 0.98);
    const shocked = t - st.shock < 0.75;
    P.gape.visible = shocked;
    P.smile.visible = !shocked;
    const blink = t % 5.2 > 5.02 && !shocked;
    P.eyes.children.forEach((q) => {
      const s = shocked ? 1.12 : 1;
      q.scale.set(s, s * (blink ? 0.12 : 1), s);
    });
    const gaze =
      st.intro && c > 0 && c < TIME.snap
        ? [0, 0.9 * (1 - span(c, 0.9, 1.05))]
        : st.intro && c > TIME.stamp
          ? [0, -0.9]
          : [st.look.x, st.look.y];
    P.pupils.forEach((p) => {
      p.rotation.y += (gaze[0] * 0.42 - p.rotation.y) * 0.25;
      p.rotation.x += (-gaze[1] * 0.38 - p.rotation.x) * 0.25;
    });
    const sn = t - st.snap;
    P.claws.forEach((k, i) => {
      k.arm.rotation.z = Math.sin(t * 1.8 + i * 1.9) * 0.05 * amp - wind * 0.25;
      k.finger.rotation.z = ((-16 - wind * 16 + (sn < 0.5 ? Math.abs(Math.sin(sn * 18)) * 24 : 0)) * Math.PI) / 180;
    });
    boat.updateWorldMatrix(true, true);
    // 6. The two beats of the joke: the snap, then the deadline.
    if (st.intro && !st.snapped && c >= TIME.snap) {
      st.snapped = true;
      st.snap = t;
      st.vh = 5;
      aimPop();
      burst(b3.x, b3.y, 1.8, 20, [T.red, T.paper, T.sun], 4, 3);
    }
    if (st.intro && !st.stamped && c >= TIME.stamp + 0.14) {
      st.stamped = true;
      st.vl = -2.6;
      st.shock = t;
      burst(st.x, 0.5, 2.3, 14, [T.paper, T.glass], 3.4, 2.2);
    }
    const stamp = st.intro ? (c < 0 ? +(c < -0.15) : span(c, TIME.stamp, TIME.stamp + 0.14)) : 1;
    plate.visible = stamp > 0;
    words.scale.setScalar(fit * lerp(2.6, 1, stamp ** 2));
    words.position.z = lerp(160, 0, stamp ** 2);
    // 7. Balloons and strings.
    P.claws[0].claw.localToWorld(b3.set(0, -8, 0));
    const kr = b3.clone();
    P.claws[1].claw.localToWorld(b3.set(0, -8, 0));
    const kl = b3.clone();
    letters.forEach((o, i) => {
      const v = clamp01(o.inf),
        hx = lerp(o.home.x, o.arc.x, v) + st.x * 0.1,
        hy = o.home.y + (Math.sin(t * 0.9 + o.phase) * 0.05 + st.lift * 0.2) * v,
        hz = lerp(0, o.arc.z, v);
      if (!o.on) {
        o.pos.set(hx, hy, hz);
        o.vel.set(0, 0, 0);
      } else {
        if (t - o.at < dt * 1.5) o.vel.set(o.home.x * 0.18, 1.7, 2.6);
        const dx = o.pos.x - pointer.x,
          dy = o.pos.y - pointer.y,
          d = Math.hypot(dx, dy) + 0.01,
          push = !st.intro && d < 1.6 ? ((1.6 - d) * 18) / d : 0;
        o.vel.x += ((hx - o.pos.x) * 26 - o.vel.x * 3.6 + dx * push) * dt;
        o.vel.y += ((hy - o.pos.y) * 26 - o.vel.y * 3.6 + dy * push) * dt;
        o.vel.z += ((hz - o.pos.z) * 30 - o.vel.z * 4.5) * dt;
        o.pos.addScaledVector(o.vel, dt);
      }
      const since = t - o.popped,
        gone = since < 0.85,
        refill = since < 1.5 ? Math.max(FLAT, outBack((since - 0.85) / 0.42, 2.6)) : 1,
        fat = Math.min(o.inf, refill),
        size = since < 1.5 ? refill : 1 + Math.max(0, o.inf - 1) * 0.4;
      o.obj.visible = !gone;
      o.obj.scale.set(S * size, S * size, S * fat);
      o.obj.position.copy(o.pos);
      o.obj.rotation.set(
        (o.pos.y - hy) * 0.25 * v,
        (o.turn + Math.sin(t * 0.6 + o.phase) * 0.07) * v + (pointer.x < 50 ? pointer.x * 0.01 : 0) * v,
        ((o.pos.x - hx) * -0.22 + Math.sin(t * 0.8 + o.phase) * 0.018) * v,
      );
      const grow = st.intro ? (o.on ? smooth(span(t - o.at, 0.12, 0.5)) : 0) : 1,
        line3 = strings[i];
      line3.visible = grow > 0;
      if (!grow) return;
      const knot = o.home.x >= 0 ? kr : kl,
        end = a3
          .set(0, (-o.h / 2 + 0.05) * size, -0.02)
          .applyEuler(o.obj.rotation)
          .add(o.pos);
      if (gone) end.y -= 1.1 * clamp01(since / 0.5);
      const pa = line3.geometry.attributes.position,
        lx = end.x - knot.x,
        ly = end.y - knot.y,
        L = Math.hypot(lx, ly) || 1,
        wd = portrait ? 0.017 : 0.014,
        ox = (-ly / L) * wd,
        oy = (lx / L) * wd;
      for (let k = 0; k < SEG; k++) {
        const s = (k / (SEG - 1)) * grow,
          x = lerp(knot.x, end.x, s) + (gone ? Math.sin(s * 9 - t * 9) * 0.12 * s : 0),
          y = lerp(knot.y, end.y, s) - Math.sin(Math.PI * s) * (gone ? 0.5 : 0.06),
          z = lerp(knot.z - 0.3, end.z - 0.25, s);
        pa.setXYZ(k * 2, x - ox, y - oy, z);
        pa.setXYZ(k * 2 + 1, x + ox, y + oy, z);
      }
      pa.needsUpdate = true;
    });
    for (const o of things)
      if (o.scale) {
        const m = hold(o.far, Z);
        o.obj.scale.set(o.scale * m, o.scale * m, o.scale * m * o.inf);
        o.obj.position.set((o.drift + Math.sin(t * 0.12 + o.drift) * 0.35) * m, (o.y - 2.2) * m + 2.2, o.far);
      }
    {
      const m = hold(sun.position.z, Z);
      sun.scale.setScalar(m);
      sun.position.y = (sunY - 2.2) * m + 2.2;
    }
    scraps.forEach((b, i) => {
      if (b.live) {
        b.v.y -= 9.5 * dt;
        b.p.addScaledVector(b.v, dt);
        b.spin += dt * 6;
        if (b.p.y < -0.4 && b.v.y < 0) b.live = false;
      }
      dummy.position.copy(b.p);
      dummy.rotation.set(b.spin, b.spin * 0.7, b.spin * 0.3);
      dummy.scale.setScalar(b.live ? b.size : 0);
      dummy.updateMatrix();
      bits.setMatrixAt(i, dummy.matrix);
    });
    bits.instanceMatrix.needsUpdate = true;
    renderer.render(scene, cam);
  }
  /** Has the pop reached this point yet? CSS pixels, y down. Used to recolor DOM text at the right moment. */
  const covered = (x, y) => POP.popR.value > Math.hypot(x * dpr - POP.popC.value.x, H - y * dpr - POP.popC.value.y);
  const dispose = () => {
    scene.traverse((o) => {
      o.geometry?.dispose();
      [].concat(o.material || []).forEach((m) => m.dispose());
    });
    renderer.dispose();
  };
  return { step, skip, replay, pop, poke, covered, dispose, st, cam, letters, crew, pointer, vw, renderer };
}
