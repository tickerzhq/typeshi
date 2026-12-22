import Link from "next/link";
import Footer from "@/components/Footer";
import PageHead from "@/components/PageHead";
import ReadingFrame from "@/components/ReadingFrame";
import content from "@/generated/content.json";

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
    text: <>
      <Link href="/scoreboard#views-h">Six sound programs</Link> round-trip through English, code and JSON, and the compiler still refuses seven broken ones.
      New syntax must preserve each program and help agents solve more tasks per 1,000 tokens.
      Our <Link href="/scoreboard#evolution">agent pilot</Link> tested a shorter typeshi grammar that the compiler had to agree with before any agent saw it.
    </>,
  },
  {
    title: "One rule across the stack",
    text: "Set a spending limit once. The goal is to generate an app, API, agent tool and smart contract that all enforce it.",
  },
  {
    title: "A proof agent called sami",
    text: <>
      Today, you can <Link href="/play/lean">export a Lean proof</Link> that daily totals match a list of dates.
      The planned agent would check existing code against your rule and return a proof or a counterexample.
    </>,
  },
  {
    title: "Software with a receipt",
    text: "A signed receipt would name the exact code and what was proven about it. An agent could check the receipt before using a package.",
  },
];

const LABEL: Record<string, string> = {
  target: "border-warn text-warn",
  projection: "border-line-strong text-ink-3",
};

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ReadingFrame here="/roadmap" toc={sections.map((s) => [id(s.title), s.title])}>
        <PageHead title="roadmap.">{intro[0]}</PageHead>
        {children}
      </ReadingFrame>
      <Footer />
    </>
  );
}

export function Vision() {
  return (
    <section className="mt-10" aria-labelledby="intent">
      <h2 id="intent" className="m-0 text-section font-normal leading-tight">What survives when the language changes?</h2>
      <p className="mt-3 text-ink-2">
        In our <Link href="/lab">eight lights experiment</Link>, two pairs can agree on a pattern
        while using different signals for it. We want to know if that holds for a scientific discovery,
        a plan or an idea a human has yet to name. In <Link href="/world">First contact</Link>, two populations
        inherit signals and evolve apart. Can a discovery survive its inventors, cross between worlds
        and become the starting point for a different kind of intelligence?
      </p>
      {goals.map((goal) => (
        <div key={goal.title} className="mt-6">
          <h3 className="m-0 text-lede font-medium">{goal.title}</h3>
          <p className="mt-1 mb-0 text-ink-2">{goal.text}</p>
        </div>
      ))}
      <p className="mt-6 text-ink-2">{intro.slice(1).join(" ")}</p>
    </section>
  );
}

export function Horizons() {
  return (
    <>
      {sections.map((s) => (
        <section key={s.title} aria-labelledby={id(s.title)} className="mt-12">
          <h2 id={id(s.title)} className="m-0 flex flex-wrap items-baseline gap-x-3 text-section font-normal leading-tight tracking-[-0.02em]">
            {s.title}
            {s.label ? (
              <span className={`rounded-tag border px-2 font-mono text-label tracking-wide ${LABEL[s.label] ?? LABEL.projection}`}>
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
    </>
  );
}
