import { check, LARGEST, readName, type Counts } from "../src/counts";
import { drops, sent } from "./drop";
import { unpack } from "./pack";
import { BIBLE, n } from "./say";
import type { Home, Stat } from "./languages";

type Totals = { recaps: number; sum: Record<string, number> };
const STATS: Stat[] = ["longest", "day", "kind", "jar", "right", "claims", "still", "sorry", "ones", "stops", "bibles", "words"];
const COLORS = ["#a184ff", "#86ecb9", "#ff7350", "#96deff", "#f877b6"];
const BESIDE = 2;

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const make = (tag: string, text: string) => Object.assign(document.createElement(tag), { textContent: text });
const kept = (k: string) => {
  try {
    return localStorage.getItem(k) ?? "";
  } catch {
    return "";
  }
};
const keep = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    return;
  }
};

const w = JSON.parse($("words").textContent!) as Home;
const lang = document.documentElement.lang;
const holding = (text: string, v: number | string) => text.replace("{n}", String(v));
const number = (v: number) => n(v, lang).replace(/(?=[KMB]$)/, lang === "fr" ? "\u00a0" : "");
const dollars = (v: number) => new Intl.NumberFormat(lang, { style: "currency", currency: "USD", currencyDisplay: "narrowSymbol", maximumFractionDigits: 0 }).format(1).replace("1", number(v));
const mistakes = (v: number) => holding((v === 1 && w.mistakes1) || w.mistakes, v);
let prompt = "";
let totals: Totals | null = null;
let shown: Stat[] = [];
let colors: string[] = [];
let mine: Counts | null = null;
let faults: string[] = [];
let sending = false;

function value(k: Stat): string {
  const { recaps, sum } = totals!;
  if (!recaps) return "?";
  if (k === "bibles") return (sum.back ?? 0) >= BIBLE * 2 ? number(Math.floor(sum.back! / BIBLE)) : "";
  const v = sum[k === "jar" ? "swears" : k] ?? 0;
  return !v ? "" : k === "jar" ? dollars(v) : number(v);
}

