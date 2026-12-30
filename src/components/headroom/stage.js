/* THE SHAPE: the same 3D shape as in the app, plus a field of 100 small ones.
   1 world unit = 1 CSS pixel. Renders only while something moves.
   Taken from the case study's reference page as it is. Only the imports, the
   export and dispose() are new. */
import * as THREE from 'three';
import { BEVEL, DOME, edge, HALF, mix, R, Spring, TAU } from './spring.js';

/* A solid with N points round the outline: domed cap, soft bevel, flat side, bevel, back */
class Solid {
  constructor(N, material) {
    this.N = N; this.rings = [];
    for (let j = 6; j >= 1; j--) this.rings.push([1 - j / 6, 0, 1]);           // cap, centre outwards
    for (let j = 0; j <= 7; j++) this.rings.push([1, j / 7 * Math.PI / 2, 1]);  // front bevel
    for (let j = 7; j >= 0; j--) this.rings.push([1, j / 7 * Math.PI / 2, -1]); // back bevel
    this.rings.push([0, 0, -1]);
    const M = this.rings.length, g = this.geo = new THREE.BufferGeometry(), idx = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * M * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * M * 3), 3));
    for (let k = 0; k < M - 1; k++) for (let i = 0; i < N; i++) { const a = k * N + i, b = k * N + (i + 1) % N, c = a + N, d = b + N; idx.push(a, c, b, b, c, d); }
    g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), R * 1.4);
    this.mesh = new THREE.Mesh(g, material); this.pts = new Float32Array(N * 5);
  }
  /* a0..a1 = the slice. cut: 0 = no visible seam, 1 = a real gap with rounded edges */
  shape(a0, a1, w, cut) {
    const N = this.N, P = this.pts, A = a1 - a0, full = A > TAU - 1e-3;
    if (full) for (let i = 0; i < N; i++) { const a = a0 + i / N * TAU, r = edge(a, w); P[i * 5] = r * Math.cos(a); P[i * 5 + 1] = r * Math.sin(a); P[i * 5 + 4] = 1; }
    else {
      const s = Math.sin(A / 2), g = Math.min(5 * cut, 30 * s), mid = (a0 + a1) / 2, f = Math.min(42 * cut, 90 * s) + 0.01, e = mix(0, .56, cut), tip = A < Math.PI ? Math.min(118, 30 / Math.tan(A / 2)) * cut + .01 : f * .7;
      /* a thin slice gets a thinner bevel at its tip, so the surface never folds */
      const eT = A < Math.PI ? Math.min(e, tip * s * s / Math.cos(A / 2) / BEVEL * .85) : e;
      const px = Math.cos(mid) * g / Math.max(s, .05), py = Math.sin(mid) * g / Math.max(s, .05), raw = [];
      const E = (a, sg, t) => [-sg * Math.sin(a) * g + Math.cos(a) * t, sg * Math.cos(a) * g + Math.sin(a) * t];
      const t0 = px * Math.cos(a0) + py * Math.sin(a0), t1 = px * Math.cos(a1) + py * Math.sin(a1);
      const s0 = a0 + Math.asin(g / edge(a0, w)), s1 = a1 - Math.asin(g / edge(a1, w)), r0 = Math.sqrt(edge(s0, w) ** 2 - g * g), r1 = Math.sqrt(edge(s1, w) ** 2 - g * g);
      const bez = (a, b, c, e0, e1) => { for (let i = 0; i <= 8; i++) { const t = i / 8, u = 1 - t; raw.push([u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1], mix(e0, e1, t)]); } };
      const arc = a => { const r = edge(a, w); return [r * Math.cos(a), r * Math.sin(a)]; }, fa = f / R;
      /* where the side line meets the tangent of the outer edge, so corners stay smooth */
      const ctl = (a, sg, th, r) => { const q = arc(th), u = arc(th + .01), v = arc(th - .01), tx = u[0] - v[0], ty = u[1] - v[1], o = E(a, sg, 0), dx = Math.cos(a), dy = Math.sin(a), det = dx * ty - dy * tx, t = ((q[0] - o[0]) * ty - (q[1] - o[1]) * tx) / (det || 1e-6); return E(a, sg, Math.max(r - f * .8, Math.min(r + 16, t))); };
      bez(E(a1, -1, t1 + tip), [px, py], E(a0, 1, t0 + tip), eT, eT);
      bez(E(a0, 1, r0 - f), ctl(a0, 1, s0 + fa, r0), arc(s0 + fa), e, e);
      const n = Math.max(8, Math.round((s1 - s0) * 26)); for (let i = 1; i < n; i++) { const u = i / n, d = Math.min(u, 1 - u) * (s1 - s0 - 2 * fa) / .3; raw.push([...arc(mix(s0 + fa, s1 - fa, u)), mix(e, 1, Math.min(1, d) ** 2 * (3 - 2 * Math.min(1, d)))]); }
      bez(arc(s1 - fa), ctl(a1, -1, s1 - fa, r1), E(a1, -1, r1 - f), e, e);
      const L = [0]; for (let i = 1; i <= raw.length; i++) { const p = raw[i - 1], q = raw[i % raw.length]; L.push(L[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1])); }
      for (let i = 0, j = 0; i < N; i++) { const l = i / N * L[raw.length]; while (L[j + 1] < l) j++; const p = raw[j], q = raw[(j + 1) % raw.length], t = (l - L[j]) / (L[j + 1] - L[j] || 1); P[i * 5] = mix(p[0], q[0], t); P[i * 5 + 1] = mix(p[1], q[1], t); P[i * 5 + 4] = mix(p[2], q[2], t); }
    }
    for (let i = 0; i < N; i++) { const a = (i + N - 1) % N * 5, b = (i + 1) % N * 5, tx = P[b] - P[a], ty = P[b + 1] - P[a + 1], l = Math.hypot(tx, ty) || 1; P[i * 5 + 2] = ty / l; P[i * 5 + 3] = -tx / l; }
    const c = full ? 0 : R * .5 * (1 - A / TAU), m = (a0 + a1) / 2, cx = c * Math.cos(m), cy = c * Math.sin(m), pos = this.geo.attributes.position.array, nor = this.geo.attributes.normal.array; let o = 0;
    for (const [cap, phi, side] of this.rings) {
      const sp = Math.sin(phi), cp = Math.cos(phi), top = cap < 1;
      for (let i = 0; i < N; i++, o += 3) {
        const q = i * 5, b = BEVEL * P[q + 4], inset = top ? b : b * (1 - sp);
        let x = P[q] - P[q + 2] * inset, y = P[q + 1] - P[q + 3] * inset;
        if (cap < 1) { x = mix(cx, x, cap); y = mix(cy, y, cap); }
        const rise = top ? 1 : cp, z0 = side * (HALF - BEVEL + BEVEL * rise), k = 1 + DOME * (1 - (x * x + y * y) / (R * R)), dn = 2 * DOME * HALF / (R * R);
        pos[o] = x; pos[o + 1] = y; pos[o + 2] = z0 * k;
        const nz = top ? 1 : cp, nr = top ? 0 : sp; let nx = P[q + 2] * nr + x * dn * nz, ny = P[q + 3] * nr + y * dn * nz; const l = Math.hypot(nx, ny, nz) || 1;
        nor[o] = nx / l; nor[o + 1] = ny / l; nor[o + 2] = side * nz / l;
      }
    }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true;
  }
}

