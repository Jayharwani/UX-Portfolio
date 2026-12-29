import { lazy, Suspense, useCallback, useRef, useState } from "react";

const FilmModal = lazy(() => import("./FilmModal").then((m) => ({ default: m.FilmModal })));

/** A round button, and next to it what it is. On a phone there is only room
 *  for the button, and the words are still its name. The film and its player
 *  are not fetched until it is pressed. */
export function Film() {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const shut = useCallback(() => {
    setOpen(false);
    /* after the dialog has finished handing focus back itself */
    requestAnimationFrame(() => btn.current?.focus());
  }, []);

  return (
    <>
      <button type="button" className="cx-film" ref={btn} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <span className="cx-film-btn">
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M8 5.2Q8 3.6 9.4 4.4L19.4 10.8Q20.6 11.6 19.4 12.6L9.4 19.4Q8 20.2 8 18.6Z" />
          </svg>
        </span>
        <span className="cx-film-say">Me in 60 seconds</span>
      </button>
      {open && (
        <Suspense fallback={null}>
          <FilmModal onClose={shut} />
        </Suspense>
      )}
    </>
  );
}
