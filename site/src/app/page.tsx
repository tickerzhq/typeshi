// @generated from web/home.shi by npm run web. Edit the .shi source.
import { Layout, Hero, Signals, Recount, Vision, Compiler, Cases, Checks, Tour } from "./Screen";

export default function Page() {
  return (
    <Layout>
      <Hero title={"What if AI could redesign its own"} accent={"programming language?"} description={"The goal of typeshi is a language any AI can learn, change and teach to another AI. We’re starting with code because we can test what it means."} install={"cargo install --git https://github.com/tickerzhq/typeshi"} primary={{"href":"/#signals","label":"Run the experiment"}} secondary={{"href":"/#recount","label":"See it in Tickerz"}} source={{"href":"/built#source-h","label":"Built with typeshi"}} trial={{"href":"/scoreboard#evolution","label":"Codex syntax results"}} />
      <Signals title={"Eight lights. No dictionary."} description={"One network sees a pattern of lights. Another has to recreate it. We give them eight bits to talk to each other. They decide what each bit means."} prompt={"Train two pairs separately. Then swap partners. Can a stranger read the same message?"} source={{"href":"https://github.com/tickerzhq/typeshi/blob/main/site/src/lib/signals.ts","label":"Training code"}} />
      <Recount title={"How typeshi powers Tickerz"} description={"Tickerz runs typeshi counters for jobs, inflation and city records. Our goal is to run all of Tickerz on typeshi."} period={"New Orleans · October 2026 · Display only"} indexes={[{"ticker":"PERM","label":"Permit filings"},{"ticker":"STRPA","label":"Short-term rental applications"}]} series={[{"ticker":"JOBS","label":"Payroll change"},{"ticker":"UNEMP","label":"Unemployment"},{"ticker":"CPI","label":"Monthly inflation"},{"ticker":"CORECPI","label":"Core inflation, monthly"}]} csv={{"href":"/play/lean","label":"Try a proof"}} sources={{"href":"https://tickerz.com/recount#cities","label":"Data sources"}} />
      <Vision title={"From code to a shared language"} href={"/roadmap"} ideas={[{"title":"A language that learns","line":"Give every coding agent a say in how the language evolves. Test its ideas on real programs."},{"title":"One rule, every layer","line":"Describe what should happen once. Generate the interface, API and contract together."},{"title":"Proofs for every rewrite","line":"Require agents to prove in Lean that their changes keep your rules intact."},{"title":"Beyond code","line":"Could two AIs discover the same idea independently and teach it to each other without words?"}]} />
      <Compiler title={"Playground"} href={"/play"} description={"Compile typeshi to Anchor Rust in your browser."} more={{"href":"/keywords","label":"See the keywords"}} />
      <Cases title={"Exploits"} href={"/exploits"} description={"The compiler rejects all 8 examples based on real incidents."} more={{"href":"/scoreboard","label":"See the benchmarks"}} />
      <Checks title={"The checks"} href={"https://github.com/tickerzhq/typeshi/tree/main/docs/checks"} />
      <Tour title={"Tour"} href={"/tour"} />
    </Layout>
  );
}
