import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { publicPages } from "@/lib/publicPages";

// What /built and its share card say about the site, read from the files at build time, so the page never
// names a version, a size or a count the site doesn't ship. The compiler's side (crates, edition, MSRV) comes
// from Cargo.toml and the lockfiles, through scripts/sync.mjs and content.json.

const site = process.cwd();
const pkg = JSON.parse(readFileSync(join(site, "package.json"), "utf8")) as {
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
};
/** The version package.json pins, without a range sign. */
export const npm = (name: string) => (pkg.dependencies[name] ?? pkg.devDependencies[name]).replace(/^[\^~]/, "");

const kb = (bytes: number) => Math.round(bytes / 1024);
const wasm = readFileSync(join(site, "public/tock.wasm"));
export const wasmKB = kb(wasm.length);
export const wasmGzipKB = kb(gzipSync(wasm, { level: 9 }).length);

/** Both variable fonts, cut to Latin. */
export const fontKB = kb(["Geist-Latin.woff2", "GeistMono-Latin.woff2", "Marcellus-Latin.woff2"].reduce((n, f) => n + statSync(join(site, "src/fonts", f)).size, 0));

/** The CSS variables tokens.css defines (each `--name:` in its :root). */
export const tokenCount = new Set(readFileSync(join(site, "src/app/tokens.css"), "utf8").match(/--[a-z0-9-]+(?=:)/g)).size;

/** The public pages, with a URL for each lesson and shared programs left out. */
export const PAGES = publicPages.map(({ path }) => path);

export const builtSource = readFileSync(join(site, "web/built.shi"), "utf8").trim();
