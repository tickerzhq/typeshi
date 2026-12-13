import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("first contact can be translated, exported, reversed and replayed", async ({page, request}) => {
  const response=await request.get("/api/contact/results");
  expect(response.headers()["access-control-allow-origin"]).toBe("*");
  const report=await response.json();
  await page.goto("/");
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
