import { tableEra } from "@/lib/evolution";
import { synthesize } from "@/lib/genesis-code";
import { library } from "@/lib/rewrites";
import { compileOnServer } from "@/lib/server-compile";

export const dynamic = "force-dynamic";
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "public, s-maxage=45",
  "X-Robots-Tag": "noindex",
};
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const input = q.get("mask");
  if (input !== null && !/^[0-9a-fA-F]{8}$/.test(input))
    return Response.json(
      { error: "Use eight hexadecimal digits. Bit x gives the answer for input x." },
      { status: 400, headers },
    );
  let codes: string[] = [];
  let online = false;
  if (q.get("mode") !== "baseline") {
    try {
      const response = await fetch("https://tickerz-labs-research.samikirberg.workers.dev/recipes", {
        signal: AbortSignal.timeout(3500),
        next: { revalidate: 45 },
      });
      if (response.ok) {
        const data = await response.json();
        codes = library(data.recipes);
        online = Array.isArray(data.recipes) && codes.length === data.recipes.length;
      }
    } catch {
      /* The original compiler remains available offline. */
    }
  }
  if (input === null)
    return Response.json(
      {
        online,
        recipes: codes,
        usage:
          "GET /api/optimize?mask=aaaaaaaa where bit i specifies predict(i & 31). Add &mode=baseline to bypass all learned rules.",
      },
      { headers },
    );
  const era = tableEra(parseInt(input, 16));
  const original = synthesize(era);
  const proposed = synthesize(era, codes);
  const result = compileOnServer(proposed.source);
  const program = result.ok ? proposed : original;
  const compiled = result.ok ? result : compileOnServer(original.source);
  if (!compiled.ok) return Response.json({ error: "Compiler rejected output" }, { status: 500 });
  return Response.json(
    {
      mask: input,
      online,
      rules: codes.length,
      original: original.source,
      source: program.source,
      rust: compiled.rust,
      proof: program.proof,
      kind: program.kind,
      previousBytes: original.bytes,
      bytes: program.bytes,
      saved: original.bytes - program.bytes,
    },
    { headers },
  );
}
