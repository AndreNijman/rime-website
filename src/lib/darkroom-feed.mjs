// ─── darkroom-feed.mjs ───────────────────────────────────────────────────────
// The list of Darkroom's versions, as its own release workflow publishes it
// (rime-darkroom, releases/feed.json). One reader for the script that fetches
// the list and for the pages that show it. The site puts nothing on the page
// it has not checked here: a list that is not what format 1 promises throws,
// and the caller keeps what rimeos.com already shows.
// ─────────────────────────────────────────────────────────────────────────────
export const FEED_URL = "https://raw.githubusercontent.com/AndreNijman/rime-darkroom/main/releases/feed.json";
/** The only place a download button may lead. */
export const FILES = "https://github.com/AndreNijman/rime-darkroom/releases/download/";
/** What the page can offer, in its order. The list may name others; they are passed over. */
export const KINDS = { android: "apk", windows: "setup", linux: "appimage" };
const ARCHES = ["arm64", "x86_64"];

const isText = (s) => typeof s === "string" && s.trim() !== "";
const newerFirst = (a, b) => {
  const [x, y] = [a, b].map((r) => r.version.split(".").map(Number));
  return y[0] - x[0] || y[1] - x[1] || y[2] - x[2];
};

function readFile(f, where) {
  if (!f || KINDS[f.system] === undefined || KINDS[f.system] !== f.kind || !ARCHES.includes(f.arch)) return null;
  const bad = (what) => { throw new Error(`${where}: ${f.system} file has ${what}`); };
  if (!isText(f.name) || !/^[\w.+-]+$/.test(f.name)) bad("a bad name");
  if (!isText(f.url) || !f.url.startsWith(FILES) || !/^[\w.+-]+\/[\w.+-]+$/.test(f.url.slice(FILES.length)) || f.url.split("/").pop() !== f.name) bad(`an address outside ${FILES}`);
  if (!Number.isSafeInteger(f.size) || f.size <= 0) bad("no size");
  if (!/^[0-9a-f]{64}$/.test(f.sha256 ?? "")) bad("no SHA-256");
  return { system: f.system, arch: f.arch, kind: f.kind, name: f.name, url: f.url, size: f.size, sha256: f.sha256 };
}

/** Checks a parsed list and returns only what the site uses, newest first. */
export function readFeed(feed) {
  if (!feed || feed.format !== 1 || feed.app !== "darkroom" || !Array.isArray(feed.releases)) throw new Error("not a Darkroom list of format 1");
  const seen = new Set();
  const releases = feed.releases.map((r) => {
    if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(r?.version ?? "")) throw new Error(`bad version ${JSON.stringify(r?.version)}`);
    if (seen.has(r.version)) throw new Error(`${r.version} is listed twice`);
    seen.add(r.version);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date ?? "") || Number.isNaN(Date.parse(r.date))) throw new Error(`${r.version}: bad date`);
    if (!Array.isArray(r.notes) || !r.notes.every(isText)) throw new Error(`${r.version}: notes are not sentences`);
    if (!Array.isArray(r.files)) throw new Error(`${r.version}: no files`);
    return { version: r.version, date: r.date, notes: r.notes.map((n) => n.trim()), files: r.files.map((f) => readFile(f, r.version)).filter(Boolean) };
  });
  return { format: 1, app: "darkroom", releases: releases.sort(newerFirst) };
}

/** For each system, the newest version that has a file for it (a version may leave one out). */
export function newestFor(releases, system) {
  for (const r of releases) {
    const files = r.files.filter((f) => f.system === system);
    if (files.length) return { version: r.version, date: r.date, files };
  }
  return null;
}
