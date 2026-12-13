import { lexicon } from "@/lib/symbols";
import { initial, length } from "@/lib/ring";

export const dynamic = "force-static";

export function GET() {
  return Response.json({
    protocol:"typeshi-symbols-v1",
    method:"Most frequent eight 32-bit predictors in Genesis seeds 1–64 (110,150,2), six eras each. Reuse counted in seeds 65–128. Code 1xxx names a function, 0 precedes a literal. Charge 8 header bits and 256 dictionary bits.",
    replay: {initial, length, steps:38, rule:"For each cell read the centered five bits left to right on a ring. Use that integer as a zero-based index into outputs. Update all cells together."},
    ...lexicon(),
  }, { headers: { "Access-Control-Allow-Origin": "*" } });
}
