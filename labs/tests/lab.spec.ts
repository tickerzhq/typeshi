import {test,expect} from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("use the experiment at desktop and phone sizes",async({page})=>{
  const errors:string[]=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/");
  for(const width of [320,390,768,901,1100,1440]){
    await page.setViewportSize({width,height:860});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
  }
  for(const name of ["Memory","typeshi","Signals"]){
    const tab=page.getByRole("tab",{name});
    await tab.click();await expect(tab).toHaveAttribute("aria-selected","true");
  }
  await page.getByLabel("Minimise results").click();await page.getByLabel("Restore results").click();
  await page.getByLabel("Play animation").click();await page.getByLabel("Pause animation").click();
  await page.getByLabel(/Members who switch/).press("Home");
  await expect(page.locator("#research .takeaway")).toContainText("still helps");
  await page.goto("/?mix=50&g=1000#research");
  await expect(page.locator(".row strong")).toHaveText(["49","33","92"]);
  await page.locator("summary").click();
  expect(errors).toEqual([]);
  const axe=await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21aa"]).analyze();
  expect(axe.violations.map(v=>[v.id,v.nodes.map(n=>n.target).slice(0,4)])).toEqual([]);
});
test("API contract",async({request})=>{
  expect((await (await request.get("/api/score?seed=2&map=1302")).json()).route.hits).toBe(35814);
  expect((await request.get("/api/score?seed=2&map=1234")).status()).toBe(400);
  expect((await (await request.get("/api/experiments?seed=2")).json()).rule.passed).toBe(4);
  expect((await (await request.get("/api/challenge")).json()).examples.length).toBe(3);
});
test("navigation and the Tickerz grid",async({page})=>{
  await page.goto("/");
  for(const width of [320,390,768,920,1024,1100,1440,1920]){
    await page.setViewportSize({width,height:900});
    await expect(page.locator(".tk-hero-row")).toHaveCSS("display","grid");
    const term=await page.locator(".tk-tm").boundingBox();
    const field=await page.locator(".tk-hero-field").boundingBox();
    expect(term!.y+term!.height).toBeLessThanOrEqual(field!.y);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
  }
  await page.getByRole("button",{name:"Search Labs"}).click();
  await page.getByLabel("Search topics").fill("memory");
  await page.getByRole("link",{name:/Memory and/}).click();
  await expect(page).toHaveURL(/#research$/);
  await page.keyboard.press("/");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
});
test("results ledger and its Markdown twin",async({page,request})=>{
  await page.goto("/");
  const rows=page.locator(".lab-ledger>li");
  await expect(rows).toHaveCount(6);
  for(const width of [390,1440]){
    await page.setViewportSize({width,height:900});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
  }
  await expect(rows.first().locator("strong")).toHaveText("3.05");
  const md=await request.get("/results.md");
  expect(md.headers()["content-type"]).toContain("text/markdown");
  const text=await md.text();
  for(const value of await rows.locator("strong").allTextContents())expect(text).toContain("Result: "+value+" ");
});
