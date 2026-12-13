// @generated from web/reading.shi by npm run web. Edit the .shi source.
import { Layout, Words, How } from "./Screen";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta({
  "path": "/keywords",
  "title": "keywords",
  "description": "Every typeshi keyword, and the Rust or Anchor it becomes. Plus how the compiler works."
});

export default function Page() {
  return (
    <Layout>
      <Words />
      <How />
    </Layout>
  );
}
