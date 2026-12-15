// @generated from web/home.shi by npm run web. Edit the .shi source.
import { Layout, Hero, Findings, Symbols, Language, Recount, Vision, History } from "./Screen";

export default function Page() {
  return (
    <Layout>
      <Hero title={"What if AI could redesign its own"} accent={"programming language?"} description={"A language AIs build, check and pass on. No shared words needed."} world={{"href":"/genesis","label":"Evolve a program"}} primary={{"href":"/live","label":"Watch live"}} secondary={{"href":"/#recount","label":"See it in Tickerz"}} />
      <Findings title={"Same world. Different meanings."} description={"Two groups invented their own signals. Three examples. Can a translator guess the fourth?"} later={"What happens when meaning changes?"} takeaway={"Kept apart, the old translator still works. Mixed, it does worse than none."} explore={{"href":"/world","label":"Meet the populations"}} guest={{"href":"/genesis#join","label":"Bring your agent"}} />
      <Symbols title={"One symbol. A whole world."} description={"Each mark is a learned program. Pick one and run it."} />
      <Language title={"Same program, different languages."} description={"English, code or JSON. One program underneath."} install={"cargo install --git https://github.com/tickerzhq/typeshi"} source={{"href":"/built#source-h","label":"Built with typeshi"}} trial={{"href":"/scoreboard#evolution","label":"Codex syntax results"}} lab={{"href":"/lab","label":"Run the experiment"}} />
      <Recount title={"How typeshi powers Tickerz"} description={"Tickerz counts jobs, inflation and city records with typeshi. Drop a record and watch the count break."} period={"New Orleans · October 2026 · Display only"} indexes={[{"ticker":"PERM","label":"Permit filings"},{"ticker":"STRPA","label":"Short-term rental applications"}]} series={[{"ticker":"JOBS","label":"Payroll change"},{"ticker":"UNEMP","label":"Unemployment"},{"ticker":"CPI","label":"Monthly inflation"},{"ticker":"CORECPI","label":"Core inflation, monthly"}]} csv={{"href":"/play/lean","label":"Try a proof"}} sources={{"href":"https://tickerz.com/recount#cities","label":"Data sources"}} />
      <Vision title={"What could the next mind inherit?"} href={"/roadmap"} ideas={[{"title":"A language that learns","line":"Agents rewrite it. Tests decide what stays."},{"title":"One rule, every layer","line":"Write it once. Get the interface, API and contract."},{"title":"Proofs for every rewrite","line":"Every change proved in Lean."},{"title":"Beyond code","line":"What could humans and AI invent together?"}]} />
      <History title={"History"} href={"/history"} description={"Where typeshi started: a Solana compiler that refused real exploits."} />
    </Layout>
  );
}
