import { expect, test } from "@playwright/test";
import content from "../src/generated/content.json" with { type: "json" };

test("English, code and JSON edits survive switching views in both directions", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  const views = page.getByRole("region", { name: "Program views" });
  const input = views.getByRole("textbox");
  const preview = views.getByRole("region", { name: "Translated program" });
  const tab = (name: string) => views.getByRole("tab", { name });
  const hash = views.locator("[data-tree-id]");
  await expect(hash).toHaveAttribute("data-tree-id", /^[a-f0-9]{64}$/);
  const initialHash = (await hash.getAttribute("data-tree-id"))!;
  await tab("Code").click();
  await tab("JSON").click();
  await tab("English").click();
  await expect(hash).toHaveAttribute("data-tree-id", initialHash);
  await expect(input).toHaveValue(content.views.english.trimEnd());
  await expect(preview).toHaveText(content.views.code.trimEnd());
  await views.getByRole("button", { name: "Switch to deposit" }).click();
  await expect(input).toHaveValue(/Then add amount to vault.balance/);
  await expect(preview).toContainText("number_go_up vault.balance amount");
  await expect(hash).not.toHaveAttribute("data-tree-id", initialHash);
  await input.fill((await input.inputValue()).replaceAll("amount", "fee"));
  await expect(preview).toContainText("number_go_up vault.balance fee");
  await tab("English").press("ArrowRight");
  await expect(tab("Code")).toHaveAttribute("aria-selected", "true");
  await expect(input).toHaveValue(/lock_in fn deposit\(fee:u64\)/);
  await input.fill((await input.inputValue()).replaceAll("balance", "total"));
  await expect(preview).toContainText("Then add fee to vault.total.");
  await tab("JSON").click();
  const tree = JSON.parse(await input.inputValue());
  expect(tree.fns[0].steps[0]).toEqual({ op: "add", target: "vault.total", arg: "fee" });
  tree.fns[0].signer = "owner";
  await input.fill(JSON.stringify(tree));
  await expect(preview).toContainText("ser owner");
  await tab("JSON").press("Home");
  await expect(input).toHaveValue(/Function deposit, signed by owner, takes fee as u64/);
  await views.getByRole("button", { name: "Switch to withdrawal" }).click();
  await expect(preview).toContainText("number_go_down vault.total fee");
  await views.getByRole("button", { name: "copy English program" }).click();
  await expect(views.getByText("copied")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toEqual(await input.inputValue());
  await views.getByRole("button", { name: "Reset program" }).click();
  await expect(input).toHaveValue(content.views.english.trimEnd());
  await expect(hash).toHaveAttribute("data-tree-id", initialHash);
});

test("recorded syntax mutations preserve an edited tree and remain editable", async ({ page }) => {
  await page.goto("/");
  const views = page.getByRole("region", { name: "Program views" });
  const input = views.getByRole("textbox");
  const hash = views.locator("[data-tree-id]");
  const change = views.getByRole("button", { name: "Change syntax" });
  const preview = views.getByRole("region", { name: "Translated program" });
  await expect(hash).toBeVisible();
  const initial = (await hash.getAttribute("data-tree-id"))!;
  await change.click();
  await expect(preview).toContainText("sub vault.balance amount");
  await expect(views.getByRole("status")).toContainText("code/g84");
  await expect(hash).toHaveAttribute("data-tree-id", initial);
  await views.getByRole("tab", { name: "Code", exact: true }).click();
  await input.fill((await input.inputValue()).replaceAll("amount", "fee"));
  await expect(preview).toContainText("Then subtract fee from vault.balance.");
  await expect(hash).not.toHaveAttribute("data-tree-id", initial);
  const edited = (await hash.getAttribute("data-tree-id"))!;
  for (const code of ["vault.balance -= fee", "withdraw(u64 fee)", "play withdraw(u64 fee)", "number_go_down vault.balance fee"]) {
    await change.click();
    expect(await input.inputValue()).toContain(code);
    await expect(hash).toHaveAttribute("data-tree-id", edited);
  }
  await views.getByRole("tab", { name: "JSON" }).click();
  await change.click();
  await expect(preview).toContainText("sub vault.balance fee");
  await views.getByRole("link", { name: "How the experiment works" }).click();
  await expect(page.locator("#evolution")).toBeInViewport();
});

test("bad edits keep the draft and last valid program at phone width", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/");
  const views = page.getByRole("region", { name: "Program views" });
  const input = views.getByRole("textbox");
  const json = views.getByRole("tab", { name: "JSON" });
  await expect(views.locator("[data-tree-id]")).toBeVisible();
  await views.getByRole("button", { name: "Switch to deposit" }).click();
  await expect(input).toHaveValue(/Function deposit/);
  await input.fill("please just add this");
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(input).toHaveValue("please just add this");
  await expect(json).toBeDisabled();
  await expect(views.getByRole("button", { name: "Change syntax" })).toBeDisabled();
  await expect(views.getByRole("region", { name: "Translated program" })).toContainText("number_go_up");
  await views.getByRole("button", { name: "Undo edit" }).click();
  await expect(input).toHaveValue(/Function deposit/);
  await json.click();
  const value = await input.inputValue();
  for (const bad of ["{", "{}", value.replace('"add"', '"bogus"'), JSON.stringify({ extra: 1, ...JSON.parse(value) })]) {
    await input.fill(bad);
    await expect(input).toHaveAttribute("aria-invalid", "true");
    await expect(input).toHaveValue(bad);
  }
  await views.getByRole("button", { name: "Undo edit" }).click();
  await expect(input).toHaveValue(value);
  await expect(input).toHaveCSS("font-size", "16px");
  expect(await views.locator("button").evaluateAll((buttons) => buttons.every((b) => b.getBoundingClientRect().height >= 44))).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
