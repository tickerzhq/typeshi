import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import content from "../src/generated/content.json" with { type: "json" };

const term = (page: Page) => page.getByRole("log", { name: "compiler output" });
const source = (page: Page) => page.getByRole("textbox", { name: /typeshi source/ });
const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1000) < 860;

async function showRust(page: Page) {
  if (isPhone(page)) await page.getByRole("tab", { name: "lib.rs" }).click();
}

test("the real compiler loads and compiles the starter program", async ({ page }) => {
  await page.goto("/history");
  await expect(term(page)).toContainText("wagmi", { timeout: 15_000 });
  await showRust(page);
  // CodeMirror only renders the lines on screen, so check what's at the top.
  const rust = page.getByRole("textbox", { name: /generated Anchor Rust/ });
  await expect(rust).toContainText('declare_id!("7PxhmDuhhe394QJgKyW1P7Ce4dPCfFPN2yKq4KCCj7Vj")');
  await expect(rust).toContainText("pub struct Counter");
  await expect(page.getByText("compiles", { exact: true })).toBeVisible();
});

test("copies Rust for the current program", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/play");
  await expect(term(page)).toContainText("wagmi", { timeout: 15_000 });
  await showRust(page);
  const copy = page.getByRole("button", { name: "copy generated Rust", exact: true });
  await copy.click();
  await expect(page.getByRole("button", { name: "copied generated Rust", exact: true })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("pub mod gm_counter");

  await page.getByLabel("example program").selectOption("print_feed");
  await expect(page.getByRole("textbox", { name: /generated Anchor Rust/ })).toContainText("pub struct Feed");
  await copy.click();
  await expect(page.getByRole("button", { name: "copied generated Rust", exact: true })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("pub mod print_feed");

  await page.reload();
  await expect(term(page)).toContainText("wagmi");
  await showRust(page);
  await copy.click();
  await expect(page.getByRole("button", { name: "copied generated Rust", exact: true })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("pub mod print_feed");
});

test("a banned move refuses to compile, with the joke and the line", async ({ page }) => {
  await page.goto("/history");
  await expect(term(page)).toContainText("wagmi", { timeout: 15_000 });
  const editor = source(page);
  await editor.click();
  await page.keyboard.press("ControlOrMeta+End");
  // Put a rug inside gm, before its last two lines.
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("End");
  await page.keyboard.type("\nrug!(counter);");
  await expect(term(page)).toContainText("not on our watch, anon");
  await expect(term(page)).toContainText("ngmi");
  await expect(page.locator(".cm-lintRange-error").first()).toBeVisible();
});

test("build escalates on repeat failures", async ({ page }) => {
  await page.goto("/history");
  await expect(term(page)).toContainText("wagmi", { timeout: 15_000 });
  await page.getByLabel("example program").selectOption("rug");
  const build = page.getByRole("button", { name: /^build/ });
  await build.click();
  await expect(term(page)).toContainText("$ typeshi build");
  await expect(term(page)).toContainText("skill issue.");
  await build.click();
  await expect(term(page)).toContainText("have you tried turning your strategy off.");
});

test("every example compiles exactly as the CLI says it does", async ({ page }) => {
  await page.goto("/play");
  await expect(term(page)).toContainText(/wagmi|ngmi/, { timeout: 15_000 });
  for (const [id, verdict] of [
    ["degen_desk", "wagmi"],
    ["print_feed", "wagmi"],
    ["friday", "absolutely not."],
    ["no_disclaimer", "ngmi"],
    ["warnings", "you trusted the dev. classic."],
  ] as const) {
    await page.getByLabel("example program").selectOption(id);
    await expect(term(page)).toContainText(verdict);
  }
});

test("a share link carries the program", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/play");
  await expect(term(page)).toContainText(/wagmi|ngmi/, { timeout: 15_000 });
  await page.getByLabel("example program").selectOption("friday");
  await page.getByRole("button", { name: "share" }).click();
  await expect(page.getByText("link copied")).toBeVisible();
  const url = await page.evaluate(() => navigator.clipboard.readText());
  expect(url).toMatch(/\/p\/[A-Za-z0-9_-]+$/);

  const fresh = await context.newPage();
  await fresh.goto(url);
  await expect(term(fresh)).toContainText("absolutely not.", { timeout: 15_000 });
});

test("the page has no accessibility violations", async ({ page }) => {
  await page.goto("/history");
  await expect(term(page)).toContainText("wagmi", { timeout: 15_000 });
  const results = await new AxeBuilder({ page }).disableRules(["scrollable-region-focusable"]).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.length} (${v.help})`)).toEqual([]);
});

test("no horizontal scroll and no console errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  for (const path of ["/history", "/play"]) {
    await page.goto(path);
    await expect(term(page)).toContainText(/wagmi|ngmi/, { timeout: 15_000 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `${path} scrolls sideways`).toBeLessThanOrEqual(0);
  }
  expect(errors).toEqual([]);
});

test("the terminal is actually visible, not squeezed to nothing", async ({ page }) => {
  for (const path of ["/history", "/play"]) {
    await page.goto(path);
    await expect(term(page)).toContainText(/wagmi|ngmi/, { timeout: 15_000 });
    await term(page).scrollIntoViewIfNeeded();
    const box = await term(page).boundingBox();
    expect(box?.height ?? 0, `${path} terminal height`).toBeGreaterThan(80);
  }
});

test("a broken example never shows another program's Rust", async ({ page }) => {
  await page.goto("/play");
  await expect(term(page)).toContainText("wagmi", { timeout: 15_000 });
  await page.getByLabel("example program").selectOption("rug");
  await expect(term(page)).toContainText("ngmi");
  await showRust(page);
  const rust = page.getByRole("textbox", { name: /generated Anchor Rust/ });
  await expect(rust).toContainText("lib.shi doesn't compile");
  await expect(rust).not.toContainText("gm_counter");
});

test("every banned move's try-it link opens a program the compiler refuses", async ({ page }) => {
  await page.goto("/opinions");
  const links = page.locator('a[href^="/play#code="]');
  const hrefs = await links.evaluateAll((as) => as.map((a) => a.getAttribute("href")!));
  expect(hrefs.length).toBe(7);
  for (const href of hrefs) {
    await page.goto(href);
    await expect(term(page)).toContainText("is a banned move", { timeout: 15_000 });
    await expect(term(page)).toContainText("ngmi");
  }
});

test("the home checks an edited index rule and shows the compiler’s real outputs", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("What if AI could redesign its own programming language?");
  const hero = page.locator("section[aria-labelledby=hero-h]");
  await expect(hero).toContainText("typeshi turns what one agent learns into a program");
  await expect(page.locator("#language").getByRole("link", { name: "Run the experiment" })).toHaveAttribute("href", "/lab");
  await expect(page.locator("#language").getByRole("link", { name: "Syntax pilot results" })).toHaveAttribute("href", "/scoreboard#evolution");
  const tabs = page.getByRole("tablist", { name: "what the compiler does" });
  const panel = (name: string) => tabs.locator("..").getByRole("tabpanel", { name });
  await tabs.getByRole("tab", { name: "Rules" }).click();
  const rule = panel("Rules");
  await expect(rule.getByRole("link", { name: /final Nov 28/ })).toHaveAttribute("href", content.layoffsReport.url);
  await expect(rule).toContainText("181,457 claims");
  const day = rule.getByRole("combobox", { name: "The week ends" });
  const result = rule.getByRole("status");
  const hash = content.rule.hash.slice(0, 12);
  await expect(day).toHaveValue("Saturday");
  await expect(result).toContainText(hash);
  for (const file of new Set(content.rule.copies.map((copy) => copy.file))) {
    await expect(result.locator(`a[href$="/${file}"]`)).toBeVisible();
  }
  await day.selectOption("Friday");
  await expect(result).toContainText(content.rule.drift.message);
  await expect(result).not.toContainText(hash);
  await day.selectOption("Wednesday");
  await expect(result).toContainText(/SHI009.*Wednesday.*Saturday/);
  await day.selectOption("Saturday");
  await expect(result).toContainText(hash);

  await tabs.getByRole("tab", { name: "Proofs" }).click();
  const proof = panel("Proofs");
  await expect(proof).toContainText("$PERM");
  await expect(proof.getByRole("cell")).toHaveText(["2026-12-05", "9", "2026-12-07", "23"]);
  await expect(proof.getByRole("link")).toHaveAttribute("href", "/play/lean");

  await page.keyboard.press("ArrowRight");
  await expect(tabs.getByRole("tab", { name: "Solana" })).toHaveAttribute("aria-selected", "true");
  for (const [shi, rs] of content.phrasebook) {
    await expect(panel("Solana")).toContainText(shi);
    await expect(panel("Solana")).toContainText(rs);
  }
  await page.keyboard.press("ArrowRight");
  await expect(panel("Agents")).toContainText(content.allowance.cap);
  await expect(panel("Agents")).toContainText(content.allowance.error);
  await page.getByRole("link", { name: "Try a proof" }).click();
  await expect(page.getByRole("heading", { name: "Lean replay" })).toBeVisible();
});

test("the exploit and opinion pages show the compiler’s own output", async ({ page }) => {
  const top = content.exploits[0];
  await page.goto("/exploits");
  await expect(page.locator(`#${top.id} pre`)).toContainText(top.rendered.split("\n")[0]);
  await page.goto("/opinions");
  const escalation = page.getByRole("region", { name: "fail again and it escalates" });
  for (const line of content.escalation) await expect(escalation).toContainText(line);
  await page.getByRole("link", { name: /try it\s*:\s*rug!/i }).click();
  await expect(term(page)).toContainText("ngmi", { timeout: 15_000 });
  const build = page.getByRole("button", { name: /^build/ });
  await build.click();
  await expect(term(page)).toContainText(content.escalation[0]);
  await build.click();
  await expect(term(page)).toContainText(content.escalation[1]);
});

