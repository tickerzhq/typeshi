import type { Metadata } from "next";

const LLMS = { "text/plain": "/llms.txt" };

/**
 * A page's title, description, canonical address and link preview text. Next merges metadata one level
 * deep, so a page that set only its title used to inherit the home's og:title and twitter:title; this sets
 * all of them. The preview image itself is the route's own opengraph-image (src/lib/card.tsx).
 */
export function pageMeta({ path, title, description }: { path: string; title: string; description: string }): Metadata {
  const full = `${title} · typeshi`;
  return {
    title,
    description,
    alternates: { canonical: path, types: LLMS },
    openGraph: { title: full, description, url: path, siteName: "typeshi", type: "website" },
    twitter: { card: "summary_large_image", title: full, description },
  };
}

/** The home's, which is also every page's fallback. */
export const homeMeta = {
  title: "typeshi: proven to do what you meant.",
  description:
    "Write the rule in plain english. typeshi compiles it to the code, the counter and the contract, and refuses the bugs behind real exploits. Today it targets Solana (Anchor 1.2). Try the real compiler in your browser.",
  social: "Write the rule in plain english. The code, the counter and the contract follow it, and the bugs that drain money don't compile.",
  alternates: LLMS,
};
