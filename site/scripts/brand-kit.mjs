#!/usr/bin/env node
// brand-kit 1.0.2: every logo file a brand needs, generated from one master mark and one token file.
//
//   node scripts/brand-kit.mjs            write the kit and the site's icon files
//   node scripts/brand-kit.mjs --check    fail if any file on disk differs from what the sources make
//   --tokens <path>                       when the token file is not brand/brand.tokens.json
//
// Sources (the only files a person edits):
//   brand/mark.svg            the mark alone, no ground. Paints are roles: fill="role:sun", stroke="role:edge".
//                             data-mono="hole" marks a part that becomes a hole in one-colour versions.
//   brand/brand.tokens.json   colours as Design Tokens (DTCG 2025.10), plus the kit rules under
//                             $extensions["com.skirberg.brand-kit"].
//
// Standards it follows (checked Nov 30 2026):
//   Apple HIG, App icons: 1024 px square, unmasked, no system-style effects; default, dark and tinted (mono)
//     appearances; layered art (background + foreground) for Icon Composer.
//   Evil Martians, "How to Favicon in 2026": favicon.ico 32, icon.svg with a dark-mode style,
//     apple-touch-icon 180 (opaque), manifest 192 and 512 plus a 512 maskable icon.
//   W3C web app manifest / web.dev: maskable art inside the central circle of radius 40%.
//   GitHub, Spotify and Vercel brand guidelines: clear space is a fixed share of the mark, not eyeballed.
//
// Rendering is resvg (no browser, no fonts, same bytes every run), pinned in package.json.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { createHash } from "node:crypto";
import { Resvg } from "@resvg/resvg-js";

const VERSION = "1.0.2";
const ROOT = process.cwd();
const CHECK = process.argv.includes("--check");
const S = 1024;

const ti = process.argv.indexOf("--tokens");
const TOKENS = ti > 0 ? process.argv[ti + 1] : "brand/brand.tokens.json";
const tokens = JSON.parse(readFileSync(join(ROOT, TOKENS), "utf8"));
const kit = tokens.$extensions?.["com.skirberg.brand-kit"];
if (!kit) fail(`${TOKENS} has no $extensions["com.skirberg.brand-kit"]`);
const OUT = kit.outDir ?? "public/brand/kit";

function fail(msg) { console.error(`brand-kit: ${msg}`); process.exit(1); }

// ---- tokens ---------------------------------------------------------------------------------
function token(path) {
  let node = tokens;
  for (const k of path.split(".")) { node = node?.[k]; if (!node) fail(`token {${path}} not found`); }
  const v = node.$value;
  if (typeof v === "string" && v.startsWith("{")) return token(v.slice(1, -1));
  if (v && typeof v === "object" && v.hex) return v.hex;
  if (typeof v === "string") return v;
  fail(`token {${path}} has no hex value`);
}
const paint = (v) => (typeof v === "string" && v.startsWith("{") ? token(v.slice(1, -1)) : v);

