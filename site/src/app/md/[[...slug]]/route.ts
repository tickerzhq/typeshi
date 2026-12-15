import { markdown, twins } from "@/lib/markdown";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return twins.map(({ path }) => ({ slug: path === "/" ? [] : path.slice(1).split("/") }));
}

export async function GET(_: Request, { params }: { params: Promise<{ slug?: string[] }> }) {
  const slug = (await params).slug;
  const body = markdown(slug?.length ? "/" + slug.join("/") : "/");
  if (!body) return new Response(null, { status: 404 });
  return new Response(body, { headers: { "Content-Type": "text/markdown; charset=utf-8", Vary: "Accept" } });
}
