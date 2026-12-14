import {pages, page} from "../../content/pages";

export const dynamic = "force-static";
export const dynamicParams = false;
export function generateStaticParams() {
  return pages.map((p) => ({slug: p.path ? [p.path] : []}));
}

export async function GET(_: Request, {params}: {params: Promise<{slug?: string[]}>}) {
  const body = page((await params).slug?.join("/") ?? "");
  if (!body) return new Response(null, {status: 404});
  return new Response(body, {headers: {"Content-Type": "text/markdown; charset=utf-8", Vary: "Accept"}});
}
