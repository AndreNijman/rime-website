#!/usr/bin/env node
// Publishes the pictures of Darkroom that the home page and /darkroom show.
//   node scripts/darkroom-pictures.mjs <folder>
// The folder holds any of:
//   desktop.png                          the app's window on a computer, taken at twice its size
//   phone-grade.png, phone-light.png     the same on a phone
//   <photo>-before.jpg, <photo>-after.jpg   a photo as it came and as Darkroom saved it,
//                                        both cropped to the same 3:2 frame
// What isn't in the folder stays as it is. The photo and the filmstrip are
// painted out of desktop.png, because DarkroomCompare.astro puts real ones
// there that visitors can compare. Each file is named by its own content,
// because /media is cached for a year (public/_headers). Nothing is replaced
// until all of them are made. Only photos we may publish.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import sharp from "sharp";

const [dir] = process.argv.slice(2);
if (!dir) { console.error("usage: node scripts/darkroom-pictures.mjs <folder>"); process.exit(1); }
const OUT = "public/media/darkroom";
const LIST = "src/data/darkroom-pictures.json";
// Each picture's widths; the JPEG is made at the second.
const WIDTHS = { desktop: [960, 1600, 2880], "phone-grade": [411, 822], "phone-light": [411, 822] };
const PHOTOS = ["lanterns", "plane"];
const PHOTO_WIDTHS = [640, 1080, 2160];
const THUMB = 168;
// Where desktop.png (2880 x 1800) has its photo and its filmstrip.
const EMPTY = [{ left: 0, top: 144, width: 2160, height: 1440 }, { left: 0, top: 1624, width: 2160, height: 168 }];

const files = {};
const keep = (name, w, ext, bytes) => {
  const file = `${name}.${createHash("sha256").update(bytes).digest("hex").slice(0, 10)}.${w}.${ext}`;
  files[file] = bytes;
  return `/media/darkroom/${file}`;
};
async function picture(name, src, widths, scale) {
  const { width, height } = await sharp(src).metadata();
  const sizes = [...new Set(widths.map((w) => Math.min(w, width)))];
  const avif = [];
  for (const w of sizes) avif.push(`${keep(name, w, "avif", await sharp(src).resize(w).avif({ quality: 58 }).toBuffer())} ${w}w`);
  const jpg = keep(name, sizes[1], "jpg", await sharp(src).resize(sizes[1]).jpeg({ quality: 84, mozjpeg: true }).toBuffer());
  return { width: width / scale, height: height / scale, src: jpg, avif: avif.join(", ") };
}
async function emptied(src) {
  const { width, height } = await sharp(src).metadata();
  if (width !== 2880 || height !== 1800) throw new Error(`desktop.png is ${width} x ${height}, not 2880 x 1800`);
  const boxes = EMPTY.map(({ left, top, width, height }) => ({ input: { create: { width, height, channels: 3, background: "#0b0b0b" } }, left, top }));
  return sharp(src).composite(boxes).png().toBuffer();
}

const made = existsSync(LIST) ? JSON.parse(readFileSync(LIST, "utf8")) : {};
const done = [];
for (const [name, widths] of Object.entries(WIDTHS)) {
  const file = join(dir, `${name}.png`);
  if (!existsSync(file)) continue;
  made[name] = await picture(name, name === "desktop" ? await emptied(file) : readFileSync(file), widths, 2);
  done.push(name);
}
for (const photo of PHOTOS) {
  const pair = ["before", "after"].map((side) => join(dir, `${photo}-${side}.jpg`));
  if (!pair.some(existsSync)) continue;
  const [before, after] = pair.map((file) => readFileSync(file));
  for (const src of [before, after]) {
    const { width, height } = await sharp(src).metadata();
    if (width * 2 !== height * 3) throw new Error(`${photo} is ${width} x ${height}, not 3:2`);
  }
  made[`${photo}-before`] = await picture(`${photo}-before`, before, PHOTO_WIDTHS, 1);
  made[`${photo}-after`] = await picture(`${photo}-after`, after, PHOTO_WIDTHS, 1);
  const thumb = await sharp(after).resize(THUMB, THUMB).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
  made[`${photo}-thumb`] = { width: THUMB / 2, height: THUMB / 2, src: keep(`${photo}-thumb`, THUMB, "jpg", thumb), avif: "" };
  done.push(photo);
}
mkdirSync(OUT, { recursive: true });
for (const [file, bytes] of Object.entries(files)) writeFileSync(join(OUT, file), bytes);
const used = JSON.stringify(made);
for (const file of readdirSync(OUT)) if (!used.includes(basename(file))) rmSync(join(OUT, file));
writeFileSync(LIST, JSON.stringify(made, null, 2) + "\n");
console.log(done.join(", ") || "nothing in that folder to publish");
