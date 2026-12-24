// Writes the held-out tasks: tasks/refs/*.shi, tasks/data/*, tasks/expected.json and tasks/tasks.md (all a learner sees).
// Ran once, before the first generation. The files it wrote are frozen by the hashes in protocol.json.
import { existsSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
const HERE = new URL("./", import.meta.url).pathname, ROOT = HERE + "../../", BIN = ROOT + "target/release/typeshi";
let seed = 20261224;
const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const day = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
const month = (d, n) => { const x = new Date(d); x.setUTCMonth(x.getUTCMonth() + n); return x.toISOString().slice(0, 10); };
const csv = (rows) => { const k = Object.keys(rows[0]); return [k.join(","), ...rows.map((r) => k.map((c) => r[c]).join(","))].join("\n") + "\n"; };
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const RB = "Rulebook v0.2, 2026-10-04", RB3 = "Rulebook v0.3, 2026-12-20";
const PD = "US government work, public domain.";
const PDC = "Works of the federal government are not subject to copyright in the United States.";

const T = [
  { ticker: "POTHOLES", version: 1, from: "2026-12-20", rulebook: RB, unit: ["report", "reports"], decimals: 0, grade: "display",
    counts: "Pothole reports filed with the city on the day, one per row of the file.",
    source: ["Springfield 311 service requests", "https://data.springfield.example/311", "Open data, CC0 1.0 Universal."],
    rights: ["clean", "https://data.springfield.example/terms", "The city waives all rights in this data.", "2026-12-20"],
    fmt: "csv", url: "https://data.springfield.example/311/potholes.csv", period: ["day", "opened_at"],
    agg: { kind: "rows" }, adj: false, still: 0, lands: [1, "the city's file"], today: "2026-12-16",
    data() { const r = []; for (let d = 0; d < 14; d++) for (let i = int(0, 5); i > 0; i--) r.push({ id: 1000 + r.length, opened_at: `${day("2026-12-03", d)}T${String(int(8, 20)).padStart(2, "0")}:15:00`, ward: int(1, 9) }); r.push({ id: 9001, opened_at: "2026-02-30T10:00:00", ward: 1 }, { id: 9002, opened_at: "", ward: 2 }, { id: 9003, opened_at: "2026-12-05T09:00:00", ward: 2 }, { id: 9003, opened_at: "2026-12-05T09:00:00", ward: 2 }); return csv(shuffle(r)); } },
  { ticker: "LATEFERRY", version: 1, from: "2026-12-22", rulebook: RB, unit: ["sailing", "sailings"], decimals: 0, grade: "display",
    counts: "Ferry sailings that left at least 15 minutes late, in the 7 days ending that day.",
    source: ["Harbor Ferries departures feed", "https://ferries.example/departures", "Free to read with credit."],
    rights: ["consent_needed", "https://ferries.example/legal", "Reuse in a product needs our written consent.", "2026-12-21"],
    fmt: "json", rowsAt: "data.sailings", url: "https://ferries.example/api/departures", period: ["day", "left_at"],
    agg: { kind: "where", label: "minutes late", col: "delay", op: ">=", bar: "15", over: 7 }, adj: false, still: 0, lands: [1, "the feed"], today: "2026-12-20",
    data() { const r = []; for (let d = 0; d < 20; d++) { if (d === 9) continue; for (let i = int(2, 6); i > 0; i--) r.push({ left_at: `${day("2026-12-01", d)}T${String(int(6, 22)).padStart(2, "0")}:00:00Z`, delay: rnd() < 0.1 ? null : int(0, 30), boat: "B" + int(1, 4) }); } r.push({ left_at: "2026-12-08T10:00:00Z", delay: 15, boat: "B1" }, { left_at: "2026-12-08T11:00:00Z", delay: "abc", boat: "B1" }); return JSON.stringify({ ok: true, data: { sailings: shuffle(r) } }); } },
  { ticker: "GRAINCARS", version: 1, from: "2026-11-02", rulebook: RB, unit: ["carload", "carloads"], decimals: 0, grade: "reference",
    counts: "Carloads of grain originated in the week, added across the 4 large railroads. Not seasonally adjusted. The week ends Friday.",
    source: ["Rail Traffic Board, weekly grain carloads", "https://rail.example/grain", PD],
    rights: ["clean", "https://rail.example/copyright", PDC, "2026-11-01"],
    fmt: "csv", url: "https://rail.example/grain/weekly.csv", member: ["railroad", "rr"], period: ["week ending friday", "week_end"],
    agg: { kind: "sum", n: 4, group: "railroads", label: "grain carloads", col: "cars" }, adj: false, still: 0, lands: [5, "the board's file"],
    settle: "838cdWMpb2WeAT4stt7rgaBcwEcJh5ziS9P9RKLeTw7o", today: "2026-12-12",
    data() { const r = []; for (let w = 0; w < 9; w++) for (const m of ["UP", "BNSF", "CSX", "NS"]) { if (w === 3 && m === "NS") continue; r.push({ rr: w === 1 ? m.toLowerCase() : m, week_end: day("2026-10-16", 7 * w), cars: int(900, 9000) }); } r.push({ ...r[4] }, { ...r[17], cars: 1 }, { rr: "UP", week_end: "2026-10-17", cars: 44 }, { rr: "UP", week_end: "2026-11-13", cars: "n/a" }); return csv(shuffle(r)); } },
  { ticker: "SOLARGEN", version: 2, from: "2026-12-01", rulebook: RB, unit: ["gigawatt hour", "gigawatt hours"], decimals: 1, grade: "candidate",
    counts: "Solar power generated in the month, in gigawatt hours, added across the 3 grid regions, not seasonally adjusted.",
    source: ["Grid Operator, monthly generation by region", "https://grid.example/generation", "Free to reuse with attribution."],
    rights: ["clean", "https://grid.example/terms", "You may copy, publish and adapt this information.", "2026-11-30"],
    fmt: "json", rowsAt: "items", url: "https://grid.example/api/solar", member: ["region", "Region"], period: ["month", "month-start"],
    agg: { kind: "sum", n: 3, group: "grid regions", label: "generation", col: "gen-gwh" }, adj: false, still: 1, lands: [20, "the operator's monthly file"], today: "2026-12-05",
    data() { const r = []; for (let m = 0; m < 10; m++) for (const g of ["North", "South", "East"]) r.push({ Region: g, "month-start": month("2026-02-01", m), "gen-gwh": `${int(20, 400)}.${int(0, 99)}` }); r.push({ Region: "North", "month-start": "2026-05-15", "gen-gwh": "9.9" }, { Region: "East", "month-start": "2026-04-01", "gen-gwh": "0.1" }); return JSON.stringify({ items: shuffle(r) }); } },
  { ticker: "FREEZES", version: 1, from: "2026-12-23", rulebook: RB3, unit: ["reading", "readings"], decimals: 0, grade: "display",
    counts: "Station readings below -5 degrees in the 3 days ending that day.",
    source: ["Alpine Weather Service station log", "https://alpine.example/stations", "Personal use only."],
    rights: ["blocked", "https://alpine.example/terms", "Commercial use of station data is prohibited.", "2026-12-22"],
    fmt: "csv", url: "https://alpine.example/stations/log.csv", period: ["day", "ObservedOn"],
    agg: { kind: "where", label: "temperature", col: "temp_c", op: "<", bar: "-5", over: 3 }, adj: false, still: 0, lands: [2, "the station log"], today: "2026-12-14",
    data() { const r = []; for (let d = 0; d < 14; d++) for (let i = int(1, 4); i > 0; i--) r.push({ station: "S" + int(1, 6), ObservedOn: day("2026-12-01", d), temp_c: rnd() < 0.1 ? "" : (int(-120, 20) / 10).toFixed(1) }); r.push({ station: "S1", ObservedOn: "2026-12-06", temp_c: "-5" }, { station: "S1", ObservedOn: "2026-12-06", temp_c: "-5.1" }); return csv(shuffle(r)); } },
  { ticker: "RECALLS", version: 1, from: "2026-12-15", rulebook: RB, unit: ["recall", "recalls"], decimals: 0, grade: "reference",
    counts: "Product recalls announced in the week, one per row of the file. The week ends Sunday.",
    source: ["Safety Commission recall list, by announcement week", "https://safety.example/recalls", PD],
    rights: ["clean", "https://safety.example/policies", PDC, "2026-12-14"],
    fmt: "json", url: "https://safety.example/api/recalls.json", period: ["week ending sunday", "weekEnding"], limit: 5000,
    agg: { kind: "rows" }, adj: false, still: 0, lands: [3, "the commission's list"], today: "2026-12-14",
    data() { const r = []; for (let w = 0; w < 8; w++) for (let i = int(1, 7); i > 0; i--) r.push({ weekEnding: day("2026-10-25", 7 * w), number: "R" + int(100, 999) }); r.push({ weekEnding: "2026-11-28", number: "R1" }, { weekEnding: null, number: "R2" }); return JSON.stringify(shuffle(r)); } },
  { ticker: "TOLLREV", version: 1, from: "2026-12-10", rulebook: RB3, unit: ["dollar", "dollars"], decimals: 2, grade: "candidate",
    counts: "Toll revenue collected on the day, in dollars, added across the 2 bridges.",
    source: ["Bridge Authority daily toll ledger", "https://bridges.example/tolls", "Public record."],
    rights: ["clean", "https://bridges.example/records", "Public records may be inspected and copied by any person.", "2026-12-09"],
    fmt: "csv", url: "https://bridges.example/tolls/daily.csv", member: ["bridge", "bridge"], period: ["day", "date"],
    agg: { kind: "sum", n: 2, group: "bridges", label: "toll revenue", col: "revenue" }, adj: false, still: 2, lands: [4, "the authority's ledger"], today: "2026-12-11",
    data() { const r = []; for (let d = 0; d < 12; d++) for (const b of ["east", "west"]) { if (d === 5 && b === "west") continue; r.push({ date: day("2026-11-30", d), bridge: b, revenue: `${int(1000, 90000)}.${String(int(0, 999)).padStart(3, "0")}` }); } return csv(shuffle(r)); } },
  { ticker: "BIGQUAKES", version: 1, from: "2026-12-18", rulebook: RB, unit: ["quake", "quakes"], decimals: 0, grade: "display",
    counts: "Catalog entries with a magnitude above 6.5 in the 3 months ending that month.",
    source: ["Seismic Network monthly catalog", "https://quakes.example/catalog", PD],
    rights: ["clean", "https://quakes.example/use", PDC, "2026-12-17"],
    fmt: "json", rowsAt: "catalog", url: "https://quakes.example/api/catalog", period: ["month", "month"], limit: 20000,
    agg: { kind: "where", label: "magnitude", col: "mag", op: ">", bar: "6.5", over: 3 }, adj: false, still: 1, lands: [10, "the network's catalog"], today: "2026-12-18",
    data() { const r = []; for (let m = 0; m < 12; m++) for (let i = int(1, 6); i > 0; i--) r.push({ month: month("2026-01-01", m), mag: rnd() < 0.3 ? int(5, 8) : `${int(5, 7)}.${int(0, 9)}` }); r.push({ month: "2026-06-01", mag: "6.5" }, { month: "2026-06-01", mag: 6.7 }, { month: "2026-06-03", mag: "8.1" }); return JSON.stringify({ catalog: shuffle(r) }); } },
];

const q = (s) => JSON.stringify(s), id = (s) => (/^[a-z_][a-z0-9_]*$/.test(s) ? s : q(s));
const unitOf = (t) => t.period[0].split(" ")[0];
const shi = (t) => `no_cap ${t.ticker} {
    version ${t.version} from ${q(t.from)};
    rulebook ${q(t.rulebook)};
    counts ${q(t.counts)};
    unit ${t.unit.map(q).join(" ")};
    decimals ${t.decimals};
    grade ${t.grade};
    source ${q(t.source[0])} {
        page ${q(t.source[1])};
        terms ${q(t.source[2])};
    }
    rights ${t.rights[0]} {
        terms_page ${q(t.rights[1])};
        clause ${q(t.rights[2])};
        read_on ${q(t.rights[3])};
    }
    read ${t.fmt} ${q(t.url)} {
${[t.rowsAt && `rows at ${q(t.rowsAt)};`, t.member && `one_row_per ${q(t.member[0])} = ${id(t.member[1])};`, `period ${t.period[0]} = ${id(t.period[1])};`, t.agg.col && `value ${q(t.agg.label)} = ${id(t.agg.col)};`, t.limit && `row_limit ${t.limit};`].filter(Boolean).map((l) => "        " + l).join("\n")}
    }
    ${t.agg.kind === "sum" ? `sum over ${t.agg.n} ${q(t.agg.group)}` : t.agg.kind === "rows" ? "count rows" : `count rows where ${q(t.agg.label)} ${t.agg.op} ${t.agg.bar} over ${t.agg.over} ${unitOf(t)}s`};
    not seasonally_adjusted;
    no rounding;
    still_filling ${t.still};
    close {
        lands about ${t.lands[0]} ${t.lands[0] === 1 ? "day" : "days"} after ${q(t.lands[1])};
        open until ${t.agg.kind === "sum" ? `all ${t.agg.n} in` : `the ${unitOf(t)} is over`};
        never lands => void;
        corrections append;
    }${t.settle ? `\n    settle on solana ${q(t.settle)} when final;` : ""}
}
`;
const OPS = { ">=": "at least", ">": "above", "<": "below", "<=": "at most", "==": "exactly" };
const prose = (t, i) => {
  const u = unitOf(t), a = t.agg;
  const col = (c) => `${t.fmt === "csv" ? "column" : "field"} \`${c}\``;
  return `### ${t.ticker}
Version ${t.version}, applies from ${t.from}, published under "${t.rulebook}". Grade: ${t.grade}. Unit: "${t.unit[0]}", plural "${t.unit[1]}". Decimals: ${t.decimals}.
What it counts, word for word: "${t.counts}"
Source: "${t.source[0]}", page ${t.source[1]}, terms "${t.source[2]}"
Rights: ${t.rights[0]}. Terms page ${t.rights[1]}, clause "${t.rights[2]}", read on ${t.rights[3]}.
Data: the ${t.fmt.toUpperCase()} ${t.fmt === "csv" ? "file" : "document"} ${t.url}.${t.fmt === "json" ? (t.rowsAt ? ` The rows are the array at \`${t.rowsAt}\`.` : " The document itself is the array of rows.") : ""} The ${t.period[0].startsWith("week") ? `week (${t.period[0].replace("week ", "")})` : u} is in ${col(t.period[1])}.${t.member ? ` There is one row per ${t.member[0]}, in ${col(t.member[1])}.` : ""}${a.col ? ` The ${a.label} is in ${col(a.col)}.` : ""}${t.limit ? ` Refuse a response that reaches the publisher's limit of ${t.limit} rows.` : ""}
Number: ${a.kind === "sum" ? `the sum of ${a.label} over all ${a.n} ${a.group}, per ${u}` : a.kind === "rows" ? `how many rows the ${u} has` : `how many rows have a ${a.label} ${OPS[a.op]} ${a.bar}, over the ${a.over} ${u}s ending with each ${u}`}. Not seasonally adjusted, no rounding. ${t.still ? `The newest ${t.still} closed ${u}${t.still > 1 ? "s are" : " is"} still filling in and left out.` : `No ${u} is left out as still filling in.`}
Close: lands about ${t.lands[0]} day${t.lands[0] > 1 ? "s" : ""} after "${t.lands[1]}". A ${u} stays open until ${a.kind === "sum" ? `all ${a.n} are in` : "it is over"}, one that never lands is void, corrections append.${t.settle ? `\nA market settles on it on Solana when final, through oracle program ${t.settle}.` : ""}`;
};
const SEMANTICS = `Every task asks for one counter: a program that reads one data file and gives one number per period (a day, a week or a month), and that carries the stated facts word for word. What every counter must do:

