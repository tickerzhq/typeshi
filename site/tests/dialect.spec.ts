import { expect, type Page, test } from "@playwright/test";
import content from "../src/generated/content.json" with { type: "json" };

// The slang/plain switch: the same program in either dialect, the same Rust out of the compiler.
const term = (page: Page) => page.getByRole("log", { name: "compiler output" });
const source = (page: Page) => page.getByRole("textbox", { name: /typeshi source/ });
const dialect = (page: Page) => page.getByRole("radiogroup", { name: "dialect" });
const option = (page: Page, name: "slang" | "plain") => dialect(page).getByRole("radio", { name });
const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1000) < 860;
// /play keeps the whole program as a draft on every change; CodeMirror only renders the lines on screen.
const draft = (page: Page) => page.evaluate(() => localStorage.getItem("typeshi:draft") ?? "");
const vault = content.examples.find((e) => e.id === "vault")!.source;

async function generatedRust(page: Page) {
  if (isPhone(page)) await page.getByRole("tab", { name: "lib.rs" }).click();
  await page.getByRole("button", { name: "copy generated Rust", exact: true }).click();
  await expect(page.getByRole("button", { name: "copied generated Rust", exact: true })).toBeVisible();
  const rust = await page.evaluate(() => navigator.clipboard.readText());
  if (isPhone(page)) await page.getByRole("tab", { name: "lib.shi" }).click();
  return rust;
}

test("plain words show the same program, compile to the same Rust, and switch back to the exact slang", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/play");
  await expect(term(page)).toContainText(/wagmi|ngmi/, { timeout: 15_000 });
  await page.getByLabel("example program").selectOption("vault");
  await expect.poll(() => draft(page)).toBe(vault);
  await expect(option(page, "slang")).toHaveAttribute("aria-checked", "true");
  await expect(option(page, "plain")).toHaveAttribute("aria-checked", "false");
  const slangRust = await generatedRust(page);
  expect(slangRust).toContain("pub mod vault");

  await option(page, "plain").click();
  await expect(option(page, "plain")).toHaveAttribute("aria-checked", "true");
  await expect.poll(() => draft(page)).toContain("instruction fn withdraw");
  const plain = await draft(page);
  expect(plain).toContain("transfer!(vault_tokens => to, amount, vault);");
  expect(plain).toContain("program vault {");
  expect(plain).not.toContain("lock_in fn");
  expect(plain).not.toContain("send_it!");
  await expect(source(page)).toContainText("program vault {");
  // The editor colors a plain keyword the way it colors the slang it stands for.
  await expect(source(page).locator(".cm-shi-slang", { hasText: /^program$/ })).toBeVisible();
  await expect(term(page)).toContainText("wagmi");
  expect(await generatedRust(page)).toBe(slangRust);

  // Arrow keys move and choose, as in a radio group. Back without an edit is the exact slang.
  await option(page, "plain").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(option(page, "slang")).toHaveAttribute("aria-checked", "true");
  await expect(option(page, "slang")).toBeFocused();
  await expect.poll(() => draft(page)).toBe(vault);
  await expect(source(page)).toContainText("stealth_launch vault {");
  await expect(term(page)).toContainText("wagmi");
  expect(await generatedRust(page)).toBe(slangRust);

  // The choice is remembered, and a plain draft still goes back to slang words.
  await option(page, "slang").focus();
  await page.keyboard.press("ArrowRight");
  await expect(option(page, "plain")).toHaveAttribute("aria-checked", "true");
  await expect.poll(() => draft(page)).toBe(plain);
  await page.reload();
  await expect(option(page, "plain")).toHaveAttribute("aria-checked", "true");
  await expect(source(page)).toContainText("program vault {");
  await option(page, "slang").click();
  await expect.poll(() => draft(page)).toContain("lock_in fn withdraw");
  expect(await draft(page)).toContain("send_it!(vault_tokens => to, amount, vault);");
  await expect(term(page)).toContainText("wagmi");
  expect(await generatedRust(page)).toBe(slangRust);
});

test("a program edited in plain words compiles, and switches to slang", async ({ page }) => {
  await page.goto("/play");
  await expect(term(page)).toContainText(/wagmi|ngmi/, { timeout: 15_000 });
  await option(page, "plain").click();
  await expect(option(page, "plain")).toHaveAttribute("aria-checked", "true");
  const program = [
    'declare_id!("7PxhmDuhhe394QJgKyW1P7Ce4dPCfFPN2yKq4KCCj7Vj");',
    "",
    "program hello {",
    "account Counter {",
    "gms: u64,",
    "}",
    "",
    "accounts Bump {",
    "#[account(mut)]",
    "counter: Account<Counter>,",
    "}",
    "",
    "instruction fn bump(ctx) -> Result<()> {",
    "add!(counter.gms, 1);",
    "Ok(())",
    "}",
    "}",
    "",
  ].join("\n");
  await source(page).click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText(program);
  await expect.poll(() => draft(page)).toContain("instruction fn bump");
  await expect(term(page)).toContainText("wagmi");
  await page.getByRole("button", { name: /^build/ }).click();
  await expect(term(page)).toContainText("$ typeshi build");
  await expect(term(page)).toContainText("program hello");
  await expect(term(page)).toContainText("wagmi");

  await option(page, "slang").click();
  await expect.poll(() => draft(page)).toContain("lock_in fn bump");
  const slang = await draft(page);
  expect(slang).toContain("stealth_launch hello {");
  expect(slang).toContain("number_go_up!(counter.gms, 1);");
  expect(slang).toContain("cap_table Bump {");
  // `account` inside an attribute is Anchor's, not the plain dialect's: it stays.
  expect(slang).toContain("#[account(mut)]");
  await expect(term(page)).toContainText("wagmi");
});

test("a tour lesson reads in plain words too", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("typeshi:dialect", "plain"));
  const lesson = content.tour[1];
  await page.goto(`/tour/${lesson.slug}`);
  await expect(option(page, "plain")).toHaveAttribute("aria-checked", "true");
  await expect(source(page)).toContainText("program hello {");
  await expect(source(page)).toContainText("account Counter {");
  await expect(source(page)).toContainText("declare_id!(");
  await option(page, "slang").click();
  await expect(source(page)).toContainText("stealth_launch hello {");
  await expect(source(page)).toContainText("frame Counter {");
  expect(await page.evaluate(() => localStorage.getItem("typeshi:dialect"))).toBeNull();
});
