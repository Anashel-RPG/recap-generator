import PROMPT from "../PROMPT.md";
import { couple } from "../web/couples";
import { facts, opening, period, pitch, teasers, twosome, whose } from "../web/story";
import { choose, LANGUAGES, NAMES, round, type Home } from "../web/languages";
import CARDS from "./cards.json";
import { check, LARGEST, readName, schema, SHORT, SWEARS, type Counts } from "./counts";
import { doorOf, log, recapOf, totalsOf, type Env } from "./env";
import { upTo } from "./small";
import { plain } from "./totals";

export { Door } from "./door";
export { Recap } from "./recap";
export { Totals } from "./totals";

const SAFE: Record<string, string> = {
  "content-security-policy":
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  "referrer-policy": "no-referrer",
  "x-content-type-options": "nosniff",
  "strict-transport-security": "max-age=31536000",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
};
const FOUND = { "x-robots-tag": "all" };

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const text = (body: string, type: string, seconds: number, headers = {}) => new Response(body, { headers: { ...headers, "content-type": `${type}; charset=utf-8`, "cache-control": `public, max-age=${seconds}` } });
const missing = () => json({ error: "missing" }, 404);
const newId = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => "abcdefghijkmnpqrstuvwxyz23456789"[b & 31]).join("");

async function soon<T>(ctx: ExecutionContext, origin: string, key: string, seconds: number, read: () => Promise<T>): Promise<T> {
  const place = new Request(`${origin}/kept/${key}`);
  const known = await caches.default.match(place);
  if (known) return known.json();
  const value = await read();
  ctx.waitUntil(caches.default.put(place, new Response(JSON.stringify(value), { headers: { "cache-control": `max-age=${seconds}` } })));
  return value;
}
const forget = (origin: string, ...keys: string[]) => Promise.all(keys.map((k) => caches.default.delete(new Request(`${origin}/kept/${k}`))));

export default {
  async fetch(req, env, ctx): Promise<Response> {
    let res: Response;
    try {
      res = await route(req, env, ctx);
    } catch (e) {
      log("server_error", { error: e instanceof Error ? e.message.slice(0, 200) : "unknown" });
      res = json({ error: "server" }, 500);
    }
    const out = new Response(res.body, res);
    for (const [k, v] of Object.entries(SAFE)) out.headers.set(k, v);
    if (!out.headers.has("x-robots-tag")) out.headers.set("x-robots-tag", "noindex, nofollow");
    return out;
  },
} satisfies ExportedHandler<Env>;

