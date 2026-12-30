import type { Night } from "./night";
import { ENTER, FIT } from "./plan";

/* --------------------------------------------------------------------------
   WHAT SOMEBODY IS DOING TO IT.

   He is a real button that is kept on top of him. Dragging it carries him, and a
   tap, a click, Enter or Space put him in from wherever he is, so nobody has to
   be able to drag. Only a finger on him carries him: anywhere else it scrolls the
   page, and once he is in it does that on him as well.
   -------------------------------------------------------------------------- */

interface Parts {
  root: HTMLElement;
  canvas: HTMLCanvasElement;
  grab: HTMLButtonElement;
  gets: HTMLElement[];
  night: Night;
  /** nothing moves: a press is all there is */
  still: boolean;
  /** he has been put in, or taken out, by a press */
  onUse(): void;
}
/** any less than this many pixels is somebody pressing, and not carrying */
const SLIP = 6;

export function makeCarrying({ root, canvas, grab, gets, night, still, onUse }: Parts) {
  const { carry, now } = night;
  const look = { x: 0, y: 0 };
  /** the finger that has him, where it came down, and how far it has been */
  let id: number | null = null;
  let [x0, y0, far] = [0, 0, 0];
  /** the room that is being pointed at, and the line on the page */
  let [room, line, lit] = [-1, -1, -1];

  const on = (e: MouseEvent) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, wide: r.width, high: r.height };
  };
  /** somebody pressed him before he had arrived */
  let soon = false;
  const coming = () => now.age < ENTER.slide[1] + 0.05;
  /** on his way here, or on his way in */
  const busy = () => coming() || (carry.is.fit >= 0 && carry.is.fit < FIT.stop + 0.25);

  const down = (e: PointerEvent) => {
    far = 0;
    if (e.button || id !== null || still || busy()) return;
    id = e.pointerId;
    grab.setPointerCapture(id);
    [x0, y0] = [e.clientX, e.clientY];
  };
  const move = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    far = Math.max(far, Math.hypot(e.clientX - x0, e.clientY - y0));
    if (far < SLIP) return;
    /* a finger going up or down on him once he is in is somebody scrolling, and
       the browser takes it from there */
    const [dx, dy] = [Math.abs(e.clientX - x0), Math.abs(e.clientY - y0)];
    if (!carry.is.held && carry.is.fit >= 0 && e.pointerType === "touch" && (dx < SLIP * 3 || dx < dy * 1.5)) return;
    const { x, y } = on(e);
    const p = night.hand(x, y);
    if (carry.is.held) carry.drag(p.x, p.y);
    else carry.grab(p.x, p.y);
  };
  const up = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    id = null;
    if (carry.is.held) carry.drop();
  };
  const press = (e: MouseEvent) => {
    /* that was the end of carrying him */
    if (e.detail && far >= SLIP) return;
    if (busy()) return void (soon = coming());
    if (carry.is.fit < 0) carry.go();
    /* a mouse can pull him out again, and a keyboard has only this */
    else if (!e.detail || still) carry.out();
    else return;
    onUse();
  };

  /** which room, unless it is something on top of them */
  const under = (e: MouseEvent) => {
    if ((e.target as Element).closest("a, button, li")) return -1;
    const { x, y } = on(e);
    return night.roomAt(x, y);
  };
  const watch = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    const { x, y, wide, high } = on(e);
    look.x = Math.min(1, Math.max(-1, (x / wide) * 2 - 1));
    look.y = Math.min(1, Math.max(-1, 1 - (y / high) * 2));
    room = id === null ? under(e) : -1;
  };
  const leave = () => {
    [look.x, look.y] = [0, 0];
    room = -1;
  };
  const tap = (e: MouseEvent) => void (room = under(e));
  const at = (e: Event) => void (line = gets.indexOf((e.target as Element).closest("li")!));
  const off = () => void (line = -1);

  const all: [HTMLElement, string, (e: never) => void][] = [
    [grab, "pointerdown", down],
    [grab, "pointermove", move],
    [grab, "pointerup", up],
    [grab, "pointercancel", up],
    [grab, "click", press],
    [root, "pointermove", watch],
    [root, "pointerleave", leave],
    [root, "click", tap],
    ...gets.flatMap((li): [HTMLElement, string, (e: never) => void][] => [
      [li, "pointerenter", at],
      [li, "pointerleave", off],
    ]),
  ];
  for (const [el, type, hear] of all) el.addEventListener(type, hear as EventListener);
  return {
    look,
    /** The room whose light is on because somebody is interested in it, asked for
     *  once a frame. An early press is seen to here as well */
    over() {
      if (soon && !busy()) {
        soon = false;
        carry.go();
      }
      const over = line >= 0 ? line : room;
      if (over !== lit) gets.forEach((li, i) => li.toggleAttribute("data-on", i === over));
      return (lit = over);
    },
    stop() {
      for (const [el, type, hear] of all) el.removeEventListener(type, hear as EventListener);
      for (const li of gets) li.removeAttribute("data-on");
    },
  };
}
