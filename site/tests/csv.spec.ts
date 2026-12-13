import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

const file = (text: string) => ({ name: "appointments.csv", mimeType: "text/csv", buffer: Buffer.from(text) });

test("a local date column becomes a rule, count and proof without disclosing other fields", async ({ page }, info) => {
  if (info.project.name === "phone") await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/play/lean");
  await page.getByRole("button", { name: "Try your own CSV" }).click();
  const sent: string[] = [];
  page.on("request", (r) => sent.push(r.url(), r.postData() ?? ""));
  const picker = page.getByLabel("Local CSV file");
  await picker.setInputFiles(file('\uFEFFName,Booked,Arrived\r\n"Private, patient",2026-10-01,2026-10-31T23:00:00-04:00\r\nOther,2026-10-02,2026-10-31\r\nLast,2026-10-03,2026-11-01\r\n'));
  const column = page.getByRole("combobox", { name: "Date column" });
  await column.selectOption({ label: "Arrived" });
  await expect(page.getByText("3 rows.", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await page.getByRole("button", { name: "Count and generate proof" }).click();
  await expect(page.getByRole("cell")).toHaveText(["2026-10-31", "2", "2026-11-01", "1"]);
  const src = await page.getByRole("textbox", { name: /TypeShi rule/ }).inputValue();
  expect(src).toContain("grade display;");
  expect(src).toContain("rights blocked");
  const csv = "day\n2026-10-31\n2026-10-31\n2026-11-01\n";
  await expect(page.getByRole("textbox", { name: /Source rows/ })).toHaveValue(csv);
  for (const [name, expected] of [["Download .shi", src], ["Download .csv", csv], ["Download receipt (.json)", ""]]) {
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name }).click()]);
    const body = await readFile(await download.path(), "utf8");
    expect(body).not.toMatch(/appointments|patient|Booked|Arrived/);
    if (expected) expect(body).toBe(expected);
    else expect(JSON.parse(body)).toMatchObject({
      ticker: "LOCAL",
      window: { start_inclusive: "2026-10-31", end_exclusive: "2026-11-02" },
      sha256: { csv_bytes: createHash("sha256").update(csv).digest("hex") },
      lean: { checked: false, proof: expect.stringContaining("theorem readingsAgree") },
    });
  }
  expect(sent.join(" ")).not.toMatch(/appointments\.csv|patient|Booked|Arrived|2026-10-31/);
  await page.getByRole("button", { name: "Reset example" }).click();
  await expect(page.getByRole("textbox", { name: /TypeShi rule/ })).toHaveValue(/no_cap PERM/);
  await expect(page.getByRole("table")).toHaveCount(0);
});

test("the picker rejects ambiguous inputs and never silently drops rows", async ({ page }) => {
  await page.goto("/play/lean");
  await page.getByRole("button", { name: "Try your own CSV" }).click();
  const picker = page.getByLabel("Local CSV file");
  const error = page.getByRole("region", { name: "Daily row-count replay" }).getByRole("alert");
  await picker.setInputFiles(file("Date\n2026-02-29\n"));
  await expect(error).toContainText("Row 2");
  await picker.setInputFiles(file("Date\n" + "2026-10-31\n".repeat(513)));
  await expect(error).toContainText("512");
  await picker.setInputFiles(file('Date,Name\n2026-10-31,"unterminated\n'));
  await expect(error).toContainText("quotes");
  await picker.setInputFiles(file("Date,Date\n2026-10-31,2026-11-01"));
  await expect(error).toContainText("unique");
  await expect(page.getByRole("button", { name: "Count and generate proof" })).toHaveCount(0);
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("textbox", { name: /TypeShi rule/ })).toHaveValue(/no_cap PERM/);
});
