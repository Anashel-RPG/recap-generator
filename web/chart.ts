import type { Axis } from "./couples";
import { FAT } from "./pane";
import type { Book, Chart } from "./story";

declare const PICTURES: Record<string, string>;
const BODY = '"Plus Jakarta Sans Variable", system-ui, sans-serif';
const [INK, PAPER] = ["#17132e", "#fff3da"];
const thick = (words: number) => 0.075 + 0.36 * Math.sqrt(words / 264_493);

const el = (tag: string, className = "", text = "") => Object.assign(document.createElement(tag), { className, textContent: text });
const at = (e: HTMLElement, name: string, v: string | number) => (e.style.setProperty(name, String(v)), e);

export function radar(g: CanvasRenderingContext2D, axes: Axis[], x: number, y: number, wide: number, high: number, type: number, grow = 1) {
  g.font = `800 ${type}px ${BODY}`;
  const lines = axes.map(([, , name]) => name.split("\n"));
  const label = Math.max(...lines.flat().map((t) => g.measureText(t).width));
  const r = Math.max(16, Math.min(high / 2 - type * 3.3, (wide / 2 - label - type * 0.75) / 0.87));
  const spoke = (i: number, far: number): [number, number] => {
    const turn = (i / axes.length) * Math.PI * 2 - Math.PI / 2;
    return [x + Math.cos(turn) * far, y + Math.sin(turn) * far];
  };
  const shape = (far: (i: number) => number) => {
    g.beginPath();
    axes.forEach((_, i) => g.lineTo(...spoke(i, far(i))));
    g.closePath();
  };
  g.save();
  g.strokeStyle = g.fillStyle = INK;
  g.lineJoin = "round";
  g.lineWidth = Math.max(1.5, r * 0.012);
  g.globalAlpha = 0.45;
  for (const ring of [1 / 3, 2 / 3, 1]) {
    shape(() => r * ring);
    g.stroke();
  }
  axes.forEach((_, i) => {
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(...spoke(i, r));
    g.stroke();
  });
  g.globalAlpha = 1;
  const reach = (i: number) => r * Math.max(axes[i]![0], 0.05) * grow;
  shape(reach);
  g.fillStyle = PAPER;
  g.fill();
  g.lineWidth = Math.max(4, r * 0.045);
  g.stroke();
  const top = [...axes].sort((a, b) => b[0] - a[0]).slice(0, 2);
  g.fillStyle = INK;
  axes.forEach((a, i) => {
    g.beginPath();
    g.arc(...spoke(i, reach(i)), r * (top.includes(a) ? 0.095 : 0.05), 0, 7);
    g.fill();
  });
  g.globalAlpha = Math.min(1, Math.max(0, grow * 2 - 1));
  g.textBaseline = "alphabetic";
  axes.forEach(([, value], i) => {
    const [px, py] = spoke(i, r);
    const side = Math.abs(px - x) < r * 0.2 ? 0 : px > x ? 1 : -1;
    g.textAlign = side > 0 ? "left" : side ? "right" : "center";
    const left = px + side * type * 0.7;
    const line = side ? py + type * (0.1 - 0.5 * (lines[i]!.length - 1)) : py < y ? py - type * (0.6 + 1.15 * lines[i]!.length) : py + type * 1.75;
    g.font = `${type * 1.5}px ${FAT}`;
    g.fillText(value, left, line);
    g.font = `800 ${type}px ${BODY}`;
    lines[i]!.forEach((t, k) => g.fillText(t, left, line + type * 1.15 * (k + 1)));
  });
  g.restore();
}

export function draw(c: Exclude<Chart, { kind: "radar" }>): HTMLElement {
  if (c.kind === "chat") {
    const box = el("div", "chart chat");
    c.said.forEach(([who, words], i) => {
      const long = typeof words === "number";
      const said = at(el("p", long ? `${who} long` : who, long ? "" : words), "--i", i);
      if (long) for (let k = 0; k < Math.min(words / 8, innerWidth < innerHeight ? 74 : 150); k++) said.append(at(at(el("i"), "--w", 1 + ((k * k * 31 + k * 17) % 23) / 3), "--k", k));
      box.append(said);
    });
    return box;
  }
  if (c.kind === "bars") {
    const box = el("div", "chart bars");
    const most = Math.max(...c.values.filter(Number.isFinite), 1e-9);
    const plot = el("div", "plot");
    c.values.forEach((v, i) => {
      const bar = at(at(el("div", c.on.includes(i) ? "bar-on" : ""), "--h", Number.isFinite(v) ? Math.max(v / most, 0.012) : 0), "--i", i);
      bar.append(el("i"));
      plot.append(bar);
    });
    const foot = el("div", "ends");
    for (const [value, when] of c.ends) {
      const end = el("p");
      end.append(el("b", "", value), el("span", "", when));
      foot.append(end);
    }
    box.append(plot, foot);
    return box;
  }
  if (c.kind === "duel") {
    const box = el("div", `chart duel${c.rows.length > 3 ? " many" : ""}${c.of ? " share" : ""}`);
    const most = c.of ?? Math.max(...c.rows.map((r) => r[1]), 1);
    c.rows.forEach(([name, v, text], i) => {
      const row = at(at(el("div"), "--w", Math.max(v / most, 0.006)), "--i", i);
      const words = el("p");
      words.append(el("b", "", name), el("span", "", text));
      row.append(words, el("i"));
      box.append(row);
    });
    return box;
  }
  if (c.kind === "books") {
    const box = el("div", "chart books");
    let base = 0.14;
    const put = ([key, words]: Book, i: number, kind: "flat" | "stand") => {
      const img = Object.assign(at(at(at(document.createElement("img"), "--i", i), "--y", base), "--x", i % 2 ? 0.03 : -0.03), { src: PICTURES[`book-${key}-${kind}`]!, alt: "", className: kind });
      base += thick(words) * 0.974;
      box.append(img);
    };
    c.pile.forEach((b, i) => put(b, i, "flat"));
    at(box, "--all", base + 1.72);
    put(c.stand, c.pile.length, "stand");
    return box;
  }
  if (c.kind === "dots") {
    const box = el("div", "chart dots");
    const grid = el("div", "grid");
    const wide = Math.ceil(Math.sqrt(c.all * 3.4));
    grid.style.setProperty("--n", String(wide));
    for (let i = 0; i < c.all; i++) grid.append(at(el("i", i < c.some ? "some" : ""), "--i", i));
    const words = el("p");
    const [a, b] = [el("span", "key some", `${c.some} on ${c.words[0]}`), el("span", "key", `${c.all} ${c.words[1]}`)];
    words.append(a, b);
    box.append(grid, words);
    return box;
  }
  const box = el("div", "chart mirror");
  const most = Math.max(...c.up, ...c.down, 1);
  const plot = el("div", "plot");
  c.up.forEach((v, i) => {
    const col = at(at(at(el("div"), "--u", v / most), "--d", (c.down[i] ?? 0) / most), "--i", i);
    col.append(el("i"), el("u"));
    plot.append(col);
  });
  at(plot, "--split", Math.max(...c.up, 1) / (Math.max(...c.up, 1) + Math.max(...c.down, 1)));
  box.append(el("b", "", c.words[0]), plot, el("b", "", c.words[1]));
  return box;
}
