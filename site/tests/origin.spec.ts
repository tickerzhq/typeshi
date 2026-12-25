import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.use({ contextOptions: { reducedMotion: "reduce" } });

test("the partner reads what a visitor types, a stranger does not, and a new language changes the marks", async ({ page }) => {
  await page.goto("/origin?seed=3");
  await page.getByRole("textbox").fill("Good Morning");
  await expect(page.locator("[data-hears=partner]")).toHaveText("good morning");
  await expect(page.locator("[data-hears=stranger]")).not.toHaveText("good morning");
  const marks = () => page.locator("[data-said] .tablet svg").evaluateAll(es => es.map(e => e.innerHTML).join("|"));
  const before = await marks();
  expect(before.split("|")).toHaveLength(11);
  await page.getByRole("button", { name: "Invent another language" }).click();
  await expect.poll(marks).not.toBe(before);
  await expect(page.locator("[data-hears=partner]")).toHaveText("good morning");
});

test("a visitor reads two marks of a language an AI invented", async ({ page }) => {
  await page.goto("/origin?seed=3");
  await page.getByRole("button", { name: "1 3 4", exact: true }).click();
  await expect(page.getByText("only the first mark")).toBeVisible();
  await page.getByRole("button", { name: "2 6 8", exact: true }).click();
  await expect(page.getByText("Nobody told you")).toBeVisible();
});

test("what is typed fits the window as tablets, at any size", async ({ page }) => {
  await page.goto("/origin?seed=3");
  for (const word of ["hi", "hello stranger"]) for (const [width, height] of [[320, 640], [390, 844], [720, 450], [1024, 640], [1440, 900], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    await page.getByRole("textbox").fill(word);
    const tiles = await page.locator("[data-said] .tablet").evaluateAll(es => es.map(e => e.getBoundingClientRect()).map(r => [r.left, r.right, r.width]));
    expect(tiles).toHaveLength(word.replace(" ", "").length);
    for (const [left, right, wide] of tiles) { expect(left).toBeGreaterThanOrEqual(0); expect(right).toBeLessThanOrEqual(width); expect(wide).toBeGreaterThan(40); }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
});

for (const theme of ["dark", "light"]) test(`passes axe with the ${theme} theme on`, async ({ page }) => {
  await page.goto("/origin?seed=3");
  await page.evaluate(t => { document.documentElement.dataset.theme = t; }, theme);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(v => `${v.id}: ${v.nodes.map(n => n.html.slice(0, 120)).join(" | ")}`)).toEqual([]);
});
