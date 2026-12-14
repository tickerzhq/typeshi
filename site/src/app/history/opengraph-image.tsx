import content from "@/generated/content.json";
import { CARD, card, diagLines } from "@/lib/card";

const last = content.exploits[content.exploits.length - 1];

export const alt = `Where typeshi started: a Solana language whose compiler refused the bugs behind ${content.exploits.length} real exploits. Below, typeshi check on ${last.name}: "${last.rendered.split("\n")[0]}"`;
export const size = CARD;
export const contentType = "image/png";

export default function Image() {
  return card({
    path: "/history",
    title: "where typeshi started.",
    lede: `a Solana language that refused ${content.exploits.length} real exploits. archived, still compiling.`,
    terminal: { caption: `$ typeshi check  # ${last.name}, ${last.lost}`, verdict: "ngmi", lines: diagLines(last.rendered), size: 20 },
  });
}
