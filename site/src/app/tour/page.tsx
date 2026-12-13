// @generated from web/learn.shi by npm run web. Edit the .shi source.
import { Layout, Heading, Lessons } from "./Screen";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta({
  "path": "/tour",
  "title": "tour",
  "description": "Learn typeshi in 25 short lessons, each checked by the real compiler in your browser."
});

export default function Page() {
  return (
    <Layout>
      <Heading title={"learn typeshi by breaking it."} description={"25 lessons, about half an hour. The compiler checks each one as you type."} />
      <Lessons />
    </Layout>
  );
}
