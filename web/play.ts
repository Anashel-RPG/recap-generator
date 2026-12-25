import type { Counts } from "../src/counts";
import { draw, radar } from "./chart";
import { drops, send } from "./drop";
import { example } from "./example";
import { FAT, Pane } from "./pane";
import { poster } from "./poster";
import { n, opening, period, teasers, tell, whose, type Said, type Slide } from "./story";
import { words as w } from "./words";

declare const PICTURES: Record<string, string>;
type Shot = { view: HTMLCanvasElement; crop: HTMLCanvasElement };

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, text = "", className = ""): HTMLElementTagNameMap[K] => Object.assign(document.createElement(tag), { textContent: text, className });
const clamp = (v: number, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const out = (x: number) => 1 - (1 - x) ** 3;
const smooth = (x: number) => x * x * (3 - 2 * x);
const curl = (s: string) => s.replace(/(\p{L})'(?=\p{L})/gu, "$1’");

const COLORS = ["#ffd23f", "#a184ff", "#86ecb9", "#ff7350", "#96deff", "#f877b6", "#cdf05f", "#5ea6ff", "#ffc299", "#2bbcae"];
const ICON = { stop: "M3 3l10 10M13 3L3 13", before: "M10 2L4 8l6 6", after: "M6 2l6 6-6 6" };
const MIDDLE: Record<string, number> = {
  talk: 0.45, away: 0.46, fixed: 0.47, stop: 0.52, sofa: 0.45,
  "month-02": 0.4, "month-03": 0.53, "month-06": 0.32, "month-08": 0.55, "month-09": 0.55, "month-10": 0.42, "month-12": 0.62,
};
const [TIDE, SETTLED, DRIFT, STAY] = [0.95, 1.5, 9, 3.3];
const [FIRST, EVERY, FALL] = [TIDE * 0.8, 0.42, 0.42];
const [PANEL, TOLD, DONE] = [2.1, 2.9, 5];
const still = matchMedia("(prefers-reduced-motion: reduce)");
const touch = matchMedia("(hover: none)");
const narrow = matchMedia("(max-width: 860px)");

const id = location.pathname.match(/^\/r\/([a-z2-9]{16})$/)?.[1] ?? "";
let counts: Counts | null = null;
let mine = false;
let sample = false;
let slides: Slide[] = [];
const shots = new Map<string, Shot>();

const kept = (name: string) => {
  try {
    return localStorage.getItem(name) ?? "";
  } catch {
    return "";
  }
};
const big = (s: Slide, v = s.big) => (typeof v === "number" ? n(v) : v);
const color = (i: number) => COLORS[slides.slice(0, i).filter((s) => s.big !== "").length % COLORS.length]!;

function find(): Counts | null {
  const sent = document.getElementById("counts")?.textContent;
  mine = !!id && !!kept(`recap:${id}`);
  sample = !id && location.hash === "#example";
  return sent ? (JSON.parse(sent) as Counts) : sample ? (example as unknown as Counts) : null;
}

const box = $<HTMLDialogElement>("ask");
function ask(word: string, yes: string, no: string): Promise<string> {
  $("ask-word").textContent = word;
  $("ask-yes").textContent = yes;
  $("ask-no").textContent = no;
  $("ask-no").hidden = !no;
  box.returnValue = "";
  box.showModal();
  return new Promise((done) => box.addEventListener("close", () => done(box.returnValue), { once: true }));
}
$("ask-yes").addEventListener("click", () => box.close("yes"));
$("ask-no").addEventListener("click", () => box.close("no"));
box.addEventListener("click", (e) => {
  if (e.target === box) box.close("");
});

async function begin() {
  if (!id && location.hash !== "#example") return location.replace(`/${location.hash}`);
  $("home").textContent = w.home;
  counts = find();
  if (!counts) {
    $("title").textContent = w.lost;
    const view = make("img");
    view.src = PICTURES.home!;
    view.alt = "";
    $("wall").replaceChildren(view);
    return;
  }
  retell();
  $("when").textContent = sample ? `${w.sample}, ${period(counts)}` : period(counts);
  $("lead").textContent = curl(opening);
  $("play").textContent = w.play;
  if (!$("tease").children.length) $("tease").replaceChildren(...teasers(counts).map(([value, name]) => {
    const cell = make("p");
    cell.append(make("b", value), make("span", name));
    return cell;
  }));
  dress();
  await document.fonts.load(`40px ${FAT}`, "0123456789").catch(() => null);
  wall();
  await Promise.all(scenes().map(load));
  $("play").hidden = $("save").hidden = false;
}

function retell() {
  slides = tell(counts!).map((s) => ({ ...s, text: curl(s.text), more: s.more && curl(s.more), chart: s.chart?.kind === "chat" ? { ...s.chart, said: s.chart.said.map(([who, v]): Said => [who, typeof v === "string" ? curl(v) : v]) } : s.chart }));
  $("title").textContent = whose(counts!);
  document.title = `${whose(counts!)}, ${counts!.year}`;
}

function dress() {
  for (const at of ["share", "share-end"]) {
    $(at).textContent = w.share;
    $(at).hidden = sample;
  }
  for (const at of ["save", "save-end"]) $(at).textContent = w.save;
  $("yours").textContent = w.yours;
  $("yours").hidden = mine;
  $("again").hidden = !mine && !sample;
  $("note").textContent = sample ? w.invented : "";
}

const bring = async (name: string): Promise<HTMLImageElement | null> => {
  const img = make("img");
  img.src = PICTURES[name]!;
  await img.decode().catch(() => null);
  return img.naturalWidth ? img : null;
};

const scenes = () => slides.filter((s, i) => slides.findIndex((x) => x.picture === s.picture) === i);
const books = new Map<string, HTMLImageElement>();

async function load(s: Slide) {
  const pile = slides.find((x) => x.key === "words")?.chart;
  const names = s === slides[0] && pile?.kind === "books" ? [...pile.pile.map(([k]) => `book-${k}-flat`), `book-${pile.stand[0]}-stand`] : [];
  const [img] = await Promise.all([bring(s.picture), ...names.map(async (name) => {
    const book = await bring(name);
    if (book) books.set(name, book);
  })]);
  if (!img) return;
  const [view, crop] = [make("canvas"), make("canvas")];
  [view.width, view.height] = [img.naturalWidth, img.naturalHeight];
  view.getContext("2d")!.drawImage(img, 0, 0);
  [crop.width, crop.height] = [640, 420];
  const sw = img.naturalWidth / 1.1;
  const sh = (sw * crop.height) / crop.width;
  crop.getContext("2d")!.drawImage(view, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) * 0.3, sw, sh, 0, 0, crop.width, crop.height);
  shots.set(s.picture, { view, crop });
  $("wall").querySelector(`[data-key="${s.picture}"]`)?.prepend(crop);
}

function wall() {
  const place = $("wall");
  const tiles = scenes().filter((s) => !s.letter);
  let [rows, least] = [1, Infinity];
  if (narrow.matches) rows = Math.ceil(tiles.length / 2);
  else
  for (let r = 1; r <= tiles.length; r++) {
    if (r < tiles.length && place.clientWidth / Math.ceil(tiles.length / r) < 150) continue;
    const off = Math.abs(Math.log((place.clientWidth * r * r) / (tiles.length * Math.max(place.clientHeight, 1)) / 1.35));
    if (off < least) [least, rows] = [off, r];
  }
  if (place.dataset.rows === String(rows)) return;
  place.dataset.rows = String(rows);
  const few = Math.floor(tiles.length / rows);
  let at = 0;
  place.replaceChildren(
    ...Array.from({ length: rows }, (_, r) => {
      const row = make("div");
      const many = few + (r >= rows - (tiles.length % rows) ? 1 : 0);
      tiles.slice(at, at + many).forEach((s) => {
        const i = slides.indexOf(s);
        const tile = make("button", "", s.guess ? "tile secret" : "tile");
        tile.dataset.key = s.picture;
        tile.style.setProperty("--c", color(i));
        tile.setAttribute("aria-label", s.guess ? `${w.guess}. ${s.guess.ask}` : s.text);
        if (s.guess) tile.append(make("span", w.guess, "ask"));
        tile.addEventListener("click", () => play(i));
        const crop = shots.get(s.picture)?.crop;
        if (crop) tile.prepend(crop);
        row.append(tile);
      });
      at += many;
      return row;
    }),
  );
}

async function share(button: HTMLElement) {
  const url = `${location.origin}/r/${id}`;
  if (touch.matches && navigator.share) return void (await navigator.share({ title: document.title, url }).catch(() => null));
  button.style.minWidth = `${button.offsetWidth}px`;
  try {
    await navigator.clipboard.writeText(url);
    button.textContent = w.shared;
    setTimeout(() => (button.textContent = w.share), 1800);
  } catch {
    await ask(url, w.close, "");
  }
}

async function save() {
  const i = slides.findIndex((s) => s.key === "both");
  const s = slides[i]!;
  const shot = shots.get(s.picture);
  const made = poster(s, w.category(s.letter!), shot?.view, color(i), location.host, counts!.name);
  const blob = await new Promise<Blob | null>((done) => made.toBlob(done, "image/png"));
  if (!blob) return;
  const file = new File([blob], `my-year-with-ai-${counts!.year}.png`, { type: "image/png" });
  if (touch.matches && navigator.canShare?.({ files: [file] })) return void (await navigator.share({ files: [file] }).catch(() => null));
  const a = make("a");
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

const show = $("show");
const stage = $("stage");
const fact = $("fact");
const graph = $("graph");
const foot = $("foot");
const chip = $("chip");
const quiz = $("quiz");
const hand = $("hand");
const marks = $("marks");
const pane = new Pane($<HTMLCanvasElement>("pane"));
let [at, t, W, H] = [0, 0, 0, 0];
let [playing, stale] = [false, true];
const guessed = new Map<string, string>();
let slack = 0;
let pan: number | null = null;
let past: HTMLElement | null = null;
const rested = new Map<string, number>();
let moving = false;
let floor = [0, 0];
let hold: { x: number; at: number; pan: number; moved: boolean } | null = null;
let last = 0;

const slide = () => slides[at]!;
const seen = (s: Slide) => shots.get(s.picture)?.view;
const pictured = () => slide().big === "";
const asks = () => !!slide().guess && !guessed.has(slide().key);
const paired = () => !!slide().letter;
const landing = (i: number) => FIRST + i * EVERY + FALL;
function length(s: Slide): number {
  if (s.letter) return DONE;
  if (s.big === "") return DRIFT;
  return s.chart?.kind === "books" ? landing(s.chart.pile.length) + 0.7 : SETTLED;
}
function reached(s: Slide): number {
  if (s.chart?.kind !== "books" || typeof s.big !== "number") return 0;
  const goals = [0, ...s.chart.pile.map((b) => b[1]), s.big];
  const i = goals.findIndex((_, k) => k > 0 && t < landing(k - 1));
  if (i < 0) return s.big;
  const p = clamp(1 - (landing(i - 1) - t) / (i === 1 ? FALL : EVERY));
  return goals[i - 1]! + (goals[i]! - goals[i - 1]!) * p * p;
}
const closing = () => at === slides.length - 1;

function snug() {
  chip.style.width = "";
  const range = document.createRange();
  range.selectNodeContents(chip);
  const lines = [...range.getClientRects()].map((r) => r.width);
  const { paddingLeft, paddingRight } = getComputedStyle(chip);
  if (lines.length) chip.style.width = `${Math.ceil(Math.max(...lines) + parseFloat(paddingLeft) + parseFloat(paddingRight)) + 1}px`;
}

function layout() {
  [W, H] = [show.clientWidth, show.clientHeight];
  pane.size(W, H);
  fact.hidden = pictured() || paired();
  if (paired()) return seat();
  if (pictured()) return snug();
  const s = slide();
  const upright = W < H;
  const edge = clamp(W * 0.055, 22, 96);
  const top = hand.offsetTop + (upright ? 46 + clamp(H * 0.02, 10, 28) : 0);
  const low = upright ? 104 : clamp(H * 0.08, 24, 84);
  const beside = !!s.chart && !upright;
  const pile = s.chart?.kind === "books";
  const col = beside ? W * (s.chart!.kind === "chat" ? 0.53 : pile ? 0.58 : 0.5) - edge : W - edge * 2;
  const under_ = top;
  const free = H - under_ - low;
  const gap = clamp(H * 0.045, 14, 44);
  fact.style.width = `${s.chart ? Math.min(col, 900) : col}px`;
  graph.hidden = !s.chart;
  if (upright) graph.style.width = `${col}px`;
  const bubbles = [...(graph.querySelector(".chat")?.children ?? [])] as HTMLElement[];
  const chat = bubbles.reduce((sum, b) => sum + b.offsetHeight, 0) + Math.max(0, bubbles.length - 1) * clamp(H * 0.044, 20, 58);
  floor = [Math.max(floor[0]!, fact.offsetHeight), Math.max(floor[1]!, chat)];
  const tall = upright && s.chart ? (floor[1] || (pile ? clamp(free * 0.5, 180, 520) : clamp(free * 0.38, 130, 330))) : 0;
  const rest = gap + floor[0]! + (tall ? gap * 1.4 + tall : 0);
  const word = big(s);
  const single = /\d/.test(word) && s.key !== "cast";
  const set = pane.place(word, col, Math.max(free - rest, 56), H * (upright ? 0.26 : !single ? 0.5 : s.chart ? 0.38 : 0.56), single ? 1 : 3);
  const y = under_ + Math.max(0, (free - set.h - rest) / 2);
  pane.at(edge, y);
  fact.style.transform = `translate(${edge}px, ${y + set.h + gap}px)`;
  if (!s.chart) return;
  const wide = upright ? col : W - edge * 2 - col - clamp(W * 0.05, 30, 90);
  const high = upright ? tall : pile ? H * 0.9 : Math.min(free, H * 0.6);
  graph.style.width = `${wide}px`;
  graph.style.height = `${high}px`;
  graph.style.left = `${upright ? edge : W - edge - wide}px`;
  graph.style.top = `${upright ? y + set.h + gap + floor[0]! + gap * 1.4 : pile ? H * 0.965 - high : under_ + (free - high) / 2}px`;
}

const room = () => (W < H ? { w: W, h: H * 0.33 } : { w: W * 0.52, h: H });
const web = $<HTMLCanvasElement>("radar");
function seat() {
  const { w, h } = room();
  const upright = W < H;
  const told = $("told");
  const edge = clamp(W * 0.032, 20, 60);
  told.style.setProperty("--edge", `${edge}px`);
  Object.assign(told.style, upright ? { left: `${edge}px`, width: `${W - edge * 2}px`, top: `${h + 26}px`, height: `${H - h - 26 - 18}px` } : { left: `${w + edge * 1.35}px`, width: `${W - w - edge * 2.35}px`, top: "64px", height: `${H - 64 - clamp(H * 0.035, 20, 40)}px` });
  const dpr = Math.min(devicePixelRatio || 1, 2);
  [web.width, web.height] = [Math.round(web.clientWidth * dpr), Math.round(web.clientHeight * dpr)];
}
function shore(open: number, lift: number): string {
  const { w, h } = room();
  const upright = W < H;
  const [long, from, to] = upright ? [W, H + 40, h] : [H, W + 40, w];
  const line = Array.from({ length: 41 }, (_, i) => {
    const along = (i / 40) * long;
    const across = from + (to - from) * open - lift + Math.min(W, H) * 0.02 * Math.sin((i / 40) * 9 + open * 5);
    return upright ? `${along.toFixed(1)}px ${across.toFixed(1)}px` : `${across.toFixed(1)}px ${along.toFixed(1)}px`;
  });
  return `polygon(${line.join(", ")}, ${upright ? `${W}px ${H}px, 0 ${H}px` : `${W}px ${H}px, ${W}px 0`})`;
}
function unveil() {
  const s = slide();
  const open = smooth(clamp((t - PANEL) / 0.8));
  const [ink, foam, sea] = [...$("pair").querySelectorAll<HTMLElement>(":scope > i")];
  const thick = clamp(Math.min(W, H) * 0.012, 6, 14);
  ink!.style.clipPath = shore(open, thick * 1.45);
  foam!.style.clipPath = shore(open, thick);
  sea!.style.clipPath = shore(open, 0);
  sea!.style.background = color(at);
  $("told").classList.toggle("on", t >= TOLD);
  $("told").style.visibility = t >= TOLD ? "visible" : "hidden";
  if (s.chart?.kind !== "radar" || !web.width) return;
  const g = web.getContext("2d")!;
  const dpr = web.width / Math.max(web.clientWidth, 1);
  const [wide, high] = [web.clientWidth, web.clientHeight];
  const type = clamp(Math.min(wide / 30, high / 17), 13, 24);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, wide, high);
  const p = clamp((t - TOLD - 0.7) / 0.9);
  const grow = p <= 0 ? 0 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2;
  radar(g, s.chart.axes, wide / 2, high / 2, wide, high, type, grow);
}

function pose(c: HTMLCanvasElement, p: number, s: Slide): string {
  const k = Math.max(W / c.width, H / c.height);
  const [wide, high] = [c.width * k, c.height * k];
  if (s.letter) {
    slack = 0;
    const { w, h } = room();
    const open = smooth(clamp((t - PANEL) / 0.8));
    const less = Math.max((w + 30) / c.width, (h + 30) / c.height);
    const now = k * (1.05 - 0.05 * clamp(t / PANEL)) + (less - k) * open;
    const [x0, y0, x1, y1] = [W / 2, H / 2, w / 2, h / 2];
    const lift = 0.5 - 0.06 * (H > W ? 1 : 0);
    return `translate(${clamp(x0 + (x1 - x0) * open - 0.5 * c.width * now, W * (1 - open) + (w + 30) * open - c.width * now, 0)}px, ${clamp(y0 + (y1 - y0) * open - lift * c.height * now, H * (1 - open) + (h + 30) * open - c.height * now, 0)}px) scale(${now})`;
  }
  slack = wide - W > W * 0.3 ? wide - W : 0;
  const from = clamp(((MIDDLE[s.picture.replace(/-(?:chatgpt|gemini)$/, "")] ?? 0.5) * wide - W / 2) / Math.max(slack, 1), 0.15, 0.85);
  const far = (s.moves ? 0.08 : 0.24) * (from > 0.6 ? -1 : 1);
  if (slack) return `translate(${pan ?? -slack * (still.matches ? from : clamp(from + far * (1 - p)))}px, ${(H - high) / 2}px) scale(${k})`;
  if (s.close) {
    const q = still.matches ? 1 : p;
    const near = 1.55 - 0.55 * q;
    const [x, y] = [W / 2 - 0.5 * wide * near, H * 0.52 - (0.27 + 0.21 * q) * high * near];
    return `translate(${clamp(x, W - wide * near, 0)}px, ${clamp(y, H - high * near, 0)}px) scale(${k * near})`;
  }
  const z = still.matches ? 1 : 1.08 - 0.08 * p;
  const over = high * z - H;
  return `translate(${(W - wide * z) / 2}px, ${-over * 0.35}px) scale(${k * z})`;
}

const waves = (rise: number, down = 0) => {
  const wave = H * 0.07 * Math.sin(Math.PI * rise);
  return Array.from({ length: 49 }, (_, i): [number, number] => [(i * W) / 48, H * (1 - rise) + down + wave * Math.sin((i / 48) * 8 + rise * 4)]);
};
const spots = (all: [number, number][]) => all.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(", ");
const tide = (rise: number) => `polygon(0 -20px, ${spots(waves(rise))}, ${W}px -20px)`;
const crest = (rise: number, from: number, to: number) => `polygon(${spots(waves(rise, from))}, ${spots(waves(rise, to).reverse())})`;

function render() {
  const s = slide();
  const picture = pictured();
  if (past) {
    const rise = smooth(clamp(t / TIDE));
    const thick = clamp(H * 0.03, 14, 34) * Math.sin(Math.PI * clamp(rise, 0.12, 0.88));
    const [body, ink, foam] = [...past.children] as HTMLElement[];
    body!.style.clipPath = tide(rise);
    ink!.style.clipPath = crest(rise, -2, thick * 1.5);
    foam!.style.clipPath = crest(rise, thick * 0.25, thick * 1.25);
    if (rise >= 1) {
      past.remove();
      past = null;
    }
  }
  const view = seen(s);
  if (view) {
    const p = picture ? smooth(clamp(t / (s.moves ? STAY : W < H ? DRIFT / 2 : DRIFT))) : (rested.get(s.picture) ?? 1);
    if (picture) rested.set(s.picture, p);
    view.style.transform = pose(view, p, s);
  }
  $("pair").hidden = !paired();
  if (paired()) unveil();
  if (s.chart?.kind === "books") pane.say(n(reached(s)));
  if (picture || paired()) pane.clear();
  else pane.draw(color(at), !!view);
  fact.hidden = picture || paired();
  fact.classList.toggle("ended", t >= length(s) - 0.6);
  graph.hidden = picture || paired() || !s.chart;
  if (!picture && t >= TIDE * 0.8) graph.classList.add("on");
  const come = out(clamp((t - TIDE * 0.7) / 0.35));
  const asking = asks();
  foot.style.opacity = String(asking || !picture ? 0 : come);
  foot.style.visibility = come > 0 && !asking && picture ? "visible" : "hidden";
  quiz.style.opacity = String(asking ? come : 0);
}

function speak() {
  const s = slide();
  const asking = asks();
  const said = guessed.get(s.key);
  const verdict = (words: string) => (s.guess && said ? `${said === s.guess.answer ? "Yes, it" : "No, it"}${words.slice(2)}` : words);
  if (paired()) {
    $("tag").textContent = w.category(s.letter!);
    $("pair-name").textContent = big(s);
    $("pair-text").textContent = s.text;
  } else if (!pictured()) {
    fact.replaceChildren(s.text, ...(s.more ? [" ", make("span", s.more, s.chart?.kind === "books" ? "late" : "")] : []));
    graph.classList.remove("on");
    const chart = s.chart && s.chart.kind !== "radar" ? draw(s.chart) : null;
    graph.replaceChildren(...(chart ? [chart] : []));
  }
  chip.hidden = !pictured();
  chip.textContent = verdict(s.text);
  quiz.hidden = !asking;
  stage.classList.toggle("blurred", asking);
  stage.classList.toggle("light", !pictured() && !paired());
  if (quiz.hidden) return;
  $("quiz-ask").textContent = s.guess!.ask;
  $("guess").replaceChildren(
    ...s.guess!.options.map((o) => {
      const b = make("button", o, "go second");
      b.addEventListener("click", () => answer(o));
      return b;
    }),
  );
}

function answer(said: string) {
  const s = slide();
  guessed.set(s.key, said);
  speak();
  snug();
  stale = true;
}

function steps() {
  const { part } = slide();
  [...marks.children].forEach((m, j) => {
    const mine_ = slides.flatMap((s, i) => (s.part === j ? [i] : []));
    const done = j < part ? 1 : j > part ? 0 : (mine_.indexOf(at) + 1) / mine_.length;
    (m.querySelector("b") as HTMLElement).style.transform = `translateX(${done === 1 ? 0 : done ? -100 * (1 - done) : -101}%)`;
  });
  const end = closing();
  $("before").classList.toggle("off", at === 0);
  $("after").classList.toggle("off", end);
}

function leave() {
  past?.remove();
  past = make("div", "", "past");
  const body = make("div");
  past.append(body, make("i", "", "ink"), make("i", "", "foam"));
  const copied = (from: HTMLCanvasElement, name = "") => {
    const copy = make("canvas", "", name);
    [copy.width, copy.height] = [from.width, from.height];
    if (from.width) copy.getContext("2d")!.drawImage(from, 0, 0);
    copy.style.transform = from.style.transform;
    return copy;
  };
  const view = seen(slide());
  if (view) {
    const under = make("div", "", stage.className);
    under.append(copied(view));
    body.append(under);
  }
  if (pictured()) body.append(foot.cloneNode(true));
  else if (paired()) {
    const copy = $("pair").cloneNode(true) as HTMLElement;
    copy.querySelector("canvas")!.replaceWith(copied(web));
    body.append(copy);
  } else body.append(copied(pane.canvas, "pane"), fact.cloneNode(true), ...(graph.hidden ? [] : [graph.cloneNode(true)]));
  for (const e of past.querySelectorAll("[id]")) e.removeAttribute("id");
  marks.before(past);
}

function go(to: number, settled = false) {
  const quick = settled || still.matches || !stage.children.length;
  if (quick) {
    past?.remove();
    past = null;
  } else leave();
  const same = slide().picture === slides[to]!.picture;
  at = to;
  moving = !settled && !still.matches && !!slide().moves;
  floor = [0, 0];
  t = past ? 0 : settled || still.matches ? (pictured() ? SETTLED : length(slide())) : TIDE;
  if (!same) pan = null;
  stale = true;
  const view = seen(slide());
  stage.replaceChildren(...(view ? [view] : []));
  $("pair").hidden = !paired();
  speak();
  steps();
  layout();
  render();
}

function sign(button: HTMLElement, icon: keyof typeof ICON, word: string) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", ICON[icon]);
  svg.append(path);
  button.replaceChildren(svg);
  button.setAttribute("aria-label", word);
}

