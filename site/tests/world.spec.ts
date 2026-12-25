import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { historyFor, original } from "../src/lib/world-run";
import { relayProof, relaySource } from "../src/lib/ecology-export";

test("the world reproduces contact and exports a real exchange", async ({ page }) => {
  await page.goto("/world?seed=1&g=240&meet=120");
  const stage = page.locator("[data-generation]");
  await expect(stage).toHaveAttribute("data-generation", "240");
  const run = historyFor({ ...original, contact: 120 })[240];
  await expect(stage).toContainText((run.score.cross * 100).toFixed(1) + "%");
  const { a, b } = run.world;
  await page.getByRole("heading", { name: "Read one exchange" }).click();
  for (const [name, expected] of [["Save .shi", relaySource(a[0], b[0])], ["Lean proof", relayProof(a[0], b[0])]]) {
    const [saved] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name, exact: true }).click()]);
    expect(await readFile(await saved.path(), "utf8")).toEqual(expected);
  }
  await page.getByRole("button", { name: "Undo contact" }).click();
  const base = historyFor(original)[240];
  await expect(stage).toContainText((base.score.cross * 100).toFixed(1) + "%");
  await page.getByRole("button", { name: "Meet at 120" }).click();
  await expect(stage).toContainText((run.score.cross * 100).toFixed(1) + "%");
  await page.getByRole("slider", { name: "Generation" }).press("Home");
  await expect(stage).toHaveAttribute("data-generation", "0");
  await page.getByRole("heading", { name: "Give them your own signals" }).click();
  await page.getByRole("button", { name: /Change North/ }).click();
  await page.getByRole("button", { name: "Start with my code" }).click();
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(page.getByText(/use the full code/)).toBeVisible();
  await page.locator("#world-results > summary").click();
  await expect(page.getByRole("link", { name: /Replay world/ })).toHaveCount(128);
});

test("the shared founding code is replayable from the public protocol", async ({ page }) => {
  const protocol = await (await page.request.get("/lab/world.json")).json();
  const share = new URL(protocol.examples[1]);
  await page.goto(share.pathname + share.search);
  await page.getByRole("heading", { name: "Give them your own signals" }).click();
  await expect(page.getByText(/use the full code/)).toContainText("73 in A and 70 in B");
  await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Make contact", exact: true }).click();
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(page.getByText(/moved after generation 48/)).toBeVisible();
});
