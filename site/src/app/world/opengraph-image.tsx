import { CARD, card } from "@/lib/card";
export const alt = "First contact. Two populations evolve their own signals in typeshi.";
export const size = CARD;
export const contentType = "image/png";
export default function Image() {
  return card({
    path: "/world",
    title: "First contact",
    lede: "If two worlds invented their own languages, could they understand each other?",
    terminal: {
      caption: "typeshi / Artificial life",
      lines: [
        { text: "01    Evolve 160 agents in two worlds" },
        { text: "02    Let them invent their own signals" },
        { text: "03    Bring the worlds together", tone: "slang" },
      ],
    },
  });
}
