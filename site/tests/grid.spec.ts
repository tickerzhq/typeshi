import { expect, test, type Page } from "@playwright/test";

// The layout math, measured on the rendered page at the grid's widths: every block starts on the frame's gutter or a
// column line, sections are spaced the same, cards in a row are the same size, and every gap is a whole 4px step.
// These are tickerz.com's rules (DESIGN.md, "Structure"), so a stray margin or an off-grid block fails here, not in a
// screenshot review.

const WIDTHS = [390, 768, 1024, 1440];
const STEP = 4;
const onStep = (n: number) => Math.abs(n / STEP - Math.round(n / STEP)) < 0.05;

/** The frame's gutter and the left edge of every column, as globals.css computes them. */
async function lines(page: Page) {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const frame = Math.min(vw, 1440);
    const gutter = vw >= 1100 ? 48 : vw >= 600 ? 32 : 16;
    const cols = vw >= 1100 ? 12 : vw >= 600 ? 8 : 4;
    const left = (vw - frame) / 2 + gutter;
    const col = (frame - 2 * gutter - (cols - 1) * 16) / cols;
    return { left, right: left + frame - 2 * gutter, starts: Array.from({ length: cols }, (_, i) => left + i * (col + 16)) };
  });
}

for (const width of WIDTHS) {
  test(`the home sits on the grid at ${width}px`, async ({ browser }, info) => {
    test.skip(info.project.name !== "desktop", "sets its own viewport");
    const ctx = await browser.newContext({ viewport: { width, height: 900 } });
    const page = await ctx.newPage();
    await page.goto("/");
    const grid = await lines(page);

    // 1. The hero's claim, every section's hairline and the footer start on the gutter; nothing passes the right edge.
    const edges = await page.evaluate(() =>
      [
        document.querySelector("#hero-h"),
        ...document.querySelectorAll("[data-sec] > div:first-child, footer > nav"),
      ]
        .filter(Boolean)
        .map((el) => {
          const r = (el as Element).getBoundingClientRect();
          return { what: (el as Element).textContent!.trim().slice(0, 24), left: r.left, right: r.right };
        }),
    );
    for (const e of edges) {
      expect(Math.abs(e.left - grid.left), `${e.what} starts on the gutter`).toBeLessThan(1);
      expect(e.right, `${e.what} stays inside the frame`).toBeLessThanOrEqual(grid.right + 1);
    }

    // 2. Split each row halfway across the same grid. On phones the working editor comes first.
    const demo = (await page.locator("#contact").boundingBox())!;
    const editor = (await page.locator("#views").boundingBox())!;
    const intro = (await page.locator("#hero-h").boundingBox())!;
    const recount = (await page.locator("#recount-h").boundingBox())!;
    const vision = (await page.locator("#vision").boundingBox())!;
    expect(recount.y, "the working example precedes the roadmap").toBeLessThan(vision.y);
    if (width >= 900) {
      const middle = grid.starts[grid.starts.length / 2];
      const card = await page.getByRole("tablist", { name: "what the compiler does" }).evaluate((el) => el.parentElement!.getBoundingClientRect().left);
      expect(Math.abs(card - middle), "the chart starts on the second half of the grid").toBeLessThan(1);
      expect(Math.abs(editor.x - middle), "the editor aligns with the chart").toBeLessThan(1);
      expect(Math.abs(editor.x + editor.width - grid.right)).toBeLessThan(1);
      expect(Math.abs(demo.x - middle), "the experiment aligns with the chart").toBeLessThan(1);
      expect(demo.y).toBeLessThan(intro.y + intro.height);
      expect(editor.y).toBeGreaterThan(demo.y + demo.height);
    } else {
      const install = (await page.getByRole("button", { name: "copy install command" }).boundingBox())!;
      expect(demo.y).toBeGreaterThan(intro.y + intro.height);
      expect(editor.y).toBeGreaterThan(demo.y + demo.height);
      expect(editor.y + editor.height).toBeLessThan(install.y);
      expect(Math.abs(editor.x - grid.left)).toBeLessThan(1);
    }

    // 3. Every section is spaced the same: the space from the end of one section to the next hairline is one value.
    const gaps = await page.evaluate(() => {
      const secs = [document.querySelector("section[aria-labelledby=hero-h]")!, ...document.querySelectorAll("[data-sec]")];
      return secs.slice(1).map((s, i) => {
        const line = s.querySelector(":scope > div")!.getBoundingClientRect().top;
        return Math.round(line - secs[i].getBoundingClientRect().bottom);
      });
    });
    expect(new Set(gaps.slice(1)).size, `sections are spaced alike: ${gaps}`).toBe(1);
    for (const g of gaps) expect(onStep(g), `section gap ${g} is a 4px step`).toBe(true);

    // 4. The archive keeps the old homepage blocks. The exploit cards: one size per row, the same gap
    // between every pair, and that gap a 4px step.
    await page.goto("/history");
    await page.locator("#exploits summary").click();
    await expect(page.locator("#exploits li > a").first()).toBeVisible();
    const cards = await page.evaluate(() =>
      [...document.querySelectorAll("#exploits li > a")].map((a) => {
        const r = a.getBoundingClientRect();
        return { top: Math.round(r.top), left: r.left, width: r.width, height: r.height };
      }),
    );
    const rows = new Map<number, typeof cards>();
    for (const c of cards) rows.set(c.top, [...(rows.get(c.top) ?? []), c]);
    for (const row of rows.values()) {
      expect(new Set(row.map((c) => Math.round(c.width))).size, "cards in a row are one width").toBe(1);
      expect(new Set(row.map((c) => Math.round(c.height))).size, "cards in a row are one height").toBe(1);
      for (let i = 1; i < row.length; i++) {
        const gap = row[i].left - (row[i - 1].left + row[i - 1].width);
        expect(onStep(gap), `card gap ${gap} is a 4px step`).toBe(true);
      }
    }

    // 5. Rows in the checks and the tour: one height for a one-line row, never under 44px.
    await page.locator("#checks summary").click();
    await page.locator("#tour summary").click();
    const heights = await page.evaluate(() => [...document.querySelectorAll("#checks li > a, #tour li > a")].map((a) => a.getBoundingClientRect().height));
    for (const h of heights) expect(h, "a row is a full touch target").toBeGreaterThanOrEqual(44);

    await ctx.close();
  });
}

