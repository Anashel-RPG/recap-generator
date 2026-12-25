import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

const at = new URL("../web/languages/", import.meta.url);
const all = Object.fromEntries(readdirSync(at).map((f) => [f.slice(0, -5), JSON.parse(readFileSync(new URL(f, at), "utf8"))]));
const optional = ["recaps1", "mistakes1"];
const flat = (o, before = "") => Object.entries(o).flatMap(([k, v]) => (typeof v === "string" ? [[before + k, v]] : flat(v, `${k}.`)));

test("every language says everything", () => {
  const keys = (o) => flat(o).map(([k]) => k).filter((k) => !optional.includes(k)).sort();
  for (const [code, said] of Object.entries(all)) {
    assert.deepEqual(keys(said), keys(all.en), code);
    for (const [k, v] of flat(said)) {
      assert.ok(v.trim() === v && v.length > 0 && !/[<>]/.test(v), `${code} ${k}`);
      assert.equal(v.split("{n}").length - 1, ["recaps", "mistakes", "more"].includes(k) ? 1 : 0, `${code} ${k}`);
      if (["drop"].includes(k)) assert.ok(v.includes("recap.json"), `${code} ${k}`);
    }
  }
  assert.equal(new Set(Object.values(all).map((l) => l.language)).size, Object.keys(all).length);
});

test("the page lists each language", () => {
  const list = readFileSync(new URL("../languages.ts", at), "utf8");
  for (const code of Object.keys(all)) assert.ok(list.includes(`"./languages/${code}.json"`), code);
});
