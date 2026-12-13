// @generated from web/home.shi by npm run web. Edit the .shi source.
import { Layout, Hero, Vision, Recount, Compiler, Cases, Checks, Tour } from "./Screen";

export default function Page() {
  return (
    <Layout>
      <Hero title={"Proven to do"} accent={"what you meant."} description={"typeshi is a programming language for people and AI agents. Change the syntax without changing the program."} install={"cargo install --git https://github.com/tickerzhq/typeshi"} primary={{"href":"/#recount","label":"See it in Tickerz"}} secondary={{"href":"/play/lean","label":"Try a proof"}} source={{"href":"/built#source-h","label":"Built with typeshi"}} />
      <Vision title={"What if the language could improve itself?"} href={"/roadmap"} ideas={[{"title":"Evolving syntax","line":"Keep syntax changes that help agents solve more tasks per 1,000 tokens."},{"title":"One rule, full stack","line":"Write a rule in English. Generate the app, API and contract."},{"title":"Lean proofs","line":"Have agents prove every rewrite still follows your rule."},{"title":"Signed receipts","line":"Check exactly what was proven before you run the code."}]} />
      <Recount title={"How typeshi powers Tickerz"} description={"typeshi generates the counters Tickerz uses for city records. Run them on a month of filings."} period={"New Orleans · October 2026 · Display only"} indexes={[{"ticker":"PERM","label":"Permit filings"},{"ticker":"STRPA","label":"Short-term rental applications"}]} csv={{"href":"/play/lean","label":"Try your own CSV"}} sources={{"href":"https://tickerz.com/recount#cities","label":"Data sources"}} />
      <Compiler title={"Playground"} href={"/play"} description={"Compile typeshi to Anchor Rust in your browser."} more={{"href":"/keywords","label":"See the keywords"}} />
      <Cases title={"Exploits"} href={"/exploits"} description={"The compiler rejects all 8 examples based on real incidents."} more={{"href":"/scoreboard","label":"See the benchmarks"}} />
      <Checks title={"The checks"} href={"https://github.com/tickerzhq/typeshi/tree/main/docs/checks"} />
      <Tour title={"Tour"} href={"/tour"} />
    </Layout>
  );
}
