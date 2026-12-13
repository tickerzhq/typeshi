// Run in the typeshi checkout. This is the same engine as First Contact.
import { start, advance, exchange } from "../../site/src/lib/ecology.ts";
import { demonstrations, deliveries } from "../../site/src/lib/contact.ts";
import { infer } from "../../site/src/lib/translation.ts";
import { steps } from "../../site/src/lib/inheritance.ts";
import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";

export function move(world, percent) {
  if (percent === 50) return exchange(world);
  if (!Number.isInteger(percent/5) || percent < 0 || percent > 100) throw new RangeError("Expected a multiple of 5");
  const swap = (home, away) => home.map((agent, parent) => {
    const migrant = parent % 20 < percent/5;
    return { ...(migrant ? away[parent] : agent), parent, mutated: false, migrant };
  });
  return {...world, generation:world.generation+1, a:swap(world.a,world.b), b:swap(world.b,world.a)};
}

export function experiment(seeds = 128) {
  const percentages = [0, 5, 10, 25, 50, 75, 100];
  const worlds = [];
  const fit = w => infer(demonstrations(w).examples);
  for(let seed = 1; seed <= seeds; seed++) {
    let initial = start(seed);
    while(initial.generation < steps[0]) initial = advance(initial);
    const map = fit(initial);
    const runs = percentages.map(p => {
      let w = initial;
      return steps.map(g => {
        while(w.generation < g) w = w === initial ? move(initial,p) : advance(w);
        const route = deliveries(w,map).route;
        assert.equal(route.total,38400);
        return [route.baseline, route.hits, deliveries(w,fit(w)).route.hits];
      });
    });
    worlds.push({ seed, map, runs });
  }
  return {
    protocol:"tickerz-labs-migration-v1",
    source:"https://github.com/tickerzhq/typeshi/tree/main/labs/scripts/replay.mjs",
    method:"At generation 120 freeze the translator learned from three example directions. Exchange a fraction of each group once, in four evenly spaced blocks, instead of breeding at +1. The 0% control also skips breeding at +1. Continue with identical random streams. Score both steps of west followed by north, east or south, using all agent pairs in both directions.",
    format:"worlds[].runs[percentIndex][generationIndex][metricIndex] contains successful route counts. Divide by trialsPerSnapshot. Each retrained translator fits three current examples. Map digit i gives the other group's signal for i.",
    agentsPerGroup:80, trialsPerSnapshot:38400, percentages,
    generations:steps.map(g=>g-steps[0]), metrics:["direct","inherited","retrained"], worlds
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const data = experiment();
  writeFileSync(new URL("../public/migration.json",import.meta.url),JSON.stringify(data)+"\n");
  console.table(data.percentages.map((percent,i)=>({percent,...Object.fromEntries(data.metrics.map((key,k)=>[key,(data.worlds.reduce((sum,w)=>sum+w.runs[i].at(-1)[k],0)/data.worlds.length/384).toFixed(2)]))})));
}
