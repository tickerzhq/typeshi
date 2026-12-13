import { validCode } from "./world-run.ts";

export function swapSignals(map: string, a: number, b: number) {
  if (!validCode(map) || ![a,b].every(n => Number.isInteger(n) && n >= 0 && n < 4)) {
    throw new RangeError("Expected two signal positions");
  }
  const digits = [...map];
  [digits[a], digits[b]] = [digits[b], digits[a]];
  return digits.join("");
}

// Only the seed and four signal assignments travel. Recompute scores on the receiving device.
export function readRemix(search: string) {
  const query = new URLSearchParams(search);
  const world = query.get("world") ?? "";
  const map = query.get("signals") ?? "";
  if (!/^[1-9]\d{0,2}$/.test(world) || Number(world) > 128 || !validCode(map)) return null;
  return { seed: Number(world), map };
}

export const remixLink = (seed: number, map: string) => "/?world=" + seed + "&signals=" + map + "#contact";
