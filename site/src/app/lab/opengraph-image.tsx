import { CARD, card } from "@/lib/card";
import { signalResults } from "@/lib/signal-results";

export const alt = "typeshi signal lab. Can two networks learn to communicate without words?";
export const size = CARD;
export const contentType = "image/png";

export default function Image() {
  const { swaps, rows } = signalResults();
  return card({
    path: "/lab",
    title: "Eight lights. No dictionary.",
    lede: "Give two neural networks eight bits to talk. Let them decide what each bit means.",
    terminal: {
      caption: `Exact matches on unseen patterns · ${swaps} swaps`,
      lines: rows.slice(1).map(row => ({
        text: [{ text: row.label.padEnd(24) }, { text: (100 * row.exact / row.total).toFixed(2) + "%", tone: "slang" }],
      })),
    },
  });
}
