import type { Metadata } from "next";
import { TEXT_GUIDES } from "./site";
import web from "@/generated/web.json" with { type: "json" };

const LLMS = { "text/plain": TEXT_GUIDES };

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
  ...web.home,
  social: "Two groups of agents invented different signals. Can three examples teach them to understand each other?",
  alternates: LLMS,
};
