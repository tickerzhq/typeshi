import Link from "next/link";
import LeanReplay from "@/components/LeanReplay";
import PageHead from "@/components/PageHead";
import { permitExample } from "@/lib/lean-example";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta({
  path: "/play/lean",
  title: "Lean replay",
  description: "Count dated CSV rows with typeshi and export a Lean proof that independently checks the daily counts.",
});

export default function LeanPage() {
  return (
    <div className="wrap">
      <PageHead title="Lean replay">
        Generate a proof and a receipt for a daily count. You can check the proof independently with Lean. <Link href="/play">Back to the playground</Link>
      </PageHead>
      <LeanReplay example={permitExample()} />
    </div>
  );
}
