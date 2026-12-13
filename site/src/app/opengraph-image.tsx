import content from "@/generated/content.json";
import { CARD, card } from "@/lib/card";
import { homeMeta } from "@/lib/meta";

const { rule } = content;
const period = rule.source.find((line) => line.link)!.text.trim();

export const alt = `typeshi, a programming language for people and AI agents. The $${rule.ticker} rule ends the week on Saturday. Changing the sentence to Friday triggers ${rule.drift.message}`;
export const size = CARD;
export const contentType = "image/png";

export default function Image() {
  return card({
    title: "Proven to do what you meant.",
    lede: homeMeta.social,
    terminal: {
      caption: `$${rule.ticker} · ${rule.file} · Change the day in the sentence`,
      lines: [
        { text: rule.drift.drift, tone: "slang" },
        { text: period },
        { text: rule.drift.message, tone: "error" },
      ],
    },
  });
}
