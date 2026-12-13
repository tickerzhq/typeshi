import { start, advance, exchange, measure } from "./ecology.ts";

export type Setup = { seed: number; contact: number | null; code: string };
export const END = 240;
export const original: Setup = { seed: 1, contact: null, code: "" };

export function validCode(code: string) {
  return /^[0-3]{4}$/.test(code) && new Set(code).size === 4;
}

// A shared link gives only bounded integers and a possible permutation.
// Recreate every table from those instructions, never load a remote file.
export function readRun(query: string) {
  const params = new URLSearchParams(query);
  const read = (key: string, max: number) => {
    const raw = params.get(key);
    return raw && /^\d{1,8}$/.test(raw) && Number(raw) <= max ? Number(raw) : null;
  };
  const seed = read("seed", 99999999) || 1;
  const contact = read("meet", END - 1);
  const generation = read("g", END) ?? 48;
  const code = params.get("code") || "";
  return { setup: { seed, contact, code: validCode(code) ? code : "" }, generation };
}
export function runPath({ seed, contact, code }: Setup, g: number) {
  return "/world?seed=" + seed + "&g=" + g + (contact === null ? "" : "&meet=" + contact) + (code ? "&code=" + code : "");
}

export function historyFor({ seed, contact, code }: Setup) {
  const founder = start(seed);
  // Introduce a guest code into eight founding positions on each side.
  // Everything else, including subsequent random draws, stays the same.
  if (code) {
    if (!validCode(code)) throw new RangeError("Expected a permutation of 0123");
    const send = [...code].map(Number);
    const read = send.map((_, i) => send.indexOf(i));
    for (const ring of [founder.a, founder.b]) {
      for (let i = 0; i < 8; i++) ring[i] = { ...ring[i], send: send.slice(), read: read.slice() };
    }
  }
  const frame = (world: typeof founder) => ({ world, score: measure(world) });
  const frames = [frame(founder)];
  for (let i = 0; i < END; i++) {
    frames.push(frame(i === contact ? exchange(frames[i].world) : advance(frames[i].world)));
  }
  return frames;
}
export type History = ReturnType<typeof historyFor>;
