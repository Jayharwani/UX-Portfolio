import type { Said } from "./speech";

/** Over his head. The button it is in has a name of its own, so what he says
 *  is read out from a status line and not from here. */
export function Bubble({ said }: { said: Said | null }) {
  return said ? (
    <span className="cx-bubble cx-hello-bubble" key={said.no}>
      {/* a sentence to a line, so the bubble is as wide as its words */}
      {said.line.split(/(?<=[.?]) /).map((sentence) => (
        <span key={sentence}>{sentence}</span>
      ))}
    </span>
  ) : null;
}
