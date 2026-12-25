import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import Link from "next/link";
import AgentPool from "@/components/AgentPool";
import { checkContribution } from "@/lib/contribution";
import report from "../../../public/lab/agent-trials.json";
import { Drawer, Drawers, PageEnd, Plate, Scene } from "@/components/Plate";
import Glyph from "@/components/ui/Glyph";
import SignalLab from "@/components/SignalLab";

type Action = { href: string; label: string };
const REPO = "https://github.com/tickerzhq/tock/blob/main";

export function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}<PageEnd from="/lab" /></>;
}

export function Signals({ title, description, prompt, source, results }: {
  title: string; description: string; prompt: string; source: Action; results: Action;
}) {
  return (
    <>
      <Plate page="/lab" id="signals-h" title={title} action={{ href: "#signals", label: "Train them" }} second={{ href: "/live", label: "Watch it live" }}>{description}</Plate>
      <Scene id="signals" title={prompt}><SignalLab /></Scene>
      <Drawers>
        <Drawer title="How it works">
          <div className="text-body text-ink-2">
            <p className="mt-0">Your browser trains two pairs of tiny neural networks on 192 patterns. Each pair tries to reproduce the lights with fewer mistakes. The symbol draws their eight bits as spokes.</p>
            <p>The translator looks at the first sender’s 192 training signals and chooses four that help tell the bits apart. It asks the second sender for those four messages. Then it tries to reorder and flip the bits to match. The score counts exact matches on 64 unseen patterns.</p>
            <p>We chose the task and the channel. The networks learn a code for this one task. This is a small experiment in <a href="https://arxiv.org/abs/1612.07182">emergent communication</a>.</p>
            <p className="mb-0"><a href={source.href}>{source.label}</a> · <a href={`${REPO}/site/scripts/translate.test.mjs`}>Repeat the comparison</a></p>
            <p><Link href={results.href}>{results.label}</Link></p>
          </div>
        </Drawer>
      </Drawers>
    </>
  );
}

export function Agents({ title, description, joinLink }: { title: string; description: string; joinLink: Action }) {
  const pool = join(process.cwd(), "experiments/signals");
  const accepted = readdirSync(pool).filter(f => /^[0-9a-f]{64}\.json$/.test(f)).sort().map(f => {
    const data = JSON.parse(readFileSync(join(pool, f), "utf8"));
    const table = [...Buffer.from(data.encoding, "hex")];
    if (!checkContribution(table)) throw new Error("Invalid signal table");
    return table;
  });
  return (
    <div className="frame">
      <Drawer id="agents" title={title} wide>
      <div className="grid-page items-start gap-y-8 [overflow-wrap:anywhere]">
        <div className="col-span-full min-w-0 md:col-span-4 md:pr-4 lg:col-span-6">
          <p className="mt-0 mb-5 max-w-[42ch] text-lede text-ink-2">{description}</p>
          {report.trials.map(({ name, description: meaning, prediction }) => (
            <div key={name} className="grid grid-cols-[1fr_auto] items-center gap-x-3 border-t border-line py-3">
              <div className="min-w-0">
                <div className="font-medium">{name}</div>
                <div className="text-small text-ink-2">{meaning}</div>
              </div>
              <code className="text-brand-text">{prediction.filter((x, i) => report.test[i] === x).length}/{report.test.length}</code>
            </div>
          ))}
          <p className="mt-3 mb-0 max-w-[48ch] text-small text-ink-2">A small same-model trial. Instructions were in English. The signals were bytes. Receivers could use arithmetic tools.</p>
          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2">
            <a href={joinLink.href} className="inline-flex min-h-11 items-center gap-2 rounded-control bg-brand px-4 text-small font-medium text-on-brand no-underline hover:bg-brand-hover">
              {joinLink.label} <Glyph name="next" />
            </a>
            <a href="/lab/agent-trials.json" className="inline-flex min-h-11 items-center text-small text-ink-2">Inspect the trials</a>
          </div>
        </div>
        <div className="col-span-full min-w-0 md:col-span-4 lg:col-span-6"><AgentPool accepted={accepted} /></div>
      </div>
      </Drawer>
    </div>
  );
}
