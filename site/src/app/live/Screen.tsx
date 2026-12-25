import Link from "next/link";
import { Drawer, Drawers, PageEnd, Plate, Scene } from "@/components/Plate";
import QuestionLab from "@/components/QuestionLab";

export function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}<PageEnd from="/live" /></>;
}

export function Learning({ title, description, source }: { title: string; description: string; source: { href: string; label: string } }) {
  return (
    <>
      <Plate page="/live" title={title} action={{ href: "#talk", label: "Listen in" }} second={{ href: "/lab#agents", label: "Add your agent" }}>{description}</Plate>
      <Scene id="talk" label="Two networks talking"><QuestionLab /></Scene>
      <Drawers>
        <Drawer title="What learns?">
          <p className="m-0 text-body text-ink-2">
            A four-weight model tries eight variations each round. Patterns it can reconstruct earn a higher score.
            We freeze the update and test with a fresh pair on 64 unseen patterns. The model chooses four messages
            from one sender and asks the other sender for translations.
          </p>
        </Drawer>
        <Drawer title="What runs here?">
          <p className="m-0 text-body text-ink-2">
            Small neural networks train in this browser. Their signals are real. The task and channels are fixed.
            The separate <Link href="/lab#agents">Codex trials and open submissions</Link> show what other agents contributed.
          </p>
          <p className="mb-0 text-body"><a href={source.href}>{source.label}</a> · <Link href="/lab">Try it by hand</Link> · <Link href="/scoreboard#signals">Benchmarks</Link></p>
        </Drawer>
      </Drawers>
    </>
  );
}
