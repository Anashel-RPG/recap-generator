import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { build } from "esbuild";
import { convertV4MiniflareOptions, Log, LogLevel, Miniflare } from "miniflare";

assert.ok(existsSync("dist/index.html"), "run npm run build first");
const { outputFiles } = await build({ entryPoints: ["src/index.ts"], bundle: true, format: "esm", write: false, external: ["cloudflare:workers"], loader: { ".md": "text" }, logLevel: "error" });
const FIRST = JSON.parse(readFileSync("wrangler.toml", "utf8").match(/run_worker_first = (.+)/)[1]);
const HOME = "https://recap.example";

export async function site(t, { limit = 100 } = {}) {
  const mf = new Miniflare(convertV4MiniflareOptions({
    log: new Log(LogLevel.ERROR),
    modules: true, script: outputFiles[0].text, compatibilityDate: "2026-12-01",
    durableObjects: Object.fromEntries(["Recap", "Totals", "Door"].map((c) => [c.toUpperCase(), { className: c, useSQLite: true }])),
    ratelimits: { PUBLISH: { namespace_id: "1", simple: { limit, period: 60 } } },
    assets: { directory: "./dist", binding: "ASSETS", routerConfig: { has_user_worker: true }, run_worker_first: FIRST, assetConfig: { html_handling: "none", not_found_handling: "none" } },
  }));
  t.after(() => mf.dispose());
  const at = (path, init = {}) => mf.dispatchFetch(HOME + path, { redirect: "manual", ...init, headers: { origin: HOME, ...init.headers } });
  const send = (file, headers = {}) => at("/api/recaps", { method: "POST", headers: { "content-type": "application/json", "x-recap-agree": "yes", ...headers }, body: typeof file === "string" ? file : JSON.stringify(file) });
  const totals = async () => (await at("/api/totals")).json();
  const inside = async (id) => JSON.parse((await (await at(`/r/${id}`)).text()).match(/<script type="application\/json" id="counts">(.*?)<\/script>/)[1]);
  return { mf, at, send, totals, inside };
}
