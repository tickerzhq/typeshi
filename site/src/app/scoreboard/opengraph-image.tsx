import { CARD, card } from "@/lib/card";
import runs from "./runs.json";

const run = runs.suites.roundtrip;

export const alt = "The typeshi scoreboard. Round-trip results for the code, English and machine views.";
export const size = CARD;
export const contentType = "image/png";

export default function Image() {
  return card({
    path: "/scoreboard",
    title: "the scoreboard.",
    lede: "Can each view reconstruct the same program?",
    terminal: {
      caption: `Round trips · ${run.date.slice(0, 10)} · ${run.commit.slice(0, 7)}`,
      lines: run.views.map(({ view, programs, lossless }) => ({
        text: [
          { text: view.padEnd(16) },
          { text: `${programs} programs    ` },
          { text: lossless ? "lossless" : "loss detected", tone: lossless ? "slang" : "error" },
        ],
      })),
    },
  });
}
