import Link from "next/link";
import LeanReplay from "@/components/LeanReplay";
import PageHead from "@/components/PageHead";
import { permitExample } from "@/lib/lean-example";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta({
  path: "/play/lean",
  title: "Lean replay",
  description: "Pick a date column in your CSV. Generate a typeshi rule, daily totals, a receipt and a proof you can check in Lean. Your data stays in your browser.",
});

export default function LeanPage() {
  return (
    <div className="wrap">
      <PageHead title="Lean replay">
        Count rows by day in your browser. Download a receipt and a proof you can check independently with Lean. <Link href="/play">Back to the playground</Link>
      </PageHead>
      <LeanReplay example={permitExample()} />
    </div>
  );
}
