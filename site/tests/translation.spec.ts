import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("first contact can be translated, exported, reversed and replayed", async ({page, request}) => {
  const response=await request.get("/api/contact/results");
  expect(response.headers()["access-control-allow-origin"]).toBe("*");
  const report=await response.json();
  await page.goto("/#findings");
  const demo=page.locator("#contact");
  await expect(demo).toContainText("West, then east");
  await expect(demo).toContainText("0.6%");
  await demo.getByRole("button",{name:"Translate signals"}).click();
  await expect(demo.getByText("West, then north")).toHaveCount(2);
  await expect(demo).toContainText("95.1%");
  const [dl]=await Promise.all([page.waitForEvent("download"),demo.getByText("translator.shi").click()]);
  expect(await readFile(await dl.path(),"utf8")).toBe(report.translators["0231"].source);
  await demo.getByRole("button",{name:"Next world"}).click();
  await expect(demo).toContainText("92.0%");
  await demo.getByRole("button",{name:"Undo translation"}).click();
  await expect(demo).toContainText("0.0%");
  const findings=page.locator("#findings");
  await expect(findings).toContainText("87.3%");
  await findings.getByRole("button",{name:"1,000 generations later"}).click();
  await expect(findings.getByRole("row",{name:/Inherited/})).toContainText("32.6%");
  await findings.getByRole("slider").press("Home");
  await expect(findings.getByRole("row",{name:/Inherited/})).toContainText("87.3%");
  await findings.getByRole("button",{name:"First results"}).click();
});

test("each symbol runs the selected world and links to its source",async ({page,request})=>{
  const { words }=await (await request.get("/api/symbols")).json();
  await page.goto("/#symbols");
  const panel=page.locator("#symbols");
  for (const word of words) {
    await panel.getByRole("button",{name:"Program "+word.code}).click();
    await expect(panel.getByText(word.code+".shi")).toBeVisible();
    await expect(panel.getByText("See how it evolved")).toHaveAttribute("href",`/genesis?law=110&goal=150&symbols=2&seed=${word.seed}&era=${word.era}`);
  }
  await panel.getByRole("slider").press("Home");
  await expect(panel).toContainText("Step 0 / 38");
  await panel.getByRole("button",{name:"Play",exact:true}).click();
  await expect(panel.getByRole("slider")).not.toHaveValue("0");
});

test("a visitor can build, compile, share and stress-test their translator", async ({ page }) => {
  const panel = page.locator("#contact");
  const button = (name: string) => panel.getByRole("button", { name, exact: true });
  await page.goto("/#findings");
  await button("Hint").click();
  await expect(panel.locator("#signal-hint")).toContainText("North");
  await button("Signal 1 sends 1").press("Space");
  await expect(button("Signal 1 sends 1")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(button("Signal 1 sends 1")).toHaveAttribute("aria-pressed", "false");
  await button("Signal 1 sends 1").click();
  await button("Signal 2 sends 2").click();
  await expect(panel).toContainText("32.3%");
  await expect(panel).toContainText("Compiled in your browser");
  await button("Translate signals").click();
  await expect(panel).toContainText("Learned translator 0231");
  await button("Undo translation").click();
  await expect(panel).toContainText("Your translator 0213");
  await button("Signal 2 sends 1").click();
  await button("Signal 3 sends 3").click();
  await expect(panel).toContainText("Your translator 0231");
  await expect(panel).toContainText("You matched the learned translator at 95.1%");
  await expect(panel.getByText("West, then north")).toHaveCount(2);
  await button("Run 1,000 generations").click();
  const slider = panel.getByRole("slider", { name: "Replay generation" });
  await expect(slider).toHaveValue("8");
  await expect(panel).toContainText("0.4%");
  await button("Apart").click();
  await expect(panel).toContainText("96.1%");
  await slider.press("Home");
  await expect(slider).toHaveAttribute("aria-valuetext","0 generations");
  const [file] = await Promise.all([page.waitForEvent("download"), panel.getByText("Download both runs").click()]);
  const data = JSON.parse(await readFile(await file.path(),"utf8"));
  expect(data).toHaveLength(18);
  expect(data.at(-1)).toMatchObject({ seed: 1, generation: 1120, group: "mixed", saved: 159, inherited: "0231" });
  await page.evaluate(() => document.documentElement.style.fontSize = "200%");
  expect(await panel.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  await page.goto("/?world=1&signals=0213#contact");
  await expect(panel).toContainText("Your translator 0213");
  await expect(panel).toContainText("32.3%");
  await button("Reset signals").click();
  await expect(panel).not.toContainText("Your translator");
  await expect(panel).toContainText("0.6%");
});
