import { handoff } from "@/lib/handoff";
import { translationStudy } from "@/lib/translation";

export const dynamic = "force-static";

export function GET() {
  const study = translationStudy();
  const maps = new Set(study.worlds.flatMap(w => w.rounds.map(r => r.map)));
  return Response.json({
    protocol: "typeshi-translation-v1",
    method: "At generation 120 fit a separate permutation per world. Round n uses the first n examples (north, east, south). Maximize exact matches, breaking ties by lowest permutation. Round 0 is identity. Count both legs correct for west followed by each other direction, over all pairs in both orders. The sample send and read tables are A[0] and B[0].",
    inheritance: "https://typeshi.tickerz.com/lab/inheritance.json",
    ...study,
    translators: Object.fromEntries([...maps].map(map => [map, handoff(map)])),
  }, { headers: { "Access-Control-Allow-Origin": "*" } });
}
