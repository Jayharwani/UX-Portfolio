import * as THREE from "three";
import type { Pick } from "./motion";
import type { HeroScene, Thing } from "./scene";

/* --------------------------------------------------------------------------
   WHAT THE READER IS POINTING AT, AND WHAT THEY CHOSE.

   A mouse is asked of the scene, which knows exactly where everything is. A
   keyboard and a screen reader get real buttons laid over the same things, and
   both of them end up here.
   -------------------------------------------------------------------------- */

interface Parts {
  stage: HTMLElement;
  canvas: HTMLCanvasElement;
  /** nothing moves, so there is no loop to ask once a frame */
  still: boolean;
  scene(): HeroScene;
  onPick(what: Pick | null): void;
  onUse(what: Thing, how: { touch: boolean }): void;
  /** the pointer has just got to Jay */
  onMeet(): void;
}
/** the switch is in the J, Pinch is on the full stop, and Jay is only himself */
const pickOf = (what: Thing | null): Pick | null => (what === "switch" ? "J" : what === "pinch" ? "dot" : what === "jay" ? null : what);

export function watchPointer({ stage, canvas, still, scene, onPick, onUse, onMeet }: Parts) {
  const ray = new THREE.Raycaster();
  const at = new THREE.Vector2();
  /** where the pointer is, -1 to 1 */
  const look = { x: 0, y: 0 };
  /** the last move, dealt with once a frame however many there were */
  let last: PointerEvent | null = null;
  /** and what was under the one before it */
  let over: Thing | null = null;
  /** a press that has already been used, to skip the intro */
  let spent: Event | null = null;

  const under = (e: MouseEvent) => {
    const r = canvas.getBoundingClientRect();
    at.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    ray.setFromCamera(at, scene().camera);
    return scene().hit(ray.ray);
  };
  /** the button is on top of the scene, and is not part of it */
  const elsewhere = (e: Event) => (e.target as Element).closest<HTMLElement>("button:not([data-spot])");

  const move = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    /* the full stop knows when somebody is reaching for the way down */
    if (elsewhere(e)) return onPick(elsewhere(e)!.dataset.near ? "dot" : null);
    last = e;
    if (still) follow(true);
  };
  const leave = () => {
    last = null;
    look.x = look.y = 0;
    onPick(null);
  };
  const click = (e: MouseEvent) => {
    if (e === spent || scene().now.dive > 0.02 || elsewhere(e)) return;
    /* from a keyboard, or a screen reader, there is no position to aim with */
    const spot = (e.target as Element).closest<HTMLElement>("[data-spot]");
    if (spot && !e.detail) return onUse(spot.dataset.spot as Thing, { touch: false });
    const what = under(e);
    if (what) onUse(what, { touch: (e as PointerEvent).pointerType === "touch" });
  };
  const focus = (e: FocusEvent) => {
    const el = e.target as HTMLElement;
    if (el.matches(":focus-visible")) onPick(el.dataset.near ? "dot" : pickOf((el.dataset.spot as Thing) ?? null));
  };
  const blur = () => onPick(null);

  /** once a frame. `listening` is false while there is nothing to point at */
  function follow(listening: boolean) {
    if (last && listening) {
      const what = under(last);
      [look.x, look.y] = [at.x, at.y];
      onPick(pickOf(what));
      if (what === "jay" && over !== what && !still) onMeet();
      over = what;
      canvas.style.cursor = what ? "pointer" : "";
    } else if (!listening) canvas.style.cursor = "";
    last = null;
  }

  stage.addEventListener("click", click);
  stage.addEventListener("focusin", focus);
  stage.addEventListener("focusout", blur);
  stage.addEventListener("pointermove", move, { passive: true });
  stage.addEventListener("pointerleave", leave);
  return {
    look,
    spend: (e: Event) => void (spent = e),
    follow,
    stop() {
      stage.removeEventListener("click", click);
      stage.removeEventListener("focusin", focus);
      stage.removeEventListener("focusout", blur);
      stage.removeEventListener("pointermove", move);
      stage.removeEventListener("pointerleave", leave);
    },
  };
}
