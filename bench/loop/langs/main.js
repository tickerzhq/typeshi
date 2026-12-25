// TypeScript with its types stripped, or a program in one of tock's versions on its interpreter.
const fs = require("fs"), vm = require("vm"), [file, reps] = process.argv.slice(2), raw = JSON.parse(fs.readFileSync(file, "utf8")).map((x) => JSON.stringify(x));
const lang = fs.existsSync("lang.js") ? fs.readFileSync("lang.js", "utf8") : null, prog = fs.readFileSync("prog.js", "utf8"); vm.runInThisContext(lang ?? prog);
const go = lang ? (x) => run(prog, x) : (x) => solve(x), once = (i) => { try { const r = go(JSON.parse(i)); return { ok: r === undefined ? null : r }; } catch (e) { return { err: String(e?.message ?? e).slice(0, 160) }; } };
const rows = raw.map(once); let ns = 0n;
for (let k = 0; k < +reps; k++) { const xs = raw.map((i) => JSON.parse(i)), t = process.hrtime.bigint(); for (const x of xs) go(x); ns += process.hrtime.bigint() - t; }
fs.writeFileSync("out.json", JSON.stringify({ ns: Number(ns), rows }));
