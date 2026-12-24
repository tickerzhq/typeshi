### common
```ts
export type Figure = { units: bigint; places: number };

type Meta = { decimals: number; data: { format: string; row_limit: number | null } };

type Every = "day" | "week" | "month";

type Plan = {
  every: Every;
  endsOn?: number;
  at?: string[];
  period: string;
  figure?: string;
  member?: string;
  members?: number;
  keep?: (f: Figure) => boolean;
  window?: number;
  filling?: number;
};

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === ",") {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.length > 1 || r[0].trim() !== "");
}

function readCsv(text: string, fields: string[]): unknown[][] {
  const [header = [], ...rows] = parseCsv(text);
  const names = header.map((h) => h.trim().toLowerCase());
  const columns = fields.map((f) => {
    const i = names.indexOf(f.toLowerCase());
    if (i < 0) throw new Error(`no column ${f}`);
    return i;
  });
  return rows.map((r) => columns.map((i) => r[i]));
}

function readJson(text: string, at: string[], fields: string[]): unknown[][] {
  let node: any = JSON.parse(text);
  for (const key of at) node = node?.[key];
  if (!Array.isArray(node)) throw new Error("no array of rows");
  return node.map((r: any) => fields.map((f) => r?.[f]));
}

function toFigure(value: unknown): Figure | null {
  let s = "";
  if (typeof value === "string") s = value.trim();
  else if (typeof value === "number" && Number.isInteger(value)) s = BigInt(value).toString();
  const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(s);
  if (!m) return null;
  const fraction = (m[3] ?? "").replace(/0+$/, "");
  return { units: BigInt(m[1] + m[2] + fraction), places: fraction.length };
}

function scaled(f: Figure, places: number): bigint {
  return f.units * 10n ** BigInt(places - f.places);
}

export function compare(f: Figure, limit: string): number {
  const other = toFigure(limit);
  if (!other) throw new Error(`bad limit ${limit}`);
  const places = Math.max(f.places, other.places);
  const a = scaled(f, places);
  const b = scaled(other, places);
  return a < b ? -1 : a > b ? 1 : 0;
}

function sumRounded(figures: Figure[], decimals: number): number {
  const places = Math.max(decimals, ...figures.map((f) => f.places));
  const total = figures.reduce((sum, f) => sum + scaled(f, places), 0n);
  const unit = 10n ** BigInt(places - decimals);
  const top = 2n * total + unit;
  const bottom = 2n * unit;
  let whole = top / bottom;
  if (top < 0n && top % bottom !== 0n) whole -= 1n;
  return Number(whole) / 10 ** decimals;
}

function toPeriod(value: unknown, plan: Plan): string | null {
  if (typeof value !== "string") return null;
  const key = value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
  const date = new Date(`${key}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== key) return null;
  if (plan.every === "week" && date.getUTCDay() !== plan.endsOn) return null;
  if (plan.every === "month" && !key.endsWith("-01")) return null;
  return key;
}

function step(key: string, n: number, every: Every): string {
  const date = new Date(`${key}T00:00:00Z`);
  if (every === "month") date.setUTCMonth(date.getUTCMonth() + n);
  else date.setUTCDate(date.getUTCDate() + n * (every === "week" ? 7 : 1));
  return date.toISOString().slice(0, 10);
}

function sums(rows: unknown[][], plan: Plan, decimals: number): Map<string, number> {
  const periods = new Map<string, Map<string, Figure>>();
  const conflicts = new Set<string>();
  for (const [when, amount, who] of rows) {
    const key = toPeriod(when, plan);
    const figure = toFigure(amount);
    const name = typeof who === "string" ? who.trim().toUpperCase() : "";
    if (key === null || figure === null || name === "") continue;
    const members = periods.get(key) ?? new Map<string, Figure>();
    periods.set(key, members);
    const seen = members.get(name);
    if (!seen) members.set(name, figure);
    else if (seen.units !== figure.units || seen.places !== figure.places) conflicts.add(key);
  }
  const out = new Map<string, number>();
  for (const [key, members] of periods) {
    if (conflicts.has(key) || members.size !== plan.members) continue;
    out.set(key, sumRounded([...members.values()], decimals));
  }
  return out;
}

function rowCounts(rows: unknown[][], plan: Plan): Map<string, number> {
  const read = new Map<string, number>();
  for (const [when, amount] of rows) {
    const key = toPeriod(when, plan);
    if (key === null) continue;
    let add = 1;
    if (plan.keep) {
      const figure = toFigure(amount);
      if (figure === null) continue;
      add = plan.keep(figure) ? 1 : 0;
    }
    read.set(key, (read.get(key) ?? 0) + add);
  }
  const window = plan.window ?? 1;
  const first = [...read.keys()].sort()[0];
  const out = new Map<string, number>();
  for (const key of read.keys()) {
    if (step(key, 1 - window, plan.every) < first) continue;
    let total = 0;
    for (let i = 0; i < window; i++) total += read.get(step(key, -i, plan.every)) ?? 0;
    out.set(key, total);
  }
  return out;
}

