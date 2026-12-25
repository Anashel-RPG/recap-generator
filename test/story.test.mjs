import assert from "node:assert/strict";
import { mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { build } from "esbuild";
import { counts, fresh } from "./sample.mjs";

const dir = mkdtempSync(join(tmpdir(), "recap-story-"));
await build({ stdin: { contents: 'export * from "./web/story"; export * from "./src/counts"; export { example } from "./web/example";', resolveDir: process.cwd(), loader: "ts" }, bundle: true, format: "esm", outfile: join(dir, "story.mjs"), logLevel: "error" });
const { tell, check, example, facts, n, pitch, teasers, twosome, whose } = await import(join(dir, "story.mjs"));

const readCounts = (file) => {
  const { counts: read, faults } = check(file);
  assert.deepEqual(faults, []);
  return read;
};
const flat = (v, k = 6) => Array(k).fill(v);
const people = {
  "a steady person": counts(),
  "the example": example,
  "a new count": fresh(),
  "a new count of one month": fresh({ since: 12, until: 12, days: 31, trend: { prompts: [60, 90, 120, 150] }, runs: [[75, 12]], swearing: [["damn", 30]] }),
  "somebody never told it was still there": fresh({ total: { ...fresh().total, still: 0, swears: 1 }, trend: {}, swearing: [["damn", 1]] }),
  "a year of agents": fresh({ since: 1, days: 365, unit: "month", trend: { prompts: [900, 0, 2000, 4000, 9000, 7000, 0, 8000, 9000, 10_000, 14_000, 16_100], swears: [1, 0, 0, 2, 1, 0, 0, 3, 1, 1, 2, 4], praise: flat(1, 12), manners: flat(1, 12) }, total: { ...fresh().total, prompts: 80_000, words: 900_000, back: 48_000_000, claims: 9000, still: 4000 }, best: { ...fresh().best, day: 3000, dayMonth: 5, longest: 90_000, run: 9000 }, runs: [[9000, 2], [8000, 3]] }),
  "one message": { format: 2, year: 2026, since: 12, until: 12, days: 1, unit: "week", total: { prompts: 1 } },
  "a light user": counts({ total: { prompts: 40, words: 900, back: 30000, swears: 0, praise: 6 }, trend: { prompts: [4, 0, 9, 3, 20, 4] }, best: { day: 9, dayMonth: 12, longest: 61 }, code: [], cast: [["GPT-6.3 Astra", 40]] }),
  "somebody who stopped": counts({ trend: { prompts: [300, 200, 150, 80, 40, 30], swears: [14, 9, 4, 2, 1, 0], manners: [30, 9, 8, 7, 3, 3], praise: [40, 20, 14, 9, 4, 3] } }),
  "a flat year": counts({ trend: { prompts: flat(133), swears: flat(5), manners: flat(10), praise: flat(15) } }),
  "a saint": counts({ total: { ...counts().total, swears: 0 }, trend: { prompts: [60, 90, 120, 150, 180, 200] } }),
  "a sailor": counts({ total: { ...counts().total, swears: 900, praise: 2, manners: 4 }, trend: { prompts: [60, 90, 120, 150, 180, 200] } }),
  "hidden numbers": counts({ total: { prompts: 800 }, best: {}, trend: { prompts: [60, 90, 120, 150, 180, 200] }, code: [], cast: [] }),
  "gaps between the weeks": counts({ trend: { prompts: [60, 0, 0, 3, 0, 700], swears: [2, 0, 0, 1, 0, 20], praise: [1, 0, 0, 0, 0, 60] } }),
  "nobody's name and two makers": counts({ name: "", cast: [["Opus 5.5", 500], ["GPT-6.3 Astra", 450]] }),
};

const pictures = readdirSync("pictures").filter((f) => f.endsWith(".avif")).map((f) => f.slice(0, -5));
const covers = readdirSync("pictures/books").map((f) => f.slice(0, -5));

test("every kind of year gets whole sentences", () => {
  for (const [who, file] of Object.entries(people)) {
    const read = readCounts(file);
    assert.ok(read, who);
    const slides = tell(read);
    assert.ok(slides.length >= 2, who);
    assert.equal(new Set(slides.map((s) => s.key)).size, slides.length, who);
    for (const s of slides) {
      const said = JSON.stringify(s);
      assert.ok(!/undefined|NaN|Infinity|\bnull (?:times|words)/.test(said.replaceAll(":null", "").replace(/"values":\[[^\]]*\]/, "")), `${who}: ${said}`);
      assert.ok(/[.!?]$/.test(s.text), `${who}, ${s.key}: ${s.text}`);
      assert.ok(!/\b1 (?:times|prompts|words|weeks|others|conversations)\b|\bone (?:times|weeks|others|days|words)\b/.test(s.text), `${who}, ${s.key}: ${s.text}`);
      assert.ok(s.key === "both" || /^\p{Lu}/u.test(s.text), `${who}, ${s.key}, reads alone: ${s.text}`);
      assert.ok(!s.more || (/^\p{Lu}/u.test(s.more) && /[.!?]$/.test(s.more) && !/\b1 (?:times|prompts|words|weeks|others|conversations|pages)\b|\bone (?:times|weeks|others|days|words|minutes)\b/.test(s.more)), `${who}, ${s.key}: ${s.more}`);
      assert.ok(s.text.length <= 150 && (s.more ?? "").length <= 110, `${who}, ${s.key}: ${s.text} ${s.more}`);
      assert.ok(!s.big || !/\d{5}|\d,\d{3},/.test(n(Number(s.big) || 0)), `${who}, ${s.key}: ${s.big}`);
      assert.ok(pictures.includes(s.picture), `${who}, ${s.key}: ${s.picture}`);
    }
    const end = slides.at(-1);
    const as = end.picture.replace(/^pair-[a-t]/, "");
    assert.ok(end.key === "both" && end.big && end.picture === `pair-${end.letter.toLowerCase()}${as}`, who);
    for (const s of slides) assert.ok(s.picture.startsWith("month-") || /(-chatgpt|-gemini)?$/.exec(s.picture)[0] === as, `${who}, one character: ${s.picture}`);
  }
});

