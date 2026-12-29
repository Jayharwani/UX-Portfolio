import * as THREE from 'three';
import { build } from './scene.js';

/** Mounts the hero on a canvas. `stage` gets a data-flat attribute while the drawing is still flat, so CSS can recolor the tagline. */
export function mountHero(
  canvas,
  { stage = document.body, tagline = null, intro = true, progress = () => scrollY / innerHeight } = {},
) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ray = new THREE.Raycaster(),
    ndc = new THREE.Vector2(),
    hit = new THREE.Vector3(),
    wall = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  let s,
    t = 0,
    last = 0,
    raf = 0,
    wait = 0,
    visible = true,
    lookX = 0,
    lookY = 0,
    moved = 0;

  const start = (play) => {
    s = build(canvas, { w: canvas.clientWidth, h: canvas.clientHeight, dpr: Math.min(devicePixelRatio, 1.75) });
    if (!play || still) {
      s.skip();
      t = 4;
      for (let i = 0; i < 90; i++) s.step(t, 1 / 60);
    }
  };
  const recolor = () => {
    const r = tagline?.getBoundingClientRect();
    stage.toggleAttribute('data-flat', !!r && !s.covered(r.left + r.width / 2, r.top + r.height / 2));
  };
  const aim = (e) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    ray.setFromCamera(ndc, s.cam);
    ray.ray.intersectPlane(wall, hit);
  };
  const letterAt = () => s.letters.find((l) => ray.intersectObject(l.obj, true).length);
  const sail = (x) => {
    s.st.target = THREE.MathUtils.clamp(x, -s.vw * 0.27, s.vw * 0.27);
  };

  const move = (e) => {
    if (e.pointerType === 'touch') return;
    moved = e.timeStamp;
    aim(e);
    lookX = ndc.x;
    lookY = ndc.y;
    s.pointer.set(hit.x, hit.y);
    const nearPinch = Math.abs(hit.x - s.st.x) < 2.7 && hit.y < 3.1; // dead zone: he never runs from a pointer that wants him
    if (!s.st.intro && !nearPinch && hit.y < 3.2) sail(hit.x);
    canvas.style.cursor = letterAt() || ray.intersectObject(s.crew, true).length ? 'pointer' : '';
  };
  const click = (e) => {
    if (e.target.closest?.('a, button')) return;
    if (s.st.intro) return s.skip();
    aim(e);
    const letter = letterAt();
    if (letter) return letter.ch === '.' ? s.replay() : s.pop(letter, t); // the full stop flattens the world and pops it again
    if (ray.intersectObject(s.crew, true).length) return s.poke(t);
    if (hit.y < 1) {
      moved = e.timeStamp;
      sail(hit.x);
    }
  };
  const skip = () => s.skip();
  const loop = (now) => {
    raf = requestAnimationFrame(loop);
    const dt = THREE.MathUtils.clamp((now - last) / 1000, 0, 1 / 30);
    last = now; // the first frame can be older than `last` if (!visible) return;
    if (now - moved > 4000) {
      sail(0);
      lookX = lookY = 0;
    } // left alone, the scene returns to its best composition
    t += dt;
    s.st.dive = Math.min(1, Math.max(0, progress()));
    if (s.st.dive > 0.01) s.skip();
    stage.style.setProperty('--dive', s.st.dive);
    s.st.look.x += (lookX - s.st.look.x) * 0.07;
    s.st.look.y += (lookY - s.st.look.y) * 0.07;
    s.step(t, dt);
    recolor();
  };
  const resize = () => {
    clearTimeout(wait);
    wait = setTimeout(() => {
      const old = s;
      start(false);
      old.dispose();
      recolor();
    }, 200);
  };

  start(intro);
  recolor();
  const seen = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
  });
  seen.observe(canvas);
  addEventListener('resize', resize);
  if (!still) {
    addEventListener('pointermove', move);
    addEventListener('click', click);
    addEventListener('keydown', skip);
    addEventListener('wheel', skip, { passive: true });
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }
  return () => {
    cancelAnimationFrame(raf);
    clearTimeout(wait);
    seen.disconnect();
    removeEventListener('resize', resize);
    removeEventListener('pointermove', move);
    removeEventListener('click', click);
    removeEventListener('keydown', skip);
    removeEventListener('wheel', skip);
    s.dispose();
  };
}
