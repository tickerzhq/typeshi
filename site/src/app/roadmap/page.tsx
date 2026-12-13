import Link from "next/link";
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

const goals = [
  {
    title: "A language that evolves",
    text: <>The <a href="https://github.com/tickerzhq/typeshi/blob/main/bench/evolve/evolve.mjs">algorithm</a> changes the syntax and discards variations that lose information. To win, a variant must let agents write more correct programs per 1,000 tokens, including the prompt. <Link href="/scoreboard#views-h">Six programs survived all three translations.</Link> The three <a href="https://github.com/tickerzhq/typeshi/tree/main/bench/generations">trial generations</a> ran without a model. Agent performance is still unmeasured.</>,
  },
  {
    title: "One rule across the stack",
    text: <>Set a spending limit once. The plan is to generate the app, API, agent tool and smart contract together, then prove all four enforce it.</>,
  },
  {
    title: "A proof agent called sami",
    text: <>Give sami a codebase and a rule. The plan is for it to produce a proof Lean can check or an example that breaks the rule. Today, you can <Link href="/play/lean">generate a Lean proof</Link> that daily totals match a list of dates.</>,
  },
  {
    title: "Software with a receipt",
    text: <>Imagine a registry where every package carries a signed record of what was proven and against which code. Agents could check it before using the package.</>,
  },
];

const LABEL: Record<string, string> = {
  target: "border-warn text-warn",
  projection: "border-line-strong text-ink-3",
};

export default function RoadmapPage() {
  return (
    <>
      <ReadingFrame here="/roadmap" toc={sections.map((s) => [id(s.title), s.title])}>
        <PageHead title="roadmap.">{intro[0]}</PageHead>
        <section className="mt-10" aria-labelledby="intent">
          <h2 id="intent" className="m-0 text-section font-normal leading-tight">What if intent were the source code?</h2>
          <p className="mt-3 text-ink-2">
            Imagine approving a rule in English. An agent could rewrite the entire app, even change the language,
            as long as it could prove your rule still holds.
          </p>
          {goals.map((goal) => (
            <div key={goal.title} className="mt-6">
              <h3 className="m-0 text-lede font-medium">{goal.title}</h3>
              <p className="mt-1 mb-0 text-ink-2">{goal.text}</p>
            </div>
          ))}
          <p className="mt-6 text-ink-2">{intro.slice(1).join(" ")}</p>
        </section>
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