test("two pictures never follow each other, and the parts come in order", () => {
  for (const [who, file] of Object.entries(people)) {
    const slides = tell(readCounts(file));
    slides.forEach((s, i) => {
      if (i) assert.ok([0, 1].includes(s.part - slides[i - 1].part) && (s.big !== "" || slides[i - 1].big !== ""), `${who}, ${s.key}`);
      assert.equal(!!s.moves, s.big === "" && !s.guess, `${who}, ${s.key}`);
      if (s.moves) assert.equal(slides[i + 1].picture, s.picture, `${who}, ${s.key}`);
    });
    for (let part = 0; part <= slides.at(-1).part; part++) if (slides.find((s) => s.part === part).key.startsWith("part")) assert.ok(slides.filter((s) => s.part === part && s.big !== "").length > 1, `${who}, ${part}`);
  }
  const says = tell(readCounts(fresh())).filter((s) => s.key.startsWith("part")).map((s) => s.text);
  assert.deepEqual(says, ["Let's start with you. You had a lot to say.", "Now, let's talk about your AI. It wrote you a few words this year.", "Let's see how your AI did while you were away.", "Then you came back to check the work.", "So, how are you two doing?"]);
});

test("a hidden number is never told as a zero", () => {
  const all = counts().total;
  for (const k of ["swears", "praise", "manners"]) {
    const { [k]: _, ...total } = all;
    const said = tell(readCounts(counts({ total }))).map((s) => `${s.text} ${s.more}`).join(" ");
    assert.ok(!/never (?:swore|answered|said)|nothing else/.test(said), `${k}: ${said}`);
  }
  assert.match(tell(readCounts(counts({ total: { ...all, swears: 900, praise: 2, manners: 4 }, trend: {} }))).map((s) => `${s.text} ${s.more}`).join(" "), /Next to 900 swear words/);
});