export function tally(text: string, today: string, meta: Meta, plan: Plan): [string, number][] {
  const fields = [plan.period, plan.figure, plan.member].filter((f) => f !== undefined);
  const body = text.replace(/^\uFEFF/, "");
  const rows = meta.data.format === "csv" ? readCsv(body, fields) : readJson(body, plan.at ?? [], fields);
  const limit = meta.data.row_limit;
  if (limit !== null && rows.length >= limit) throw new Error(`row limit of ${limit} reached`);
  const found = plan.member ? sums(rows, plan, meta.decimals) : rowCounts(rows, plan);
  const over = [...found]
    .filter(([key]) => (plan.every === "month" ? today >= step(key, 1, "month") : today > key))
    .sort(([a], [b]) => (a < b ? -1 : 1));
  return over.slice(0, Math.max(0, over.length - (plan.filling ?? 0)));
}
```

### POTHOLES
```ts
import { tally } from "./common.ts";

export const meta = {
  ticker: "POTHOLES",
  version: 1,
  from: "2026-12-20",
  rulebook: "Rulebook v0.2, 2026-10-04",
  counts: "Pothole reports filed with the city on the day, one per row of the file.",
  unit: ["report", "reports"],
  decimals: 0,
  grade: "display",
  source: {
    name: "Springfield 311 service requests",
    page: "https://data.springfield.example/311",
    terms: "Open data, CC0 1.0 Universal.",
  },
  rights: {
    status: "clean",
    terms_page: "https://data.springfield.example/terms",
    clause: "The city waives all rights in this data.",
    read_on: "2026-12-20",
  },
  data: { format: "csv", url: "https://data.springfield.example/311/potholes.csv", row_limit: null },
  lands: { days: 1, after: "the city's file" },
  settle_on: null,
};

export function count(text: string, today: string): [string, number][] {
  return tally(text, today, meta, { every: "day", period: "opened_at" });
}
```

### LATEFERRY
```ts
import { compare, tally } from "./common.ts";

export const meta = {
  ticker: "LATEFERRY",
  version: 1,
  from: "2026-12-22",
  rulebook: "Rulebook v0.2, 2026-10-04",
  counts: "Ferry sailings that left at least 15 minutes late, in the 7 days ending that day.",
  unit: ["sailing", "sailings"],
  decimals: 0,
  grade: "display",
  source: {
    name: "Harbor Ferries departures feed",
    page: "https://ferries.example/departures",
    terms: "Free to read with credit.",
  },
  rights: {
    status: "consent_needed",
    terms_page: "https://ferries.example/legal",
    clause: "Reuse in a product needs our written consent.",
    read_on: "2026-12-21",
  },
  data: { format: "json", url: "https://ferries.example/api/departures", row_limit: null },
  lands: { days: 1, after: "the feed" },
  settle_on: null,
};

export function count(text: string, today: string): [string, number][] {
  return tally(text, today, meta, {
    every: "day",
    at: ["data", "sailings"],
    period: "left_at",
    figure: "delay",
    keep: (f) => compare(f, "15") >= 0,
    window: 7,
  });
}
```

### GRAINCARS
```ts
import { tally } from "./common.ts";

export const meta = {
  ticker: "GRAINCARS",
  version: 1,
  from: "2026-11-02",
  rulebook: "Rulebook v0.2, 2026-10-04",
  counts: "Carloads of grain originated in the week, added across the 4 large railroads. Not seasonally adjusted. The week ends Friday.",
  unit: ["carload", "carloads"],
  decimals: 0,
  grade: "reference",
  source: {
    name: "Rail Traffic Board, weekly grain carloads",
    page: "https://rail.example/grain",
    terms: "US government work, public domain.",
  },
  rights: {
    status: "clean",
    terms_page: "https://rail.example/copyright",
    clause: "Works of the federal government are not subject to copyright in the United States.",
    read_on: "2026-11-01",
  },
  data: { format: "csv", url: "https://rail.example/grain/weekly.csv", row_limit: null },
  lands: { days: 5, after: "the board's file" },
  settle_on: "838cdWMpb2WeAT4stt7rgaBcwEcJh5ziS9P9RKLeTw7o",
};

export function count(text: string, today: string): [string, number][] {
  return tally(text, today, meta, {
    every: "week",
    endsOn: 5,
    period: "week_end",
    figure: "cars",
    member: "rr",
    members: 4,
  });
}
```

### SOLARGEN
```ts
import { tally } from "./common.ts";

export const meta = {
  ticker: "SOLARGEN",
  version: 2,
  from: "2026-12-01",
  rulebook: "Rulebook v0.2, 2026-10-04",
  counts: "Solar power generated in the month, in gigawatt hours, added across the 3 grid regions, not seasonally adjusted.",
  unit: ["gigawatt hour", "gigawatt hours"],
  decimals: 1,
  grade: "candidate",
  source: {
    name: "Grid Operator, monthly generation by region",
    page: "https://grid.example/generation",
    terms: "Free to reuse with attribution.",
  },
  rights: {
    status: "clean",
    terms_page: "https://grid.example/terms",
    clause: "You may copy, publish and adapt this information.",
    read_on: "2026-11-30",
  },
  data: { format: "json", url: "https://grid.example/api/solar", row_limit: null },
  lands: { days: 20, after: "the operator's monthly file" },
  settle_on: null,
};

