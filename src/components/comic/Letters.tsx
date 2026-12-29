import { Fragment } from "react";

/** Lettering that can come apart. Screen readers get the sentence; the eye
 *  gets one box per letter: the outer one is thrown about by the entrances,
 *  the inner one by whatever happens afterwards, so the two never fight over
 *  the same transform. */
export function Letters({ text }: { text: string }) {
  return (
    <>
      <span className="cx-sr">{text}</span>
      <span aria-hidden="true">
        {/* a real space and not a margin: at the end of a line it takes up no
            room, so a centred title stays centred when it breaks */}
        {text.split(" ").map((word, i) => (
          <Fragment key={i}>
            {i ? " " : null}
            <span className="cx-word">
              {[...word].map((letter, n) => (
                <span className="cx-l" key={n}>
                  <span className="cx-li">{letter}</span>
                </span>
              ))}
            </span>
          </Fragment>
        ))}
      </span>
    </>
  );
}
