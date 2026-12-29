import { buildRoom, KEYS, type Key, type Room } from "./letters";
import { inflate, type Forms } from "./shapes";

/* Everything in the hero that takes real arithmetic: the four letters, the
   pictures on their back walls, and Pinch. Off to one side, so the page can
   be read and scrolled while it happens. */

export interface Made {
  rooms: Record<Key, Room>;
  forms: Forms;
}

self.onmessage = ({ data: { light } }: MessageEvent<{ light: boolean }>) => {
  const made: Made = { rooms: Object.fromEntries(KEYS.map((k) => [k, buildRoom(k, light)])) as Made["rooms"], forms: inflate(light) };
  const transfer = [
    ...Object.values(made.rooms).flatMap((r) => [r.position, r.normal, r.color, r.finish, r.uv, r.index, r.picture.data]),
    ...Object.values(made.forms).flatMap((f) => [f.position, f.normal, f.index]),
  ].map((a) => a.buffer as ArrayBuffer);
  self.postMessage(made, { transfer });
};
