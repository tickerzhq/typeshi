// @generated from web/learn.shi by npm run web. Edit the .shi source.
import { Layout, Title, Editor } from "./Screen";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta({
  "path": "/play",
  "title": "playground",
  "description": "Write typeshi and watch it turn into Anchor Rust, live. The real compiler, running in your browser."
});

export default function Page() {
  return (
    <Layout>
      <Title text={"typeshi playground"} />
      <Editor />
    </Layout>
  );
}
