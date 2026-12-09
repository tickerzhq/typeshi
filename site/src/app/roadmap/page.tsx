import type { Metadata } from "next";
import Footer from "@/components/Footer";
import PageHead from "@/components/PageHead";
import ReadingFrame from "@/components/ReadingFrame";
import content from "@/generated/content.json";
import { pageMeta } from "@/lib/meta";

export const metadata: Metadata = pageMeta({
  path: "/roadmap",
  title: "roadmap",
  description:
    "What typeshi does today, what it is building next, the targets measured on a public scoreboard, and clearly labeled projections from five to forty years out.",
});

const { intro, sections } = content.roadmap as {
  intro: string[];
  sections: { title: string; label: string; note: string; paragraphs: string[]; items: string[] }[];
};
const id = (t: string) => `r-${t.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`;

/** The same tiny markdown the tour uses: `code` and **bold**. */
function inline(text: string, key: string) {
  return text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).map((part, i) => {
    if (part.startsWith("`") && part.endsWith("`")) return <code key={`${key}-${i}`}>{part.slice(1, -1)}</code>;
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={`${key}-${i}`}>{part.slice(2, -2)}</strong>;
    return part;
  });
}

const LABEL: Record<string, string> = {
  target: "border-warn text-warn",
  projection: "border-line-strong text-ink-3",
};

export default function RoadmapPage() {
  return (
    <>
      <ReadingFrame here="/roadmap" toc={sections.map((s) => [id(s.title), s.title])}>
        <PageHead title="roadmap.">{intro.join(" ").replace(/^typeshi is /, "typeshi is ")}</PageHead>
        {sections.map((s) => (
          <section key={s.title} aria-labelledby={id(s.title)} className="mt-12">
            <h2 id={id(s.title)} className="m-0 flex flex-wrap items-baseline gap-x-3 text-section font-normal leading-tight tracking-[-0.02em]">
              {s.title}
              {s.label ? (
                <span className={`rounded-full border px-2 font-mono text-label tracking-wide ${LABEL[s.label] ?? LABEL.projection}`}>
                  {s.label}
                </span>
              ) : null}
            </h2>
            {s.note ? <p className="mb-0 mt-2 text-small text-ink-3">{s.note}</p> : null}
            {s.paragraphs.map((p, i) => (
              <p key={i} className="mb-0 mt-4 text-body text-ink-2">
                {inline(p, `${s.title}-p${i}`)}
              </p>
            ))}
            {s.items.length ? (
              <ul className="m-0 mt-4 list-none border-t border-line p-0">
                {s.items.map((it, i) => (
                  <li key={i} className="border-b border-line py-4 text-body leading-[1.5] text-ink-2">
                    {inline(it, `${s.title}-${i}`)}
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
      </ReadingFrame>
      <Footer />
    </>
  );
}
