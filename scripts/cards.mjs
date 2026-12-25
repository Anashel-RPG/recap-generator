import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";

const site = process.env.SITE ?? "";
const only = process.argv.slice(2);
const [INK, PAPER, SUN] = ["#17132e", "#fff3da", "#ffc42e"];
const COLORS = [SUN, "#96deff", "#ff7350", "#86ecb9", "#a184ff", "#f877b6"];

const names = [...readFileSync("web/couples.ts", "utf8").matchAll(/^ {4}([A-T]): \["([^"]+)"/gm)].map((m) => [m[1].toLowerCase(), m[2]]);
if (names.length !== 20) throw new Error(`${names.length} couples`);
const jobs = [{ file: "home", title: "How was\nyour year\nwith AI?", under: "", color: SUN }];
names.forEach(([letter, title], i) => {
  for (const ai of ["", "-chatgpt", "-gemini"]) jobs.push({ file: `pair-${letter}${ai}`, title, under: "A year with AI", color: COLORS[i % COLORS.length] });
});

const font = (f) => readFileSync(`node_modules/${f}`).toString("base64");
const wave = (at) => {
  let d = `M0 0 L${at} 0`;
  for (let y = 0; y <= 630; y += 6) d += ` L${(at + 9 * Math.sin(y / 58)).toFixed(1)} ${y}`;
  return `${d} L0 630 Z`;
};
const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Fat;src:url(data:font/woff2;base64,${font("@fontsource/bagel-fat-one/files/bagel-fat-one-latin-400-normal.woff2")})}
@font-face{font-family:Body;font-weight:200 800;src:url(data:font/woff2;base64,${font("@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2")})}
*{box-sizing:border-box;margin:0}body{width:1200px;height:630px;overflow:hidden;position:relative;background:${INK};color:${INK};-webkit-font-smoothing:antialiased}
img{position:absolute;right:0;top:0;width:736px;height:630px;object-fit:cover}svg{position:absolute;inset:0}
div{position:absolute;left:44px;top:44px;width:404px;height:542px;display:flex;flex-direction:column}
h1{font:400 118px/0.95 Fat;text-wrap:balance;margin:auto 0;white-space:pre-line}i{font-style:normal;white-space:nowrap}p{font:800 42px/1.2 Body}b{font:800 34px/1.2 Body;letter-spacing:-0.02em;white-space:nowrap}
</style><img><svg width="1200" height="630"><path d="${wave(486)}" fill="${INK}"/><path d="${wave(478)}" fill="${PAPER}"/><path id="sea" d="${wave(464)}"/></svg><div><p></p><h1></h1><b></b></div>`;

const list = jobs.filter((j) => !only.length || only.includes(j.file));
const browser = await chromium.launch({ channel: "chrome", args: ["--force-color-profile=srgb"] });
await Promise.all([0, 1, 2, 3].map(async (lane) => {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  for (let i = lane; i < list.length; i += 4) {
    const j = list[i];
    const src = `data:image/avif;base64,${readFileSync(`pictures/${j.file}.avif`).toString("base64")}`;
    await page.evaluate(async ({ j, src, site }) => {
      const [img, h1] = [document.querySelector("img"), document.querySelector("h1")];
      img.src = src;
      img.style.objectPosition = `50% ${j.file === "home" ? 20 : 50}%`;
      await img.decode();
      document.querySelector("#sea").setAttribute("fill", j.color);
      document.querySelector("p").textContent = j.under;
      document.querySelector("b").textContent = site;
      h1.replaceChildren(...j.title.split(/(\S+-\S+)/).map((part) => (part.includes("-") ? Object.assign(document.createElement("i"), { textContent: part }) : part)));
      await Promise.all([document.fonts.load("118px Fat"), document.fonts.load("800 42px Body")]);
      let size = 118;
      do h1.style.fontSize = `${size}px`;
      while ((h1.scrollWidth > 404 || h1.offsetHeight > 390) && --size > 40);
    }, { j, src, site });
    writeFileSync(`pictures/cards/${j.file}.jpg`, await page.screenshot({ type: "jpeg", quality: 84 }));
  }
}));
await browser.close();
console.log(`${list.length} cards`);
