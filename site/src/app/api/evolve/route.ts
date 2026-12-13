import { runTrial, validDesign, type Design } from "@/lib/evolution";
import { validRecipe } from "@/lib/rewrites";
import { compileOnServer } from "@/lib/server-compile";

export const dynamic = "force-dynamic";
const headers = { "Access-Control-Allow-Origin": "*", "X-Robots-Tag": "noindex" };
// Stateless replay. Public requests cannot promote rules or call either model.
export function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const seed = Number(query.get("seed"));
  const parent = query.get("parent") || "";
  const spec = query.get("design") ?? "";
  const bad = () =>
    Response.json(
      { error: "Expected a design, seed 1..99999999 and optional parent expression." },
      { status: 400, headers },
    );
  if (
    spec.length > 240 ||
    !Number.isInteger(seed) ||
    seed < 1 ||
    seed > 99999999 ||
    (parent && !validRecipe(parent))
  )
    return bad();
  let design: Design;
  try {
    design = JSON.parse(spec);
  } catch {
    return bad();
  }
  if (!validDesign(design)) return bad();
  const result = runTrial(design, seed, parent ? [parent] : [], (source) => compileOnServer(source).ok);
  return Response.json(result, { headers: { ...headers, "Cache-Control": "public, s-maxage=86400" } });
}
