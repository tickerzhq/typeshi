import content from "@/generated/content.json" with { type: "json" };
import web from "@/generated/web.json" with { type: "json" };

// The only parameterized public pages are lessons. Shared programs stay out of the index.
export const publicPages = web.pages
  .filter(({ priority }) => priority > 0)
  .flatMap(({ path, priority }) => path === "/tour/[slug]"
    ? content.tour.map(({ slug }) => ({ path: path.replace("[slug]", slug), priority }))
    : [{ path, priority }]);
