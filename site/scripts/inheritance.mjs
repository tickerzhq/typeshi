// Rebuild the public snapshot with node scripts/inheritance.mjs from site/.
import { writeFileSync } from "node:fs";
import { advance, exchange, start } from "../src/lib/ecology.ts";
import { deliveries, demonstrations } from "../src/lib/contact.ts";
import { infer } from "../src/lib/translation.ts";

const steps = [120,121,124,136,184,240,376,632,1120];
const fit = world => infer(demonstrations(world).examples);

export function follow(seed) {
  let apart = start(seed);
  while (apart.generation < steps[0]) apart = advance(apart);
  const inherited = fit(apart);
  let mixed = apart;
  return steps.flatMap(generation => {
    while (apart.generation < generation) {
      apart = advance(apart);
      mixed = mixed.generation === steps[0] ? exchange(mixed) : advance(mixed);
    }
    return [apart,mixed].map((world,i) => {
      const fresh = fit(world);
      const {hits,baseline,total} = deliveries(world,inherited).route;
      return {seed, generation, group:i ? "mixed" : "apart", inherited, fresh, plain:baseline,
        saved:hits, updated:deliveries(world,fresh).route.hits, total};
    });
  });
}

export function report() {
  const worlds = 128;
  const rows = Array.from({length:worlds},(_,i)=>follow(i+1)).flat();
  const columns = ["plain","saved","updated","total"];
  const summary = steps.map(generation => {
    function sum(group) {
      const subset = rows.filter(r => r.generation === generation && r.group === group);
      return Object.fromEntries(columns.map(k=>[k,subset.reduce((n,r)=>n+r[k],0)]));
    }
    return {generation,apart:sum("apart"),mixed:sum("mixed")};
  });
  return {
    protocol:"typeshi-inheritance-v1",
    method:"Seeds 1–128. At generation 120 learn a separate translator per seed from north, east and south. Branch into continued isolation or one half-population exchange replacing generation 121. Score both orders of every two-agent pair on west then north, east or south. Compare direct signals, the saved translator and one refit on current examples. No test result enters selection.",
    worlds, summary,
  };
}

if (import.meta.main) {
  const study = report();
  writeFileSync(new URL("../public/lab/inheritance.json",import.meta.url),JSON.stringify(study,null,2)+"\n");
  console.log(study.summary.at(-1));
}
