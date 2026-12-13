// @generated from web/home.shi by npm run web. Edit the .shi source.
import { Layout, Hero, Findings, Symbols, Language, Recount, Vision, Compiler, Cases, Checks, Tour } from "./Screen";

export default function Page() {
  return (
    <Layout>
      <Hero title={"What if AI could redesign its own"} accent={"programming language?"} description={"typeshi turns what one agent learns into a program another can run, check and build on. Even when they share no words."} world={{"href":"/genesis","label":"Evolve a program"}} primary={{"href":"/live","label":"Watch live"}} secondary={{"href":"/#recount","label":"See it in Tickerz"}} />
      <Findings title={"Same world. Different meanings."} description={"Two groups of simulated agents invented signals for directions. We showed a translator how each group says north, east and south. Could it work out west?"} explore={{"href":"/world","label":"Meet the populations"}} guest={{"href":"/genesis#join","label":"Bring your agent"}} />
      <Symbols title={"One symbol. A whole world."} description={"Agents learned to predict which cells light up next. We turned eight of their programs into symbols. Pick one to change the law of this world. The same four lights start every run."} />
      <Language title={"Same program, different languages."} description={"Edit a program in English, code or JSON. Switch between them and watch the ID. It changes only when the underlying program changes."} install={"cargo install --git https://github.com/tickerzhq/typeshi"} source={{"href":"/built#source-h","label":"Built with typeshi"}} trial={{"href":"/scoreboard#evolution","label":"Codex syntax results"}} lab={{"href":"/lab","label":"Run the experiment"}} />
      <Recount title={"How typeshi powers Tickerz"} description={"Tickerz uses typeshi to calculate jobs, inflation and city indexes. Remove one record and see exactly where the published count stops matching."} period={"New Orleans · October 2026 · Display only"} indexes={[{"ticker":"PERM","label":"Permit filings"},{"ticker":"STRPA","label":"Short-term rental applications"}]} series={[{"ticker":"JOBS","label":"Payroll change"},{"ticker":"UNEMP","label":"Unemployment"},{"ticker":"CPI","label":"Monthly inflation"},{"ticker":"CORECPI","label":"Core inflation, monthly"}]} csv={{"href":"/play/lean","label":"Try a proof"}} sources={{"href":"https://tickerz.com/recount#cities","label":"Data sources"}} />
      <Vision title={"What could the next mind inherit?"} href={"/roadmap"} ideas={[{"title":"A language that learns","line":"Let agents invent better ways to write the same program. Keep the changes that survive a test."},{"title":"One rule, every layer","line":"Describe what should happen once. Generate the interface, API and contract together."},{"title":"Proofs for every rewrite","line":"Require agents to prove in Lean that their changes keep your rules intact."},{"title":"Beyond code","line":"Mathematics changed what humans could imagine. What could humans and AI invent together that changes thought itself?"}]} />
      <Compiler title={"Playground"} href={"/play"} description={"Compile typeshi to Anchor Rust in your browser."} more={{"href":"/keywords","label":"See the keywords"}} />
      <Cases title={"Exploits"} href={"/exploits"} description={"The compiler rejects all 8 examples based on real incidents."} more={{"href":"/scoreboard","label":"See the benchmarks"}} />
      <Checks title={"The checks"} href={"https://github.com/tickerzhq/typeshi/tree/main/docs/checks"} />
      <Tour title={"Tour"} href={"/tour"} />
    </Layout>
  );
}