test("the home stays short: the docs live on their own pages", async ({ page }) => {
  await page.goto("/");
  const tall = await page.evaluate(() => document.documentElement.scrollHeight);
  // 5,879 px at 1440 and 8,412 px on a phone before Nov 22 2026; about 4,200 and 6,000 on tickerz.com's
  // section system (Nov 24), where the docs are cards and rows that lead to their pages
  // Phone 6,400 to 6,480 on Dec 14 2026: the October proof's seal line holds one 44 px control (Check signature);
  // the phone home measured 6,442 px locally and 6,459 px on the Actions runner, whose fonts set taller.
  expect(tall).toBeLessThanOrEqual(isPhone(page) ? 6480 : 5000);
  // every section heading on the home leads to its page, as tickerz.com's do
  await page.getByRole("heading", { level: 2, name: "History" }).getByRole("link").click();
  await expect(page).toHaveURL(/\/history$/);
  // the archive keeps the Solana blocks, each heading leading to its page
  for (const [name, path] of [["Playground", "/play"], ["Exploits", "/exploits"], ["Tour", "/tour"]] as const) {
    await page.goto("/history");
    await page.getByRole("heading", { level: 2, name }).getByRole("link").click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
  }
  await page.goto("/history");
  await page.getByRole("link", { name: "See the keywords" }).click();
  await expect(page).toHaveURL(/\/keywords$/);
  await expect(page.getByRole("row")).toHaveCount(content.keywords.length + 1);
});
