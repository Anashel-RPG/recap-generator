import type { Counts, Named } from "../src/counts";
import { couple, type Axis } from "./couples";
import { about, around, BIBLE, clock, month, n, over, plural, some, times, upper, word } from "./say";

export { n };

export type Said = ["ai" | "you", string | number];
export type Chart =
  | { kind: "bars"; values: number[]; on: number[]; ends: [[string, string], [string, string]] }
  | { kind: "duel"; rows: [string, number, string][]; of?: number }
  | { kind: "chat"; said: Said[] }
  | { kind: "dots"; all: number; some: number; words: [string, string] }
  | { kind: "books"; pile: Book[]; stand: Book }
  | { kind: "radar"; axes: Axis[] }
  | { kind: "mirror"; up: number[]; down: number[]; words: [string, string] };
export type Guess = { ask: string; options: string[]; answer: string };
export type Book = [key: string, words: number];
export type Slide = {
  key: string; part: number; big: number | string; text: string; chart: Chart | null;
  picture: string; close?: true; moves?: true; guess?: Guess; more?: string; letter?: string;
};
type Scene = { picture: string; close?: true };

const SHELF: [string, number, string][] = [
  ["The Raven", 1096, "raven"], ["The Gift of the Magi", 2079, "magi"], ["The Yellow Wallpaper", 6173, "wallpaper"], ["Sleepy Hollow", 12_341, "hollow"], ["The Metamorphosis", 22_048, "beetle"],
  ["Alice in Wonderland", 26_776, "alice"], ["A Christmas Carol", 28_848, "carol"], ["The Time Machine", 32_763, "machine"], ["The Great Gatsby", 48_676, "gatsby"], ["Treasure Island", 69_089, "treasure"],
  ["Frankenstein", 75_201, "frankenstein"], ["Sherlock Holmes", 105_286, "holmes"], ["Pride and Prejudice", 127_858, "pride"], ["Dracula", 162_259, "dracula"], ["Crime and Punishment", 205_162, "crime"],
  ["Moby-Dick", 216_603, "moby"], ["Ulysses", 264_493, "ulysses"], ["Anna Karenina", 351_857, "anna"], ["Don Quixote", 430_043, "quixote"], ["War and Peace", 566_508, "war"], ["the Bible", BIBLE, "bible"],
  ["all of Shakespeare", 968_096, "shakespeare"],
];
const passed = (words: number) => SHELF.filter(([, w]) => w <= words);

function choices(answer: number, since: number, until: number): string[] {
  const all = Array.from({ length: until - since + 1 }, (_, i) => since + i);
  while (all.length > 3) {
    const far = all.reduce((a, b) => (Math.abs(b - answer) >= Math.abs(a - answer) ? b : a));
    all.splice(all.indexOf(far), 1);
  }
  return all.map(month);
}

const LOOKS: [RegExp, string][] = [[/^(opus|sonnet|haiku|fable|mythos|claude)/i, ""], [/^(gpt|o\d|codex|chatgpt)/i, "-chatgpt"], [/^gemini/i, "-gemini"]];
export function look(cast: Named): string {
  const by = new Map<string, number>();
  for (const [name, count] of cast) {
    const as = LOOKS.find(([r]) => r.test(name))?.[1];
    if (as !== undefined) by.set(as, (by.get(as) ?? 0) + count);
  }
  return [...by].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
}

export const whose = (c: Counts): string => `${c.name || "You"} and AI`;
export const opening = "Two years from now, you'll want to remember how this started. So we counted your prompts, your thank yous and a few words you may not want to repeat.";
export const period = (c: Counts) => (c.since === c.until ? `${month(c.since)} ${c.year}` : `${month(c.since)} to ${month(c.until)} ${c.year}`);

