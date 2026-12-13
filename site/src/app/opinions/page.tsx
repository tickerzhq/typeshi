// @generated from web/reading.shi by npm run web. Edit the .shi source.
import { Layout, Banned, Says, Diagnostics, Confessions } from "./Screen";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta({
  "path": "/opinions",
  "title": "opinions",
  "description": "The compiler has opinions: banned moves that don't compile, six error codes that never change, and what typeshi build says when you fail again."
});

export default function Page() {
  return (
    <Layout>
      <Banned />
      <Says />
      <Diagnostics />
      <Confessions />
    </Layout>
  );
}
