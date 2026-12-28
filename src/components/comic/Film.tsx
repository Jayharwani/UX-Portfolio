import { lazy, Suspense, useCallback, useRef, useState } from "react";

const FilmModal = lazy(() => import("./FilmModal").then((m) => ({ default: m.FilmModal })));

const NAME = "Learn about me in 60 seconds";

/** A round button and a play mark. The name slides out on hover or focus, and
 *  is simply there on a touch screen, where nothing can be hovered. The film
 *  and its player are not fetched until it is pressed. */
export function Film() {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const shut = useCallback(() => {
    setOpen(false);
    /* after the dialog has finished handing focus back itself */
    requestAnimationFrame(() => btn.current?.focus());
  }, []);

  return (
    <div className="cx-film">
      <button type="button" className="cx-film-btn" ref={btn} aria-haspopup="dialog" aria-label={NAME} onClick={() => setOpen(true)}>
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M8 5.2Q8 3.6 9.4 4.4L19.4 10.8Q20.6 11.6 19.4 12.6L9.4 19.4Q8 20.2 8 18.6Z" />
        </svg>
      </button>
      <span className="cx-film-say" aria-hidden="true">
        {NAME}
      </span>
      {open && (
        <Suspense fallback={null}>
          <FilmModal onClose={shut} />
        </Suspense>
      )}
    </div>
  );
}
