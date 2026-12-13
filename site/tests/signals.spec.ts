import { expect, test } from "@playwright/test";
import { TRAIN, TEST, encode, train, decode } from "../src/lib/signals";
import { learnTranslation } from "../src/lib/translate";
import { signalProof } from "../src/lib/signal-proof";
import { readFile } from "node:fs/promises";

test("train, swap and translate in the browser, then verify the exported tables", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Run the experiment" }).click();
  const lab = page.getByRole("region", { name: "Eight lights. No dictionary." });
  const score = lab.getByRole("status");
  const press = (name: string) => lab.getByRole("button", { name, exact: true }).click();
  await expect(score).toContainText("0/64");
  await press("Train both pairs");
  await expect(score).toContainText("64/64");
  await expect(lab).toContainText("01010101");
  await press("Swap receiver");
  await expect(score).toContainText("0/64");
  await expect(lab).toContainText("01010101");
  await press("Learn translation");
  await expect(score).toContainText("64/64");
  await expect(lab).toContainText("01010101 → 11101110");

  const a = train(1), b = train(2);
  const entries = Array.from({ length: TEST.length + TRAIN.length }, (_, i) => i);
  const convert = learnTranslation(TRAIN.map(x => [encode(a.sender, x), encode(b.sender, x)]));
  const expected = signalProof(entries.map(x => encode(a.sender, x)), entries.map(convert), entries.map(x => decode(b.receiver, x)));
  const [file] = await Promise.all([page.waitForEvent("download"), lab.getByRole("link", { name: "Lean proof" }).click()]);
  expect(await readFile(await file.path(), "utf8")).toBe(expected);
  await press("Next pattern");
  await expect(lab).toContainText("10101010 → 00010001");
  await press("New pairs");
  await press("Translate");
  await expect(lab).toContainText("This run has no proof.");
  await expect(lab.getByRole("link", { name: "Lean proof" })).toHaveCount(0);
});
