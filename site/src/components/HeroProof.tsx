"use client";

import { Tabs } from "@base-ui/react/tabs";
import { CheckCircle2, ChevronDown, CircleX } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { compiler } from "@/lib/compiler";
import type { RuleResult } from "@/lib/types";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const SOURCE = "https://github.com/tickerzhq/typeshi/blob/main";

// The initial verdict is from the build. Edit only the sentence in a local copy of the real rule.
// The period binding stays fixed, so a different day produces the compiler's own SHI009.
type SiteContent = typeof import("@/generated/content.json");

export function RuleDemo({ rule, report }: { rule: SiteContent["rule"]; report: SiteContent["layoffsReport"] }) {
  const [day, setDay] = useState("Saturday");
  const [result, setResult] = useState<RuleResult | "pending" | "unavailable">({ ok: true, hash: rule.hash });
  const revision = useRef(0);

  async function check(next: string) {
    const id = ++revision.current;
    setDay(next);
    setResult("pending");
    const src = rule.src.replace(rule.drift.said, rule.drift.said.replace("Saturday", next));
    try {
      const verdict = await compiler().rule(src, rule.file);
      if (id === revision.current) setResult(verdict);
    } catch {
      if (id === revision.current) setResult("unavailable");
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-baseline gap-x-3">
        <code className="font-mono text-lede text-brand-text">${rule.ticker}</code>
        <span className="text-lede">Weekly US jobless claims</span>
      </div>
      <p className="m-0 mt-1 text-small text-ink-2">Change the day to see what the compiler catches.</p>
      <label className="mt-4 flex flex-wrap items-center gap-2 text-body">
        The week ends
        <span className="relative inline-flex max-w-full">
          <select
            value={day}
            onChange={(e) => check(e.target.value)}
            className="min-h-11 w-full cursor-pointer appearance-none rounded-control border border-line-strong bg-raised pr-9 pl-3 font-sans text-body text-ink hover:border-ink-3"
          >
            {DAYS.map((name) => <option key={name}>{name}</option>)}
          </select>
          <ChevronDown aria-hidden="true" size={16} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-brand-text" />
        </span>
      </label>
      <div className="mt-4 border-y border-line py-4">
        <p className="m-0 mb-2 font-mono text-label text-ink-3"><a href={`${SOURCE}/${rule.file}`}>{rule.file}</a></p>
        {rule.source.filter((l) => l.link || l.text.trimStart().startsWith("sum ")).map((line) => (
          <code key={line.n} className="block text-code leading-relaxed [overflow-wrap:anywhere]">
            <span className="mr-3 select-none text-ink-3" aria-hidden="true">{line.n}</span>
            {line.text.trim()}
          </code>
        ))}
      </div>
      <div role="status" className="mt-4 min-h-12 text-small leading-normal" aria-live="polite">
        {result === "pending" ? "Checking the rule…" : result === "unavailable" ? "Couldn’t load the compiler. Reload to retry." : result.ok ? (
          <div className="flex items-start gap-2 text-brand-text">
            <CheckCircle2 size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              The rule and code agree.
              <p className="m-0 text-code text-ink-2">
                <a href={`${SOURCE}/${rule.copies[0].file}`}>Rule hash <code>{result.hash.slice(0, 12)}…</code></a>
                {" · "}<a href={`${SOURCE}/${rule.copies[1].file}`}>Counter</a>
                {" · "}<a href={`${SOURCE}/${rule.copies[3].file}`}>Settlement</a>
              </p>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-2 text-error">
            <CircleX size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <code className="text-code">{result.diags[0]?.rendered.split("\n")[0] ?? "The rule didn’t compile."}</code>
          </div>
        )}
      </div>
      <p className="mt-3 mb-0 border-t border-line pt-3 text-small text-ink-2">
        The original rule reproduces <a href={report.url}>Tickerz’s final {new Date(report.period).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })} report</a>.
        Both the rule hash and the total of {Number(report.value).toLocaleString("en-US")} claims match.
      </p>
    </>
  );
}

export default function HeroProof({ examples }: { examples: { tab: string; body: ReactNode }[] }) {
  return (
    <Tabs.Root defaultValue={0} className="min-w-0 overflow-hidden rounded-card border border-line-strong bg-terminal">
      <Tabs.List
        aria-label="what the compiler does"
        activateOnFocus
        data-proof=""
        className="relative flex overflow-x-auto border-b border-line bg-raised [scrollbar-width:none]"
      >
        {examples.map(({ tab }, i) => (
          <Tabs.Tab
            key={tab}
            value={i}
            className="min-h-12 grow cursor-pointer border-0 bg-transparent px-1 text-small font-medium text-ink-2 transition-colors hover:text-ink data-[selected]:text-brand-text sm:px-2"
          >
            {tab}
          </Tabs.Tab>
        ))}
        <Tabs.Indicator className="absolute bottom-0 left-(--active-tab-left) h-0.5 w-(--active-tab-width) bg-brand-text transition-[left,width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none" />
      </Tabs.List>
      {examples.map(({ tab, body }, i) => (
        <Tabs.Panel key={tab} value={i} keepMounted className="min-h-80 p-4 outline-none focus-visible:outline-2 sm:p-6">
          {body}
        </Tabs.Panel>
      ))}
    </Tabs.Root>
  );
}
