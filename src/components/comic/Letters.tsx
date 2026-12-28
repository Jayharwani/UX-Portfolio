/** Lettering that can come apart. Screen readers get the sentence; the eye
 *  gets one box per letter: the outer one is thrown about by the entrances,
 *  the inner one by whatever happens afterwards, so the two never fight over
 *  the same transform. */
export function Letters({ text }: { text: string }) {
  return (
    <>
      <span className="cx-sr">{text}</span>
      <span aria-hidden="true">
        {text.split(" ").map((word, i) => (
          <span className="cx-word" key={i}>
            {[...word].map((letter, n) => (
              <span className="cx-l" key={n}>
                <span className="cx-li">{letter}</span>
              </span>
            ))}
          </span>
        ))}
      </span>
    </>
  );
}
