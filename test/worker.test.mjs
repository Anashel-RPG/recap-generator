import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { fresh } from "./sample.mjs";
import { site } from "./server.mjs";

const limit = { timeout: 40_000 };
const LANGUAGES = readdirSync("web/languages").length;
const meta = (html, key) => html.match(new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`))?.[1];

describe("the server", { concurrency: 4 }, () => {
  test("a recap has its link and joins the totals", limit, async (t) => {
    const s = await site(t);
    assert.deepEqual(await s.totals(), { recaps: 0, sum: {} });
    const latest = async () => (await s.at("/latest")).headers.get("location");
    assert.equal(await latest(), "/play#example");
    for (let i = 0; i < 3; i++) {
      const res = await s.send(fresh({ name: `<b>Zoé ${i}</b>`, days: 40 + i }));
      assert.equal(res.status, 201);
      const { id } = await res.json();
      assert.equal(await latest(), `/r/${id}`);
      const counts = await s.inside(id);
      assert.deepEqual([counts.name, counts.total.prompts], [`bZoé ${i}b`, 800]);
    }
    const { recaps, sum } = await s.totals();
    assert.deepEqual([recaps, sum.prompts, sum.day, sum.kind, sum.longest], [3, 2400, 90, 450, 640]);
    assert.ok(Object.values(sum).every(Number.isInteger));
  });

  test("the same counts enter the totals once, whatever the label", limit, async (t) => {
    const s = await site(t);
    for (const name of ["Zoé", "Copy"]) assert.equal((await s.send(fresh({ name }))).status, 201);
    assert.deepEqual([(await s.totals()).recaps, (await s.totals()).sum.prompts], [1, 800]);
  });

  test("a link shows its card from the HTML alone, before any script", limit, async (t) => {
    const s = await site(t);
    const { id } = await (await s.send(fresh({ name: "Zoé", cast: [["GPT-5.6", 900], ["Opus 5.5", 20]] }))).json();
    const plain = async (path, headers = {}) => (await (await s.at(path, { headers })).text()).replace(/<script[\s\S]*?<\/script>/g, "");
    const cards = new Set();
    for (const path of ["/", "/play", `/r/${id}`]) {
      const html = await plain(path);
      for (const key of ["description", "og:title", "og:description", "og:image", "og:url", "twitter:card", "twitter:title", "twitter:image"]) assert.ok(meta(html, key), `${path} ${key}`);
      assert.equal(html.match(/<title>(.*?)<\/title>/)[1], meta(html, "og:title"));
      assert.equal(new URL(meta(html, "og:url")).pathname, path);
      const card = await s.at(new URL(meta(html, "og:image")).pathname);
      const bytes = Buffer.from(await card.arrayBuffer());
      assert.deepEqual([card.status, card.headers.get("content-type"), bytes.length < 300_000], [200, "image/jpeg", true], path);
      cards.add(meta(html, "og:image"));
    }
    assert.equal(cards.size, 2, "a recap has its own card");
    const recap = await plain(`/r/${id}`);
    assert.match(meta(recap, "og:title"), /^Zoé and AI, 2026: [a-z]/);
    assert.match(recap, /<h1 id="title">Zoé and AI<\/h1>/);
    assert.match(recap, /<noscript><ul><li>800\. Total prompts you sent to your AI/);
    const [home, french] = [await plain("/"), await plain("/", { "accept-language": "fr-CA,fr;q=0.9,en;q=0.8" })];
    assert.ok(home.includes(">How was your year with AI?</h1>") && home.includes('lang="en"'));
    assert.ok(french.includes(">Votre année avec l’IA</h1>") && french.includes('lang="fr"'));
    for (const html of [home, french]) assert.doesNotMatch(html, /data-t="\w+"[^>]*><\//, "every word is in the page");
  });

  test("the home page speaks the language that was picked, then the one of the browser", limit, async (t) => {
    const s = await site(t);
    const open = async (path, headers = {}) => {
      const res = await s.at(path, { headers });
      const html = await res.text();
      return { html, lang: html.match(/<html lang="([a-z]+)"/)[1], cookie: res.headers.get("set-cookie"), vary: res.headers.get("vary") };
    };
    const lang = async (path, headers) => (await open(path, headers)).lang;
    assert.deepEqual(await Promise.all(["pl-PL,pl;q=0.9,en;q=0.8", "ar,de;q=0.4,ko;q=0.7", "nb-NO", "ar", "*", "", "zz;q=x,,;"].map((all) => lang("/", { "accept-language": all }))), ["pl", "ko", "no", "en", "en", "en", "en"]);
    assert.equal(await lang("/", { cookie: "a=1; lang=ko", "accept-language": "de" }), "ko");
    assert.equal(await lang("/?lang=el", { cookie: "lang=ko" }), "el");
    assert.equal(await lang("/?lang=ar", { cookie: "lang=ko" }), "ko");
    const { html, cookie, vary } = await open("/?lang=ko");
    assert.match(cookie, /^lang=ko; Path=\/; Max-Age=31536000; SameSite=Lax; Secure$/);
    assert.equal(vary, "accept-language, cookie");
    assert.ok(html.includes('<link rel="canonical" href="https://recap.example/?lang=ko">') && html.includes("<title>AI와 함께한 올해는 어땠나요?</title>"));
    assert.equal(html.match(/<a href="\/\?lang=[a-z]{2}"/g).length, LANGUAGES);
    assert.equal(html.match(/rel="alternate" hreflang=/g).length, LANGUAGES + 1);
    assert.equal(JSON.parse(html.match(/id="words">(.*?)<\/script>/)[1]).language, "한국어");
    const strange = await open("/?lang=%22%3E%3Cscript%3E");
    assert.ok(strange.lang === "en" && !strange.cookie && strange.html.includes('rel="canonical" href="https://recap.example/"'));
  });

  test("search can find the home page, the prompt and the recaps", limit, async (t) => {
    const s = await site(t);
    const { id } = await (await s.send(fresh({ name: "Zoé" }))).json();
    const robots = async (path) => (await s.at(path)).headers.get("x-robots-tag");
    for (const path of ["/", `/r/${id}`, "/prompt.md", "/recap.schema.json"]) assert.equal(await robots(path), "all", path);
    for (const path of ["/play", "/api/totals", "/r/aaaaaaaaaaaaaaaa", "/none"]) assert.match(await robots(path), /noindex/, path);
    const map = [...(await (await s.at("/sitemap.xml")).text()).matchAll(/<loc>https:\/\/recap\.example(.*?)<\/loc>/g)].map((m) => m[1]);
    assert.deepEqual(map, ["/", "/prompt.md", `/r/${id}`]);
  });

  test("a recap is found again with its label", limit, async (t) => {
    const s = await site(t);
    const post = async (more) => (await (await s.send(fresh(more))).json()).id;
    const look = async (label) => (await (await s.at(`/api/labels/${encodeURIComponent(label)}`)).json()).recaps;
    assert.deepEqual(await look("Zoé la Reine"), []);
    const first = await post({ name: "Zoé la Reine" });
    const second = await post({ name: "ZOÉ LA REINE", days: 41 });
    await post({ name: "Zoé la Reine 2", days: 42 });
    await post({ name: "", days: 43 });
    const korean = await post({ name: "한글", days: 44 });
    for (const label of ["zoé la reine", " Zoé  la Reine ", "Zoe\u0301 la reine"]) assert.deepEqual((await look(label)).map((r) => r.id), [second, first], "the newest is first, and capitals don't matter");
    assert.deepEqual((await look("한글")).map((r) => r.id), [korean]);
    for (const path of ["/api/labels/", "/api/labels/%2F", "/api/labels/%", "/api/labels/%20", "/api/labels/a/b", `/api/labels/${"a".repeat(301)}`]) assert.equal((await s.at(path)).status, 404, path);
  });

  test("nothing is published without an approval", limit, async (t) => {
    const s = await site(t);
    for (const said of ["", "no", "true"]) {
      const res = await s.send(fresh(), { "x-recap-agree": said });
      assert.deepEqual([res.status, await res.json()], [400, { error: "agree" }], said);
    }
    assert.equal((await s.totals()).recaps, 0);
  });

  test("a wrong file is refused with its mistakes, and nothing is kept", limit, async (t) => {
    const s = await site(t);
    const res = await s.send(fresh({ notes: "a sentence", total: { prompts: "many" } }));
    const { error, faults } = await res.json();
    assert.deepEqual([res.status, error, faults.length > 1], [400, "file", true]);
    assert.match(faults[0], /^The file can only have these fields: format, /);
    assert.ok(!JSON.stringify(faults).includes("notes"), "a fault never repeats a word of the file");
    for (const [body, status] of [["{oops", 400], ["[]", 400], ["null", 400], ["", 400], ["x".repeat(30_000), 413]]) assert.equal((await s.send(body)).status, status, body.slice(0, 9));
    let parts = 12;
    const long = new ReadableStream({ pull: (c) => (parts-- ? c.enqueue(new TextEncoder().encode(" ".repeat(4000))) : c.close()) });
    assert.equal((await s.at("/api/recaps", { method: "POST", duplex: "half", headers: { "content-type": "application/json", "x-recap-agree": "yes" }, body: long })).status, 413, "a long body that hides its size");
    assert.equal((await s.send(fresh(), { origin: "https://elsewhere.example" })).status, 403);
    assert.equal((await s.send(fresh(), { "content-type": "text/plain" })).status, 415);
    assert.equal((await s.totals()).recaps, 0);
  });

  test("one connection has a limit for a minute and for a day, whatever its address", limit, async (t) => {
    const near = await site(t, { limit: 3 });
    const said = [];
    for (let i = 0; i < 5; i++) said.push((await near.send(fresh(), { "cf-connecting-ip": `2001:db8:1:20${i}0::${i + 1}` })).status);
    assert.deepEqual(said, [201, 201, 201, 429, 429]);
    assert.equal((await near.send(fresh(), { "cf-connecting-ip": "2001:db8:1:ff00::1" })).status, 201);
    const s = await site(t, { limit: 1000 });
    const day = [];
    for (let i = 0; i < 32; i++) day.push((await s.send(fresh(), { "cf-connecting-ip": "192.0.2.9" })).status);
    assert.deepEqual([day.filter((x) => x === 201).length, day.at(-1)], [30, 429]);
    assert.equal((await s.send(fresh(), { "cf-connecting-ip": "192.0.2.10" })).status, 201);
  });

  test("a label can't write in the page", limit, async (t) => {
    const s = await site(t);
    const { id } = await (await s.send(fresh({ name: 'Zoé "x"></script>' }))).json();
    const html = await (await s.at(`/r/${id}`)).text();
    assert.ok(!html.match(/id="counts">(.*?)<\/script>/)[1].includes("<"));
    assert.ok(!/[<>]/.test(meta(html, "og:title")));
  });

  test("the prompt, the rules and the file have the same fields", limit, async (t) => {
    const s = await site(t);
    const prompt = await (await s.at("/prompt.md")).text();
    assert.ok(prompt.startsWith("# My year in review") && !/\{\{\w+\}\}/.test(prompt) && prompt.includes("https://recap.example/recap.schema.json"));
    assert.ok(prompt.indexOf("Protect my privacy") < prompt.indexOf("Look how far back I go"));
    const shape = JSON.parse(prompt.match(/```json\n([\s\S]+?)```/)[1]);
    const rules = await (await s.at("/recap.schema.json")).json();
    assert.deepEqual(Object.keys(shape).sort(), Object.keys(rules.properties).sort());
    for (const k of ["total", "trend", "best"]) {
      assert.deepEqual(Object.keys(shape[k]).sort(), Object.keys(rules.properties[k].properties).sort(), k);
      for (const f of Object.keys(shape[k])) assert.ok(prompt.includes(`\`${k}.${f}\``), `the prompt explains ${k}.${f}`);
    }
  });

  test("the doors", limit, async (t) => {
    const s = await site(t);
    const home = await s.at("/");
    assert.match(home.headers.get("content-security-policy"), /default-src 'none'/);
    for (const [, path] of (await home.text()).matchAll(/(?:src|href)="(\/[^"]+)"/g)) {
      if (path === "/latest") continue;
      const file = await s.at(path);
      assert.equal(file.status, 200, path);
      await file.arrayBuffer();
    }
    for (const path of ["/index.html", "/play.html", "/a/none.js", "/r/abc", "/r/aaaaaaaaaaaaaaaa", "/api", "/src/index.ts"]) {
      const res = await s.at(path);
      assert.equal(res.status, 404, path);
      assert.match(res.headers.get("cache-control"), /^no-store/, path);
    }
    assert.equal((await s.at("/api/recaps", { method: "DELETE" })).status, 405);
    assert.match(readFileSync("dist/_headers", "utf8"), /^\/a\/\*\n {2}Cache-Control: public, max-age=31536000, immutable/);
  });
});
