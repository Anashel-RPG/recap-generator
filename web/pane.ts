export const FAT = '"Bagel Fat One", "Arial Black", sans-serif';
const INK = "#17132e";

type Set = { lines: string[]; size: number; x: number; y: number; w: number; h: number };

const measurer = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
const LEAD = 0.92;
const APART = 0.05;
const PAPER = "#fff3da";

const wideOf = (l: string) => measurer.measureText(l).width + APART * 100 * Math.max(0, [...l].length - 1);

function letters(g: CanvasRenderingContext2D, lines: string[], size: number, x: number, y: number, each: (l: string, x: number, y: number) => void) {
  g.textAlign = "left";
  lines.forEach((line, row) => {
    const all = [...line];
    all.forEach((l, i) => {
      if (l !== " ") each(l, x + g.measureText(all.slice(0, i + 1).join("")).width - g.measureText(l).width + APART * size * i, y + size * (LEAD * row + 0.8));
    });
  });
}

function splits(text: string, most: number): string[][] {
  const parts = text.split(" ");
  const out: string[][] = [[text]];
  for (let n = 2; n <= Math.min(most, parts.length); n++) {
    let best: string[] = [];
    let least = Infinity;
    const cut = (from: number, left: number, lines: string[]) => {
      if (left === 1) {
        const all = [...lines, parts.slice(from).join(" ")];
        const longest = Math.max(...all.map((l) => l.length));
        if (longest < least) [least, best] = [longest, all];
        return;
      }
      for (let i = from + 1; i <= parts.length - left + 1; i++) cut(i, left - 1, [...lines, parts.slice(from, i).join(" ")]);
    };
    cut(0, n, []);
    out.push(best);
  }
  return out;
}

export function fit(text: string, wide: number, room: number, cap: number, most: number): { lines: string[]; size: number; w: number; h: number } {
  measurer.font = `100px ${FAT}`;
  let best = { lines: [text], size: 0, w: 0, h: 0 };
  for (const lines of splits(text, most)) {
    const w = Math.max(...lines.map(wideOf));
    const tail = measurer.measureText(lines.at(-1)!).actualBoundingBoxDescent / 100;
    const tall = LEAD * (lines.length - 1) + 0.8 + Math.max(tail, 0.04) + 0.09;
    const size = Math.min((wide / w) * 100, cap / (LEAD * lines.length), room / tall);
    if (size > best.size * 1.08) best = { lines, size, w: (w * size) / 100, h: size * tall };
  }
  return best;
}

export class Pane {
  private readonly g: CanvasRenderingContext2D;
  private set: Set | null = null;
  private W = 0;
  private H = 0;
  private dpr = 1;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.g = canvas.getContext("2d")!;
  }

  size(W: number, H: number) {
    this.dpr = Math.min(devicePixelRatio || 1, 2);
    this.W = W;
    this.H = H;
    this.canvas.width = Math.round(W * this.dpr);
    this.canvas.height = Math.round(H * this.dpr);
  }

  place(text: string, wide: number, room: number, cap: number, most: number) {
    const f = fit(text, wide, room, cap, most);
    this.set = { ...f, x: 0, y: 0 };
    return { w: f.w, h: f.h };
  }

  say(text: string) {
    if (this.set) this.set.lines = [text];
  }

  at(x: number, y: number) {
    if (this.set) Object.assign(this.set, { x, y });
  }

  clear() {
    this.g.setTransform(1, 0, 0, 1, 0, 0);
    this.g.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  draw(color: string, seen: boolean) {
    const { g, set: s, dpr, W, H } = this;
    if (!s) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.globalCompositeOperation = "source-over";
    g.fillStyle = color;
    g.fillRect(0, 0, W, H);
    g.font = `${s.size}px ${FAT}`;
    g.textBaseline = "alphabetic";
    g.lineJoin = "round";
    const each = (f: (l: string, x: number, y: number) => void) => letters(g, s.lines, s.size, s.x, s.y, f);
    const edge = Math.max(5, s.size * 0.034);
    g.fillStyle = g.strokeStyle = INK;
    g.lineWidth = edge * 2;
    for (let i = 8; i >= 0; i--) each((l, x, y) => g.strokeText(l, x + (edge * 2.4 * i) / 8, y + (edge * 2.4 * i) / 8));
    if (seen) {
      g.globalCompositeOperation = "destination-out";
      each((l, x, y) => g.fillText(l, x, y));
      g.globalCompositeOperation = "source-over";
      g.strokeStyle = PAPER;
      g.lineWidth = Math.max(3, s.size * 0.027);
      each((l, x, y) => g.strokeText(l, x, y));
    } else {
      g.fillStyle = PAPER;
      each((l, x, y) => g.fillText(l, x, y));
    }
  }
}
