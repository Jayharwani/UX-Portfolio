/** Ahmedabad to Baltimore. It is the number Jay gives in the film. */
const FAR = 12389;

/** The words on the front of the stage, one under each thing they are about,
 *  like the cards in a museum. With no scene to stand them in they are laid out
 *  by the stylesheet, and on an upright screen they are always a list. */
export function Signs({ onGo }: { onGo(byKeyboard: boolean): void }) {
  return (
    <ul className="cx-who cx-ui">
      <li data-sign="J">
        <b>Product designer</b> <span>I make it make sense.</span>
      </li>
      <li data-sign="A">
        <b>Coder</b> <span>AI writes it fast. I read it twice.</span>
      </li>
      <li data-sign="Y">
        <b>Human</b>{" "}
        <span>
          Moved <span className="cx-sr">{FAR.toLocaleString("en-US")}</span>
          {/* it counts up, which nobody wants read out to them */}
          <span className="cx-far" aria-hidden="true" data-full={FAR.toLocaleString("en-US")}>
            <span data-to={FAR}>{FAR.toLocaleString("en-US")}</span>
          </span>{" "}
          km to study the others.
        </span>
      </li>
      <li data-sign="dot">
        <button type="button" className="cx-go" data-near="dot" onClick={(e) => onGo(!e.detail)}>
          <b>
            Scroll
            <svg viewBox="0 0 12 16" aria-hidden="true" focusable="false">
              <path d="M6 2v12M1.5 9.5 6 14l4.5-4.5" />
            </svg>
          </b>{" "}
          <span>Pinch can’t hold it forever.</span>
        </button>
      </li>
    </ul>
  );
}
