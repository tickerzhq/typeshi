// @generated from web/built.shi by npm run web. Edit the .shi source.
import { Layout, Source, Flow, Stack, Design, Checks, Open } from "./Screen";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta({
  "path": "/built",
  "title": "how it's built",
  "description": "See how typeshi defines the pages of this Next.js site and how its Rust compiler runs in the browser."
});

export default function Page() {
  return (
    <Layout>
      <Source />
      <Flow />
      <Stack />
      <Design />
      <Checks />
      <Open />
    </Layout>
  );
}