const mix = <T>(all: T[]) => all.map((x) => [Math.random(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);

function draw() {
  const all = STATS.filter((k) => value(k));
  const fresh = all.filter((k) => !shown.includes(k));
  shown = ["prompts", ...mix(fresh.length >= BESIDE ? fresh : all).slice(0, BESIDE)];
  colors = mix(COLORS);
}

function count() {
  if (!totals) return;
  if (!shown.length) draw();
  $("recaps").textContent = !totals.recaps ? w.recaps0 : holding((totals.recaps === 1 && w.recaps1) || w.recaps, number(totals.recaps));
  $("stats").replaceChildren(
    ...shown.map((k, i) => {
      const cell = document.createElement("p");
      cell.style.setProperty("--c", colors[i]!);
      cell.append(make("b", value(k)), make("span", w.stats[k]));
      return cell;
    }),
  );
}

const wrong = $<HTMLDialogElement>("wrong");
function refuse(word: string, note: string, list: string[] = []) {
  faults = list;
  $("wrong-word").textContent = word;
  $("wrong-note").textContent = note;
  $("faults").replaceChildren(...list.slice(0, 4).map((f) => make("li", f)), ...(list.length > 4 ? [make("li", holding(w.more, list.length - 4))] : []));
  $("correction").textContent = w.correction;
  $("correction").hidden = !list.length;
  if (!wrong.open) wrong.showModal();
}

const who = $<HTMLDialogElement>("who");
const [nick, agree, generate] = [$<HTMLInputElement>("nick"), $<HTMLInputElement>("agree"), $<HTMLButtonElement>("generate")];
const allow = () => (generate.disabled = !readName(nick.value) || !agree.checked);
function offer(input: unknown) {
  const read = check(input);
  if (!read.counts) return refuse(typeof input === "object" && input && "format" in input ? mistakes(read.faults.length) : w.other, w.correct, read.faults);
  mine = read.counts;
  nick.value = mine.name || nick.value || kept("nickname");
  agree.checked = false;
  $("who-note").textContent = w.public;
  generate.textContent = w.generate;
  allow();
  if (wrong.open) wrong.close();
  if (!who.open) who.showModal();
  nick.focus();
  nick.select();
}

function open(size: number, text: string) {
  if (sending) return;
  for (const box of [who, finder, wrong]) if (box.open) box.close();
  if (size > LARGEST) return refuse(w.other, w.correct, [`recap.json is ${Math.ceil(size / 1000)} KB, and a recap is never more than ${LARGEST / 1000} KB.`]);
  let input: unknown;
  try {
    input = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    return refuse(w.other, w.correct, ["The file is not valid JSON."]);
  }
  offer(input);
}

async function publish() {
  sending = true;
  generate.disabled = true;
  generate.textContent = w.generating;
  const name = readName(nick.value);
  const res = await fetch("/api/recaps", { method: "POST", headers: { "content-type": "application/json", "x-recap-agree": "yes" }, body: JSON.stringify({ ...mine, name }) }).catch(() => null);
  const said = (await res?.json().catch(() => null)) as { id?: string; error?: string; faults?: string[] } | null;
  sending = false;
  if (!res?.ok || !said?.id) {
    who.close();
    return said?.faults ? refuse(mistakes(said.faults.length), w.correct, said.faults) : refuse(res?.status === 429 ? w.many : w.offline, "");
  }
  keep("nickname", name);
  location.href = `/r/${said.id}`;
}

nick.addEventListener("input", allow);
agree.addEventListener("change", allow);
$("who-form").addEventListener("submit", (e) => {
  e.preventDefault();
  void publish();
});
$("cancel").addEventListener("click", () => who.close());
$("wrong-close").addEventListener("click", () => wrong.close());

type Found = { id: string; name: string; when: string; couple: string };
const [finder, sought] = [$<HTMLDialogElement>("finder"), $<HTMLInputElement>("finder-name")];
function found(note: string, all: Found[] = []) {
  $("finder-note").textContent = note;
  $("found").replaceChildren(
    ...all.map((r) => {
      const [line, link] = [document.createElement("li"), document.createElement("a")];
      link.href = `/r/${r.id}`;
      link.append(make("b", r.name || r.couple), make("span", r.name ? `${r.couple}, ${r.when}` : r.when));
      line.append(link);
      return line;
    }),
  );
}
$("find").addEventListener("click", () => {
  sought.value = kept("nickname");
  found("");
  finder.showModal();
  sought.focus();
});
sought.addEventListener("input", () => found(""));
$("finder-close").addEventListener("click", () => finder.close());
$("finder-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = readName(sought.value);
  if (!name) return sought.focus();
  const res = await fetch(`/api/labels/${encodeURIComponent(name)}`).catch(() => null);
  const said = res?.ok ? ((await res.json().catch(() => null)) as { recaps: Found[] } | null) : null;
  if (readName(sought.value) !== name) return;
  if (said?.recaps.length === 1) return location.assign(`/r/${said.recaps[0]!.id}`);
  found(!said ? w.offline : said.recaps.length ? "" : w.findNone, said?.recaps);
});

async function copy(button: HTMLElement, text: string, after: string) {
  button.style.minWidth = `${button.offsetWidth}px`;
  await navigator.clipboard.writeText(text);
  button.textContent = w.copied;
  setTimeout(() => (button.textContent = after), 1800);
}
for (const id of ["copy", "take"]) {
  $(id).addEventListener("click", () =>
    copy($(id), prompt, w.copy).catch(() => {
      location.hash = "prompt";
      getSelection()?.selectAllChildren($("prompt"));
    }),
  );
}
$("correction").addEventListener("click", () => {
  const text = ["The site refused recap.json. Correct these points in the file and save it again:", ...faults.map((f) => `- ${f}`), `Take each number from your program, and leave out a field you can't count. The exact rules: ${location.origin}/recap.schema.json`].join("\n");
  void copy($("correction"), text, w.correction).catch(() => null);
});

const reading = () => location.hash === "#prompt";
async function follow() {
  $("reader").hidden = !reading();
  if (reading()) return $("prompt").focus({ preventScroll: true });
  const packed = location.hash.slice(1);
  if (packed.length < 20) return;
  history.replaceState(null, "", "/");
  offer(await unpack(packed).catch(() => null));
}
const shut = () => {
  if (reading()) history.back();
};
$("read").addEventListener("click", () => (reading() ? shut() : (location.hash = "prompt")));
$("close").addEventListener("click", shut);
$("shuffle").addEventListener("click", () => {
  if (!totals) return;
  draw();
  count();
});
addEventListener("hashchange", () => void follow());
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !who.open && !wrong.open && !finder.open) shut();
});
$<HTMLInputElement>("file").addEventListener("change", (e) => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (file) void file.text().then((text) => open(file.size, text), () => open(file.size, ""));
  input.value = "";
});
drops(() => w.drop, async (file) => open(file.size, file.size > LARGEST ? "" : await file.text().catch(() => "")));

if (reading()) history.replaceState(null, "", "/");
$("shuffle").setAttribute("aria-label", w.shuffle);
void follow();
const dropped = sent();
if (dropped) open(...dropped);
void fetch("/prompt.md")
  .then((r) => (r.ok ? r.text() : Promise.reject(new Error())))
  .then((text) => ($("prompt").textContent = prompt = text))
  .catch(() => refuse(w.offline, ""));
void fetch("/api/totals")
  .then((r) => r.json() as Promise<Totals>)
  .then((d) => {
    totals = d;
    count();
  })
  .catch(() => null);
