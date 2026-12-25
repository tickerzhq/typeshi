import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.use({ contextOptions: { reducedMotion: "reduce" } });

test("the partner reads what a visitor types, a stranger does not, and a new language changes the marks", async ({ page }) => {
  await page.goto("/origin?seed=3");
  await expect(page.locator("canvas[data-ready]")).toBeAttached({ timeout: 20000 });
  await page.getByRole("textbox").fill("Good Morning");
  await expect(page.locator("[data-hears=partner]")).toHaveText("good morning");
  await expect(page.locator("[data-hears=stranger]")).not.toHaveText("good morning");
  const marks = () => page.locator("[data-said] [data-bits]").evaluateAll(es => es.map(e => (e as HTMLElement).dataset.bits).join());
  const before = await marks();
  expect(before.split(",")).toHaveLength(11);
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

test("no mark touches a word, at any window size", async ({ page }) => {
  await page.goto("/origin?seed=3");
  for (const [width, height] of [[320, 640], [390, 844], [720, 450], [820, 1180], [1024, 640], [1440, 900], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    const hits = await page.evaluate(() => {
      const box = (e: Element) => e.getBoundingClientRect(), marks = [...document.querySelectorAll("[data-clay] [data-bits]")].map(box);
      const words = [...document.querySelectorAll("[data-clay] :is(h1,h2,p,input,output,button,a)")];
      return words.filter(w => { const a = box(w); return a.width && marks.some(b => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1); }).map(w => w.textContent);
    });
    expect(hits, `${width}x${height}`).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
});

test("the clay stops where the page's own end begins", async ({ page }) => {
  await page.goto("/origin?seed=3");
  await expect(page.locator("canvas[data-ready]")).toBeAttached({ timeout: 20000 });
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  const [clay, foot] = await Promise.all([page.locator("[data-clay] canvas").boundingBox(), page.locator("footer").last().boundingBox()]);
  expect(clay!.y + clay!.height).toBeLessThanOrEqual(foot!.y + 1);
});

test("without WebGL the same marks are drawn flat", async ({ page }) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return kind.startsWith("webgl") ? null : (get as (...a: unknown[]) => unknown).call(this, kind, ...rest);
    } as typeof get;
  });
  await page.goto("/origin?seed=3");
  await expect(page.locator("[data-said] svg").first()).toBeVisible();
});

for (const theme of ["dark", "light"]) test(`passes axe with the ${theme} theme on`, async ({ page }) => {
  await page.goto("/origin?seed=3");
  await page.evaluate(t => { document.documentElement.dataset.theme = t; }, theme);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(v => `${v.id}: ${v.nodes.map(n => n.html.slice(0, 120)).join(" | ")}`)).toEqual([]);
});
