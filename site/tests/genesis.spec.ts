import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("people and agents receive the same program and both Lean certificates", async ({ page, request }) => {
  const catalog = await request.get("/.well-known/api-catalog");
  expect(catalog.headers()["content-type"]).toContain("application/linkset+json");
  const api = await request.get("/api/genesis");
  expect(api.headers()["access-control-allow-origin"]).toEqual("*");
  const { protocol, tasks } = await api.json();
  expect(protocol).toBe("typeshi-genesis-v1");
  expect(tasks).toHaveLength(3);
  const { program, channel, unseen, final } = tasks[0].eras[4];
  expect([unseen, final, channel.originalBits, channel.bits]).toEqual([1, 1, 2, 1]);
  // /api/optimize forwards rules the Labs research loop learns live (a Cloudflare Worker), and the page shortens the
  // program with them, so its download drifts from this static API as the loop learns. Serve no learned rules here:
  // this test pins the bundled program people and agents both receive, whatever the loop has learned today.
  await page.route("**/api/optimize", route => route.fulfill({ json: { online: false, recipes: [] } }));
  await page.goto("/genesis");
  await expect(page.getByText("Compiled in this browser")).toBeVisible();
  for (const [name, body] of [["predict.shi", program.source], ["predict.lean", program.proof], ["signal.lean", channel.proof]]) {
    const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name, exact: true }).click()]);
    expect(await readFile(await file.path(), "utf8")).toBe(body);
  }
  await page.getByRole("button", { name: "Rust", exact: true }).click();
  await expect(page.locator("pre")).toContainText("pub fn predict");
  await page.getByRole("button", { name: "1", exact: true }).click();
  await expect(page.getByText(/Rule 110 · Goal 150/)).toBeVisible();
  await page.getByText("Design a new world").click();
  await page.locator('input[name="law"]').fill("54");
  await page.getByRole("button", { name: "Run world" }).click();
  await expect(page.getByText(/Rule 54 · Goal 150/)).toBeVisible();
});

test("a newcomer needs only static HTTP files to translate", async ({ request }) => {
  const manifest = await (await request.get("/api/contact")).json();
  const get = async (url: string) => {
    const r = await request.get(new URL(url).pathname);
    expect(r.headers()["access-control-allow-origin"]).toBe("*");
    return r.json();
  };
  const { seed, examples } = (await get(manifest.tasks))[1];
  const map = manifest.maps.find((m: string) => examples.every(([x,y]: number[]) => Number(m[x]) === y));
  const outcome = (await get(manifest.scores.replace("{map}", map)))[seed - 1];
  expect(outcome.route).toEqual({ hits: 35344, total: 38400, baseline: 0 });
});

test("a picture choice changes the learner and can be undone", async ({ page }) => {
  await page.goto("/genesis#meaning");
  const lesson = page.locator("#meaning");
  await lesson.locator("button:has(canvas)").first().click();
  await expect(lesson.getByRole("status")).toContainText("1 choice");
  await lesson.getByRole("button", {name:"Undo"}).click();
  await expect(lesson.getByRole("status")).toContainText("0 choices");
});
