import { PageEnd, Plate } from "@/components/Plate";
import Reveal from "@/components/Reveal";

// The archive of tock's first life: the Solana language, its exploits, checks and tour. The blocks are
// the same components the homepage used to show, so the archive stays tested and keeps compiling.
export { Compiler, Cases, Checks, Tour } from "../Screen";

export function Layout({ children }: { children: React.ReactNode }) {
  return <><Reveal />{children}<PageEnd from="/history" /></>;
}

export function Intro({ title, description }: { title: string; description: string }) {
  return <Plate page="/history" id="history-h" title={title} action={{ href: "#play", label: "Run it" }}>{description}</Plate>;
}
