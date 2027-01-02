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
/** What the page can offer, in its order, and says it needs. The list may name others; they are passed over. */
const OFFERED = {
  android: { kind: "apk", arch: "arm64" },
  windows: { kind: "setup", arch: "x86_64" },
  linux: { kind: "appimage", arch: "x86_64" },
};

const isText = (s) => typeof s === "string" && s.trim() !== "";
/** A day that exists: 2027-02-31 has the right shape, but Date turns it into 3 March. */
const isDay = (s) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s ?? "")) return false;
  const t = Date.parse(s);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === s;
};
const newerFirst = (a, b) => {
  const [x, y] = [a, b].map((r) => r.version.split(".").map(Number));
  return y[0] - x[0] || y[1] - x[1] || y[2] - x[2];
};

function readFile(f, version) {
  const offer = Object.hasOwn(OFFERED, f?.system) ? OFFERED[f.system] : null;
  if (!offer || offer.kind !== f.kind || offer.arch !== f.arch) return null;
  const bad = (what) => { throw new Error(`${version}: ${f.system} file has ${what}`); };
  if (!isText(f.name) || !/^[\w.+-]+$/.test(f.name)) bad("a bad name");
  if (f.url !== `${FILES}v${version}/${f.name}`) bad(`an address that is not ${FILES}v${version}/${f.name}`);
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
    if (!isDay(r.date)) throw new Error(`${r.version}: bad date`);
    if (!Array.isArray(r.notes) || !r.notes.every(isText)) throw new Error(`${r.version}: notes are not sentences`);
    if (!Array.isArray(r.files)) throw new Error(`${r.version}: no files`);
    const files = r.files.map((f) => readFile(f, r.version)).filter(Boolean);
    if (new Set(files.map((f) => f.system)).size !== files.length) throw new Error(`${r.version}: two files for one system`);
    return { version: r.version, date: r.date, notes: r.notes.map((n) => n.trim()), files };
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
