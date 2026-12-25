import { DurableObject } from "cloudflare:workers";
import type { Counts } from "./counts";
import { totalsOf, type Env } from "./env";

type Saved = { created: number; counts: Counts; agreed: true };

export class Recap extends DurableObject<Env> {
  async save(id: string, counts: Counts): Promise<void> {
    await this.ctx.storage.put<Saved>("saved", { created: Date.now(), counts, agreed: true });
    const totals = totalsOf(this.env);
    await Promise.all([counts.name && totals.sign(id, counts.name), totals.add(id, counts)]);
  }

  async counts(): Promise<Counts | null> {
    return (await this.ctx.storage.get<Saved>("saved"))?.counts ?? null;
  }
}
