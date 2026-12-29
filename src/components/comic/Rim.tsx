/** The leading edge of a page. It is drawn rather than bordered because it
 *  bends: turn.ts rewrites both paths while the page is on its way in. At rest
 *  they are a straight line, which is also what they are without the motion. */
export function Rim() {
  return (
    <svg className="cx-rim" viewBox="0 0 100 121" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path d="M-1 121V60H101V121Z" />
      <path d="M-2 60H102" />
    </svg>
  );
}
