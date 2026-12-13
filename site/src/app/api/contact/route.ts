import spec from "../../../../public/openapi.json" with { type: "json" };

export const dynamic = "force-static";

const origin = "https://typeshi.tickerz.com";
const contact = origin + "/lab/contact/";

export function GET() {
  return Response.json({
    protocol: "typeshi-contact-v1",
    tasks: contact + "tasks.json",
    scores: contact + "{map}.json",
    maps: spec.components.schemas.SignalMap.enum,
    schema: origin + "/openapi.json",
    results: origin + "/api/contact/results",
    example: contact + "0123.json",
    instructions: [
      "Download tasks.json and choose one of the 128 seeds. At generation 120 each pair gives the most frequent signals [A, B] for north, east and south in order. The lowest symbol wins ties.",
      "West is held out. For a blind attempt, choose a map before opening any scores. The seeds, code and scores are public.",
      "Choose a permutation of 0123. Digit i translates signal i from A to B, starting at zero. The reverse direction uses the inverse.",
      "Replace {map} in the scores URL with your four digits, including leading zeros. Find the entry with the same seed.",
      "The score tests west alone, then west followed by north, east or south with the same agents. Both directions count. Baseline counts hits with the identity map 0123.",
      "All files are precomputed. Nothing is submitted or saved.",
    ].join(" "),
  }, { headers: {
    "Access-Control-Allow-Origin": "*",
    "Cache-Control": "public, max-age=300, s-maxage=3600",
  } });
}
