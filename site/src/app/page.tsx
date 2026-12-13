// @generated from web/home.shi by npm run web. Edit the .shi source.
import { Layout, Hero, Recount, Vision, Compiler, Cases, Checks, Tour } from "./Screen";

export default function Page() {
  return (
    <Layout>
      <Hero title={"What if AI could redesign its own"} accent={"programming language?"} description={"We’re building typeshi to power every coding agent. In our first syntax experiment, Codex solved the same 6 of 12 tasks with 9.4% fewer tokens."} install={"cargo install --git https://github.com/tickerzhq/typeshi"} primary={{"href":"/scoreboard#evolution","label":"See the results"}} secondary={{"href":"/#recount","label":"See it in Tickerz"}} source={{"href":"/built#source-h","label":"Built with typeshi"}} />
      <Recount title={"How typeshi powers Tickerz"} description={"Tickerz runs typeshi counters for jobs, inflation and city records. Our goal is to run all of Tickerz on typeshi."} period={"New Orleans · October 2026 · Display only"} indexes={[{"ticker":"PERM","label":"Permit filings"},{"ticker":"STRPA","label":"Short-term rental applications"}]} series={[{"ticker":"JOBS","label":"Payroll change"},{"ticker":"UNEMP","label":"Unemployment"},{"ticker":"CPI","label":"Monthly inflation"},{"ticker":"CORECPI","label":"Core inflation, monthly"}]} csv={{"href":"/play/lean","label":"Try a proof"}} sources={{"href":"https://tickerz.com/recount#cities","label":"Data sources"}} />
      <Vision title={"What if you only had to write the rules?"} href={"/roadmap"} ideas={[{"title":"A language that learns","line":"Let AI invent new syntax and algorithms, then test them on real programs."},{"title":"One rule, every layer","line":"Describe what should happen once. Generate the interface, API and contract together."},{"title":"Proofs for every rewrite","line":"Require agents to prove in Lean that their changes keep your rules intact."},{"title":"Software you can verify","line":"Ship each program with a signed record of what it proves and who checked it."}]} />
      <Compiler title={"Playground"} href={"/play"} description={"Compile typeshi to Anchor Rust in your browser."} more={{"href":"/keywords","label":"See the keywords"}} />
      <Cases title={"Exploits"} href={"/exploits"} description={"The compiler rejects all 8 examples based on real incidents."} more={{"href":"/scoreboard","label":"See the benchmarks"}} />
      <Checks title={"The checks"} href={"https://github.com/tickerzhq/typeshi/tree/main/docs/checks"} />
      <Tour title={"Tour"} href={"/tour"} />
    </Layout>
  );
}
