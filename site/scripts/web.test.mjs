import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { compileSite, sources } from "./web.mjs";

const files = sources();
const result = compileSite(files);
const manifest = (build) => JSON.parse(build.get("src/generated/web.json"));

test("all Next page modules come from the checked-in .shi sources", () => {
  for (const [file, code] of result) {
    assert.equal(readFileSync(new URL("../" + file, import.meta.url), "utf8"), code, file + " is stale. Run npm run web.");
  }
  const routes = readdirSync(new URL("../src/app/", import.meta.url), { recursive: true })
    .filter((file) => /(^|\/)page\.tsx$/.test(file));
  assert.equal(routes.length, manifest(result).pages.length);
  for (const file of routes) assert.ok(result.has("src/app/" + file), file);
  assert.equal(manifest(result).pages.find((p) => p.path === "/p/[code]").priority, 0);
});

test("an edit in .shi changes the page composition, content and navigation", () => {
  const changed = compileSite({
    ...files,
    "home.shi": files["home.shi"].replaceAll("What if AI could redesign its own", "Example title"),
    "built.shi": files["built.shi"].replace("Block::Source, Block::Flow", "Block::Flow, Block::Source"),
    "navigation.shi": files["navigation.shi"].replace('"Genesis"', '"Goals"'),
  });
  const built = changed.get("src/app/built/page.tsx");
  assert.ok(built.indexOf("<Flow />") < built.indexOf("<Source />"));
  assert.match(changed.get("src/app/page.tsx"), /<Hero title=\{"Example title"\}/);
  assert.equal(manifest(changed).nav.main.find((n) => n.href === "/genesis").label, "Goals");
  assert.notEqual(manifest(result).sourceHash, manifest(changed).sourceHash);
  assert.equal(changed.get("src/app/tour/page.tsx"), result.get("src/app/tour/page.tsx"));
});

test("bad page, block, data or menu bindings stop the web build", () => {
  const bad = (file, before, after, message) => {
    const source = files[file].replace(before, after);
    assert.notEqual(source, files[file]);
    assert.throws(() => compileSite({ ...files, [file]: source }), message);
  };
  bad("home.shi", "Block::Hero", "Block::Unknown", /unknown block/);
  bad("home.shi", "Block::Vision(", "Block::Vision(3,", /arguments/);
  bad("reading.shi", "{exploitCount}", "{other}", /unknown data field/);
  bad("built.shi", '"/built"', '"/"', /duplicate route/);
  bad("built.shi", '"/built"', '"/somewhere else"', /invalid route/);
  bad("built.shi", "Block::Checks", "Block::Source", /repeated block/);
  bad("learn.shi", '"/p\/[code]", 0', '"/p\/[code]", 50', /priority/);
  bad("navigation.shi", '"/play"', '"/missing"', /unknown link/);
  bad("navigation.shi", '"BookOpen"', '"Typo"', /unknown icon/);
  assert.throws(() => compileSite({ ...files, "copy.shi": files["home.shi"] }), /duplicate declaration/);
});
