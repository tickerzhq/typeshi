// @generated from web/reading.shi by npm run web. Edit the .shi source.
import { Layout, Intro, Compiler, Cases, Checks, Tour } from "./Screen";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta({
  "path": "/history",
  "title": "history",
  "description": "Where typeshi started: a Solana language in crypto slang whose compiler refused the bugs behind 8 real exploits. Archived, and it still compiles."
});

export default function Page() {
  return (
    <Layout>
      <Intro title={"Where typeshi started"} description={"Before typeshi was about machines redesigning their own language, it was a Solana language written in crypto slang. Its compiler refused the bugs behind 8 real exploits, about $469M and 1,027 SOL of losses. Everything below still compiles and is still tested. It is no longer the point of the project."} />
      <Compiler title={"Playground"} href={"/play"} description={"Compile typeshi to Anchor Rust in your browser."} more={{"href":"/keywords","label":"See the keywords"}} />
      <Cases title={"Exploits"} href={"/exploits"} description={"The compiler rejects all 8 examples based on real incidents."} more={{"href":"/scoreboard","label":"See the benchmarks"}} />
      <Checks title={"The checks"} href={"https://github.com/tickerzhq/typeshi/tree/main/docs/checks"} />
      <Tour title={"Tour"} href={"/tour"} />
    </Layout>
  );
}
