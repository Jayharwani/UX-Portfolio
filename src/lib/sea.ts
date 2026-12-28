/* --------------------------------------------------------------------------
   THE SEA.

   A row of springs, each pulled level and each dragging its neighbours along,
   drawn as one line across a canvas. That is all a cartoon sea needs: push it
   anywhere and the push travels, so the boat, the cursor and the scroll can
   all disturb the same water and it answers all three the same way.

   It knows nothing about boats or pages. It is told where still water is, it
   is pushed, and it can say how high the surface is at any x.

   The colours come from the stylesheet, off the canvas element itself, which
   is what lets the same sea be teal at the top of the page and midnight at
   the bottom.
   -------------------------------------------------------------------------- */

const GAP = 16;
const STEP = 1 / 120;
const SPREAD = 900;
const LEVEL = 13;
const DRAG = 1.7;
/** a big monitor at 2x is ten million pixels a frame, for a flat colour */
const MOST_PIXELS = 4_500_000;

type Drop = { x: number; y: number; vx: number; vy: number; r: number };
export type Sea = ReturnType<typeof createSea>;

export function createSea(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d")!;
  const css = getComputedStyle(canvas);
  const tone = (name: string) => css.getPropertyValue(name).trim();
  const crest = tone("--sea");
  const deep = tone("--sea-deep");
  const ink = tone("--ink");
  const paper = tone("--paper");

  let w = 0;
  let h = 0;
  let n = 0;
  let up = new Float32Array(0);
  let speed = new Float32Array(0);
  let time = 0;
  let owed = 0;
  const drops: Drop[] = [];
  const bubbles = Array.from({ length: 14 }, (_, i) => ({ x: ((i * 0.618) % 1), y: (i * 0.37) % 1, r: 4 + ((i * 7) % 13), s: 0.09 + ((i * 5) % 7) / 60 }));

  const swell = (x: number) => Math.sin(x * 0.0062 + time * 1.25) * 7 + Math.sin(x * 0.0137 - time * 0.9) * 4;

  const sea = {
    /** where still water is, in pixels down from the top of the canvas */
    level: 0,

    resize(width: number, height: number) {
      w = width;
      h = height;
      const scale = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MOST_PIXELS / Math.max(1, w * h)));
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      n = Math.ceil(w / GAP) + 3;
      up = new Float32Array(n);
      speed = new Float32Array(n);
    },

    surface(x: number) {
      const at = Math.min(Math.max(x / GAP + 1, 0), n - 1.001);
      const i = Math.floor(at);
      const lift = up[i] + (up[i + 1] - up[i]) * (at - i);
      return sea.level - lift - swell(x);
    },

    /** positive lifts, negative presses down; `reach` is how wide, in pixels */
    push(x: number, power: number, reach = 60) {
      const mid = x / GAP + 1;
      const wide = reach / GAP;
      const from = Math.max(0, Math.floor(mid - wide * 2.5));
      const to = Math.min(n - 1, Math.ceil(mid + wide * 2.5));
      for (let i = from; i <= to; i++) speed[i] += power * Math.exp(-(((i - mid) / wide) ** 2));
    },

    splash(x: number, power: number, count: number, spread = 40) {
      sea.push(x, -power, spread);
      const y = sea.surface(x);
      for (let i = 0; i < count; i++) {
        const side = i % 2 ? 1 : -1;
        const f = (i + 1) / count;
        drops.push({ x: x + side * spread * (0.5 + f * 0.6), y, vx: side * (50 + f * power * 0.4), vy: -power * (0.55 + ((i * 0.618) % 1) * 0.6), r: 5 + ((i * 5) % 9) });
      }
    },

    step(dt: number) {
      time += dt;
      owed = Math.min(owed + dt, 0.05);
      while (owed >= STEP) {
        owed -= STEP;
        for (let i = 0; i < n; i++) {
          const l = up[i ? i - 1 : 0];
          const r = up[i < n - 1 ? i + 1 : i];
          speed[i] += ((l + r - 2 * up[i]) * SPREAD - up[i] * LEVEL - speed[i] * DRAG) * STEP;
        }
        for (let i = 0; i < n; i++) up[i] += speed[i] * STEP;
      }
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        d.vy += 1900 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (d.vy > 0 && d.y > sea.surface(d.x) + d.r) {
          sea.push(d.x, -d.r * 7, 22);
          drops.splice(i, 1);
        }
      }
      for (const b of bubbles) b.y = b.y < -0.05 ? 1.05 : b.y - b.s * dt;
    },

    draw() {
      ctx.clearRect(0, 0, w, h);
      if (sea.level > h + 60 && !drops.length) return;
      ctx.lineJoin = "round";
      /* drops first, so they leave from behind the wave and not in front */
      ctx.fillStyle = crest;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 4;
      for (const d of drops) {
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, 7);
        ctx.fill();
        ctx.stroke();
      }
      const line = (drop: number) => {
        ctx.beginPath();
        for (let x = -GAP; x <= w + GAP; x += GAP) ctx.lineTo(x, sea.surface(x) + drop + (drop ? Math.sin(x * 0.011 + time) * 6 : 0));
      };
      const fill = () => {
        ctx.lineTo(w + GAP, h + 40);
        ctx.lineTo(-GAP, h + 40);
        ctx.fill();
      };
      line(0);
      fill();
      line(0);
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.fillStyle = deep;
      line(30);
      fill();

      if (sea.level > h * 0.5) return;
      ctx.strokeStyle = paper;
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.45;
      for (const b of bubbles) {
        const x = b.x * w + Math.sin(time * 1.6 + b.r) * 10;
        const y = b.y * h;
        if (y < sea.surface(x) + 60) continue;
        ctx.beginPath();
        ctx.arc(x, y, b.r, 0, 7);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    },
  };
  return sea;
}
