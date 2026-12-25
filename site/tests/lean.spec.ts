import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("exports a Lean replay for the real example from the playground", async ({ page }, info) => {
  await page.goto("/play");
  await page.getByRole("link", { name: "Lean replay" }).click();
  await expect(page.getByRole("heading", { name: "Proof, not trust." })).toBeVisible();
  const replay = page.getByRole("region", { name: "Daily row-count replay" });
  await page.getByRole("button", { name: "Generate Lean proof" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Generated replay" })).toContainText("$PERM with 2 daily readings");
  const readings = page.getByRole("table");
  await expect(readings.getByRole("row").nth(1).getByRole("cell").allTextContents()).resolves.toEqual(["2026-12-05", "9"]);
  await expect(readings.getByRole("row").nth(2).getByRole("cell").allTextContents()).resolves.toEqual(["2026-12-07", "23"]);
  const proof = await page.getByLabel("Generated Lean source").textContent();
  expect(proof).toContain("theorem readingsAgree");

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download .lean" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("replay.lean");
  expect(await readFile(await download.path(), "utf8")).toEqual(proof);

  const receiptButton = page.getByRole("button", { name: "Download receipt (.json)" });
  const [file] = await Promise.all([page.waitForEvent("download"), receiptButton.click()]);
  expect(file.suggestedFilename()).toBe("receipt.json");
  const receipt = JSON.parse(await readFile(await file.path(), "utf8"));
  expect(receipt).toMatchObject({
    ticker: "PERM",
    window: { start_inclusive: "2026-12-05", end_exclusive: "2026-12-08" },
    readings: [{ period: "2026-12-05", value: "9" }, { period: "2026-12-07", value: "23" }],
    lean: { scope: expect.stringContaining("normalized dates"), checked: false, proof },
  });
  const csv = await page.getByRole("textbox", { name: /Source rows/ }).inputValue();
  expect(receipt.sha256.csv_bytes).toBe(createHash("sha256").update(csv).digest("hex"));
  await page.getByText("Replay hashes", { exact: true }).click();
  const [rule, counter_bindings, csv_bytes] = await replay.locator("dd code").allTextContents();
  expect(receipt.sha256).toEqual({ rule, counter_bindings, csv_bytes });
  for (const hash of [rule, counter_bindings, csv_bytes]) expect(proof).toContain(hash);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  if (info.project.name === "phone") {
    await page.setViewportSize({ width: 320, height: 720 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    const heights = await replay.locator("button, input, summary").evaluateAll((controls) => controls.map((control) => control.getBoundingClientRect().height));
    expect(heights.every((height) => height >= 44)).toBe(true);
  }
  const axe = await new AxeBuilder({ page }).include("[aria-label='Daily row-count replay']").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(axe.violations).toEqual([]);

  await page.getByRole("textbox", { name: /Tock rule/ }).fill("invalid rule");
  await expect(page.getByRole("button", { name: "Download .lean" })).toHaveCount(0);
  await expect(receiptButton).toHaveCount(0);
  await page.getByRole("button", { name: "Generate Lean proof" }).click();
  await expect(replay.getByRole("alert")).toContainText("no no_cap rule here");
  await page.getByRole("button", { name: "Reset example" }).click();
  await expect(page.getByRole("textbox", { name: /Tock rule/ })).toHaveValue(/no_cap PERM/);
});