/* Soft studio light, built in code. No image files. */
function studio(renderer) {
  const s = new THREE.Scene(), add = (w, h, x, y, z, c, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({ color: '#b9cfc2', side: THREE.BackSide })));
  add(14, 7, -11, 15, 5, '#f2fff8', 3.4); add(4, 14, 13, 3, 5, '#eafff3', 2.4); add(18, 5, 0, -12, 6, '#ffffff', .7); add(10, 10, 0, 2, -14, '#ffffff', 1.4);
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, 0.035).texture; g.dispose(); return t;
}

export class Stage {
  constructor(canvas) {
    this.canvas = canvas; const r = this.r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.02;
    this.scene = new THREE.Scene(); this.scene.environment = studio(r); this.cam = new THREE.PerspectiveCamera(22, 1, 10, 9000);
    const key = new THREE.DirectionalLight('#ffffff', 1.1); key.position.set(-420, 980, 430); this.scene.add(key);
    const mat = c => new THREE.MeshPhysicalMaterial({ color: c, roughness: .4, clearcoat: .22, clearcoatRoughness: .3, envMapIntensity: 1, specularIntensity: 1 });
    this.oy = 0; this.more = []; this.p = { x: 0, y: 0, z: 0, s: .01, rx: 0, ry: 0, rz: 0, close: 1, cut: 0, w0: 1, w1: 0, w2: 0, tx: 0, ty: 0, r: 0, g: 0, b: 0 };
    for (const k in this.p) this.p[k] = new Spring(this.p[k], 170, .82);
    this.main = new Solid(224, mat('#066a46')); this.scene.add(this.main.mesh);
    this.slices = []; this.mat = mat; this.color('#066a46', true); this.subs = []; this.last = 0; this.key = '';
  }
  color(c, now) { const k = new THREE.Color(c); for (const n of 'rgb') now ? this.p[n].set(k[n]) : this.p[n].to(k[n], 120, 1); this.wake(); }
  resize(w, h) { this.w = w; this.h = h; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.position.z = h / 2 / Math.tan(11 * Math.PI / 180); this.cam.updateProjectionMatrix(); this.wake(); }
  /* list = [{share, color}], shares of the whole. They sit from the top, clockwise. */
  setSlices(list) {
    while (this.slices.length > list.length) { const s = this.slices.pop(); s.gone = true; this.scene.remove(s.solid.mesh); s.solid.geo.dispose(); }
    let a = TAU / 4 + TAU / 18; this.total = list.reduce((t, l) => t + l.share, 0);
    list.forEach((l, i) => {
      let s = this.slices[i]; if (!s) { s = this.slices[i] = { solid: new Solid(120, this.mat(l.color)), out: new Spring(0, 150, .74), lift: new Spring(0, 150, .74), dock: new Spring(0, 90, .86), size: new Spring(1, 170, .8), dx: 0, dy: 0, ds: .5 }; this.scene.add(s.solid.mesh); }
      s.solid.mesh.material.color.set(l.color); s.a1 = a; s.a0 = a -= l.share * TAU;
    }); this.rest0 = a - (1 - this.total) * TAU; this.rest1 = a; this.key = ''; this.wake();
  }
  move(o, k = 170, z = .82) { for (const n in o) this.p[n].to(o[n], k, z); this.wake(); }
  jump(o) { for (const n in o) this.p[n].set(o[n]); this.wake(); }
  wake() { if (!this.on && this.w) { this.on = true; this.last = 0; requestAnimationFrame(t => this.tick(t)); } }
  toScreen(v) { const q = v.clone().project(this.cam); return [(q.x + 1) / 2 * this.w, (1 - q.y) / 2 * this.h]; }
  tick(t) {
    const dt = Math.min(.034, this.last ? (t - this.last) / 1000 : .016); this.last = t; let live = false; const p = this.p;
    for (const k in p) live = p[k].step(dt) || live;
    for (const s of this.more) live = s.step(dt) || live;      // springs that belong to the page: the phone, the field
    this.before?.();
    for (const s of this.slices) for (const k of ['out', 'lift', 'dock', 'size']) live = s[k].step(dt) || live;
    this.draw(); for (const f of this.subs) f(this);
    if (live) requestAnimationFrame(n => this.tick(n)); else this.on = false;
  }
  draw() {
    const p = this.p, w = [p.w0.v, p.w1.v, p.w2.v], cut = Math.max(0, Math.min(1, p.cut.v)), close = Math.max(0, Math.min(1, p.close.v)), key = [w, cut, close, this.rest0].join();
    if (key !== this.key) {
      this.key = key; if (!this.slices.length || (close > .999)) this.main.shape(0, TAU, w, 0);
      else { const half = (TAU - (this.rest1 - this.rest0)) / 2 * close; this.main.shape(this.rest0 - half, this.rest1 + half, w, cut * (1 - close)); }
      for (const s of this.slices) s.solid.shape(s.a0, s.a1, w, cut);
    }
    const m = this.main.mesh; m.material.color.setRGB(p.r.v, p.g.v, p.b.v); m.material.emissive.copy(m.material.color).multiplyScalar(.13); { const x = Math.max(p.r.v, p.g.v, p.b.v, .001), t = c => mix(c / x, 1, .28); m.material.specularColor.setRGB(t(p.r.v), t(p.g.v), t(p.b.v)); }
    m.position.set(p.x.v - this.w / 2, this.h / 2 - p.y.v - this.oy, p.z.v); m.rotation.set(p.rx.v + p.ty.v, p.ry.v + p.tx.v, 0); m.rotateZ(p.rz.v); m.scale.setScalar(Math.max(.001, p.s.v)); m.updateMatrix(); m.visible = p.s.v > .03;
    for (const s of this.slices) {
      const q = s.solid.mesh, mid = (s.a0 + s.a1) / 2, k = Math.max(0, Math.min(1, s.dock.v)), c = new THREE.Vector3(Math.cos(mid) * R * .68, Math.sin(mid) * R * .68, 0);
      q.quaternion.copy(m.quaternion).slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(-.32, 0, TAU / 4 - mid)), k);
      const sc = mix(p.s.v, s.ds, k) * Math.max(.001, s.size.v); q.scale.setScalar(sc);
      const free = new THREE.Vector3(Math.cos(mid) * s.out.v, Math.sin(mid) * s.out.v, s.lift.v).multiplyScalar(p.s.v).applyQuaternion(m.quaternion).add(m.position);
      const home = new THREE.Vector3(s.dx - this.w / 2, this.h / 2 - s.dy - this.oy, 40).sub(c.clone().multiplyScalar(sc).applyQuaternion(q.quaternion));
      q.position.copy(free.lerp(home, k)); q.position.z += Math.sin(k * Math.PI) * 150;   /* passes in front, never through */
      q.visible = s.size.v > .01; s.at = this.toScreen(c.multiplyScalar(sc).applyQuaternion(q.quaternion).add(q.position));
    }
    this.drawField(); this.r.render(this.scene, this.cam);
  }
  /* 100 small copies. They start as one shape, spread into a 10 by 10 grid, and `bad` of them turn over and change colour */
  field(bad) {
    const one = new Solid(54, null); one.shape(0, TAU, [1.7, 0, 0], 0);
    const f = this.f = { m: new THREE.InstancedMesh(one.geo, this.mat('#ffffff'), 100), x: 0, y: 0, gap: 50, big: 1, oy: 1e5, bad, open: new Spring(0, 9, 1), turn: new Spring(0, 3.2, 1), a: new THREE.Color('#8fdcb4'), b: new THREE.Color('#ff7a5e') };
    f.m.frustumCulled = false; f.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.scene.add(f.m); this.more.push(f.open, f.turn); this.o = new THREE.Object3D(); this.tint = new THREE.Color();
  }
  drawField() {
    const f = this.f; if (!f) return; f.m.visible = f.oy < this.h && f.oy > -this.h * 1.6; if (!f.m.visible) return;
    const o = this.o, cl = t => Math.max(0, Math.min(1, t)), ease = t => { t = cl(t); return 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2; }, soft = t => { t = cl(t); return t * t * (3 - 2 * t); };
    for (let i = 0; i < 100; i++) {
      const c = i % 10 - 4.5, r = Math.floor(i / 10) - 4.5, far = Math.hypot(c, r) / 6.4, t = ease(f.open.v * 1.7 - far * .7), u = i < f.bad ? soft(f.turn.v * 2.6 - i / f.bad * 1.6) : 0;
      o.position.set(f.x + c * f.gap * t - this.w / 2, this.h / 2 - f.y - f.oy - r * f.gap * t, Math.sin(u * Math.PI) * f.gap * 1.3 + i * .02 * (1 - t));
      o.rotation.set(-.35 - u * Math.PI * 2, .12, (1 - t) * 2 + i * .7 * t); o.scale.setScalar(mix(f.big, f.gap / 400, 1 - (1 - cl(t * 1.8)) ** 2)); o.updateMatrix();
      f.m.setMatrixAt(i, o.matrix); f.m.setColorAt(i, this.tint.copy(f.a).lerp(f.b, soft(u * 2 - .5)));
    }
    f.m.instanceMatrix.needsUpdate = f.m.instanceColor.needsUpdate = true;
  }
  /* leaving the page: nothing of it may stay on the graphics card, and nothing may be drawn again */
  dispose() {
    this.tick = this.wake = () => {};
    for (const m of [this.main.mesh, ...this.slices.map(s => s.solid.mesh), this.f?.m]) if (m) { m.geometry.dispose(); m.material.dispose(); }
    this.f?.m.dispose(); this.scene.environment.renderTarget?.dispose(); this.scene.environment.dispose(); this.r.dispose(); this.r.forceContextLoss();
  }
}