const forward = () => {
  if (asks()) answer("");
  else if (!closing()) go(at + 1);
  else if (t < TOLD) t = TOLD;
};
const back = () => {
  if (at > 0) go(at - 1, true);
};

function tick(now: number) {
  if (!playing) return;
  const dt = clamp((now - last) / 1000, 0, 0.1);
  last = now;
  const end = length(slide());
  if (!hold && (t < end || stale)) {
    t = Math.min(end, t + dt);
    stale = false;
    render();
  }
  if (moving && !hold && t >= STAY) go(at + 1);
  requestAnimationFrame(tick);
}

function play(from: number) {
  if (playing || $("play").hidden) return;
  playing = true;
  guessed.clear();
  show.hidden = false;
  history.pushState(null, "");
  marks.replaceChildren(
    ...slides.filter((s, i) => s.part !== slides[i - 1]?.part).map((s) => {
      const b = make("button");
      b.setAttribute("aria-label", s.text);
      const line = make("i");
      line.append(make("b"));
      b.append(line);
      b.addEventListener("click", () => go(slides.indexOf(s)));
      return b;
    }),
  );
  sign($("stop"), "stop", w.close);
  sign($("before"), "before", w.before);
  sign($("after"), "after", w.after);
  $("again").textContent = w.again;
  (document.activeElement as HTMLElement | null)?.blur();
  stage.replaceChildren();
  rested.clear();
  at = 0;
  go(from);
  last = performance.now();
  requestAnimationFrame(tick);
}

