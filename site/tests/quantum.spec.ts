import { expect, type Page, test } from "@playwright/test";

// /quantum: the address goes from the browser to the named explorer and nowhere else, never into the URL or storage,
// and the verdict follows what the chain says. The explorers are answered here, so the test never touches them.

const stats = (funded: number, spent: number) => ({
  chain_stats: { funded_txo_count: funded, funded_txo_sum: funded * 1000, spent_txo_count: spent, spent_txo_sum: spent * 1000 },
  mempool_stats: { funded_txo_count: 0, funded_txo_sum: 0, spent_txo_count: 0, spent_txo_sum: 0 },
});

async function setup(page: Page) {
  const outside: string[] = [];
  await page.route("https://mempool.space/api/address/**", (route) => {
    const spent = route.request().url().endsWith("1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa") ? 0 : 4;
    return route.fulfill({ json: stats(3, spent), headers: { "access-control-allow-origin": "*" } });
  });
  await page.route("https://ethereum-rpc.publicnode.com/**", (route) =>
    route.fulfill({
      json: [
        { jsonrpc: "2.0", id: 1, result: "0x1f" },
        { jsonrpc: "2.0", id: 2, result: "0x" },
      ],
      headers: { "access-control-allow-origin": "*" },
    }),
  );
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (!["localhost", "mempool.space", "ethereum-rpc.publicnode.com"].includes(u.hostname) && u.hostname !== "127.0.0.1") outside.push(u.hostname);
  });
  await page.goto("/quantum");
  return outside;
}

async function check(page: Page, address: string) {
  await page.getByLabel("A Bitcoin or Ethereum address").fill(address);
  await page.getByRole("button", { name: "Check" }).click();
}

test("a spent bc1q address shows its key on chain, with steps and no time", async ({ page }) => {
  await setup(page);
  await check(page, "bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq");
  const verdict = page.getByRole("article");
  await expect(verdict).toContainText("The public key is on chain.");
  await expect(verdict).toContainText("has spent 4 times");
  await expect(verdict).toContainText("not financial advice");
  await expect(verdict.getByRole("listitem")).toHaveCount(3);
  await expect(page).toHaveURL(/\/quantum$/);
});

test("a never-spent legacy address hasn't shown its key, with the limit said; an Ethereum sender has", async ({ page }) => {
  await setup(page);
  await check(page, "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa");
  await expect(page.getByRole("article")).toContainText("This address hasn't shown its key.");
  await expect(page.getByRole("article")).toContainText("can't see that");
  await check(page, "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045");
  await expect(page.getByRole("article")).toContainText("has sent 31 transactions");
});

test("a typo is caught before any lookup, and nothing is stored", async ({ page }) => {
  const outside = await setup(page);
  let looked = false;
  page.on("request", (r) => {
    if (r.url().includes("mempool.space")) looked = true;
  });
  await check(page, "bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdr");
  await expect(page.getByText("its checksum is wrong")).toBeVisible();
  expect(looked).toBe(false);
  const stored = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie, location.href]));
  expect(stored).not.toContain("bc1q");
  expect(outside).toEqual([]);
});