// ---- the mark ---------------------------------------------------------------------------------
// A brand may also give a simpler mark for small sizes (kit.small = { mark, below }), drawn in the same
// coordinates; rasters narrower than `below` px use it. Placement always comes from the main mark's box.
// kit.small.markSize (with or without a small mark) sets the mark larger on icons narrower than `below` px.
function loadMark(path) {
  const src = readFileSync(join(ROOT, path), "utf8");
  const vb = src.match(/viewBox="([^"]+)"/)?.[1].split(/[ ,]+/).map(Number);
  if (!vb) fail(`${path} needs a viewBox`);
  const inner = src.replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
  const roles = [...new Set([...inner.matchAll(/role:([\w-]+)/g)].map((m) => m[1]))];
  const painted = (map) => inner.replace(/role:([\w-]+)/g, (_, r) => {
    if (!(r in map)) fail(`colourway is missing role "${r}"`);
    return map[r];
  });
  // One-colour art: every role in `ink`, holes cut with a mask so they are real transparency.
  const mono = (ink, id) => {
    const solid = painted(Object.fromEntries(roles.map((r) => [r, ink])));
    if (!/data-mono="hole"/.test(inner)) return solid;
    // In the mask, holes paint black and everything else white, tag by tag, in drawing order.
    const maskArt = inner.replace(/<[^>]+>/g, (tag) =>
      /data-mono="hole"/.test(tag)
        ? tag.replace(/role:[\w-]+/g, "#000")
        : tag.replace(/role:[\w-]+/g, "#fff").replace(/(fill|stroke)="url\(#[^)]+\)"/g, '$1="#fff"'));
    const [x, y, w, h] = [vb[0] - vb[2], vb[1] - vb[3], vb[2] * 3, vb[3] * 3];
    return `<mask id="${id}" maskUnits="userSpaceOnUse" x="${x}" y="${y}" width="${w}" height="${h}">${maskArt}</mask>` +
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${ink}" mask="url(#${id})"/>`;
  };
  return { vb, inner, roles, painted, mono };
}
const MAIN = loadMark(kit.mark ?? "brand/mark.svg");
const SMALL = kit.small?.mark ? loadMark(kit.small.mark) : null;
const markFor = (width) => (SMALL && width < kit.small.below ? SMALL : MAIN);

// Bounding box of the mark as resvg draws it (strokes included), in mark units. Measured on the solid art:
// resvg's getBBox ignores masks, so a mark with holes would measure as the whole mask area.
const probe = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${MAIN.vb.join(" ")}">${MAIN.painted(Object.fromEntries(MAIN.roles.map((r) => [r, "#000"])))}</svg>`);
const bb = probe.getBBox();
if (!bb) fail("the mark draws nothing");
const box = kit.box ?? [bb.x, bb.y, bb.width, bb.height]; // an explicit optical box, when the brand defines one

// Placement: the mark's longer side is `markSize` of the canvas, centred on its box (plus an optional
// optical offset in mark units). Both numbers are brand rules, written once in the token file.
function place(size, markSize, offset = [0, 0]) {
  const s = r4((markSize * size) / Math.max(box[2], box[3])); // rounded before the translate is worked out from it
  const cx = box[0] + box[2] / 2 + offset[0], cy = box[1] + box[3] / 2 + offset[1];
  return `translate(${r4(size / 2 - s * cx)} ${r4(size / 2 - s * cy)}) scale(${r4(s)})`;
}
const r4 = (n) => Math.round(n * 1e4) / 1e4;

// ---- documents ----------------------------------------------------------------------------------
const icon = kit.icon;                     // { markSize, offset?, radius? }
const ways = kit.colorways;                // { default: { ground, roles }, dark: {...}, ... }
if (!ways?.default) fail("a default colorway is required");
const defs = kit.defs ?? "";               // shared <defs> (gradients) the mark refers to

