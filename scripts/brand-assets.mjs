#!/usr/bin/env node
// ─── brand-assets.mjs ────────────────────────────────────────────────────────
// Copies the brand files this site serves from rime-os, where they are made
// (files/branding/ridge; docs/branding.md there is the rule book), and renders
// the one file rime-os has no export for: the Apple touch icon, a square
// full-bleed dark tile (iOS rounds the corners itself, and paints transparent
// ones black).
//
//   node scripts/brand-assets.mjs <path to a rime-os checkout> [git ref]
//
// The ref defaults to origin/main, read with `git show`, so a stale working
// tree does not matter. The geometry in src/brand/mark.ts is checked against
// the masters; a mismatch fails, since the inline marks would then differ from
// the files.
// ─────────────────────────────────────────────────────────────────────────────
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const [repo, ref = "origin/main"] = process.argv.slice(2);
if (!repo) { console.error("usage: node scripts/brand-assets.mjs <rime-os checkout> [git ref]"); process.exit(2); }
const SRC = "files/branding/ridge";
const show = (p) => execFileSync("git", ["-C", repo, "show", `${ref}:${SRC}/${p}`], { maxBuffer: 1 << 26 });
const put = (to, buf) => { const f = join(ROOT, "public", to); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, buf); };

// The masters must be what src/brand/mark.ts draws.
const mark = readFileSync(join(ROOT, "src/brand/mark.ts"), "utf8");
const nums = (s) => (s.match(/-?\d+(?:\.\d+)?/g) ?? []).join(" ");
for (const [file, key] of [["src/rime-drift-symbol.svg", "path"], ["src/rime-drift-symbol-small.svg", "pathSmall"]]) {
  const master = [...show(file).toString().matchAll(/points="([^"]+)"/g)].map((m) => nums(m[1])).join(" ");
  const ours = nums(new RegExp(`\\n  ${key}:\\s*"([^"]+)"`).exec(mark)?.[1] ?? "");
  if (!master || master !== ours) { console.error(`✗ src/brand/mark.ts ${key} is not ${file} at ${ref}`); process.exit(1); }
}

const brand = join(ROOT, "public/brand");
for (const f of readdirSync(brand)) if (f.startsWith("rime-")) rmSync(join(brand, f));
const VARIANTS = ["dark", "light", "mono-black", "mono-white"];
for (const v of VARIANTS)
  for (const k of ["symbol", "lockup-horizontal", "lockup-stacked", "wordmark"])
    put(`brand/rime-${k}-${v}.svg`, show(`svg/rime-${k}-${v}.svg`));
for (const v of ["dark", "light"]) {
  put(`brand/rime-app-icon-${v}.svg`, show(`svg/rime-app-icon-${v}.svg`));
  put(`brand/rime-app-icon-${v}-512.png`, show(`icons/app/rime-app-icon-${v}-512.png`));
}

// The site's own tab icons are the mark in orange: rime-os's favicon.svg with
// its two blues exchanged, and the 32 px PNG, the .ico and the touch icon drawn
// from that. The brand files above keep Rime Blue. Raising ICON_REV in
// src/layouts/Base.astro makes browsers let go of an icon they have cached.
const ORANGE = { dark: "#F28A33", light: "#DB6A1C" };
const swap = (s, from, to) => {
  if (!s.includes(from)) { console.error(`✗ rime-os's favicon.svg no longer uses ${from}`); process.exit(1); }
  return s.replaceAll(from, to);
};
const favicon = swap(swap(show("favicon/favicon.svg").toString(), "#3682AA", ORANGE.light), "#91C2DC", ORANGE.dark);
put("favicon.svg", favicon);
// A PNG cannot follow the browser's scheme, so it takes the brighter one.
const flat = Buffer.from(favicon.replace(/<style>.*?<\/style>/s, "").replaceAll(ORANGE.light, ORANGE.dark));
const png = (size) => sharp(flat, { density: 72 * 12 }).resize(size, size).png({ compressionLevel: 9 }).toBuffer();
put("favicon-32.png", await png(32));
// .ico: a directory of PNGs.
const icoSizes = [16, 32, 48], icoPngs = await Promise.all(icoSizes.map(png));
const head = Buffer.alloc(6 + 16 * icoSizes.length);
head.writeUInt16LE(1, 2); head.writeUInt16LE(icoSizes.length, 4);
let at = head.length;
icoSizes.forEach((size, i) => {
  const e = 6 + 16 * i;
  head[e] = size; head[e + 1] = size;
  head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
  head.writeUInt32LE(icoPngs[i].length, e + 8); head.writeUInt32LE(at, e + 12);
  at += icoPngs[i].length;
});
put("favicon.ico", Buffer.concat([head, ...icoPngs]));

// Apple touch icon: the dark tile's colours and proportions (mark 0.62 of the
// side, centred), without the rounded corners.
const palette = JSON.parse(show("src/palette.json").toString());
const path = /\n  path:\s*"([^"]+)"/.exec(mark)[1];
const S = 180, W = 0.62 * S, K = W / 44, H = 36.194 * K;
const touch = `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}"><rect width="${S}" height="${S}" fill="${palette.tile_dark}"/><path transform="translate(${(S - W) / 2} ${(S - H) / 2}) scale(${K})" fill="${ORANGE.dark}" d="${path}"/></svg>`;
put("apple-touch-icon.png", await sharp(Buffer.from(touch), { density: 288 }).resize(S, S).png({ compressionLevel: 9 }).toBuffer());

const rev = execFileSync("git", ["-C", repo, "rev-parse", "--short=9", ref], { encoding: "utf8" }).trim();
console.log(`brand files copied from rime-os ${rev}: ${readdirSync(brand).length} in public/brand, favicons, apple-touch-icon.png`);
