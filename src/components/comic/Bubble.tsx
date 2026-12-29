import type { useSpeech } from "./speech";
import { HELLO } from "./speech";

/** What he says is for looking at. Only the greeting is read out. */
export function Bubble({ said }: { said: ReturnType<typeof useSpeech>["said"] }) {
  return (
    <>
      <p className="cx-sr" role="status">
        {said?.line === HELLO ? HELLO : ""}
      </p>
      {said ? (
        <p className="cx-bubble cx-hello-bubble" aria-hidden="true" key={said.line} style={{ animationDuration: `${said.lasts}ms` }}>
          {said.line}
        </p>
      ) : null}
    </>
  );
}
