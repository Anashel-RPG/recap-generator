export const BIBLE = 790_412;
const SHORT: [number, string][] = [[1e9, "B"], [1e6, "M"], [1e3, "K"]];
export function n(v: number, lang = "en-CA"): string {
  const [unit, sign] = v < 9999.5 ? [1, ""] : SHORT.find(([size]) => v >= size * 0.9995)!;
  const short = v / unit;
  return `${new Intl.NumberFormat(lang, { maximumFractionDigits: unit > 1000 && short < 99.95 ? 1 : 0 }).format(short)}${sign}`;
}
export const month = (m: number) => new Intl.DateTimeFormat("en-CA", { month: "long", timeZone: "UTC" }).format(Date.UTC(2026, m - 1, 15));
const SMALL = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
export const word = (v: number) => SMALL[v] ?? n(v);
export const plural = (v: number, one: string, many = `${one}s`) => (Math.round(v) === 1 ? one : many);
export const some = (v: number, one: string) => `${n(v)} ${plural(v, one)}`;
export const times = (v: number) => (v === 1 ? "once" : v === 2 ? "twice" : `${n(v)} times`);
export const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function about(v: number): string {
  const near = Math.round(v);
  if (Math.abs(v - near) < 0.06) return word(near);
  if (v < near) return `nearly ${word(near)}`;
  return v - near < 0.25 ? `about ${word(near)}` : `more than ${word(near)}`;
}
const scale = (v: number) => 10 ** Math.max(0, Math.floor(Math.log10(Math.max(v, 1))) - 1);
export const near = (v: number) => n(v >= 1000 && v < 10_000 ? Math.round(v / 100) * 100 : v);
export const around = (v: number) => (v < 13 ? word(v) : `around ${n(Math.round(v / scale(v)) * scale(v))}`);
export const over = (v: number) => (v % scale(v) ? `more than ${n(Math.floor(v / scale(v)) * scale(v))}` : v < 13 ? word(v) : n(v));
export function clock(minutes: number): string {
  const [h, m] = [Math.floor(minutes / 60), minutes % 60];
  return !h ? `${m} min` : m ? `${h} h ${String(m).padStart(2, "0")}` : `${h} h`;
}
