import { DurableObject } from "cloudflare:workers";
import type { Counts } from "./counts";
import { sha256, type Env } from "./env";

const ADDED = ["prompts", "words", "back", "code", "swears", "right", "claims", "still", "sorry", "ones", "stops"] as const;
const HIGHEST = new Set(["day", "longest"]);
const LATEST = 100;
const FOUND = 20;

type Sum = Record<string, number>;
type Kept = { recaps: number; sum: Sum; latest: string[] };
export type Shown = { recaps: number; sum: Sum };

function part({ total, best }: Omit<Counts, "name">): Sum {
  const out: Sum = { kind: (total.praise ?? 0) + (total.manners ?? 0), day: best.day ?? 0, longest: best.longest ?? 0 };
  for (const k of ADDED) out[k] = total[k] ?? 0;
  return out;
}

export const plain = (label: string) => label.normalize("NFC").toLowerCase();
const under = (label: string) => `label:${plain(label)}/`;

export class Totals extends DurableObject<Env> {
  private async kept(): Promise<Kept> {
    return (await this.ctx.storage.get<Kept>("now")) ?? { recaps: 0, sum: {}, latest: [] };
  }

  async add(id: string, { name: _, ...counts }: Counts): Promise<void> {
    const same = `same:${await sha256(JSON.stringify(counts))}`;
    if (await this.ctx.storage.get(same)) return;
    const { recaps, sum, latest } = await this.kept();
    for (const [k, v] of Object.entries(part(counts))) sum[k] = HIGHEST.has(k) ? Math.max(sum[k] ?? 0, v) : (sum[k] ?? 0) + v;
    await this.ctx.storage.put({ [same]: id, now: { recaps: recaps + 1, sum, latest: [id, ...latest].slice(0, LATEST) } });
  }

  async sign(id: string, label: string): Promise<void> {
    await this.ctx.storage.put(`${under(label)}${String(Date.now()).padStart(15, "0")}/${id}`, id);
  }

  async find(label: string): Promise<string[]> {
    return [...(await this.ctx.storage.list<string>({ prefix: under(label), reverse: true, limit: FOUND })).values()];
  }

  async latest(): Promise<string[]> {
    return (await this.kept()).latest;
  }

  async read(): Promise<Shown> {
    const { recaps, sum } = await this.kept();
    return { recaps, sum };
  }
}