async function route(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const url = new URL(req.url);
  const { origin, pathname: path } = url;
  if (req.method !== "GET" && req.method !== "HEAD") {
    if (req.headers.get("origin") !== origin) return json({ error: "origin" }, 403);
    return req.method === "POST" && path === "/api/recaps" ? create(req, env, origin) : json({ error: "method" }, 405);
  }

  if (path === "/") return home(req, env, url);
  if (path === "/play") return page(env, url, "/play.html", 200, HOME_CARD);
  if (path === "/prompt.md") return text(prompt(origin), "text/plain", 300, FOUND);
  if (path === "/recap.schema.json") return text(JSON.stringify(schema(origin), null, 1), "application/schema+json", 3600, FOUND);
  if (path === "/robots.txt") return text(`User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`, "text/plain", 3600);
  if (path === "/sitemap.xml") {
    const ids = await soon(ctx, origin, "sitemap", 300, async () => totalsOf(env).latest());
    const pages = ["/", "/prompt.md", ...ids.map((id) => `/r/${id}`)].map((p) => `<url><loc>${origin}${p}</loc></url>`).join("");
    return text(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages}</urlset>`, "application/xml", 300);
  }
  if (path === "/api/totals") return json(await soon(ctx, origin, "totals", 60, async () => totalsOf(env).read()));
  if (path === "/latest") {
    const [id] = await soon(ctx, origin, "latest", 30, async () => (await totalsOf(env).latest()).slice(0, 1));
    return new Response(null, { status: 302, headers: { location: id ? `/r/${id}` : "/play#example", "cache-control": "no-store" } });
  }

  const label = path.match(/^\/api\/labels\/([^/]{1,300})$/);
  if (label) {
    const name = decoded(label[1]!);
    return name ? json({ recaps: await soon(ctx, origin, signed(name), 30, () => find(env, name)) }) : missing();
  }
  const recap = path.match(/^\/r\/([a-z2-9]{16})$/);
  if (recap) {
    const counts = await soon(ctx, origin, `recap/${recap[1]}`, 60, async () => (await recapOf(env, recap[1]!).counts()) as Counts | null);
    return counts ? page(env, url, "/play.html", 200, { ...pitch(counts), picture: twosome(counts) }, { counts }) : page(env, url, "/play.html", 404);
  }
  return missing();
}

const signed = (label: string) => `label/${encodeURIComponent(plain(label))}`;
function decoded(raw: string): string {
  try {
    return readName(decodeURIComponent(raw));
  } catch {
    return "";
  }
}
async function find(env: Env, label: string) {
  const ids = await totalsOf(env).find(label);
  const all = await Promise.all(ids.map(async (id) => ({ id, counts: (await recapOf(env, id).counts()) as Counts | null })));
  return all.flatMap(({ id, counts }) => (counts ? [{ id, name: counts.name, when: period(counts), couple: couple(counts).name }] : []));
}

type Card = { title: string; text: string; picture: string };
type Inside = { counts?: Counts; lang?: string };
const homeCard = ({ title, paste }: Home): Card => ({ title, text: paste, picture: "home" });
const HOME_CARD = homeCard(LANGUAGES.en!);
const safe = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

async function home(req: Request, env: Env, url: URL): Promise<Response> {
  const wish = (url.searchParams.get("lang") ?? "").toLowerCase();
  const lang = choose(wish, req.headers.get("cookie")?.match(/(?:^|;\s*)lang=([a-z]{2})(?:;|$)/)?.[1] ?? "", req.headers.get("accept-language") ?? "");
  const asked = lang === wish;
  const at = new URL(url.origin);
  if (asked) at.search = `?lang=${lang}`;
  const res = await page(env, at, "/index.html", 200, homeCard(LANGUAGES[lang]!), { lang });
  if (asked) res.headers.append("set-cookie", `lang=${lang}; Path=/; Max-Age=31536000; SameSite=Lax; Secure`);
  return res;
}

function tags({ title, text: description, picture }: Card, url: URL): string {
  const image = `${url.origin}${(CARDS as Record<string, string>)[picture]}`;
  const here = url.origin + (url.pathname === "/" ? `/${url.search}` : url.pathname);
  const open = { type: "website", site_name: "Year recap", title, description, url: here, image, "image:secure_url": image, "image:type": "image/jpeg", "image:width": "1200", "image:height": "630", "image:alt": title };
  const x = { card: "summary_large_image", title, description, image, "image:alt": title };
  return [
    `<link rel="canonical" href="${safe(here)}"><meta name="description" content="${safe(description)}">`,
    ...Object.entries(open).map(([k, v]) => `<meta property="og:${k}" content="${safe(v)}">`),
    ...Object.entries(x).map(([k, v]) => `<meta name="twitter:${k}" content="${safe(v)}">`),
  ].join("");
}

function fill(html: string, card: Card, url: URL, { counts, lang }: Inside): string {
  const put = (from: string, to: string) => (html = html.replace(from, () => to));
  put("<title>Year recap</title>", `<title>${safe(card.title)}</title>${tags(card, url)}`);
  if (lang) {
    const say = LANGUAGES[lang]!;
    put('<html lang="en">', `<html lang="${lang}"${round(say) ? "" : ' class="wide"'}>`);
    if (!round(say)) html = html.replace(/<link rel="preload"[^>]*>/, "");
    html = html.replace(/ data-t="(\w+)"([^>]*)><\//g, (_, k: Exclude<keyof Home, "stats">, rest: string) => ` data-t="${k}"${rest}>${safe(say[k]!)}</`);
    put('popovertarget="languages"></button>', `popovertarget="languages">${safe(say.language)}</button>`);
    put("popover><div></div>", `popover><div>${NAMES.map(([code, name]) => `<a href="/?lang=${code}" lang="${code}" hreflang="${code}"${code === lang ? ' aria-current="true"' : ""}>${safe(name)}</a>`).join("")}</div>`);
    put('id="words"></script>', `id="words">${JSON.stringify(say).replaceAll("<", "\\u003c")}</script>`);
    put("</head>", `<link rel="alternate" hreflang="x-default" href="${url.origin}/">${NAMES.map(([code]) => `<link rel="alternate" hreflang="${code}" href="${url.origin}/?lang=${code}">`).join("")}</head>`);
  }
  if (counts) {
    put('<h1 id="title">&nbsp;</h1>', `<h1 id="title">${safe(whose(counts))}</h1>`);
    put('<span id="when"></span>', `<span id="when">${safe(period(counts))}</span>`);
    put('<p class="lead" id="lead"></p>', `<p class="lead" id="lead">${safe(opening.replaceAll("'", "’"))}</p>`);
    put('<div class="tease" id="tease"></div>', `<div class="tease" id="tease">${teasers(counts).map(([value, name]) => `<p><b>${safe(value)}</b><span>${safe(name)}</span></p>`).join("")}</div>`);
    put('<div class="act">', `<noscript><ul>${facts(counts).map((f) => `<li>${safe(f.replaceAll("'", "’"))}</li>`).join("")}</ul></noscript><div class="act">`);
    put("</head>", `<script type="application/json" id="counts">${JSON.stringify(counts).replaceAll("<", "\\u003c")}</script></head>`);
  }
  return html;
}

async function page(env: Env, url: URL, file: string, status: number, card?: Card, inside: Inside = {}): Promise<Response> {
  const html = await env.ASSETS.fetch(new Request(new URL(file, url)));
  if (!html.ok) return missing();
  const headers = new Headers({ "content-type": "text/html; charset=utf-8", "cache-control": status === 200 ? "no-cache" : "no-store" });
  if (inside.lang) headers.set("vary", "accept-language, cookie");
  if (inside.lang || inside.counts) headers.set("x-robots-tag", FOUND["x-robots-tag"]);
  return new Response(card ? fill(await html.text(), card, url, inside) : html.body, { status, headers });
}

function prompt(site: string): string {
  const now = new Date();
  const holes: Record<string, string> = { SITE: site, YEAR: String(now.getUTCFullYear() - (now.getUTCMonth() < 6 ? 1 : 0)), SWEARS: SWEARS.join(", "), SHORT: SHORT.join(", ") };
  return PROMPT.replace(/\{\{(\w+)\}\}/g, (_, k: string) => holes[k]!);
}

function network(ip: string): string {
  if (!ip.includes(":")) return ip;
  const [front, back] = ip.split("::").map((half) => half.split(":").filter(Boolean)) as [string[], string[]?];
  const groups = [...front, ...Array<string>(Math.max(0, 8 - front.length - (back?.length ?? 0))).fill("0"), ...(back ?? [])].map((g) => g.padStart(4, "0"));
  return `${groups.slice(0, 3).join(":")}:${groups[3]!.slice(0, 2)}`;
}

async function create(req: Request, env: Env, origin: string): Promise<Response> {
  if (!(req.headers.get("content-type") ?? "").startsWith("application/json")) return json({ error: "type" }, 415);
  if (req.headers.get("x-recap-agree") !== "yes") return json({ error: "agree" }, 400);
  const from = network(req.headers.get("cf-connecting-ip") ?? "nobody");
  if (!(await env.PUBLISH.limit({ key: from })).success) return json({ error: "many" }, 429);
  const body = Number(req.headers.get("content-length") ?? 0) > LARGEST ? null : await upTo(req.body, LARGEST);
  if (body === null) return json({ error: "size" }, 413);
  let input: unknown;
  try {
    input = JSON.parse(body);
  } catch {
    return json({ error: "file", faults: ["The file is not JSON."] }, 400);
  }
  const { counts, faults } = check(input);
  if (!counts) return json({ error: "file", faults }, 400);
  if (!(await doorOf(env).enter(from))) return json({ error: "many" }, 429);
  const id = newId();
  await recapOf(env, id).save(id, counts);
  await forget(origin, "totals", "latest", "sitemap", ...(counts.name ? [signed(counts.name)] : []));
  log("recap_saved", { recap: id, unit: counts.unit, days: counts.days });
  return json({ id }, 201);
}
