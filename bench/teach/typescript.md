Write each counter as a TypeScript module. It runs on Node 22 with the types stripped, so no enums, no namespaces and no packages. It cannot read files or the network.

Each module exports two things:

```ts
export const meta = {
  ticker: "NAME", version: 1, from: "2026-01-01", rulebook: "...", counts: "...",
  unit: ["one", "many"], decimals: 0, grade: "display",          // or "candidate", "reference"
  source: { name: "...", page: "https://...", terms: "..." },
  rights: { status: "clean", terms_page: "https://...", clause: "...", read_on: "2026-01-01" }, // or "consent_needed", "blocked"
  data: { format: "csv", url: "https://...", row_limit: null },  // or "json"; row_limit is a number when one is stated
  lands: { days: 1, after: "..." },
  settle_on: null,                                               // the oracle program's address when a market settles on it
};
// text is the whole data file, today is YYYY-MM-DD. One [period, number] per reported period, oldest first.
export function count(text: string, today: string): [string, number][] { ... }
```

Numbers are ordinary numbers in the stated unit (12.5, not 125), rounded to the stated decimals. When the row limit is reached, throw.

The modules may share code. Put it in one extra block headed `### common`, which is saved as `common.ts`, and import from "./common.ts". It is counted once, not once per module.
