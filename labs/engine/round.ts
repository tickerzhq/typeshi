import { advance, start, exchange } from "./ecology.ts";
import { deliveries, demonstrations } from "./contact.ts";
import { infer } from "./translation.ts";

export function parseSeed(raw:string|null) {
  return raw && /^[1-9]\d{0,7}$/.test(raw) ? Number(raw) : null;
}

function simulate(seed:number){
  let world=start(seed);
  while(world.generation<120)world=advance(world);
  const original=infer(demonstrations(world).examples);
  const switched=seed%2===0;
  world=switched ? exchange(world) : {...world,generation:121};
  while(world.generation<240)world=advance(world);
  const {examples}=demonstrations(world);
  return {world,original,examples,switched};
}

let recent:ReturnType<typeof simulate>|undefined;
function replay(seed:number){
  if(recent?.world.seed!==seed) recent=simulate(seed);
  return recent;
}

export function challenge(seed:number){
  const {examples,original}=replay(seed);
  return {seed,original,examples,
    task:"Translate A signals to B. Digit i of map is B’s signal for A signal i. Each example pairs A and B for the same direction. Choose a permutation of 0123. Test routes start west, a direction absent from the examples.",
    score:"https://labs.tickerz.com/api/score?seed="+seed+"&map={map}"};
}

export function grade(seed:number,map:string){
  const {examples,original,world,switched}=replay(seed);
  const fresh=infer(examples);
  return {...deliveries(world,map),switched,original,fresh,
    originalHits:deliveries(world,original).route.hits,
    freshHits:deliveries(world,fresh).route.hits};
}
