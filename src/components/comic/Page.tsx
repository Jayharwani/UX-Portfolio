import type { ReactNode } from "react";
import { isOffsite, type Issue } from "../../data/issues";
import { Letters } from "./Letters";
import { Rim } from "./Rim";

/* --------------------------------------------------------------------------
   ONE PROJECT, ONE PAGE.

   Title, what it does, three frames, two buttons. The frames always run mess,
   toy, result, so by the second page you already know how to read the third.
   What changes is the colour, the widths and which way the gutters lean.

   The outer element never moves and is what links and scroll positions refer
   to; the card inside it is what sticks, tilts and gets covered. The empty
   element after the card is the length of scroll it stays put for. The one round
   both of them only matters for the first page, which is held at the top of the
   screen while the ball opens, and only then is a page like the others.
   -------------------------------------------------------------------------- */
export function Page({ issue, children }: { issue: Issue; children: ReactNode }) {
  const away = isOffsite(issue.href);
  return (
    <article className="cx-turn cx-page" id={issue.key} data-key={issue.key}>
      <div className="cx-pin">
        <div className="cx-card">
          <Rim />
          <div className="cx-shell">
            <header className="cx-page-head">
              <div>
                <p className="cx-no">
                  <span className="cx-sr">Project </span>
                  {Number(issue.no)}
                </p>
                <h2 className="cx-letters cx-h2" tabIndex={-1}>
                  <Letters text={issue.title} />
                </h2>
              </div>
              <div className="cx-head-say">
                <p className="cx-hook">{issue.hook}</p>
                <p className="cx-kind">{issue.tag}</p>
              </div>
            </header>

            <div className="cx-strip">{children}</div>

            <p className="cx-acts">
              <a className="cx-btn cx-btn-ink" href={issue.href} {...(away ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                Read the case study
                <span className="cx-sr">
                  {" "}
                  for {issue.title}
                  {away ? ", opens in a new tab" : ""}
                </span>
              </a>
              <a className="cx-btn" href={issue.live.href} target="_blank" rel="noopener noreferrer">
                Try it live
                <span className="cx-sr">: {issue.title}, opens in a new tab</span>
              </a>
            </p>
          </div>
        </div>
        <div className="cx-hold" />
      </div>
    </article>
  );
}
