import { useEffect } from "react";
import { useLocation } from "react-router";

/** A new page starts at its top, unless the link says where on it to go: the
 *  page sees to that itself, and by now it already has. */
export function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}
