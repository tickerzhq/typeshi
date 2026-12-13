// @generated from web/reading.shi by npm run web. Edit the .shi source.
import { Layout, Vision, Horizons } from "./Screen";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta({
  "path": "/roadmap",
  "title": "roadmap",
  "description": "What typeshi does today, what it is building next, the targets measured on a public scoreboard, and clearly labeled projections from five to forty years out."
});

export default function Page() {
  return (
    <Layout>
      <Vision />
      <Horizons />
    </Layout>
  );
}