- A period is the first 10 characters of its field, and must be a real calendar day (2026-02-30 is not). A row without one is skipped. A week is keyed by the day it ends on and a month by its first day; a row keyed by any other day is skipped. CSV columns are found by header name in any case, JSON fields by exact name.
- Only periods that are over are reported. A day or week is over once today is past its key; a month is over once today is on or after the first of the next month. Periods with no rows are not reported.
- A figure is a plain decimal number. In JSON it may be a string holding one, or a whole JSON number; a JSON number with a fraction is not a figure. A row whose figure is needed and is not one is skipped as if absent.
- A sum: member names are upper-cased. The same member twice in a period with the same figure counts once; with different figures the period is not reported. A period is reported only when exactly the stated number of members is in. The sum is exact, then rounded half up to the stated decimals.
- A count of rows: every row counts once, even a repeated one. With a filter, a row that fails the filter adds nothing but its period still counts as read (so it can report 0). With a window of N periods, each read period reports the total over the N periods ending with it (calendar periods, read or not), and a period whose window starts before the first period read is left out.
- Periods still filling in are dropped last, from the newest reported.`;

if (!existsSync(BIN)) throw new Error("build the compiler first: cargo build --release");
for (const d of ["refs", "data"]) { rmSync(HERE + "tasks/" + d, { recursive: true, force: true }); mkdirSync(HERE + "tasks/" + d, { recursive: true }); }
const expected = {};
for (const t of T) {
  const ref = `${HERE}tasks/refs/${t.ticker}.shi`, file = `${HERE}tasks/data/${t.ticker}.${t.fmt}`;
  writeFileSync(ref, shi(t)); writeFileSync(file, t.data());
  const out = execFileSync(BIN, ["count", ref, file, "--today", t.today, "--json"], { encoding: "utf8" });
  const r = out.trim().split("\n").filter(Boolean).map((l) => { const o = JSON.parse(l); return [o.period, Number(o.value)]; });
  expected[t.ticker] = { data: `${t.ticker}.${t.fmt}`, today: t.today, readings: r };
}
writeFileSync(HERE + "tasks/expected.json", JSON.stringify(expected, null, 1).replace(/\[\s+("[^"]+"),\s+(-?[\d.]+)\s+\]/g, "[$1, $2]") + "\n");
writeFileSync(HERE + "tasks/tasks.md", `${SEMANTICS}\n\n${T.map(prose).join("\n\n")}\n`);
