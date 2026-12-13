import { CARD, card } from "@/lib/card";
export const alt = "The typeshi live experiment. Two networks, eight lights, four questions.";
export const size = CARD;
export const contentType = "image/png";
export default function Image() {
  return card({
    path: "/live",
    title: "Watch two AIs communicate.",
    lede: "What would they say if they could choose their own signals?",
    terminal: {
      caption: "typeshi / Live experiments",
      lines: [
        { text: "01    Train two pairs of networks" },
        { text: "02    Swap their partners" },
        { text: "03    Learn which questions to ask", tone: "slang" },
      ],
    },
  });
}
