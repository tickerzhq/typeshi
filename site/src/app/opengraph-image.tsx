import content from "@/generated/content.json";
import { CARD, card } from "@/lib/card";
import { homeMeta } from "@/lib/meta";

const { english, code, machine } = content.views;

export const alt = "typeshi, a programming language for people and AI agents. The same withdrawal in English, code and JSON.";
export const size = CARD;
export const contentType = "image/png";

export default function Image() {
  return card({
    title: homeMeta.title.replace("typeshi · ", ""),
    lede: homeMeta.social,
    terminal: {
      caption: "One program, three views · Language prototype",
      lines: [
        { gutter: "English   ", text: english.trim().split("\n").at(-1)!.trim() },
        { gutter: "Code      ", text: code.trim().split("\n").at(-1)!.trim(), tone: "slang" },
        { gutter: "JSON      ", text: JSON.stringify(JSON.parse(machine).fns[0].steps[0]) },
      ],
    },
  });
}
