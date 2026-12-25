"use client";

import { useEffect } from "react";

/** A link to something inside a closed drawer opens the drawer first. */
export default function Reveal() {
  useEffect(() => {
    const open = () => {
      const id = decodeURIComponent(location.hash.slice(1)).split("=")[0].replace(/^program$/, "views"); // a shared program opens where programs are read
      const target = id && document.getElementById(id);
      if (!target) return;
      let shut = false;
      for (let d = target.closest("details"); d; d = d.parentElement?.closest("details") ?? null) if (!d.open) shut = d.open = true;
      if (shut) requestAnimationFrame(() => target.scrollIntoView());
    };
    const again = (e: MouseEvent) => { if ((e.target as Element).closest?.('a[href*="#"]')) setTimeout(open); };
    open();
    addEventListener("hashchange", open);
    document.addEventListener("click", again);
    return () => { removeEventListener("hashchange", open); document.removeEventListener("click", again); };
  }, []);
  return null;
}