export function tell(c: Counts): Slide[] {
  const ai = "your AI";
  const Ai = "Your AI";
  const as = look(c.cast);
  const t = c.total;
  const has = (v: number | undefined): number => v ?? 0;
  const prompts = has(t.prompts);
  const unit = c.unit;
  const p = c.trend.prompts ?? [];
  const last = p.length - 1;
  const evolves = p.length >= 3 && Math.max(...p) >= 10;
  const bars = (values: number[]): Chart => ({ kind: "bars", values, on: [0, last], ends: [[n(values[0]!), `first ${unit}`], [n(values[last]!), `last ${unit}`]] });
  const one = (v: number) => (v < 10 && v % 1 >= 0.05 ? v.toFixed(1).replace(/\.0$/, "") : n(v));
  const out: Slide[] = [];
  let part = -1;
  const tellPart = (scene: Scene, opening: string, facts: (Partial<Slide> & { key: string; text: string } | null)[]) => {
    const kept = facts.filter((f) => f !== null);
    if (!kept.length) return;
    part++;
    const all = kept.filter((f) => f.big !== undefined).length > 1 && opening ? [{ key: `part${part + 1}`, text: opening, moves: true as const }, ...kept] : kept;
    for (const f of all) out.push({ part, big: "", chart: null, ...scene, ...f });
  };

  const since = c.since === c.until ? `in ${month(c.since)}` : `since ${month(c.since)}`;
  const usual = prompts / Math.max(1, p.length);
  let means = "Everybody starts somewhere.";
  if (evolves) {
    const [a, z, top] = [p[0]!, p[last]!, Math.max(...p)];
    const times = z / Math.max(a, 1);
    if (z >= a * 1.6) means = !a ? `You and ${ai} started from zero.` : times > 20 ? `You sent ${n(a)} the first ${unit}, and ${n(z)} the last one.` : times >= 1.95 ? `Your relationship with ${ai} grew ${n(times)} times.` : `Your relationship with ${ai} grew by ${n((times - 1) * 100)}%.`;
    else if (z <= a * 0.6) means = `You started with ${around(a)} a ${unit}, and you finished with ${around(z)}. You two need fewer words now.`;
    else if (top >= usual * 1.8) means = `One ${unit} had ${over(top)} of them, and we would love to know what you were making.`;
    else means = `That's ${around(Math.round(usual))} a ${unit}, from the first one to the last. You two have a routine.`;
  }

  const [mine, theirs] = [has(t.words), has(t.back)];
  const longest = has(c.best.longest);
  const minutes = longest / 150;
  const day = has(c.best.day);
  const average = prompts / c.days;
  const busy = day >= 8 && day >= average * 1.5;
  const at = c.best.dayMonth || c.until;
  const crowd = has(c.best.dayTogether);
  const options = busy && mine >= 1500 && at >= c.since && at <= c.until ? choices(at, c.since, c.until) : [];
  const done = passed(mine).reverse();
  const next = SHELF.find(([, w]) => w > mine && w <= mine * 1.15);
  const left = next ? next[1] - mine : 0;
  tellPart({ picture: `talk${as}` }, mine >= 10_000 || prompts >= 300 ? "Let's start with you. You had a lot to say." : "Let's start with you.", [
    { key: "prompts", big: prompts, text: `Total prompts you sent to ${ai} ${since}.`, more: means, chart: evolves ? bars(p) : null },
    longest < 40 ? null : {
      key: "longest", big: longest,
      text: "Words in your longest prompt.", more: longest >= 400 ? `${Ai} listened to you ramble for ${word(Math.round(minutes))} minutes.` : "You get to the point.",
      chart: { kind: "chat", said: longest >= 400 ? [["you", longest], ["ai", "Go on."]] : [["you", longest]] },
    },
    !busy ? null : {
      key: "day", big: day, text: "Prompts you sent on your busiest day.", more: crowd >= 3 ? `You had ${word(crowd)} conversations going in the same hour.` : `That's ${about(day / average)} times your average day.`,
      chart: day <= 420 ? { kind: "dots", all: day, some: Math.max(1, Math.round(average)), words: ["an average day", "that day"] } : { kind: "duel", rows: [["That day", day, n(day)], ["An average day", average, n(average)]] },
    },
    options.length < 2 ? null : { key: "month", text: `It was ${month(at)}.`, picture: `month-${String(at).padStart(2, "0")}`, guess: { ask: "Can you guess which month it was?", options, answer: month(at) } },
    mine < 1500 ? null : {
      key: "words", big: mine,
      text: `Total words you wrote to ${ai}.`,
      more: `That's ${mine < done[0]![1] * 1.1 ? "the equivalent of" : "longer than"} ${done[0]![0]}.${next ? ` ${upper(next[0])} is only ${n(left)} ${plural(left, "word")} away.` : ""}`,
      chart: { kind: "books", pile: done.slice(1, 6).reverse().map(([, w, k]): Book => [k, w]), stand: [done[0]![2], done[0]![1]] },
    },
  ]);

  const bibles = theirs / BIBLE;
  const ones = has(t.ones);
  const [pet] = c.short;
  const others = c.cast.length - 1;
  const work = c.cast.reduce((sum, [, v]) => sum + v, 0);
  tellPart({ picture: `answer${as}` }, `Now, let's talk about ${ai}. It wrote you a few words this year.`, [
    theirs < 1500 ? null : {
      key: "back", big: theirs,
      text: `Total words ${ai} wrote to you.`,
      more: bibles < 0.95 ? `That's longer than ${passed(theirs).at(-1)![0]}.` : `This is the equivalent of ${bibles < 1.1 ? "the Bible" : `${one(bibles)} Bibles`}.`,
    },
    others < 1 ? null : {
      key: "cast", big: c.cast[0]![0], text: `This is the AI model that did ${c.cast[0]![1] > work / 2 ? "most" : "the biggest share"} of your work.`, more: "In two years, its name will sound like an old phone.",
      chart: { kind: "duel", rows: c.cast.map(([k, v], i) => [k, v, i ? n(v) : `${n(v)} replies`]) },
    },
    ones < 5 ? null : {
      key: "short", big: ones,
      text: "Times you sent a prompt of only one word.", more: pet && pet[1] > 1 ? `Your favourite was “${pet[0]}”, and you sent it ${times(pet[1])}.` : `${Ai} understood you anyway.`,
      chart: pet ? { kind: "chat", said: c.short.slice(0, 3).map(([w]): Said => ["you", `${upper(w)}.`]) } : null,
    },
  ]);

  const run = has(c.best.run);
  const away = run >= 15 && has(t.steps) >= 50;
  const often = has(c.best.runUsual);
  const lines = has(t.code);
  const share = (v: number) => Math.max(1, Math.round((v / Math.max(lines, c.code.reduce((sum, [, x]) => sum + x, 0))) * 100));
  tellPart({ picture: `away${as}` }, away ? `Let's see how ${ai} did while you were away.` : "", [
    !away ? null : {
      key: "trust", big: clock(run), text: `The longest time ${ai} worked alone after one prompt.`,
      chart: c.runs.length && often ? { kind: "duel", rows: [...c.runs.map(([m, when], i): [string, number, string] => [`${["Longest", "Second", "Third"][i]}, in ${month(when)}`, m, clock(m)]), ["On average", often, clock(often)]] } : null,
    },
    lines < 200 || !c.code.length ? null : {
      key: "code", big: c.code[0]![0], text: `The ${c.code.length > 1 ? "language" : "only language"} ${ai} ${c.code.length > 1 ? "wrote the most" : "wrote"} for you.`, more: "You may even have read some of it.",
      chart: c.code.length > 1 ? { kind: "duel", rows: c.code.slice(0, 4).map(([k, v]) => [k, share(v), `${share(v)}%`]), of: 100 } : null,
    },
  ]);

  const [first] = c.swearing;
  const favourite = first && first[1] >= 5 ? upper(first[0]) : "";
  const [fixed, still] = [has(t.claims), t.still];
  const sorry = has(t.sorry);
  const stops = has(t.stops);
  const braked = stops >= 5 && stops < prompts;
  const brake = { picture: `stop${as}` };
  tellPart({ picture: `fixed${as}` }, fixed < 10 ? "" : away ? "Then you came back to check the work." : "Then you checked the work.", [
    fixed < 10 ? null : {
      key: "fixed", big: fixed,
      text: `Times ${ai} told you it was fixed.`, more: still ? `You had to say ${over(still)} ${plural(still, "time")} that it was still there.` : still === 0 ? "You never had to say it was still there." : `${Ai} believed it every time.`,
      chart: { kind: "chat", said: [["ai", "It's fixed!"], still ? ["you", `${favourite && `${favourite}. `}It's still there.`] : still === 0 ? ["you", "Thank you!"] : ["ai", "Now it's fixed!"]] },
    },
    sorry < 5 ? null : {
      key: "sorry", big: sorry,
      text: `Times ${ai} said sorry.`,
      more: fixed < 10 ? "You can forgive it now."
        : fixed >= sorry * 1.5 ? `That's about one for every ${word(Math.round(fixed / sorry))} times it told you it was fixed.`
        : fixed >= sorry * 0.75 ? "That's about as often as it told you it was fixed."
        : "It said that more often than “It's fixed”.",
      chart: { kind: "chat", said: [["ai", "I'm sorry."], ["ai", "My mistake."], ["ai", "I apologize."]] },
    },
    !braked ? null : { key: "brake", text: "Sometimes, you didn't wait for the end.", moves: true, ...brake },
    !braked ? null : { key: "stops", big: stops, text: `Times you stopped ${ai} in the middle of its work.`, ...brake },
  ]);

  const swears = has(t.swears);
  const kind = has(t.praise) + has(t.manners);
  const each = swears ? kind / swears : 0;
  const ups = (c.trend.praise ?? []).map((v, i) => v + (c.trend.manners?.[i] ?? 0));
  const [early, late] = [ups[0] ?? 0, ups.at(-1) ?? 0];
  const nicer = evolves && ups.length === p.length && late >= 10 && late >= early * 1.6 && late <= kind;
  const { letter, name, text, axes } = couple(c);
  tellPart({ picture: `sofa${as}`, close: true }, "So, how are you two doing?", [
    t.swears === undefined || (!swears && prompts < 100) ? null : {
      key: "swears", big: swears, text: `${plural(swears, "Swear word")} you wrote to ${ai}.`, more: swears ? `At a dollar each, that's $${n(swears)} in the jar.` : `${Ai} noticed, and it would like to thank you.`,
      chart: swears && favourite ? { kind: "chat", said: [["you", `${favourite}.`], ["ai", `$${n(swears + 1)}.`]] } : null,
    },
    kind < 5 ? null : {
      key: "kind", big: kind,
      text: `Kind words you wrote to ${ai}.`,
      more: nicer ? `You wrote ${word(early)} in the first ${unit}, and ${over(late)} in the last one.`
        : t.swears === undefined ? `${Ai} noticed.`
        : !swears ? `${Ai} got nothing else from you.`
        : each >= 1.3 ? `That's ${about(each)} for each swear word.`
        : each >= 0.75 ? `That's about as many as the swear words, and ${ai} stayed anyway.`
        : `Next to ${n(swears)} swear words, they had to work hard.`,
      chart: evolves && ups.length && swears ? { kind: "mirror", up: ups, down: c.trend.swears ?? ups.map(() => 0), words: ["please, thanks, great, nice", "swear words"] } : null,
    },
    { key: "both", big: name, text, letter, picture: `pair-${letter.toLowerCase()}${as}`, chart: axes.length ? { kind: "radar", axes } : null },
  ]);
  return out;
}

