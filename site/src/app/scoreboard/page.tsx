// @generated from web/reading.shi by npm run web. Edit the .shi source.
import { Layout, Refusals, Views, Speed, Targets, Tools, Models } from "./Screen";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta({
  "path": "/scoreboard",
  "title": "scoreboard",
  "description": "typeshi measured against itself and other languages, by scripts in the repo. Each number has its run date and commit. Losses and runs not made yet are shown."
});

export default function Page() {
  return (
    <Layout>
      <Refusals />
      <Views />
      <Speed />
      <Targets />
      <Tools />
      <Models />
    </Layout>
  );
}
