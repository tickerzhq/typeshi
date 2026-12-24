import { expect, test } from "@playwright/test";
import { readdirSync } from "node:fs";
import { GET as agents } from "../src/app/agents.txt/route";
import { GET as llms } from "../src/app/llms.txt/route";
import { GET as machines } from "../src/app/machines.txt/route";
import robots from "../src/app/robots";
import sitemap from "../src/app/sitemap";
import content from "../src/generated/content.json" with { type: "json" };
import rules from "../src/generated/rules.json" with { type: "json" };
import { homeMeta, pageMeta } from "../src/lib/meta";
import { SITE, TEXT_GUIDES } from "../src/lib/site";

test("the canonical site map covers every public page and lesson", () => {
  expect(SITE).toBe("https://typeshi.tickerz.com");
  expect(robots().sitemap).toBe(SITE + "/sitemap.xml");
  const paths = readdirSync(new URL("../src/app", import.meta.url), { recursive: true, encoding: "utf8" })
    .map(f => f.replaceAll("\\", "/"))
    .filter(f => /(^|\/)page\.tsx$/.test(f) && !f.includes("["))
    .map(f => "/" + f.replace(/\/?page\.tsx$/, ""));
  const expected = [...paths, ...content.tour.map(l => "/tour/" + l.slug)];
  expect(sitemap().map(p => p.url).sort()).toEqual(expected.map(p => SITE + p).sort());
  expect(homeMeta.alternates["text/plain"]).toEqual(TEXT_GUIDES);
  const meta = pageMeta({ path: "/play/lean", title: "Proofs", description: "Lean" });
  // Each page links its own Markdown twin; the plain-text guides are the same everywhere.
  expect(homeMeta.alternates["text/markdown"]).toBe("/md");
  expect(meta.alternates).toEqual({ canonical: "/play/lean", types: { ...homeMeta.alternates, "text/markdown": "/md/play/lean" } });
});

test("agents can reach the original rules, counters and Tickerz evidence without guessing a URL", async () => {
  const paths = ["/agents.txt", "/llms.txt", "/machines.txt"];
  const [guide, reference, tsv] = await Promise.all([agents(), llms(), machines()].map(async (r, i) => {
    expect(r.headers.get("content-type")).toContain("text/plain");
    expect(r.headers.get("link")).toBe(`<${SITE}${paths[i]}>; rel="canonical"`);
    const text = await r.text();
    expect(text).toContain("https://tickerz.com/rules/catalog.json");
    expect(text).toContain("https://tickerz.com/recount#rules");
    expect(text).not.toContain(".vercel.app");
    return text;
  }));
  const [header, ...rows] = tsv.trimEnd().split("\n").map(line => line.split("\t"));
  expect(header).toEqual(["section", "name", "url", "description"]);
  const urls = new Set<string>();
  for (const row of rows) {
    expect(row).toHaveLength(4);
    expect(new URL(row[2]).protocol).toBe("https:");
    urls.add(row[2]);
  }
  expect(urls.size).toBe(rows.length);
  for (const { url } of TEXT_GUIDES) expect(urls.has(SITE + url)).toBe(true);
  expect(urls.has(SITE + "/site.lean")).toBe(true);
  for (const entry of sitemap()) expect(urls.has(entry.url)).toBe(true);
  expect(rules.map(r => r.ticker)).toEqual(expect.arrayContaining(["JOBS", "UNEMP", "CPI", "CORECPI", "LAYOFFS"]));
  for (const r of rules) {
    expect(reference).toContain(r.hash);
    if (r.series) expect(reference).toContain(r.series);
    expect(guide).toContain(r.file);
    expect(urls.has("https://github.com/tickerzhq/typeshi/blob/main/" + r.file)).toBe(true);
    // An index has a build page on Tickerz; a measure of the Terminal ($HOURS70) does not.
    expect(urls.has("https://tickerz.com/api/indices/" + r.ticker.toLowerCase() + "/build")).toBe(r.index);
  }
});
