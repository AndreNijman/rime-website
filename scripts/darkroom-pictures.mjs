#!/usr/bin/env node
// Publishes the pictures of Darkroom that /darkroom shows.
//   node scripts/darkroom-pictures.mjs <folder>
// The folder holds desktop.png, phone-grade.png and phone-light.png: the app's
// window taken at twice its size. Each file is named by its own content, because
// /media is cached for a year (public/_headers). Nothing is replaced until all
// of them are made. Only photos we may publish:
// the ones in use are NASA's, which are in the public domain.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const [dir] = process.argv.slice(2);
if (!dir) { console.error("usage: node scripts/darkroom-pictures.mjs <folder>"); process.exit(1); }
const OUT = "public/media/darkroom";
const WIDTHS = { desktop: [960, 1600, 2880], "phone-grade": [411, 822], "phone-light": [411, 822] };
const made = {};
const files = {};
for (const [name, widths] of Object.entries(WIDTHS)) {
  const src = readFileSync(join(dir, `${name}.png`));
  const { width, height } = await sharp(src).metadata();
  const keep = (w, ext, bytes) => {
    const file = `${name}.${createHash("sha256").update(bytes).digest("hex").slice(0, 10)}.${w}.${ext}`;
    files[file] = bytes;
    return `/media/darkroom/${file}`;
  };
  const avif = [];
  for (const w of widths) avif.push(`${keep(w, "avif", await sharp(src).resize(w).avif({ quality: 58 }).toBuffer())} ${w}w`);
  const jpg = keep(widths[1], "jpg", await sharp(src).resize(widths[1]).jpeg({ quality: 84, mozjpeg: true }).toBuffer());
  made[name] = { width: width / 2, height: height / 2, src: jpg, avif: avif.join(", ") };
}
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
for (const [file, bytes] of Object.entries(files)) writeFileSync(join(OUT, file), bytes);
writeFileSync("src/data/darkroom-pictures.json", JSON.stringify(made, null, 2) + "\n");
console.log(Object.keys(made).join(", "));