export function pitch(c: Counts): { title: string; text: string } {
  const t = c.total;
  const kind = (t.praise ?? 0) + (t.manners ?? 0);
  const added = [kind ? some(kind, "kind word") : "", t.swears ? some(t.swears, "swear word") : ""].filter(Boolean).join(" and ");
  const sent = `${some(t.prompts ?? 0, "prompt")} to an AI${added && `, with ${added}`}.`;
  const said = t.claims ? ` The AI said “It’s fixed” ${times(t.claims)}${t.still ? `, and it was still broken ${times(t.still)}` : ""}.` : t.back ? ` The AI wrote ${some(t.back, "word")} back.` : "";
  const both = String(tell(c).find((s) => s.key === "both")!.big);
  return { title: `${c.name ? whose(c) : "A year with AI"}, ${c.year}: ${both.charAt(0).toLowerCase()}${both.slice(1)}`, text: sent + said };
}
export const twosome = (c: Counts): string => tell(c).find((s) => s.key === "both")!.picture!;

export const facts = (c: Counts): string[] =>
  tell(c).filter((s) => s.big !== "").map((s) => `${typeof s.big === "number" ? n(s.big) : s.big}. ${s.text}${s.more ? ` ${s.more}` : ""}`);

export function teasers(c: Counts): [value: string, name: string][] {
  const t = c.total;
  const all: [number | undefined, string][] = [
    [t.claims, "Times the AI said “It’s fixed”"], [t.swears, "Total swear words"], [(t.praise ?? 0) + (t.manners ?? 0), "Total kind words"], [t.sorry, "Times the AI said sorry"],
    [t.ones, "Total one-word prompts"], [t.stops, "Times the AI was stopped"], [t.prompts, "Total prompts"],
  ];
  return all.filter(([v]) => v).slice(0, 4).map(([v, name]) => [n(v!), name]);
}
