import { CARD, card } from "@/lib/card";
export const alt = "Tock. A language that doesn't say anything.";
export const size = CARD;
export const contentType = "image/png";
export default function Image() {
  return card({
    path: "/origin",
    title: "A language that doesn't say anything.",
    lede: "Two neural networks are inventing it, live, on a clay tablet.",
    terminal: {
      caption: "tock / Origin",
      lines: [
        { text: "01    They invent the marks" },
        { text: "02    A stranger reads them" },
        { text: "03    You read one an AI invented", tone: "slang" },
      ],
    },
  });
}
