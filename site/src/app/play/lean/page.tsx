// @generated from web/learn.shi by npm run web. Edit the .shi source.
import { Layout, Heading, Proof } from "./Screen";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta({
  "path": "/play/lean",
  "title": "Lean replay",
  "description": "Pick a date column in your CSV. Generate a tock rule, daily totals, a receipt and a proof you can check in Lean. Your data stays in your browser."
});

export default function Page() {
  return (
    <Layout>
      <Heading title={"Proof, not trust."} description={"Count a file in your browser and leave with a proof anyone can check."} linkText={"Playground"} href={"/play"} />
      <Proof />
    </Layout>
  );
}