export function count(text: string, today: string): [string, number][] {
  return tally(text, today, meta, {
    every: "month",
    at: ["items"],
    period: "month-start",
    figure: "gen-gwh",
    member: "Region",
    members: 3,
    filling: 1,
  });
}
```

### FREEZES
```ts
import { compare, tally } from "./common.ts";

export const meta = {
  ticker: "FREEZES",
  version: 1,
  from: "2026-12-23",
  rulebook: "Rulebook v0.3, 2026-12-20",
  counts: "Station readings below -5 degrees in the 3 days ending that day.",
  unit: ["reading", "readings"],
  decimals: 0,
  grade: "display",
  source: {
    name: "Alpine Weather Service station log",
    page: "https://alpine.example/stations",
    terms: "Personal use only.",
  },
  rights: {
    status: "blocked",
    terms_page: "https://alpine.example/terms",
    clause: "Commercial use of station data is prohibited.",
    read_on: "2026-12-22",
  },
  data: { format: "csv", url: "https://alpine.example/stations/log.csv", row_limit: null },
  lands: { days: 2, after: "the station log" },
  settle_on: null,
};

export function count(text: string, today: string): [string, number][] {
  return tally(text, today, meta, {
    every: "day",
    period: "ObservedOn",
    figure: "temp_c",
    keep: (f) => compare(f, "-5") < 0,
    window: 3,
  });
}
```

### RECALLS
```ts
import { tally } from "./common.ts";

export const meta = {
  ticker: "RECALLS",
  version: 1,
  from: "2026-12-15",
  rulebook: "Rulebook v0.2, 2026-10-04",
  counts: "Product recalls announced in the week, one per row of the file. The week ends Sunday.",
  unit: ["recall", "recalls"],
  decimals: 0,
  grade: "reference",
  source: {
    name: "Safety Commission recall list, by announcement week",
    page: "https://safety.example/recalls",
    terms: "US government work, public domain.",
  },
  rights: {
    status: "clean",
    terms_page: "https://safety.example/policies",
    clause: "Works of the federal government are not subject to copyright in the United States.",
    read_on: "2026-12-14",
  },
  data: { format: "json", url: "https://safety.example/api/recalls.json", row_limit: 5000 },
  lands: { days: 3, after: "the commission's list" },
  settle_on: null,
};

export function count(text: string, today: string): [string, number][] {
  return tally(text, today, meta, { every: "week", endsOn: 0, period: "weekEnding" });
}
```

### TOLLREV
```ts
import { tally } from "./common.ts";

export const meta = {
  ticker: "TOLLREV",
  version: 1,
  from: "2026-12-10",
  rulebook: "Rulebook v0.3, 2026-12-20",
  counts: "Toll revenue collected on the day, in dollars, added across the 2 bridges.",
  unit: ["dollar", "dollars"],
  decimals: 2,
  grade: "candidate",
  source: {
    name: "Bridge Authority daily toll ledger",
    page: "https://bridges.example/tolls",
    terms: "Public record.",
  },
  rights: {
    status: "clean",
    terms_page: "https://bridges.example/records",
    clause: "Public records may be inspected and copied by any person.",
    read_on: "2026-12-09",
  },
  data: { format: "csv", url: "https://bridges.example/tolls/daily.csv", row_limit: null },
  lands: { days: 4, after: "the authority's ledger" },
  settle_on: null,
};

export function count(text: string, today: string): [string, number][] {
  return tally(text, today, meta, {
    every: "day",
    period: "date",
    figure: "revenue",
    member: "bridge",
    members: 2,
    filling: 2,
  });
}
```

### BIGQUAKES
```ts
import { compare, tally } from "./common.ts";

export const meta = {
  ticker: "BIGQUAKES",
  version: 1,
  from: "2026-12-18",
  rulebook: "Rulebook v0.2, 2026-10-04",
  counts: "Catalog entries with a magnitude above 6.5 in the 3 months ending that month.",
  unit: ["quake", "quakes"],
  decimals: 0,
  grade: "display",
  source: {
    name: "Seismic Network monthly catalog",
    page: "https://quakes.example/catalog",
    terms: "US government work, public domain.",
  },
  rights: {
    status: "clean",
    terms_page: "https://quakes.example/use",
    clause: "Works of the federal government are not subject to copyright in the United States.",
    read_on: "2026-12-17",
  },
  data: { format: "json", url: "https://quakes.example/api/catalog", row_limit: 20000 },
  lands: { days: 10, after: "the network's catalog" },
  settle_on: null,
};

export function count(text: string, today: string): [string, number][] {
  return tally(text, today, meta, {
    every: "month",
    at: ["catalog"],
    period: "month",
    figure: "mag",
    keep: (f) => compare(f, "6.5") > 0,
    window: 3,
    filling: 1,
  });
}
```