import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("a live round records real messages, pauses, exports weights and resumes", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Watch live", exact: true }).click();
  await expect(page).toHaveURL(/\/live$/);
  const round = page.locator("[data-round]");
  await expect(round).toHaveAttribute("data-round", /^[1-9]/, { timeout: 15000 });
  await page.getByRole("heading", { name: "How it is learning" }).click();
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  const frozen = await round.getAttribute("data-round");
  await page.getByRole("button", { name: "Internal activations" }).click();
  await expect(page.getByText("Eight values", { exact: true }).first()).toBeVisible();
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "Save weights" }).click(),
  ]);
  const data = JSON.parse(await readFile(await file.path(), "utf8"));
  const row = data.recent.at(-1);
  expect(String(row.generation)).toBe(frozen);
  expect(row.pairs).toHaveLength(4);
  expect(row.weights).toHaveLength(4);
  expect(row.vector).toHaveLength(8);
  expect(row.vector.some((v: number) => !Number.isInteger(v))).toBe(true);
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await expect(round).not.toHaveAttribute("data-round", frozen!, { timeout: 10000 });
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(round).toHaveAttribute("data-round", "0");
});

test("only data from valid public agent submissions reaches the lab", async ({ page }) => {
  expect((await page.request.get("/lab/join.json")).ok()).toBe(true);
  const encoding = Array.from({length:256}, (_, x) => (x ^ 191).toString(16).padStart(2,"0")).join("");
  await page.route("https://api.github.com/repos/tickerzhq/tock/pulls**", route => route.fulfill({ json: [
    { state:"open", number:445, body:"untrusted caption\ntypeshi-signal-v1=" + encoding },
    { state:"open", number:446, body:"typeshi-signal-v1=" + "00".repeat(256) },
  ] }));
  await page.goto("/lab#agents");
  await expect(page.getByRole("link", { name:"PR #445" })).toHaveAttribute("href", "https://github.com/tickerzhq/tock/pull/445");
  await expect(page.getByText("untrusted caption")).toHaveCount(0);
  await expect(page.getByText("PR #446")).toHaveCount(0);
});
