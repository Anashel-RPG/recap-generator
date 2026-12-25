import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { build, transform } from "esbuild";

rmSync("dist", { recursive: true, force: true });
mkdirSync("dist/a", { recursive: true });
const put = (name, ext, data) => {
  const path = `/a/${name}-${createHash("sha256").update(data).digest("hex").slice(0, 10)}.${ext}`;
  writeFileSync(`dist${path}`, data);
  return path;
};

const LATIN = ["latin-ext", "latin"];
const fonts = [
  ["Bagel Fat One", "400", "@fontsource/bagel-fat-one", "400-normal", ["korean", ...LATIN]],
  ["Dela Gothic One", "400", "@fontsource/dela-gothic-one", "400-normal", ["cyrillic", "greek", ...LATIN]],
  ["Plus Jakarta Sans Variable", "200 800", "@fontsource-variable/manrope", "wght-normal", ["cyrillic-ext", "cyrillic", "greek"]],
  ["Plus Jakarta Sans Variable", "200 800", "@fontsource-variable/plus-jakarta-sans", "wght-normal", LATIN],
];
let faces = "";
let fat = "";
for (const [family, weight, from, end, subsets] of fonts) {
  const index = readFileSync(`node_modules/${from}/index.css`, "utf8");
  for (const subset of subsets) {
    const file = `${from.split("/")[1]}-${subset}-${end}`;
    const range = subset === "korean" ? "U+1100-11FF,U+3130-318F,U+AC00-D7AF" : index.slice(index.indexOf(`/* ${file} */`)).match(/unicode-range: ([^;]+);/)[1];
    const url = put(file.replaceAll("-", "").slice(0, 24), "woff2", readFileSync(`node_modules/${from}/files/${file}.woff2`));
    if (family === "Bagel Fat One" && subset === "latin") fat = url;
    faces += `@font-face{font-family:"${family}";font-weight:${weight};font-display:swap;src:url(${url}) format("woff2");unicode-range:${range}}`;
  }
}
const css = put("site", "css", (await transform(faces + readFileSync("web/site.css", "utf8"), { loader: "css", minify: true, legalComments: "none" })).code);

const all = (at, ext) => readdirSync(at).filter((f) => f.endsWith(ext)).map((f) => [f.slice(0, -ext.length), readFileSync(`${at}/${f}`)]);
const pictures = {};
for (const [name, file] of all("pictures", ".avif")) pictures[name] = put("room", "avif", file);
for (const [name, file] of all("pictures/books", ".avif")) pictures[`book-${name}`] = put("book", "avif", file);
writeFileSync("src/cards.json", JSON.stringify(Object.fromEntries(all("pictures/cards", ".jpg").map(([name, file]) => [name, put("card", "jpg", file)])), null, 1));

const script = async (name) => {
  const { outputFiles } = await build({ define: { PICTURES: JSON.stringify(pictures) }, entryPoints: [`web/${name}.ts`], bundle: true, minify: true, format: "esm", target: "es2022", write: false, legalComments: "none", tsconfig: "web/tsconfig.json" });
  return put(name, "js", outputFiles[0].contents);
};
const names = { FAT: fat, CSS: css, HOME: await script("home"), PLAY: await script("play"), PICTURE: pictures.home };
for (const page of ["index", "play"]) {
  const html = readFileSync(`web/${page}.html`, "utf8").replace(/\{\{(\w+)\}\}/g, (_, k) => names[k] ?? `{{${k}}}`);
  if (/\{\{|<!--/.test(html)) throw new Error(`${page}.html has a hole or a comment`);
  writeFileSync(`dist/${page}.html`, html.replace(/>\n\s*</g, "><"));
}
for (const ext of ["svg", "ico"]) writeFileSync(`dist/favicon.${ext}`, readFileSync(`web/favicon.${ext}`));
const rule = (path, cache) => `${path}\n  Cache-Control: public, max-age=${cache}\n  X-Content-Type-Options: nosniff\n`;
writeFileSync("dist/_headers", [rule("/a/*", "31536000, immutable"), rule("/favicon.svg", "86400"), rule("/favicon.ico", "86400")].join(""));
console.log(`${Object.keys(pictures).length} pictures, ${readdirSync("dist/a").length} files in dist/a`);
