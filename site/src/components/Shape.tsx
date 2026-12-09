import Link from "next/link";

/**
 * The structure, as one diagram: what typeshi is made of and where tickerz sits. Each part says where it stands today,
 * in three words only: live (running now), building (some of it exists, the rest is the work), planned (nothing yet).
 * Nothing here is drawn as done that isn't, and the labels are the same ones /roadmap uses.
 */
type Stand = "live" | "building" | "planned";

const STAND: Record<Stand, string> = {
  live: "border-brand text-brand-text",
  building: "border-warn text-warn",
  planned: "border-line-strong text-ink-3",
};

type Part = { name: string; line: string; stand: Stand; href?: string };

const PLATFORM: Part = {
  name: "tickerz",
  line: "The platform: hosted proving, the registry, certificates, and receipts signed by the tickerz oracle. Its oracle and index rules run today.",
  stand: "building",
  href: "https://tickerz.com",
};
const FRAMEWORK: Part = {
  name: "the typeshi framework",
  line: "One rule file generates the counter, the recount and the on-chain program. The api, the mcp tool and the front end come next.",
  stand: "building",
  href: "https://github.com/tickerzhq/typeshi/blob/main/docs/rules.md",
};
const TOOLS: Part[] = [
  { name: "typeshi check", line: "Proof review for code you already have, in typescript, rust and solidity.", stand: "planned" },
  {
    name: "typeshi guard",
    line: "Proven limits on what an agent may spend, call or touch. The allowance compiler exists for three wallets.",
    stand: "building",
  },
  { name: "sami", line: "The proof agent inside check and guard: it writes each rule in english and proves the code meets it.", stand: "planned" },
];
const STD: Part = {
  name: "typeshi std",
  line: "The proven standard library: money, units, ownership, access and counts. The checks behind it run today.",
  stand: "building",
  href: "https://github.com/tickerzhq/typeshi/tree/main/docs/checks",
};
const CORE: Part = {
  name: "typeshi",
  line: "The language and compiler. Plain Anchor for solana today, in one rust crate that also runs in your browser.",
  stand: "live",
  href: "/play",
};

function Box({ p, className = "" }: { p: Part; className?: string }) {
  const body = (
    <>
      <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="min-w-0 text-lede font-medium leading-tight text-ink">{p.name}</span>
        <span className={`shrink-0 rounded-full border px-2 font-mono text-label tracking-wide ${STAND[p.stand]}`}>{p.stand}</span>
      </span>
      <span className="mt-2 hidden text-small text-ink-2 sm:block">{p.line}</span>
    </>
  );
  const cls = `block min-w-0 rounded-card border border-line-strong bg-raised p-4 text-ink no-underline transition-colors hover:border-ink-3 ${className}`;
  if (!p.href) return <div className={cls.replace("hover:border-ink-3", "")}>{body}</div>;
  return p.href.startsWith("/") ? (
    <Link href={p.href} className={cls}>
      {body}
    </Link>
  ) : (
    <a href={p.href} className={cls}>
      {body}
    </a>
  );
}

export default function Shape() {
  return (
    <figure className="m-0 grid gap-3 md:gap-4" aria-label="how typeshi is made, from the language up to the platform">
      <div className="grid gap-3 md:grid-cols-2 md:gap-4">
        <Box p={PLATFORM} />
        <Box p={FRAMEWORK} />
      </div>
      <div className="grid gap-3 md:grid-cols-3 md:gap-4">
        {TOOLS.map((t) => (
          <Box key={t.name} p={t} />
        ))}
      </div>
      <div className="grid gap-3 md:grid-cols-2 md:gap-4">
        <Box p={STD} />
        <Box p={CORE} />
      </div>
      <figcaption className="text-small text-ink-3">
        Read from the bottom up: each row is built on the one under it. Labels are where each part stands today; the roadmap has the detail.
      </figcaption>
    </figure>
  );
}
