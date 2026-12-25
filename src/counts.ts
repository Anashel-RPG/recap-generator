const TOTALS = { prompts: 300_000, words: 30_000_000, back: 3e9, questions: 500_000, swears: 200_000, praise: 300_000, manners: 300_000, right: 200_000, claims: 300_000, still: 200_000, sorry: 200_000, steps: 1e8, code: 1e8, stops: 100_000, ones: 200_000 } as const;
const BEST = { day: 5000, dayMonth: 12, dayTogether: 500, longest: 200_000, run: 20_000, runUsual: 20_000 } as const;
const TRENDS = ["prompts", "swears", "praise", "manners"] as const;

export const SWEARS = ["fuck", "shit", "damn", "crap", "merde", "putain", "tabarnak", "câlice", "crisse", "ostie", "calvaire", "mierda", "joder", "coño", "Scheiße"];
export const SHORT = ["go", "yes", "no", "ok", "done", "continue", "next", "proceed", "sure", "why", "what", "again", "stop", "wait", "test", "push", "deploy", "commit", "fix", "hello", "thanks", "please", "perfect", "great", "nice", "oui", "non", "merci", "sí", "gracias", "ja", "nein", "danke"];
const SAID = new Set([...SHORT, ...SWEARS]);
const LANGUAGES = new Set(["Python", "TypeScript", "JavaScript", "HTML", "CSS", "Go", "Rust", "Java", "Kotlin", "Swift", "C", "C++", "C#", "Objective-C", "Ruby", "PHP", "Shell", "PowerShell", "SQL", "Vue", "Svelte", "Astro", "Lua", "Dart", "R", "Julia", "MATLAB", "Elixir", "Erlang", "Haskell", "OCaml", "Clojure", "Scala", "Groovy", "Perl", "GLSL", "HLSL", "GDScript", "Solidity", "Zig", "Nim", "Assembly", "Fortran", "COBOL", "Visual Basic", "F#", "Terraform", "Nix", "LaTeX", "Verilog", "VHDL"]);
const MODEL = /^(Opus|Sonnet|Haiku|Fable|Mythos|Claude|GPT|ChatGPT|Codex|O[1-9]|Gemini|Gemma|Grok|Llama|Mistral|DeepSeek|Qwen|Kimi|GLM)(?:([ -])([1-9](?:\.\d{1,2})?[a-z]?))?(?= |$)/;
const KINDS = new Set(["Opus", "Sonnet", "Haiku", "Mini", "Nano", "Micro", "Pro", "Max", "Ultra", "Plus", "Flash", "Lite", "Fast", "Turbo", "Codex", "Spark", "Coder", "Code", "Chat", "Instant", "Thinking", "Reasoning", "Preview", "Large", "Medium", "Small", "Air", "Heavy", "Astra", "Luna", "Sol", "Terra"]);
export const LARGEST = 20_000;

type Few<K extends string> = Partial<Record<K, number>>;
export type Named = [string, number][];
export type Counts = {
  format: 2;
  year: number;
  name: string;
  since: number;
  until: number;
  days: number;
  unit: "week" | "month";
  total: Few<keyof typeof TOTALS>;
  trend: Partial<Record<(typeof TRENDS)[number], number[]>>;
  best: Few<keyof typeof BEST>;
  code: Named;
  cast: Named;
  swearing: Named;
  runs: [number, number][];
  short: Named;
};

type Box = Record<string, unknown>;
const isBox = (v: unknown): v is Box => !!v && typeof v === "object" && !Array.isArray(v);
const whole = (v: unknown, low: number, high: number): v is number => typeof v === "number" && Number.isInteger(v) && v >= low && v <= high;
const big = (v: number) => v.toLocaleString("en-CA");
const sum = (v: number[]) => v.reduce((a, b) => a + b, 0);