function svgDoc(size, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${body}</svg>\n`;
}
// A ground is one paint, or a list of paints drawn bottom to top (a gradient with a glow over it).
function groundRect(size, way, radius = 0) {
  const rx = radius ? ` rx="${r4(radius * size)}"` : "";
  return [].concat(way.ground).map((g) => `<rect width="${size}" height="${size}"${rx} fill="${paint(g)}"/>`).join("");
}
function roleMap(way) { return Object.fromEntries(Object.entries(way.roles).map(([k, v]) => [k, paint(v)])); }

function iconSvg(wayName, { size = S, radius = 0, markSize, ground = true, px = S } = {}) {
  const way = ways[wayName], M = markFor(px);
  markSize ??= kit.small?.markSize && px < kit.small.below ? kit.small.markSize : icon.markSize;
  const art = way.mono ? M.mono(paint(way.mono), `m-${wayName}`) : M.painted(roleMap(way));
  return svgDoc(size, `<defs>${defs}</defs>${ground ? groundRect(size, way, radius) : ""}<g transform="${place(size, markSize, icon.offset)}">${art}</g>`);
}
function markSvg(ink, id, px = S) {
  const M = markFor(px);
  const art = ink === "color" ? M.painted(roleMap(ways[kit.markColorway ?? "default"])) : M.mono(ink, id);
  return svgDoc(S, `<defs>${defs}</defs><g transform="${place(S, icon.markSize, icon.offset)}">${art}</g>`);
}

// ---- rasters ------------------------------------------------------------------------------------
function png(svg, width) {
  return Buffer.from(new Resvg(svg, { fitTo: { mode: "width", value: width }, background: "rgba(0,0,0,0)" }).render().asPng());
}
function ico(pngs) { // PNG-in-ICO, one entry per size
  const head = Buffer.alloc(6 + 16 * pngs.length);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(pngs.length, 4);
  let offset = head.length;
  pngs.forEach(([size, data], i) => {
    const e = 6 + 16 * i;
    head.writeUInt8(size >= 256 ? 0 : size, e); head.writeUInt8(size >= 256 ? 0 : size, e + 1);
    head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(data.length, e + 8); head.writeUInt32LE(offset, e + 12);
    offset += data.length;
  });
  return Buffer.concat([head, ...pngs.map(([, d]) => d)]);
}
// Checks a raster the way people will see it: nothing of the mark outside the circle a profile photo is cut to.
function circleSafe(name, svgMarkOnly, radiusShare) {
  const img = new Resvg(svgMarkOnly, { fitTo: { mode: "width", value: 256 } }).render();
  const px = img.pixels, w = img.width, r = radiusShare * w, c = (w - 1) / 2;
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
    if ((x - c) ** 2 + (y - c) ** 2 > r * r && px[(y * w + x) * 4 + 3] > 16)
      fail(`${name}: the mark crosses the ${Math.round(radiusShare * 200)}% circle; lower markSize in the token file`);
  }
}

// ---- the kit ------------------------------------------------------------------------------------
const files = new Map(); // path -> Buffer
const put = (p, data) => files.set(p, Buffer.isBuffer(data) ? data : Buffer.from(data));
const both = (p, svg) => { put(`${p}.svg`, svg); put(`${p}.png`, png(svg, S)); };

circleSafe("icon", markSvg("#000", "cs"), 0.5);

// Icons: the square, full-bleed tile per colorway (app icon, profile picture). Opaque.
for (const name of Object.keys(ways)) both(`${OUT}/icon/${kit.slug}-icon-${name}`, iconSvg(name));
// Profile picture at the size most platforms ask for.
put(`${OUT}/icon/${kit.slug}-avatar-400.png`, png(iconSvg("default", { px: 400 }), 400));

// Marks: no ground, same placement as the icon so they swap without moving.
if (kit.markColor !== false) both(`${OUT}/mark/${kit.slug}-mark-color`, markSvg("color"));
if (kit.oneColor !== false) {
  both(`${OUT}/mark/${kit.slug}-mark-black`, markSvg("#000000", "mb"));
  both(`${OUT}/mark/${kit.slug}-mark-white`, markSvg("#FFFFFF", "mw"));
}

// Apple: layers for Icon Composer, plus flat appearances for anything that takes one file.
put(`${OUT}/apple/${kit.slug}-background.svg`, svgDoc(S, `<defs>${defs}</defs>${groundRect(S, ways.default)}`));
put(`${OUT}/apple/${kit.slug}-foreground.svg`, iconSvg("default", { ground: false }));
if (ways.dark) put(`${OUT}/apple/${kit.slug}-dark.png`, png(iconSvg("dark"), S));
if (kit.oneColor !== false) put(`${OUT}/apple/${kit.slug}-tinted.png`, png(markSvg("#FFFFFF", "mt"), S));

// Web: the five files and the manifest icons.
const fav = kit.favicon ?? {};
const favRadius = fav.radius ?? icon.radius ?? 0;
// favicon.ground: false for a favicon that is the bare mark, with no tile behind it.
const favGround = fav.ground !== false;
const favLight = iconSvg(fav.light ?? "default", { radius: favRadius, ground: favGround, px: 32 });
const favAt = (n) => iconSvg(fav.light ?? "default", { radius: favRadius, ground: favGround, px: n });
let favSvg = favLight;
if (SMALL) favSvg = favLight; // the SVG favicon is drawn at tab size
if (fav.dark && ways[fav.dark]) { // one SVG that follows the system theme
  const darkInner = iconSvg(fav.dark, { radius: favRadius, ground: favGround, px: 32 }).replace(/^<svg[^>]*>/, "").replace(/<\/svg>\n$/, "");
  const lightInner = favLight.replace(/^<svg[^>]*>/, "").replace(/<\/svg>\n$/, "");
  favSvg = svgDoc(S, `<style>.d{display:none}@media (prefers-color-scheme:dark){.l{display:none}.d{display:inline}}</style>` +
    `<g class="l">${lightInner}</g><g class="d">${darkInner.replace(/id="m-/g, 'id="md-').replace(/url\(#m-/g, "url(#md-")}</g>`);
}
put(`${OUT}/web/icon.svg`, favSvg);
put(`${OUT}/web/favicon.ico`, ico([16, 32, 48].map((n) => [n, png(favAt(n), n)])));
put(`${OUT}/web/apple-touch-icon.png`, png(iconSvg("default", { px: 180 }), 180));
put(`${OUT}/web/icon-192.png`, png(iconSvg("default", { px: 192 }), 192));
put(`${OUT}/web/icon-512.png`, png(iconSvg("default", { px: 512 }), 512));
// Maskable: the mark inside the circle of radius 40%, on its ground.
const maskSize = Math.min(icon.markSize, (0.8 * Math.max(box[2], box[3])) / Math.hypot(box[2], box[3]));
const maskSvg = iconSvg("default", { markSize: maskSize, px: 512 });
circleSafe("maskable icon", iconSvg("default", { markSize: maskSize, ground: false }), 0.4);
put(`${OUT}/web/icon-mask.png`, png(maskSvg, 512));
put(`${OUT}/web/manifest-icons.json`, JSON.stringify({ icons: [
  { src: "/icon-192.png", type: "image/png", sizes: "192x192" },
  { src: "/icon-mask.png", type: "image/png", sizes: "512x512", purpose: "maskable" },
  { src: "/icon-512.png", type: "image/png", sizes: "512x512" },
] }, null, 2) + "\n");

// The site's own icon files, copied from the kit so the live site and the kit can never differ.
for (const [target, from] of Object.entries(kit.targets ?? {})) {
  const src = files.get(`${OUT}/${from}`);
  if (!src) fail(`target ${target} points at ${from}, which the kit does not make`);
  put(target, src);
}

// Index: what each file is for, and a hash of every file.
const list = [...files.keys()].sort();
put(`${OUT}/kit.json`, JSON.stringify({
  generator: `brand-kit ${VERSION}`, brand: kit.name,
  files: Object.fromEntries(list.map((p) => [p, createHash("sha256").update(files.get(p)).digest("hex")])),
}, null, 2) + "\n");
put(`${OUT}/README.md`, readme());

function readme() {
  const way = (n) => `\`${n}\` (ground ${[].concat(ways[n].ground).map(paint).join(" under ")})`;
  return `# ${kit.name} brand kit

Generated by \`scripts/brand-kit.mjs\` from \`${kit.mark ?? "brand/mark.svg"}\` and \`${TOKENS}\`. Do not edit these files; edit the sources and run \`node scripts/brand-kit.mjs${TOKENS === "brand/brand.tokens.json" ? "" : ` --tokens ${TOKENS}`}\`. \`--check\` fails when anything here is out of date.

## Which file, where

| Where | File |
|---|---|
| Profile picture (X, Instagram, LinkedIn, GitHub, Discord, Slack) | \`icon/${kit.slug}-icon-default.png\` (1024) or \`icon/${kit.slug}-avatar-400.png\` |
| App icon, App Store or Xcode | \`icon/${kit.slug}-icon-default.png\` (1024, square, opaque, no rounded corners: the system masks it) |
| Icon Composer (iOS 26 and later) | \`apple/${kit.slug}-background.svg\` and \`apple/${kit.slug}-foreground.svg\` as layers${ways.dark ? `; \`apple/${kit.slug}-dark.png\` for the dark appearance` : ""}${kit.oneColor !== false ? `; \`apple/${kit.slug}-tinted.png\` for tinted` : ""} |
| Website | \`web/\`: favicon.ico, icon.svg${fav.dark && ways[fav.dark] ? " (follows light and dark mode)" : ""}, apple-touch-icon.png, icon-192.png, icon-512.png, icon-mask.png and \`manifest-icons.json\` |
| On top of a photo, a slide or a document | \`mark/\`: the mark with no background${kit.oneColor !== false ? ", in colour, black or white" : ", in colour"} |

## Rules

- Colorways: ${Object.keys(ways).map(way).join(", ")}.
- The mark's longer side is ${Math.round(icon.markSize * 1000) / 10}% of the tile. Every file is checked to stay inside the circle a profile picture is cut to, and the maskable icon inside the central circle of radius 40%.
- Square tiles only. iOS, Android and every social site round or circle the corners themselves.
${kit.notes ? kit.notes.map((n) => `- ${n}`).join("\n") + "\n" : ""}`;
}

// ---- write or check -----------------------------------------------------------------------------
// Text files (SVG, JSON, Markdown) must match byte for byte. Rasters must match pixel for pixel within
// 2/255 per channel: resvg is pinned, but a Mac (arm64) and a Linux build server (x64) can round a
// float differently, and that must never fail a build. kit.json is compared on its file list only.
function pixels(pngBuf) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg"><image href="data:image/png;base64,${pngBuf.toString("base64")}"/></svg>`;
  const img = new Resvg(svg).render();
  return img;
}
function icoEntries(buf) {
  const n = buf.readUInt16LE(4), out = [];
  for (let i = 0; i < n; i++) { const e = 6 + 16 * i; out.push(buf.subarray(buf.readUInt32LE(e + 12), buf.readUInt32LE(e + 12) + buf.readUInt32LE(e + 8))); }
  return out;
}
function samePixels(a, b) {
  const pa = pixels(a), pb = pixels(b);
  if (pa.width !== pb.width || pa.height !== pb.height) return false;
  for (let i = 0; i < pa.pixels.length; i++) if (Math.abs(pa.pixels[i] - pb.pixels[i]) > 2) return false;
  return true;
}
function same(p, disk, made) {
  if (disk.equals(made)) return true;
  if (p.endsWith(".png")) return samePixels(disk, made);
  if (p.endsWith(".ico")) {
    const a = icoEntries(disk), b = icoEntries(made);
    return a.length === b.length && a.every((x, i) => samePixels(x, b[i]));
  }
  if (p.endsWith("/kit.json")) {
    const keys = (j) => JSON.stringify([JSON.parse(j).generator, Object.keys(JSON.parse(j).files)]);
    return keys(disk.toString()) === keys(made.toString());
  }
  return false;
}

let stale = [];
for (const [p, data] of files) {
  const abs = join(ROOT, p);
  if (CHECK) {
    if (!existsSync(abs) || !same(p, readFileSync(abs), data)) stale.push(p);
  } else {
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, data);
  }
}
if (CHECK) {
  if (stale.length) fail(`out of date (run node scripts/brand-kit.mjs):\n  ${stale.join("\n  ")}`);
  console.log(`brand-kit: ${files.size} files match their sources`);
} else console.log(`brand-kit: wrote ${files.size} files to ${relative(ROOT, join(ROOT, OUT)) || "."}`);
