// @generated from web/reading.shi by npm run web. Edit the .shi source.
import { Layout, Pilot, Signals, Repair, Refusals, Views, Speed, Targets, Tools, Models } from "./Screen";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta({
  "path": "/scoreboard",
  "title": "scoreboard",
  "description": "Can agents use less code and make fewer mistakes? Inspect the programs, agent replies and compiler checks behind the results."
});

export default function Page() {
  return (
    <Layout>
      <Pilot />
      <Signals />
      <Repair />
      <Refusals />
      <Views />
      <Speed />
      <Targets />
      <Tools />
      <Models />
    </Layout>
  );
}
