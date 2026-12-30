import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { ABOUT, away, LIVE, TITLE } from "./headroom/content";
import { Icon } from "./headroom/Icon";
import { mount, type Mounted } from "./headroom/mount";
import { Question } from "./headroom/Question";
import { Screens } from "./headroom/Screens";
import { Tools } from "./headroom/Tools";
import "../styles/headroom.css";
import "../styles/headroom-phone.css";

/* --------------------------------------------------------------------------
   HEADROOM, THE CASE STUDY. The brief is summarised in docs/headroom-case.md.

   The app's own 3D shape tells the story. It starts as the money in an account,
   the rent breaks off, and what stays is the answer. Then it is a hundred
   people, and then it is in front of a phone on every screen.

   Everything to read is on the page before anything moves. What moves it is
   mount.ts, which turns the scroll into a moment, acts.ts, which says what each
   moment looks like, and stage.js, which draws it.
   -------------------------------------------------------------------------- */

export function HeadroomPage() {
  const root = useRef<HTMLDivElement>(null);
  const page = useRef<Mounted | null>(null);
  /** there is no 3D, so the hundred shapes are drawn */
  const [flat, setFlat] = useState(false);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    const about = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const was = [about?.content ?? "", document.body.style.backgroundColor];
    document.title = TITLE;
    if (about) about.content = ABOUT;
    document.body.style.backgroundColor = "#DDF5E6";
    return () => {
      if (about) about.content = was[0];
      document.body.style.backgroundColor = was[1];
    };
  }, []);

  useEffect(() => {
    page.current = mount(root.current!, setFlat);
    return () => page.current?.destroy();
  }, []);

  const start = () => {
    /* an app inside a page that scrolls is hard to use with a thumb */
    if (!page.current?.wide()) return void window.open(LIVE, "_blank", "noopener");
    page.current.start();
    setRunning(true);
  };

  return (
    <div className="hr-case" ref={root}>
      <nav className="top" aria-label="Case study">
        <Link to="/#headroom">
          <Icon name="arrow_back" />
          Work
        </Link>
        <a className="mid" href="#why">Problem</a>
        <a className="mid" href="#screens">Screens</a>
        <a className="mid" href="#tools">Tools</a>
        <a className="go" href={LIVE} {...away}>Try it live</a>
      </nav>

      <div className="sky" aria-hidden="true">
        <div className="shade" />
        <svg className="flat" />
        <div className="glass">
          <div className="tags" />
          <div className="num">
            <div className="big" />
            <div className="cap" />
          </div>
        </div>
      </div>

      <main>
        <Question flat={flat} />
        <Screens />
        <Tools running={running} start={start} />
      </main>
    </div>
  );
}
