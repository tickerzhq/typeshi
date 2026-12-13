import content from "@/generated/content.json";
import { CARD, card } from "@/lib/card";

const { english, code } = content.views;

export const alt = "The typeshi roadmap. A withdrawal in structured English and code from the language prototype.";
export const size = CARD;
export const contentType = "image/png";

export default function Image() {
  return card({
    path: "/roadmap",
    title: "the roadmap.",
    lede: "What if an agent could rewrite a program and prove your rule still holds?",
    terminal: {
      caption: "Language prototype · one operation in two views",
      lines: [
        { text: english.trim().split("\n").at(-1)!.trim() },
        { text: code.trim().split("\n").at(-1)!.trim(), tone: "slang" },
      ],
    },
  });
}
