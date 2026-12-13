import { CARD, card } from "@/lib/card";
import { homeMeta } from "@/lib/meta";
import { translationStudy } from "@/lib/translation";

export const alt = "typeshi. Two populations of simulated agents learn different signals for directions. Compare their routes with and without translation.";
export const size = CARD;
export const contentType = "image/png";

export default function Image() {
  const { worlds, totals } = translationStudy();
  const rate = (n: number) => (100 * totals[n].hits / totals[n].total).toFixed(1) + "% of routes completed";
  return card({
    title: homeMeta.title.replace("typeshi · ", ""),
    lede: homeMeta.social,
    terminal: {
      caption: `First contact · ${worlds.length} simulated worlds`,
      lines: [
        { gutter: "No translation    ", text: rate(0) },
        { gutter: "Three examples    ", text: rate(3), tone: "slang" },
      ],
    },
  });
}
