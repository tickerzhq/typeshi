import { CARD, card } from "@/lib/card";
import { discover } from "@/lib/genesis";
import { founders } from "@/lib/founders";
import { synthesize } from "@/lib/genesis-code";
export const alt = "Genesis. A typeshi function discovered by a pair of agents.";
export const size = CARD;
export const contentType = "image/png";
export default function Image() {
  const seed = founders[0];
  const program = synthesize(discover(seed.genome, seed.seed, 6)[4]);
  return card({
    path: "/genesis",
    title: "What comes after code?",
    lede: "Two agents invent a signal. The next pair inherits what they learned.",
    terminal: {
      caption: "typeshi / Genesis / 05",
      lines: program.source.trim().split("\n").map(text => ({ text, tone: text.includes("^") ? "slang" : "code" })),
    },
  });
}