test("navigation fits and the first exchange stays in place as the proof opens", async ({ page }, info) => {
  test.setTimeout(60_000);
  test.skip(info.project.name !== "desktop", "sets its own viewport");
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  const hero = page.locator("section[aria-labelledby=hero-h]");
  const button = page.getByRole("button", { name: "Translate signals" });
  const undo = page.getByRole("button", { name: "Undo translation" });
  const mark = page.locator("header").getByText("typeshi", { exact: true });
  const nav = page.getByRole("navigation", { name: "primary", includeHidden: true });
  const top = (selector: string) => page.locator(selector).evaluate(el => el.getBoundingClientRect().top + window.scrollY);
  await page.getByRole("button", { name: "Previous world" }).click();
  await expect(page.locator("#contact")).toContainText("128 / 128");

  for (const width of [320, 360, 390, 599, 600, 899, 900, 901, 1024, 1099, 1100, 1440, 1920]) {
    await page.setViewportSize({ width, height: 1000 });
    const grid = await lines(page);
    expect(await mark.evaluate(e => e.scrollWidth <= e.clientWidth), `wordmark fits at ${width}`).toBe(true);
    expect(await nav.isVisible()).toBe(width >= 1100);
    if (width >= 1100) {
      const box = (await nav.boundingBox())!;
      expect(Math.abs(box.x + box.width / 2 - width / 2)).toBeLessThan(1);
    }
    const headline = (await hero.locator("h1").boundingBox())!;
    expect(Math.abs(headline.x - grid.left)).toBeLessThan(1);
    const start = (await hero.getByRole("link", { name: "Evolve a program" }).boundingBox())!;
    const live = (await hero.getByRole("link", { name: "Watch live" }).boundingBox())!;
    expect(start.y, `actions align at ${width}`).toBe(live.y);
    const first = (await hero.getByRole("link", { name: "First contact" }).boundingBox())!;
    const next = (await hero.getByRole("button", { name: "Next world" }).boundingBox())!;
    expect(first.y, `world selector fits at ${width}`).toBe(next.y);
    const titleY = await top("#hero-h");
    const buttonY = await top("#contact button[aria-label='Translate signals']");
    const labelY = await top("#contact a[href='#findings']");
    expect(labelY - buttonY, `score and action share a row at ${width}`).toBeGreaterThanOrEqual(0);
    expect(labelY - buttonY).toBeLessThan(44);
    await button.click();
    await expect(undo).toBeVisible();
    expect(Math.abs(await top("#hero-h") - titleY), `headline stays put at ${width}`).toBeLessThan(1);
    expect(Math.abs(await top("#contact button[aria-label='Undo translation']") - buttonY), `control stays put at ${width}`).toBeLessThan(1);
    await undo.click();
  }
});

test("the open menu reflows with large type and returns focus", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "sets its own viewport");
  await page.goto("/");
  const menu = page.getByRole("button", { name: "Open the menu" });
  const dialog = page.getByRole("dialog", { name: "Menu" });
  for (const [width, scale] of [[320, 100], [320, 200], [390, 200], [901, 100]]) {
    await page.setViewportSize({ width, height: 640 });
    await page.evaluate(s => { document.documentElement.style.fontSize = s + "%"; }, scale);
    await menu.click();
    await expect(dialog).toBeVisible();
    const clipped = await dialog.locator("a, button").evaluateAll(controls =>
      controls.filter(el => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)
        .map(el => el.textContent?.trim()));
    expect(clipped, `menu at ${width}px and ${scale}%`).toEqual([]);
    await dialog.getByRole("link", { name: "Take the tour" }).scrollIntoViewIfNeeded();
    await expect(dialog.getByRole("link", { name: "Take the tour" })).toBeInViewport();
    await page.keyboard.press("Escape");
    await expect(menu).toBeFocused();
  }
});
