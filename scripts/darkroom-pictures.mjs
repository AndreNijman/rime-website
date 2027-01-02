#!/usr/bin/env node
// Publishes the pictures of Darkroom that /darkroom shows.
//   node scripts/darkroom-pictures.mjs <folder>
// The folder holds desktop.png, phone-grade.png and phone-light.png: the app's
// window taken at twice its size. Files are named by their content, because
// /media is cached for a year (public/_headers). Only photos we may publish:
// the ones in use are NASA's, which are in the public domain.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const [dir] = process.argv.slice(2);
if (!dir) { console.error("usage: node scripts/darkroom-pictures.mjs <folder>"); process.exit(1); }
const OUT = "public/media/darkroom";
const WIDTHS = { desktop: [960, 1600, 2880], "phone-grade": [411, 822], "phone-light": [411, 822] };
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const made = {};
for (const [name, widths] of Object.entries(WIDTHS)) {
  const src = readFileSync(join(dir, `${name}.png`));
  const hash = createHash("sha256").update(src).digest("hex").slice(0, 10);
  const { width, height } = await sharp(src).metadata();
  const path = (w, ext) => `/media/darkroom/${name}.${hash}.${w}.${ext}`;
  for (const w of widths) await sharp(src).resize(w).avif({ quality: 58 }).toFile("public" + path(w, "avif"));
  const fallback = widths[1];
  await sharp(src).resize(fallback).jpeg({ quality: 84, mozjpeg: true }).toFile("public" + path(fallback, "jpg"));
  made[name] = { width: width / 2, height: height / 2, src: path(fallback, "jpg"), avif: widths.map((w) => `${path(w, "avif")} ${w}w`).join(", ") };
}
writeFileSync("src/data/darkroom-pictures.json", JSON.stringify(made, null, 2) + "\n");
console.log(Object.keys(made).join(", "));
