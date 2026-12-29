import { useLayoutEffect, useRef } from "react";
import { HELLO, type useSpeech } from "./speech";

/** What he says is for looking at. Only the greeting is read out. */
export function Bubble({ said }: { said: ReturnType<typeof useSpeech>["said"] }) {
  const bubble = useRef<HTMLParagraphElement>(null);
  /* when he has sailed too far over for it, it goes on his other side */
  useLayoutEffect(() => {
    const el = bubble.current;
    if (!el) return;
    const boat = el.offsetParent?.getBoundingClientRect().left ?? 0;
    el.toggleAttribute("data-left", boat + el.offsetLeft + el.offsetWidth > window.innerWidth - 8);
  }, [said]);

  return (
    <>
      <p className="cx-sr" role="status">
        {said?.line === HELLO ? HELLO : ""}
      </p>
      {said ? (
        <p className="cx-bubble cx-hello-bubble" aria-hidden="true" ref={bubble} key={said.line} style={{ animationDuration: `${said.lasts}ms` }}>
          {said.line}
        </p>
      ) : null}
    </>
  );
}
