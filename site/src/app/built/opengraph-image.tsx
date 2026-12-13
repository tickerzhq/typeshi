import { PAGES } from "@/lib/built";
import { CARD, card } from "@/lib/card";

export const alt = `How typeshi and a site-specific web adapter generate ${PAGES.length} public pages for this site.`;
export const size = CARD;
export const contentType = "image/png";

const arrow = { text: "  →  ", tone: "muted" as const };

export default function Image() {
  return card({
    path: "/built",
    title: "how it's built.",
    lede: `typeshi defines the routes and sections for all ${PAGES.length} public pages on this site.`,
    terminal: {
      caption: "This page · from typeshi to Next.js",
      lines: [
        {
          text: [
            { text: "web/built.shi", tone: "slang" },
            arrow,
            { text: "Rust" },
            arrow,
            { text: "site adapter" },
            arrow,
            { text: "built/page.tsx" },
          ],
        },
      ],
    },
  });
}
