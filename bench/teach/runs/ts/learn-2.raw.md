### common
```ts
type Meta = { decimals: number; data: { format: string; row_limit: number | null } };
type Every = "day" | "friday" | "sunday" | "month";
type Shape = { every: Every; period: string; path?: string[]; filling?: number };
type SumShape = Shape & { member: string; members: number; figure: string };
type RowShape = Shape & { figure?: string; keep?: (figure: string) => boolean; window?: number };

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = false;
    } else if (c === '"' && field === "") quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (c !== "\r") field += c;
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function readRows(raw: string, meta: Meta, path: string[], names: string[]): unknown[][] {
  const text = raw.replace(/^\uFEFF/, "");
  let rows: unknown[][];
  if (meta.data.format === "csv") {
    const [header = [], ...body] = parseCsv(text);
    const lower = header.map((h) => h.trim().toLowerCase());
    const at = names.map((name) => {
      const i = lower.indexOf(name.toLowerCase());
      if (i < 0) throw new Error(`missing column ${name}`);
      return i;
    });
    rows = body.map((r) => at.map((i) => r[i]));
  } else {
    let node: any = JSON.parse(text);
    for (const key of path) node = node?.[key];
    if (!Array.isArray(node)) throw new Error("rows are not an array");
    rows = node.map((r: any) => names.map((name) => r?.[name]));
  }
  const limit = meta.data.row_limit;
  if (limit !== null && rows.length >= limit) throw new Error(`row limit of ${limit} reached`);
  return rows;
}

function toPeriod(value: unknown, every: Every): string | null {
  if (typeof value !== "string") return null;
  const key = value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
  const date = new Date(`${key}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== key) return null;
  if (every === "friday" && date.getUTCDay() !== 5) return null;
  if (every === "sunday" && date.getUTCDay() !== 0) return null;
  if (every === "month" && date.getUTCDate() !== 1) return null;
  return key;
}

function shift(key: string, by: number, every: Every): string {
  const date = new Date(`${key}T00:00:00Z`);
  if (every === "month") date.setUTCMonth(date.getUTCMonth() + by);
  else date.setUTCDate(date.getUTCDate() + by * (every === "day" ? 1 : 7));
  return date.toISOString().slice(0, 10);
}

function isOver(key: string, today: string, every: Every): boolean {
  return every === "month" ? today >= shift(key, 1, every) : today > key;
}

function toFigure(value: unknown): string | null {
  const text = typeof value === "number" && Number.isSafeInteger(value) ? String(value) : value;
  return typeof text === "string" && /^-?\d+(\.\d+)?$/.test(text) ? text : null;
}

function scaleOf(figure: string): number {
  return (figure.split(".")[1] ?? "").length;
}

function toUnits(figure: string, scale: number): bigint {
  const [whole, fraction = ""] = figure.split(".");
  return BigInt(whole + fraction.padEnd(scale, "0"));
}

export function compare(a: string, b: string): number {
  const scale = Math.max(scaleOf(a), scaleOf(b));
  const gap = toUnits(a, scale) - toUnits(b, scale);
  return gap > 0n ? 1 : gap < 0n ? -1 : 0;
}

function addUp(figures: string[], decimals: number): number {
  const scale = Math.max(decimals, ...figures.map(scaleOf));
  const total = figures.reduce((sum, f) => sum + toUnits(f, scale), 0n);
  const base = 10n ** BigInt(scale - decimals);
  const top = 2n * total + base;
  const bottom = 2n * base;
  const rounded = top / bottom - (top % bottom < 0n ? 1n : 0n);
  return Number(rounded) / 10 ** decimals;
}

function finish(out: [string, number][], today: string, shape: Shape): [string, number][] {
  const over = out
    .filter(([key]) => isOver(key, today, shape.every))
    .sort((a, b) => (a[0] < b[0] ? -1 : 1));
  return over.slice(0, Math.max(0, over.length - (shape.filling ?? 0)));
}

