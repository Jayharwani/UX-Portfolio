import { buildEarth } from "./earth";
import { buildRoom, KEYS, type Key, type Room } from "./letters";
import type { Form } from "./puff";
import { inflate, point, spell, type Forms, type Glyph } from "./shapes";

/* Everything in the hero that takes real arithmetic: the three letters and the
   pictures on their back walls, the globe, the words underneath, the cursor
   and Pinch. Off to one side, so the page can be read and scrolled while it
   happens. */

export interface Made {
  rooms: Record<Key, Room>;
  earth: Room;
  forms: Forms;
  words: Glyph[][];
  cursor: { back: Form; front: Form };
}

self.onmessage = ({ data: { light } }: MessageEvent<{ light: boolean }>) => {
  const made: Made = {
    rooms: Object.fromEntries(KEYS.map((k) => [k, buildRoom(k, light)])) as Made["rooms"],
    earth: buildEarth(light),
    forms: inflate(light),
    words: spell(light),
    cursor: point(),
  };
  const transfer = [
    ...[...Object.values(made.rooms), made.earth].flatMap((r) => [r.position, r.normal, r.color, r.finish, r.uv, r.index, r.picture.data]),
    ...[...Object.values(made.forms), ...made.words.flat(), ...Object.values(made.cursor)].flatMap((f) => [f.position, f.normal, f.index]),
  ].map((a) => a.buffer as ArrayBuffer);
  self.postMessage(made, { transfer });
};
