// Writes the hashes of everything a run depends on into protocol.json. Run once, before the first model is asked.
import { writeFileSync } from "node:fs";
import { HERE, list, read, sha } from "./lib.mjs";
if (list("runs").some((d) => list(`runs/${d}`).length)) throw new Error("a run exists: the protocol is frozen");
const files = ["lang.js", "lib.mjs", "loop.mjs", "reference.md", "typescript.md", "tasks/tasks.md", "tasks/expected.json", ...["refs", "data"].flatMap((d) => list(`tasks/${d}`).map((f) => `tasks/${d}/${f}`))];
const p = JSON.parse(read("protocol.json"));
p.frozen = Object.fromEntries(files.map((f) => [f, sha(read(f))]));
writeFileSync(HERE + "protocol.json", JSON.stringify(p, null, 2) + "\n");