export function sumMembers(text: string, today: string, meta: Meta, shape: SumShape): [string, number][] {
  const periods = new Map<string, Map<string, string>>();
  const conflicted = new Set<string>();
  const names = [shape.period, shape.member, shape.figure];
  for (const [when, who, amount] of readRows(text, meta, shape.path ?? [], names)) {
    const key = toPeriod(when, shape.every);
    const figure = toFigure(amount);
    if (key === null || figure === null || typeof who !== "string" || who === "") continue;
    const member = who.toUpperCase();
    const seen = periods.get(key) ?? new Map<string, string>();
    periods.set(key, seen);
    const earlier = seen.get(member);
    if (earlier === undefined) seen.set(member, figure);
    else if (compare(earlier, figure) !== 0) conflicted.add(key);
  }
  const out: [string, number][] = [];
  for (const [key, seen] of periods) {
    if (conflicted.has(key) || seen.size !== shape.members) continue;
    out.push([key, addUp([...seen.values()], meta.decimals)]);
  }
  return finish(out, today, shape);
}

export function countRows(text: string, today: string, meta: Meta, shape: RowShape): [string, number][] {
  const tally = new Map<string, number>();
  const names = shape.figure === undefined ? [shape.period] : [shape.period, shape.figure];
  let first = "";
  for (const [when, amount] of readRows(text, meta, shape.path ?? [], names)) {
    const key = toPeriod(when, shape.every);
    if (key === null) continue;
    let hit = true;
    if (shape.figure !== undefined) {
      const figure = toFigure(amount);
      if (figure === null) continue;
      hit = shape.keep === undefined || shape.keep(figure);
    }
    tally.set(key, (tally.get(key) ?? 0) + (hit ? 1 : 0));
    if (first === "" || key < first) first = key;
  }
  const window = shape.window ?? 1;
  const out: [string, number][] = [];
  for (const key of tally.keys()) {
    if (shift(key, 1 - window, shape.every) < first) continue;
    let total = 0;
    for (let i = 0; i < window; i++) total += tally.get(shift(key, -i, shape.every)) ?? 0;
    out.push([key, total]);
  }
  return finish(out, today, shape);
}
```

### POTHOLES
```ts
import { countRows } from "./common.ts";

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
  return countRows(text, today, meta, { every: "day", period: "opened_at" });
}
```

### LATEFERRY
```ts
import { compare, countRows } from "./common.ts";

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
  return countRows(text, today, meta, {
    every: "day",
    path: ["data", "sailings"],
    period: "left_at",
    figure: "delay",
    keep: (figure) => compare(figure, "15") >= 0,
    window: 7,
  });
}
```

### GRAINCARS
```ts
import { sumMembers } from "./common.ts";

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
  return sumMembers(text, today, meta, {
    every: "friday",
    period: "week_end",
    member: "rr",
    members: 4,
    figure: "cars",
  });
}
```

### SOLARGEN
```ts
import { sumMembers } from "./common.ts";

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
  return sumMembers(text, today, meta, {
    every: "month",
    path: ["items"],
    period: "month-start",
    member: "Region",
    members: 3,
    figure: "gen-gwh",
    filling: 1,
  });
}
```

### FREEZES
```ts
import { compare, countRows } from "./common.ts";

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
  return countRows(text, today, meta, {
    every: "day",
    period: "ObservedOn",
    figure: "temp_c",
    keep: (figure) => compare(figure, "-5") < 0,
    window: 3,
  });
}
```

### RECALLS
```ts
import { countRows } from "./common.ts";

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
  return countRows(text, today, meta, { every: "sunday", period: "weekEnding" });
}
```

### TOLLREV
```ts
import { sumMembers } from "./common.ts";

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
  return sumMembers(text, today, meta, {
    every: "day",
    period: "date",
    member: "bridge",
    members: 2,
    figure: "revenue",
    filling: 2,
  });
}
```

### BIGQUAKES
```ts
import { compare, countRows } from "./common.ts";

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
  return countRows(text, today, meta, {
    every: "month",
    path: ["catalog"],
    period: "month",
    figure: "mag",
    keep: (figure) => compare(figure, "6.5") > 0,
    window: 3,
    filling: 1,
  });
}
```