function stop() {
  if (!playing) return;
  playing = false;
  history.back();
}

function shut() {
  playing = false;
  show.hidden = true;
  stage.replaceChildren();
  if (box.open) box.close("");
}

addEventListener("popstate", () => {
  if (!show.hidden) shut();
});
addEventListener("hashchange", () => location.reload());
addEventListener("resize", () => {
  if (slides.length) wall();
  if (playing && marks.children.length) {
    layout();
    render();
  }
});
addEventListener("keydown", (e) => {
  if (!playing || box.open || !marks.children.length) return;
  if (e.key === "Escape") stop();
  else if (e.key === "ArrowRight" || (e.key === " " && !(e.target instanceof HTMLButtonElement))) forward();
  else if (e.key === "ArrowLeft") back();
  else return;
  e.preventDefault();
});
show.addEventListener("pointermove", (e) => {
  if (!hold) return;
  const dx = e.clientX - hold.x;
  if (Math.abs(dx) > 8) hold.moved = true;
  if (hold.moved && slack && pictured()) {
    moving = false;
    pan = clamp(hold.pan + dx, -slack, 0);
    render();
  }
});
show.addEventListener("pointerdown", (e) => {
  if ((e.target as Element).closest("button, a")) return;
  hold = { x: e.clientX, at: performance.now(), pan: new DOMMatrix(seen(slide())?.style.transform || "none").e, moved: false };
  show.setPointerCapture(e.pointerId);
});
show.addEventListener("pointerup", (e) => {
  const was = hold;
  hold = null;
  if (!was || was.moved || performance.now() - was.at > 400) return;
  if (e.clientX < W * 0.28) back();
  else forward();
});
show.addEventListener("pointercancel", () => (hold = null));

const tap = (name: string, act: () => unknown) =>
  $(name).addEventListener("click", (e) => {
    if (e.detail) (e.currentTarget as HTMLElement).blur();
    void act();
  });
tap("play", () => play(0));
tap("before", back);
tap("after", forward);
tap("stop", stop);
tap("again", () => {
  guessed.clear();
  go(0);
});
tap("share", () => share($("share")));
tap("share-end", () => share($("share-end")));
tap("save", save);
tap("save-end", save);
drops(() => w.drop, send);

void begin();
