import { CARD, card } from "@/lib/card";
import { permitReplay } from "@/lib/lean-example";

export const alt = "Lean replay of daily totals from an archived sample of New Orleans permit filings.";
export const size = CARD;
export const contentType = "image/png";

export default function Image() {
  const { ticker, readings } = permitReplay();
  return card({
    path: "/play/lean",
    title: "Lean replay.",
    lede: "Count rows by date. Download a receipt and a proof you can check in Lean.",
    terminal: {
      caption: `$${ticker} · New Orleans permit filings · archived sample`,
      lines: readings.map(({ period, value }) => ({
        text: [{ text: period }, { text: "  →  ", tone: "muted" }, { text: value, tone: "slang" }, { text: " rows" }],
      })),
    },
  });
}
