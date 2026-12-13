import { readFileSync } from "node:fs";
import { join } from "node:path";
import { replayOnServer } from "./server-compile";
import type { LeanReplayRequest } from "./types";

export function permitExample(): LeanReplayRequest {
  const sample = join(process.cwd(), "fixtures", "lean");
  return {
    src: readFileSync(join(sample, "perm.shi"), "utf8"),
    csv: readFileSync(join(sample, "perm.csv"), "utf8"),
    since: "2026-12-05",
    today: "2026-12-08",
  };
}

export function permitReplay() {
  const result = replayOnServer(permitExample());
  if (!result.ok) throw new Error(`Permit replay failed: ${result.error}`);
  return result;
}
