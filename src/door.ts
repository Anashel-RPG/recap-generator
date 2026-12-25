import { DurableObject } from "cloudflare:workers";
import { log, sha256, type Env } from "./env";

const [EACH, EVERYBODY] = [30, 10_000];
type Day = { day: string; all: number; salt: string };

export class Door extends DurableObject<Env> {
  private async today(): Promise<Day> {
    const day = new Date().toISOString().slice(0, 10);
    const known = await this.ctx.storage.get<Day>("day");
    if (known?.day === day) return known;
    const old = [...(await this.ctx.storage.list({ prefix: "by:" })).keys()];
    for (let i = 0; i < old.length; i += 128) await this.ctx.storage.delete(old.slice(i, i + 128));
    const fresh = { day, all: 0, salt: crypto.randomUUID() };
    await this.ctx.storage.put("day", fresh);
    return fresh;
  }

  async enter(from: string): Promise<boolean> {
    const { salt } = await this.today();
    const who = `by:${(await sha256(`${salt} ${from}`)).slice(0, 20)}`;
    const today = await this.today();
    const mine = (await this.ctx.storage.get<number>(who)) ?? 0;
    if (mine >= EACH || today.all >= EVERYBODY) {
      log("door_closed", { day: today.day, mine, all: today.all });
      return false;
    }
    await this.ctx.storage.put({ day: { ...today, all: today.all + 1 }, [who]: mine + 1 });
    return true;
  }
}
