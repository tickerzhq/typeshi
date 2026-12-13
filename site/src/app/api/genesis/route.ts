import { founders, replay } from "@/lib/founders";
import { discover } from "@/lib/genesis";
import { synthesize } from "@/lib/genesis-code";
import { compact } from "@/lib/genesis-symbols";
import { SITE } from "@/lib/site";

export const dynamic = "force-static";

export function GET() {
  return Response.json({
    protocol: "typeshi-genesis-v1",
    participate: SITE + "/lab/genesis.json",
    tasks: founders.map(input => ({
      ...input, replay: SITE + replay(input),
      eras: discover(input.genome, input.seed, 6).map(era => ({
        ...era, program: synthesize(era), channel: compact(era),
      })),
    })),
  }, { headers: { "Access-Control-Allow-Origin": "*" } });
}
