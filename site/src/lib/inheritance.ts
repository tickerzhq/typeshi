import { advance, exchange, start, type World } from "./ecology.ts";
import { deliveries, demonstrations } from "./contact.ts";
import { infer } from "./translation.ts";

export const steps = [120,121,124,136,184,240,376,632,1120];
const fit = (world: World) => infer(demonstrations(world).examples);

// The published replay and the interactive tool follow exactly the same two branches.
export function follow(seed: number, custom?: string) {
  if (!Number.isInteger(seed) || seed < 1 || seed > 128) throw new RangeError("Unknown world");
  let apart = start(seed);
  while (apart.generation < steps[0]) apart = advance(apart);
  const inherited = custom ?? fit(apart);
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

export type Replay = ReturnType<typeof follow>;
