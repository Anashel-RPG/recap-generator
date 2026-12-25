import { radar } from "./chart";
import { FAT, fit } from "./pane";
import type { Slide } from "./story";

const BODY = '"Plus Jakarta Sans Variable", system-ui, sans-serif';
const [INK, PAPER] = ["#17132e", "#fff3da"];

function wrap(g: CanvasRenderingContext2D, text: string, wide: number): string[] {
  const lines = [""];
  for (const word of text.split(" ")) {
    const next = `${lines.at(-1)} ${word}`.trim();
    if (g.measureText(next).width > wide) lines.push(word);
    else lines[lines.length - 1] = next;
  }
  return lines;
}

export function poster(s: Slide, tag: string, picture: HTMLCanvasElement | undefined, color: string, site: string, by = ""): HTMLCanvasElement {
  const [W, H, foot, shore] = [1600, 900, 74, 812];
  const [left, right, low] = [shore + 58, W - 50, H - foot];
  const c = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const g = c.getContext("2d")!;
  const big = String(s.big);
  if (picture) {
    const [wide, high] = [shore + 30, low];
    const k = Math.max(wide / picture.width, high / picture.height);
    const [w, h] = [wide / k, high / k];
    g.drawImage(picture, (picture.width - w) / 2, (picture.height - h) * 0.44, w, h, 0, 0, wide, high);
  }
  for (const [tone, lift] of [[INK, 21], [PAPER, 15], [color, 0]] as const) {
    g.fillStyle = tone;
    g.beginPath();
    g.moveTo(W, 0);
    for (let y = 0; y < low + 10; y += 10) g.lineTo(shore - lift + 13 * Math.sin((y / low) * 9), y);
    g.lineTo(W, low + 10);
    g.fill();
  }
  let y = 44;
  g.textBaseline = "alphabetic";
  g.font = `32px ${FAT}`;
  g.fillStyle = INK;
  g.beginPath();
  g.roundRect(left, y, g.measureText(tag).width + 48, 58, 29);
  g.fill();
  g.fillStyle = PAPER;
  g.fillText(tag, left + 24, y + 40);
  y += 58 + 22;
  const single = fit(big, right - left, 400, 400, 1);
  const set = single.size >= 80 ? single : fit(big, right - left, 200, 200, 2);
  const size = Math.min(set.size, 108);
  g.fillStyle = INK;
  g.font = `${size}px ${FAT}`;
  set.lines.forEach((l, i) => g.fillText(l, left, y + size * (0.92 * i + 0.8)));
  y += size * (0.92 * (set.lines.length - 1) + 1.02) + 16;
  g.font = `800 33px ${BODY}`;
  const lines = wrap(g, s.text, right - left);
  lines.forEach((l, i) => g.fillText(l, left, y + 30 + i * 43));
  y += lines.length * 43 + 14;
  if (s.chart?.kind === "radar" && s.chart.axes.length) radar(g, s.chart.axes, (left + right) / 2, (y + low - 8) / 2, right - left, low - 8 - y, 24);
  g.fillStyle = INK;
  g.fillRect(0, low, W, foot);
  g.fillStyle = PAPER;
  g.font = `34px ${FAT}`;
  g.fillText(site, 50, H - 26);
  if (by) {
    g.textAlign = "right";
    g.fillText(by, right, H - 26, W * 0.45);
  }
  return c;
}