function model(raw: string): string | null {
  const id = raw.split("/").at(-1)!.replace(/[-@ ]?20\d{6}.*$|[[(].*$|-v\d(?::\d)?$/, "").replace(/^(?:[a-z]{2,6}\.)?(?:anthropic\.)?claude[- ](?=\D|[\d.-]+[a-z])/i, "").replace(/(\d)-(?=\d)/g, "$1.").trim();
  const old = id.match(/^([\d.]+)-([a-z]+)$/i);
  const words = (old ? `${old[2]} ${old[1]}` : id).split(/[- ]+/).map((p) => (/^gpt$/i.test(p) ? "GPT" : p.charAt(0).toUpperCase() + p.slice(1)));
  const tidy = words.join(" ").replace(/^GPT (?=\d)/, "GPT-");
  const known = tidy.match(MODEL);
  if (!known) return null;
  return [known[0], ...tidy.slice(known[0].length).split(" ").filter((w) => KINDS.has(w)).slice(0, 2)].join(" ");
}

export function readName(v: unknown): string {
  return typeof v === "string" ? [...v.replace(/[^\p{L}\p{N}\p{M} .’'-]/gu, "").replace(/\s+/g, " ").trim()].slice(0, 24).join("").trim() : "";
}

export function check(input: unknown): { counts: Counts | null; faults: string[] } {
  const faults: string[] = [];
  const bad = (word: string) => void (faults.length < 40 && faults.push(word));
  const closed = (v: Box, keys: Iterable<string>, at: string) => {
    const known = new Set(keys);
    if (Object.keys(v).some((k) => !known.has(k))) bad(`${at} can only have these fields: ${[...known].join(", ")}. Remove the others.`);
  };
  const number = (v: unknown, at: string, low: number, high: number): number | null => {
    if (whole(v, low, high)) return v;
    bad(v === undefined ? `${at} is missing. It is a whole number from ${big(low)} to ${big(high)}.` : `${at} must be a whole number from ${big(low)} to ${big(high)}.`);
    return null;
  };
  const few = <K extends string>(v: unknown, at: string, limits: Readonly<Record<K, number>>): Few<K> => {
    if (v === undefined) return {};
    if (!isBox(v)) return bad(`${at} must be an object with numbers inside.`), {};
    closed(v, Object.keys(limits), at);
    const out: Few<K> = {};
    for (const k of Object.keys(limits) as K[]) if (v[k] !== undefined) out[k] = number(v[k], `${at}.${k}`, 0, limits[k]) ?? undefined;
    return out;
  };
  const list = (v: unknown, at: string, most: number): unknown[] => {
    if (v === undefined) return [];
    if (!Array.isArray(v)) return bad(`${at} must be a list.`), [];
    if (v.length > most) bad(`${at} can have ${most} items at most, and it has ${big(v.length)}.`);
    return v.slice(0, most);
  };
  const named = (v: unknown, at: string, most: number, top: number, read: (name: string) => string | null, says: string): Named =>
    list(v, at, most).flatMap((x, i): Named => {
      const [name, count] = Array.isArray(x) && x.length === 2 ? x : [];
      const known = typeof name === "string" && name.length <= 80 ? read(name.trim()) : null;
      if (known === null) return bad(`${at}[${i}] must be ["name", number], and the name must be ${says}.`), [];
      const n = number(count, `${at}[${i}], the number,`, 1, top);
      return n === null ? [] : [[known, n]];
    }).sort((a, b) => b[1] - a[1]);

  if (!isBox(input)) return { counts: null, faults: ["The file must be one JSON object."] };
  closed(input, ["format", "year", "name", "since", "until", "days", "unit", "total", "trend", "best", "code", "cast", "swearing", "runs", "short"], "The file");
  if (input.format !== 2) bad("format must be 2.");
  const year = number(input.year, "year", 2022, 2100);
  const since = number(input.since, "since", 1, 12);
  const until = number(input.until, "until", 1, 12);
  const days = number(input.days, "days", 1, 366);
  if (since && until) {
    if (since > until) bad("since must be a month before until, or the same month.");
    else if (days && (days > (until - since + 1) * 31 || days < (until - since - 1) * 28 + 2)) bad(`days is ${days}, which does not fit between month ${since} and month ${until}.`);
  }
  if (input.unit !== "week" && input.unit !== "month") bad('unit must be "week" or "month".');
  if (input.name !== undefined && typeof input.name !== "string") bad("name must be text.");

  const total = few(input.total, "total", TOTALS);
  if (!total.prompts) bad("total.prompts must be 1 or more.");
  const best = few(input.best, "best", BEST);
  if (best.day && best.day > (total.prompts ?? 0)) bad("best.day cannot be higher than total.prompts.");
  if (best.day && !best.dayMonth) bad("best.dayMonth must be the month of best.day, from 1 to 12.");
  if (best.dayMonth && since && until && (best.dayMonth < since || best.dayMonth > until)) bad("best.dayMonth must be a month from since to until.");
  if (best.longest && total.words !== undefined && best.longest > total.words) bad("best.longest cannot be higher than total.words.");
  for (const k of ["ones", "still", "stops"] as const) if ((total[k] ?? 0) > (total.prompts ?? 0)) bad(`total.${k} cannot be higher than total.prompts.`);
  if (best.day && days && (total.prompts ?? 0) > best.day * days) bad(`total.prompts is higher than best.day on each of the ${days} days.`);
  if (best.day && (best.dayTogether ?? 0) > best.day) bad("best.dayTogether cannot be higher than best.day.");
  if (best.run && days && best.run > days * 1440) bad(`best.run is longer than ${days} days.`);
  if (best.run && (best.runUsual ?? 0) > best.run) bad("best.runUsual cannot be higher than best.run.");
  for (const k of ["swears", "praise", "manners", "ones"] as const) if (total.words !== undefined && (total[k] ?? 0) > total.words) bad(`total.${k} cannot be higher than total.words.`);
  for (const k of ["right", "claims", "sorry"] as const) if (total.back !== undefined && (total[k] ?? 0) > total.back) bad(`total.${k} cannot be higher than total.back.`);

  const trend: Counts["trend"] = {};
  if (input.trend !== undefined && !isBox(input.trend)) bad("trend must be an object with lists inside.");
  const lines = isBox(input.trend) ? input.trend : {};
  closed(lines, TRENDS, "trend");
  const long = Array.isArray(lines.prompts) ? lines.prompts.length : 0;
  if (Object.keys(lines).length && !long) bad("trend.prompts is missing. It is the list of prompts for each week or month.");
  if (long && since && until && input.unit === "month" && long !== until - since + 1) bad(`trend.prompts must have ${until - since + 1} numbers, one for each month from since to until, and it has ${long}. Write 0 for a month without any.`);
  if (long && days && input.unit === "week" && long > Math.ceil(days / 7)) bad(`trend.prompts has ${long} weeks, and ${days} days hold ${Math.ceil(days / 7)} at most.`);
  if (long && days && input.unit === "week" && long < Math.floor(days / 7)) bad(`trend.prompts must have ${Math.floor(days / 7)} numbers, one for each block of seven days, and it has ${long}. Write 0 for a week without any.`);
  for (const k of TRENDS) {
    if (lines[k] === undefined) continue;
    const v = list(lines[k], `trend.${k}`, 53);
    if (!v.every((x) => whole(x, 0, TOTALS[k]))) bad(`trend.${k} must hold whole numbers only.`);
    else if (v.length !== long) bad(`trend.${k} must have ${long} numbers, like trend.prompts, and it has ${v.length}.`);
    else if (total[k] !== undefined && sum(v as number[]) > total[k]) bad(`trend.${k} adds up to more than total.${k}.`);
    else trend[k] = v as number[];
  }

  const swearing = named(input.swearing, "swearing", 5, TOTALS.swears, (w) => (SWEARS.includes(w) ? w : null), "a word of the list of swear words, written the same way");
  const short = named(input.short, "short", 5, TOTALS.ones, (w) => (SAID.has(w) ? w : null), "a word of the list of one-word prompts, written the same way");
  const code = named(input.code, "code", 4, TOTALS.code, (w) => (LANGUAGES.has(w) ? w : null), 'a programming language, such as "Python" or "C++"');
  const cast = named(input.cast, "cast", 6, 1e8, model, 'a model, such as "Opus 5.6" or "GPT-6.3"').reduce<Named>((all, [name, n]) => {
    const same = all.find(([k]) => k === name);
    if (same) same[1] += n;
    else all.push([name, n]);
    return all;
  }, []).sort((a, b) => b[1] - a[1]);
  if (total.swears !== undefined && sum(swearing.map(([, v]) => v)) > total.swears) bad("swearing adds up to more than total.swears.");
  if (total.code !== undefined && sum(code.map(([, v]) => v)) > total.code) bad("code adds up to more than total.code.");
  if (total.ones !== undefined && sum(short.map(([, v]) => v)) > total.ones) bad("short adds up to more than total.ones.");

  const runs = list(input.runs, "runs", 3).flatMap((x, i): [number, number][] => {
    const [minutes, month] = Array.isArray(x) && x.length === 2 ? x : [];
    if (whole(minutes, 0, BEST.run) && whole(month, 1, 12)) return minutes ? [[minutes, month]] : [];
    return bad(`runs[${i}] must be [minutes, month].`), [];
  }).sort((a, b) => b[0] - a[0]);

  if (best.run !== undefined && runs[0] && runs[0][0] > best.run) bad("runs has a time longer than best.run.");

  if (faults.length) return { counts: null, faults };
  return {
    faults,
    counts: {
      format: 2, year: year!, name: readName(input.name), since: since!, until: until!, days: days!, unit: input.unit as Counts["unit"],
      total, trend, best, code, cast, swearing, runs, short,
    },
  };
}

export function schema(site: string): object {
  const n = (maximum: number, minimum = 0) => ({ type: "integer", minimum, maximum });
  const now = (limits: Record<string, number>) => Object.fromEntries(Object.entries(limits).map(([k, v]) => [k, k.endsWith("Month") ? n(12, 1) : n(v)]));
  const object = (properties: object, required?: string[]) => ({ type: "object", properties, ...(required ? { required } : {}), additionalProperties: false });
  const pairs = (first: object, maximum: number, maxItems: number) => ({ type: "array", maxItems, items: { type: "array", prefixItems: [first, n(maximum, 1)], items: false, minItems: 2 } });
  return {
    $schema: "https://json-schema.org/draft/2020-12/schema", $id: `${site}/recap.schema.json`, title: "recap.json",
    ...object({
      format: { const: 2 }, year: n(2100, 2022), since: n(12, 1), until: n(12, 1), days: n(366, 1), unit: { enum: ["week", "month"] },
      total: object({ ...now(TOTALS), prompts: n(TOTALS.prompts, 1) }, ["prompts"]),
      trend: object(Object.fromEntries(TRENDS.map((k) => [k, { type: "array", items: n(TOTALS[k]), minItems: 1, maxItems: 53 }])), ["prompts"]),
      best: object(now(BEST)),
      runs: { type: "array", maxItems: 3, items: { type: "array", prefixItems: [n(BEST.run), n(12, 1)], items: false, minItems: 2 } },
      swearing: pairs({ enum: SWEARS }, TOTALS.swears, 5), short: pairs({ enum: [...SAID] }, TOTALS.ones, 5),
      code: pairs({ enum: [...LANGUAGES] }, TOTALS.code, 4), cast: pairs({ type: "string", maxLength: 40 }, 1e8, 6),
    }, ["format", "year", "since", "until", "days", "unit", "total"]),
  };
}