const slide = (file, key) => tell(readCounts(file)).find((s) => s.key === key);

test("the biggest day is a guess among three months of the period at most", () => {
  for (let since = 1; since <= 12; since++)
    for (let until = since; until <= 12; until++)
      for (let dayMonth = since; dayMonth <= until; dayMonth++) {
        const file = fresh({ since, until, days: Math.max(12, (until - since) * 30), trend: {}, best: { ...fresh().best, dayMonth } });
        if (since === until) {
          assert.equal(slide(file, "month"), undefined);
          continue;
        }
        const { guess, picture, text } = slide(file, "month");
        const { text: said, more } = slide(file, "day");
        assert.ok(!`${said} ${more}`.includes(guess.answer), "the number does not give the month away");
        assert.ok(guess.options.includes(guess.answer) && text === `It was ${guess.answer}.` && picture === `month-${String(dayMonth).padStart(2, "0")}` && pictures.includes(picture) && guess.options.length === Math.min(3, until - since + 1) && new Set(guess.options).size === guess.options.length);
      }
});

test("the books pile up from the shortest to the one that was reached", () => {
  for (const words of [1500, 2079, 6172, 22_048, 105_285, 216_603, 264_000, 264_493, 790_412, 1_000_000, 29_000_000]) {
    const { chart, more, big } = slide(fresh({ total: { ...fresh().total, words }, best: {} }), "words");
    const all = [...chart.pile, chart.stand];
    assert.ok(big === words && all.length <= 6 && all.every(([k, w], i) => w <= words && (!i || w > all[i - 1][1]) && covers.includes(`${k}-${i < all.length - 1 ? "flat" : "stand"}`)), `${words}: ${all}`);
    assert.match(more, /^That's (?:the equivalent of|longer than) /);
  }
  const near = slide(fresh({ total: { ...fresh().total, words: 264_000 } }), "words");
  assert.equal(near.more, "That's longer than Moby-Dick. Ulysses is only 493 words away.");
  assert.equal(slide(fresh({ total: { ...fresh().total, words: 265_000 } }), "words").more, "That's the equivalent of Ulysses.");
});

test("the one-word prompts say one thing: how many, and the favourite", () => {
  const { more, chart, guess } = slide(fresh(), "short");
  assert.deepEqual([more, chart.said, guess], ["Your favourite was “go”, and you sent it 14 times.", [["you", "Go."], ["you", "Yes."]], undefined]);
  const none = slide(fresh({ short: [] }), "short");
  assert.deepEqual([none.more, none.chart], ["Your AI understood you anyway.", null]);
});

test("the apologies are compared with the fixes", () => {
  const more = (claims, sorry) => slide(fresh({ total: { ...fresh().total, claims, sorry } }), "sorry")?.more;
  assert.equal(more(1000, 100), "That's about one for every ten times it told you it was fixed.");
  assert.equal(more(100, 100), "That's about as often as it told you it was fixed.");
  assert.equal(more(20, 100), "It said that more often than “It's fixed”.");
  assert.equal(more(0, 100), "You can forgive it now.");
  assert.equal(more(100, 2), undefined);
  assert.equal(slide(fresh(), "file"), undefined);
});

test("there are twenty couples, and somebody can be each of them", () => {
  const year = ({ run = 60, ...more }) => ({ ...fresh(), best: { run }, runs: [], trend: {}, swearing: [], short: [], code: [], total: { prompts: 1000, words: 10_000, back: 100_000, questions: 50, swears: 4, praise: 10, manners: 5, claims: 100, still: 9, ...more } });
  const [kind, words, asked, rude, alone, back] = [{ praise: 200, manners: 100 }, { words: 150_000 }, { questions: 1200 }, { swears: 60, praise: 25, manners: 10 }, { run: 900 }, { back: 1_500_000 }];
  const years = {
    A: { ...kind, swears: 60 }, B: { ...rude, ...alone }, C: { ...rude, ...back }, D: { ...rude, ...words }, E: { ...rude, ...asked }, F: { ...kind, ...alone }, G: { ...kind, ...back }, H: { ...kind, ...words }, I: { ...kind, ...asked },
    J: { ...alone, ...back }, K: { ...words, ...alone }, L: { ...asked, ...alone }, M: { ...words, ...back }, N: { ...asked, ...back }, O: { ...words, ...asked }, P: { ...kind, ...words, ...asked, swears: 60, ...alone, ...back },
    Q: { prompts: 30 }, R: {}, S: { swears: 60, praise: 4, manners: 2 }, T: { praise: 300, manners: 200, swears: 0 },
  };
  const names = Object.entries(years).map(([letter, more]) => {
    const end = tell(readCounts(year(more))).at(-1);
    assert.equal(end.letter, letter, `${letter}: ${end.letter} ${end.big}`);
    assert.ok(pictures.includes(end.picture) && end.text.length <= 150 && /[.!?]$/.test(end.text) && end.big.length <= 22, `${letter}: ${end.text.length} ${end.text}`);
    assert.ok(end.chart.axes.length === 6 && end.chart.axes.every(([score]) => score >= 0 && score < 1));
    return end.big;
  });
  assert.equal(new Set(names).size, 20);
  const { swears: _, ...hidden } = year({}).total;
  assert.ok(!/swear/.test(JSON.stringify(tell(readCounts({ ...year({}), total: hidden })).at(-1))));
});

test("the last radar shows whole numbers, and the longest run as a time", () => {
  const { axes } = tell(readCounts(fresh({ total: { ...fresh().total, words: 258_393, back: 2_200_884, code: 196_247, steps: 136_554 }, best: { ...fresh().best, run: 492 }, runs: [] }))).at(-1).chart;
  const read = Object.fromEntries(axes.map(([, value, name]) => [name.replace("\n", " "), value]));
  assert.deepEqual([read["words you wrote"], read["words your AI wrote"], read["longest run alone"]], ["258K", "2.2M", "8 h 12"]);
  assert.ok(!/prompt|code|step/.test(Object.keys(read).join()));
});

test("a year that starts with a few prompts gives both months, and no wild growth", () => {
  const since = (prompts) => tell(readCounts(fresh({ since: 1, until: 12, days: 352, unit: "month", trend: { prompts } }))).find((s) => s.key === "prompts").more;
  assert.equal(since([3, 0, 5, 20, 0, 0, 40, 60, 80, 90, 100, 200]), "You sent 3 the first month, and 200 the last one.");
  assert.equal(since([20, 0, 5, 20, 0, 0, 40, 60, 80, 90, 100, 200]), "Your relationship with your AI grew 10 times.");
});

test("the languages are shares, and no slide gives a number of lines", () => {
  const { big, chart, text } = slide(fresh({ total: { ...fresh().total, code: 10_000 }, code: [["Python", 6000], ["CSS", 3000]] }), "code");
  assert.deepEqual([big, text, chart.of, chart.rows], ["Python", "The language your AI wrote the most for you.", 100, [["Python", 60, "60%"], ["CSS", 30, "30%"]]]);
  const one = slide(fresh({ code: [["Python", 6000]] }), "code");
  assert.deepEqual([one.text, one.chart], ["The only language your AI wrote for you.", null]);
  assert.equal(slide(fresh({ code: [] }), "code"), undefined);
  assert.doesNotMatch(JSON.stringify([tell(readCounts(fresh())), pitch(readCounts(fresh()))]), /lines? of code/);
});

test("the relationship grows with rounded numbers", () => {
  assert.equal(slide(fresh({ since: 9, unit: "month", days: 110, trend: { prompts: [30, 100, 200, 270] } }), "prompts").more, "Your relationship with your AI grew 9 times.");
});

test("the bubbles say only what was counted", () => {
  const said = (file, key) => JSON.stringify(slide(file, key)?.chart?.said ?? "");
  assert.ok(!/still there/.test(JSON.stringify(tell(readCounts(counts())))), "an older file never says it was still there");
  assert.match(slide(fresh(), "fixed").more, /You had to say 14 times that it was still there\./);
  assert.match(said(fresh(), "fixed"), /Damn\. It's still there/);
  assert.equal(slide(counts(), "short"), undefined);
  assert.ok(!tell(readCounts(fresh())).some((s) => s.key === "right" || /jar/.test(s.picture)));
});

test("big numbers are short, and small ones are whole", () => {
  const all = [[0, "0"], [350, "350"], [5000, "5,000"], [9999, "9,999"], [10_000, "10K"], [26_776, "27K"], [200_000, "200K"], [265_600, "266K"], [999_499, "999K"], [999_600, "1M"], [2_000_000, "2M"], [2_160_000, "2.2M"], [48_000_000, "48M"], [152_000_000, "152M"], [3_000_000_000, "3B"]];
  for (const [v, short] of all) assert.equal(n(v), short);
});

test("each AI has its own pictures, and a mixed year shows the one that worked the most", () => {
  const year = (cast) => tell(readCounts(fresh({ cast })));
  for (const [cast, as] of [[[["Opus 5.5", 90]], ""], [[["GPT-6.3 Astra", 90]], "-chatgpt"], [[["Gemini 3 Pro", 90]], "-gemini"], [[["Gemini 3 Pro", 50], ["Opus 5.5", 40]], "-gemini"], [[["Mistral 4", 90]], ""], [[], ""]])
    for (const s of year(cast)) if (!s.guess || s.big !== "") assert.ok(s.picture.replace(/-(?:chatgpt|gemini)$/, "") + as === s.picture && pictures.includes(s.picture), `${s.key}: ${s.picture}`);
});

test("no sentence names a brand of AI, whoever answered", () => {
  for (const cast of [[["Opus 5.5", 90]], [["GPT-6.3 Astra", 90]], [["Gemini 3 Pro", 90]], []])
    for (const [who, file] of Object.entries(people)) {
      const c = readCounts({ ...file, cast });
      const said = JSON.stringify([tell(c).filter((s) => s.key !== "cast").map(({ picture: _, ...s }) => s), pitch(c), whose(c), facts(c).filter((f) => !/AI model/.test(f))]);
      assert.doesNotMatch(said, /claude|chatgpt|gemini|codex/i, who);
    }
});

test("a shared link says whole sentences and has its picture, for every kind of year", () => {
  const cards = readdirSync("pictures/cards").map((f) => f.slice(0, -4));
  assert.equal(cards.length, 61, "the home page, and twenty couples with three AIs");
  for (const [who, file] of Object.entries(people)) {
    const c = readCounts(file);
    const { title, text } = pitch(c);
    assert.ok(cards.includes(twosome(c)), `${who}: ${twosome(c)}`);
    assert.match(title, /^\S.*, 2026: [a-z].*[^.]$/, who);
    assert.match(text, /^\S+ prompts? to .*\.$/, who);
    assert.doesNotMatch(title + text, /undefined|NaN|\b0 |  /, `${who}: ${title} ${text}`);
    assert.ok(title.length < 80 && text.length < 170, `${who}: ${text.length}`);
  }
});

test("the first page shows four totals", () => {
  assert.deepEqual(teasers(fresh()), [["210", "Times the AI said “It’s fixed”"], ["30", "Total swear words"], ["150", "Total kind words"], ["40", "Times the AI said sorry"]]);
  const { sorry, ...rest } = fresh().total;
  assert.deepEqual(teasers(fresh({ total: rest }))[3], ["31", "Total one-word prompts"]);
  const few = fresh({ total: { prompts: 12, swears: 0 } });
  assert.deepEqual(teasers(few), [["12", "Total prompts"]]);
  for (const c of [fresh(), counts(), example]) assert.ok(teasers(c).every(([value, name]) => value !== "0" && name.length < 32 && !/your|claude/i.test(name)));
});
