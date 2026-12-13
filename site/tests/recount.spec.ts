import { expect, test } from "@playwright/test";
import permits from "../public/recount/perm.json" with { type: "json" };
import rentals from "../public/recount/strpa.json" with { type: "json" };

test("the real Tickerz counters match the snapshot and catch a missing row", async ({ page }) => {
  await page.goto("/");
  const panel = page.getByRole("tabpanel", { name: "Tickerz" });
  const result = panel.getByRole("status");
  const proof = panel.getByRole("link", { name: "Download the Lean proof" });
  const slider = panel.getByRole("slider", { name: "Inspect daily readings" });
  for (const index of [permits, rentals]) {
    const slug = index.ticker.toLowerCase();
    const total = index.reported.reduce((v, d) => v + d.value, 0);
    const peak = index.reported.reduce((a, b) => a.value > b.value ? a : b);
    await panel.getByRole("button", { name: "$" + index.ticker }).click();
    await expect(panel).toContainText(total.toLocaleString("en-US"));
    await expect(panel.getByRole("link", { name: "City rows" })).toHaveAttribute("href", `/recount/${slug}.rows.json`);
    await expect(panel.getByRole("link", { name: "Rule" })).toHaveAttribute("href", `/recount/${slug}.shi`);
    await expect(panel.getByRole("link", { name: "Counter" })).toHaveAttribute("href", new RegExp(slug + ".count.ts$"));
    await expect(proof).toHaveAttribute("href", "/recount/october.lean");
    await expect(proof).toHaveAttribute("download");
    await expect(result).toContainText(index.reported.length + " reported days");
    await slider.press("Home");
    await slider.press("ArrowRight");
    await slider.press("ArrowRight");
    await expect(slider).toHaveAttribute("aria-valuetext", index === permits ? "Oct 3 · 3" : "Oct 3 · No reading");
    await panel.getByRole("button", { name: "Run recount" }).click();
    await expect(result).toHaveText(`All ${index.reported.length} days match Tickerz`);
    await panel.getByRole("button", { name: "Remove one row" }).click();
    await expect(result).toContainText(`Oct ${Number(peak.period.slice(-2))} · ${peak.value - 1} here, ${peak.value} on Tickerz`);
    await expect(panel).toContainText((total - 1).toLocaleString("en-US"));
    await expect(panel).toContainText("Your edit stays outside the proof.");
    await expect(proof).toHaveAttribute("href", "/recount/october.lean");
    await panel.getByRole("button", { name: "Restore row" }).click();
    await expect(panel).not.toContainText("Your edit stays outside the proof.");
    await expect(result).toHaveText(`All ${index.reported.length} days match Tickerz`);
    await expect(panel).toContainText(total.toLocaleString("en-US"));
  }
  const [file] = await Promise.all([page.waitForEvent("download"), proof.click()]);
  expect(file.suggestedFilename()).toBe("october.lean");
  expect(await file.failure()).toBeNull();
});

test("replay the monthly Tickerz readings with the four economic counters", async ({ page }) => {
  await page.goto("/");
  const economy = page.getByRole("region", { name: "U.S. economy" });
  const month = economy.getByRole("combobox", { name: "Economic release month" });
  const row = (ticker: string) => economy.getByRole("link", { name: new RegExp("\\$" + ticker + "\\b") });
  await expect(economy).toContainText("44 of 44 readings match Tickerz");
  await expect(month).toHaveValue("2026-11-01");
  await expect(row("JOBS")).toContainText("-6,000");
  await expect(row("UNEMP")).toContainText("4.0%");
  await expect(row("CPI")).toContainText("-0.1%");
  await expect(row("CORECPI")).toContainText("+0.2%");
  await month.selectOption("2026-10-01");
  // October's revised observation differs from the first print.
  await expect(row("JOBS")).toContainText("+144,000");
  await expect(row("CPI")).toContainText("+0.4%");
  await expect(row("CORECPI")).toHaveAttribute("href", "https://tickerz.com/x/corecpi");
  await expect(economy.getByRole("link", { name: "BLS data" })).toHaveAttribute("href", "/recount/bls.json");
});
