// Capture the editor in both GitHub themes. Requires the built site, Chromium and ffmpeg.
// BASE_URL=http://localhost:3100 node scripts/readme-shot.mjs
import { chromium, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const base = process.env.BASE_URL ?? "http://localhost:3100";
const brand = join(dirname(fileURLToPath(import.meta.url)), "../../brand");
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
try {
  for (const theme of ["dark", "light"]) {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, reducedMotion: "reduce",
    });
    await page.addInitScript((value) => localStorage.setItem("typeshi:theme", value), theme);
    await page.goto(base);
    const editor = page.getByRole("region", { name: "Program views" });
    const hash = editor.locator("[data-tree-id]");
    await expect(hash).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const original = await hash.getAttribute("data-tree-id");
    const frames = [];
    const capture = async () => {
      await page.mouse.move(0, 0);
      frames.push(await editor.screenshot({ animations: "disabled", caret: "hide" }));
    };
    await capture();
    await editor.getByRole("button", { name: "Change syntax" }).click();
    await expect(editor.getByRole("status")).toContainText("code/g84");
    await expect(hash).toHaveAttribute("data-tree-id", original);
    await capture();
    await editor.getByRole("button", { name: "Switch to deposit" }).click();
    await expect(hash).not.toHaveAttribute("data-tree-id", original);
    await expect(editor.getByRole("region", { name: "Translated program" })).toContainText("add vault.balance amount");
    await capture();
    execFileSync("ffmpeg", [
      "-v", "error", "-y", "-framerate", "1/3", "-f", "image2pipe", "-vcodec", "png", "-i", "-",
      "-filter_complex_threads", "1", "-filter_complex",
      "split[a][b];[a]palettegen=reserve_transparent=0[p];[b][p]paletteuse=dither=none",
      "-loop", "0", "-final_delay", "300", join(brand, `program-${theme}.gif`),
    ], { input: Buffer.concat(frames) });
    await page.close();
  }
} finally {
  await browser.close();
}
