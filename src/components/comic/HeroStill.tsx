/** The same cover, photographed. For a browser with no fast WebGL, a reader
 *  saving data, or a visit where the real one would have been late. */
export function HeroStill() {
  return (
    <div className="cx-still">
      <picture>
        <source media="(max-aspect-ratio: 1 / 1)" srcSet="/comic/jay-tall.webp" width="1440" height="2150" />
        <img src="/comic/jay-wide.webp" width="2616" height="1090" alt="" decoding="async" />
      </picture>
      <p className="cx-hi" aria-hidden="true">
        Hi, I<i>’</i>m
      </p>
    </div>
  );
}
