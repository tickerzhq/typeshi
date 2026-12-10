import { readFileSync } from "node:fs";
import path from "node:path";
import Link from "next/link";
import LeanReplay from "@/components/LeanReplay";
import PageHead from "@/components/PageHead";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta({
  path: "/play/lean",
  title: "Lean replay",
  description: "Count dated CSV rows with typeshi and export a Lean proof that independently checks the daily counts.",
});

export default function LeanPage() {
  const sample = path.join(process.cwd(), "fixtures", "lean");
  return (
    <div className="wrap">
      <PageHead title="Lean replay">
        Count rows with typeshi, then check the daily tally with Lean. <Link href="/play">Back to the playground</Link>
      </PageHead>
      <LeanReplay example={{
        src: readFileSync(path.join(sample, "perm.shi"), "utf8"),
        csv: readFileSync(path.join(sample, "perm.csv"), "utf8"),
        since: "2026-12-05",
        today: "2026-12-08",
      }} />
    </div>
  );
}
