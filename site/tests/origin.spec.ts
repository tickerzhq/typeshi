import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const go = (page: Page, id: string, part: number) => page.evaluate(([id, part]) => {
  const e = document.getElementById(id as string)!;
  scrollTo(0, e.offsetTop + (e.offsetHeight - innerHeight) * (part as number));
}, [id, part]);

test.use({ contextOptions: { reducedMotion: "reduce" } });

test("two networks learn each other's marks, and a stranger cannot read them", async ({ page }) => {
  await page.goto("/origin?seed=1");
  await expect(page.locator("canvas[data-ready]")).toBeAttached({ timeout: 20000 });
  await go(page, "understood", 0.02);
  await expect(page.locator("[data-score=partner]")).toHaveText("0");
  await expect(page.getByRole("heading", { name: "At first, nobody understands." })).toBeVisible();
  await go(page, "understood", 0.95);
  await expect(page.locator("[data-score=partner]")).toHaveText("64");
  await expect(page.getByRole("heading", { name: "Then they do." })).toBeVisible();
  await go(page, "stranger", 0.9);
  await expect(page.locator("[data-score=stranger]")).toHaveText("0");
});

test("a visitor reads a program made of two marks", async ({ page }) => {
  await page.goto("/origin?seed=1");
  await go(page, "listener", 0.8);
  await page.getByRole("button", { name: /1\s+3\s+4/ }).click();
  await expect(page.getByText("That is only the first mark.")).toBeVisible();
  await page.getByRole("button", { name: /2\s+6\s+8/ }).click();
  await expect(page.getByText("You read it.")).toBeVisible();
});

test("without WebGL the same marks are drawn flat", async ({ page }) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return kind.startsWith("webgl") ? null : (get as (...a: unknown[]) => unknown).call(this, kind, ...rest);
    } as typeof get;
  });
  await page.goto("/origin?seed=1");
  await expect(page.locator("[data-origin] [aria-hidden] .grid > svg")).toHaveCount(64);
});

for (const theme of ["dark", "light"]) test(`passes axe with the ${theme} theme on`, async ({ page }) => {
  await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
  await page.goto("/origin?seed=1");
  await page.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(" | ")}`)).toEqual([]);
});
