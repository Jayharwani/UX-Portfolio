import { buildEarth } from "./earth";
import { buildRoom, KEYS, type Key, type Room } from "./letters";
import type { Form } from "./puff";
import { inflate, point, spell, type Forms, type Glyph } from "./shapes";

/* Everything in the hero that takes real arithmetic. Off to one side, so the
   page can be read and scrolled while it happens, and in two halves that take
   about as long as each other, so that both are done in the time of one. */

export interface Letters {
  rooms: Record<Key, Room>;
  forms: Forms;
  words: Glyph[][];
  cursor: { back: Form; front: Form };
}
export interface Rest {
  earth: Room;
}
/** and which way up the screen was that they were made for */
export type Made = Letters & Rest & { tall: boolean };
export type Half = "letters" | "rest";

const solid = (all: Form[]) => all.flatMap((f) => [f.position, f.normal, f.index]);
const painted = (all: Room[]) => all.flatMap((r) => [r.position, r.normal, r.color, r.finish, r.uv, r.index, r.picture.data]);

self.onmessage = ({ data: { light, tall, half } }: MessageEvent<{ light: boolean; tall: boolean; half: Half }>) => {
  const send = (made: Letters | Rest, arrays: ArrayBufferView[]) => self.postMessage(made, { transfer: arrays.map((a) => a.buffer as ArrayBuffer) });
  if (half === "rest") {
    const made: Rest = { earth: buildEarth(light) };
    return send(made, painted([made.earth]));
  }
  const made: Letters = {
    rooms: Object.fromEntries(KEYS.map((k) => [k, buildRoom(k, light, tall)])) as Letters["rooms"],
    forms: inflate(light),
    words: spell(light),
    cursor: point(),
  };
  send(made, [...painted(Object.values(made.rooms)), ...solid([...Object.values(made.forms), ...made.words.flat(), ...Object.values(made.cursor)])]);
};
