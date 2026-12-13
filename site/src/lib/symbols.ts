import { discover, type Era } from "./genesis.ts";
import { synthesize } from "./genesis-code.ts";

function bits(e: Era) {
  const {send,read} = e.culture;
  return Array.from({length:32}, (_,x) => read[8*send[x>>2]+(x&7)]).join("");
}

// A dictionary entry identifies a function by its 32 answers. Different
// implementations of the same function can share a name. Keep its first source.
export function lexicon() {
  const counts = new Map<string, {seed:number; era:number; sample:Era; occurrences:number}>();
  const heldOut: string[] = [];
  const runs = 64, eras = 6;
  for (let seed = 1; seed <= runs*2; seed++) {
    const lineage = discover({law:110, goal:150, symbols:2}, seed, eras);
    lineage.forEach((sample, i) => {
      const key = bits(sample);
      if (seed > runs) return void heldOut.push(key);
      const previous = counts.get(key);
      if (previous) previous.occurrences++;
      else counts.set(key, {seed, era:i+1, sample, occurrences:1});
    });
  }
  const mask = (s: string) => parseInt([...s].reverse().join(""),2);
  const words = [...counts].sort(([a,x],[b,y]) => y.occurrences-x.occurrences || mask(a)-mask(b))
    .slice(0,8).map(([outputs, {sample,seed,era,occurrences}],i) => ({
      code: (8+i).toString(2), outputs, seed, era, occurrences,
      reused: heldOut.filter(key => key === outputs).length,
      ...synthesize(sample),
    }));
  const used = words.reduce((sum,w) => sum+w.reused,0);
  const raw = heldOut.length*32;
  const encoded = 8 + 32*words.length + used*4 + (heldOut.length-used)*33;
  return { words, used, raw, encoded, testSize:heldOut.length };
}
export type Dictionary = ReturnType<typeof lexicon>;
