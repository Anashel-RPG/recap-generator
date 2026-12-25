import type { Counts } from "../src/counts";
import { clock, n, some, times, upper } from "./say";

export type Axis = [score: number, value: string, name: string];
type Couple = { letter: string; name: string; text: string; axes: Axis[] };
type Trait = "kind" | "words" | "questions" | "swears" | "run" | "back";

const TRAITS: [Trait, middle: number, name: string, whole?: true][] = [
  ["kind", 0.1, "kind words"], ["words", 50, "words\nyou wrote"], ["questions", 0.4, "questions"],
  ["swears", 0.02, "swear words"], ["run", 240, "longest\nrun alone", true], ["back", 350, "words your\nAI wrote"],
];
const PAIRS: Record<string, string> = {
  "kind swears": "A", "swears run": "B", "swears back": "C", "words swears": "D", "questions swears": "E",
  "kind run": "F", "kind back": "G", "kind words": "H", "kind questions": "I", "run back": "J",
  "words run": "K", "questions run": "L", "words back": "M", "questions back": "N", "words questions": "O",
};

function traits(c: Counts): Partial<Record<Trait, number>> {
  const t = c.total;
  const kind = t.praise === undefined && t.manners === undefined ? undefined : (t.praise ?? 0) + (t.manners ?? 0);
  return { kind, words: t.words || undefined, questions: t.questions, swears: t.swears, run: c.best.run || undefined, back: t.back || undefined };
}

function letterOf(prompts: number, v: Partial<Record<Trait, number>>, scored: [Trait, number][]): string {
  const [kind, swears] = [v.kind ?? 0, v.swears ?? 0];
  if (prompts < 50) return "Q";
  if (scored.length > 4 && scored.every(([, s]) => s >= 0.6)) return "P";
  if (v.kind !== undefined && swears >= prompts * 0.03 && kind < swears / 2) return "S";
  if (v.swears !== undefined && swears < prompts * 0.003 && kind >= prompts * 0.4) return "T";
  const [first, second] = [...scored].sort((a, b) => b[1] - a[1]);
  if (!first || !second || first[1] < 0.45 || !second[1]) return "R";
  return PAIRS[TRAITS.filter(([k]) => k === first[0] || k === second[0]).map(([k]) => k).join(" ")]!;
}

export function couple(c: Counts): Couple {
  const [ai, Ai] = ["your AI", "Your AI"];
  const prompts = c.total.prompts ?? 1;
  const v = traits(c);
  const rows = TRAITS.flatMap(([k, middle, name, whole]) => {
    const all = v[k];
    if (all === undefined) return [];
    const rate = whole ? all : all / prompts;
    return [{ k, score: rate / (rate + middle), value: whole ? clock(all) : n(all), name: all === 1 ? name.replace(/s$/, "") : name }];
  });
  const letter = letterOf(prompts, v, rows.map((r) => [r.k, r.score]));
  const [kind, swears, asked] = [v.kind ?? 0, v.swears ?? 0, v.questions ?? 0];
  const [yours, back, alone] = [some(v.words ?? 0, "word"), some(v.back ?? 0, "word"), clock(v.run ?? 0)];
  const sweet = `you were kind ${times(kind)}`;
  const rude = `You swore ${times(swears)}`;
  const curious = `You asked ${some(asked, "question")}`;
  const all: Record<string, [string, string]> = {
    A: ["An old couple", `${rude}, ${sweet}, and you both keep coming back.`],
    B: ["The hot kitchen", `${rude}, and ${ai} still worked alone for ${alone}. Some teams only run hot.`],
    C: ["Two mechanics", `${rude}, and ${ai} answered with ${back}. It runs now, and nobody remembers what every part is for.`],
    D: ["Driver and co-pilot", `You wrote ${yours}, and you swore ${times(swears)} on the way. ${Ai} kept its eyes on the road.`],
    E: ["Two detectives", `${curious} and swore ${times(swears)}. ${Ai} told you everything it knew.`],
    F: ["Newlyweds", `${upper(sweet)}, and you trusted ${ai} alone for ${alone}. Your friends find it a little much.`],
    G: ["Proud parents", `${Ai} wrote you ${back}, and ${sweet} along the way. You two are raising something.`],
    H: ["Love letters", `You wrote ${yours}, and ${sweet}. Nobody writes letters like that anymore.`],
    I: ["The teacher’s pet", `${curious}, and ${sweet}. ${Ai} would put you in the front row.`],
    J: ["Architect and builder", `You ask once, and ${ai} gets to work. It spent ${alone} alone on one prompt, and it wrote you ${back} in all.`],
    K: ["Mission control", `You briefed ${ai} with ${yours}. Then you let it go for ${alone} on its own.`],
    L: ["Two explorers", `${curious}, and ${ai} went to look, once for ${alone} without you. Neither of you knew what was in there.`],
    M: ["A songwriting duo", `You wrote ${yours}, and ${ai} wrote ${back}. Nobody remembers who had the chorus.`],
    N: ["Mad scientists", `${curious}, and ${ai} answered with ${back}. Science has started with less.`],
    O: ["The late show", `${curious}, in ${yours}. ${Ai} never ran out of answers.`],
    P: ["The whole circus", `You talk, you ask, you swear, you say thank you, and you build. There's nothing you two didn't do this year.`],
    Q: ["A first date", `${some(prompts, "prompt")} so far. ${Ai} had a nice time, and it hopes you'll call.`],
    R: ["Good colleagues", `You came back ${times(prompts)}. ${Ai} would call that a good start.`],
    S: ["It’s complicated", `${rude} and found ${some(kind, "kind word")}. You're still together, and that says something.`],
    T: ["Two polite people", `You found ${some(kind, "kind word")} in ${some(prompts, "prompt")}. Your parents did a good job.`],
  };
  const [name, text] = all[letter]!;
  return { letter, name, text, axes: rows.length > 2 ? rows.map((r): Axis => [r.score, r.value, r.name]) : [] };
}
