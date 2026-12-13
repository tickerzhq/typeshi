// Rebuild the public snapshot with node scripts/inheritance.mjs from site/.
import { writeFileSync } from "node:fs";
import { follow, steps } from "../src/lib/inheritance.ts";
export { follow };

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
