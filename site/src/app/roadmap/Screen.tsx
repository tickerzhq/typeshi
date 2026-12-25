import Link from "next/link";
import { Drawer, Drawers, PageEnd, Plate } from "@/components/Plate";
import content from "@/generated/content.json";

const { intro, sections } = content.roadmap as {
  intro: string[];
  sections: { title: string; label: string; note: string; paragraphs: string[]; items: string[] }[];
};
const id = (t: string) => `r-${t.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`;

const cap = (t: string) => t[0].toUpperCase() + t.slice(1).replace("december", "December");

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
      Our <Link href="/scoreboard#evolution">agent pilot</Link> tested a shorter tock grammar that the compiler had to agree with before any agent saw it.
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

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Plate page="/roadmap" title="What survives us?" field action={{ href: "#intent", label: "Walk forward" }}>
        Can an idea outlive the minds that had it, and start a different one?
      </Plate>
      <Drawers>{children}</Drawers>
      <PageEnd from="/roadmap" />
    </>
  );
}

export function Vision() {
  return (
    <>
      <Drawer id="intent" title="What survives when the language changes?">
        <div className="text-body text-ink-2 [&>p]:mt-0">
          <p>{intro[0]}</p>
          <p>
            In our <Link href="/lab">eight lights experiment</Link>, two pairs can agree on a pattern
            while using different signals for it. We want to know if that holds for a scientific discovery,
            a plan or an idea a human has yet to name. In <Link href="/world">First contact</Link>, two populations
            inherit signals and evolve apart. Can a discovery survive its inventors, cross between worlds
            and become the starting point for a different kind of intelligence?
          </p>
          <p>{intro.slice(1).join(" ")}</p>
        </div>
      </Drawer>
      <Drawer title="What we want to build">
        {goals.map((goal) => <div key={goal.title} className="mb-8"><h3 className="m-0 text-subhead">{goal.title}</h3><p className="mt-1 mb-0 text-body text-ink-2">{goal.text}</p></div>)}
      </Drawer>
    </>
  );
}

export function Horizons() {
  return (
    <>
      {sections.map((s) => (
        <Drawer key={s.title} id={id(s.title)} title={cap(s.title)} side={s.label || undefined}>
          {s.note ? <p className="m-0 text-body text-ink-3">{s.note}</p> : null}
          {s.paragraphs.map((p, i) => <p key={i} className="mb-0 mt-4 text-body text-ink-2">{inline(p, `${s.title}-p${i}`)}</p>)}
          {s.items.length ? (
            <ul className="m-0 mt-4 grid list-none gap-5 p-0">
              {s.items.map((it, i) => <li key={i} className="text-body leading-[1.5] text-ink-2">{inline(it, `${s.title}-${i}`)}</li>)}
            </ul>
          ) : null}
        </Drawer>
      ))}
    </>
  );
}
