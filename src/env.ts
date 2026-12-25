import type { Door } from "./door";
import type { Recap } from "./recap";
import type { Totals } from "./totals";

export interface Env {
  ASSETS: Fetcher;
  RECAP: DurableObjectNamespace<Recap>;
  TOTALS: DurableObjectNamespace<Totals>;
  DOOR: DurableObjectNamespace<Door>;
  PUBLISH: RateLimit;
}

export const recapOf = (env: Env, id: string) => env.RECAP.get(env.RECAP.idFromName(id));
export const totalsOf = (env: Env) => env.TOTALS.get(env.TOTALS.idFromName("totals"));
export const doorOf = (env: Env) => env.DOOR.get(env.DOOR.idFromName("door"));
export const log = (event: string, facts: Record<string, string | number | boolean | null> = {}) => console.log(JSON.stringify({ event, ...facts }));

export async function sha256(text: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
