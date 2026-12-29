import { useState } from "react";
import "../../styles/boot.css";

/** as tall as the 3D one will be, from the way the camera in lens.ts frames it */
const pill = () => {
  const near = 1 / (Math.min(1, window.innerWidth / Math.max(330, window.innerHeight)) * 0.45 + 0.55);
  return `calc(max(100svh, 330px) * ${(2.857 / (2.9 * near + 0.85)).toFixed(4)})`;
};

/** The switch on the wall, at first paint. It is what the intro opens on, so
 *  the visitor sees one switch from the first moment, and then it moves. */
export function Boot({ off = false }: { off?: boolean }) {
  const [tall] = useState(pill);
  return <div className="cx-boot" data-off={off ? "" : undefined} style={{ "--pill": tall } as React.CSSProperties} aria-hidden="true" />;
}
