import { Link } from "react-router";
import { CONTACT } from "../../data/projects";
import { AppScreen } from "./AppScreen";
import { away, LIVE, STACK } from "./content";
import { Icon } from "./Icon";

/** What it is made with, and the app itself: a picture until somebody starts it. */
export function Tools({ running, start }: { running: boolean; start: () => void }) {
  return (
    <section id="tools">
      <div>
        <h2>One person, from the question to the live app.</h2>
        <dl>
          {STACK.map(([tool, line]) => (
            <div key={tool}>
              <dt>{tool}</dt>
              <dd>{line}</dd>
            </div>
          ))}
        </dl>
        <p className="say next">It is self-started, so there are no user numbers yet. First test: after the intro, can five strangers say what the app does?</p>
      </div>
      <div className="real">
        <div className="slab">
          <div className="in" aria-hidden={running ? undefined : true}>
            {running ? <iframe src={LIVE} title="Headroom, the live app" ref={(el) => el?.focus({ preventScroll: true })} /> : <AppScreen still />}
          </div>
        </div>
        {running ? null : (
          <button type="button" className="btn pale start" onClick={start}>
            <Icon name="play_arrow" />
            Start the real app
          </button>
        )}
      </div>
      <footer>
        <Link className="btn pale" to="/friction">Next: Friction</Link>
        <a href={LIVE} {...away}>Open Headroom</a>
        <span className="r">Jay Harwani</span>
        <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>
      </footer>
    </section>
  );
}
