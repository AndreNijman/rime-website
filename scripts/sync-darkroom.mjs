#!/usr/bin/env node
// ─── sync-darkroom.mjs ───────────────────────────────────────────────────────
// Brings in the list of Darkroom's versions, so a new one is on
// rimeos.com/darkroom without anybody touching this repository. The deploy
// workflow runs it: with --check-live each time its schedule starts it, and
// before each build.
//
//   node scripts/sync-darkroom.mjs                write content/darkroom.json
//   node scripts/sync-darkroom.mjs --from <file>  the same from a file (CI, trying the page)
//   node scripts/sync-darkroom.mjs --check-live   does rimeos.com/darkroom.json say what the list says?
//   node scripts/sync-darkroom.mjs --check-deployed   does it say what was just built?
//
// content/darkroom.json is not committed. Without it the site has no Darkroom
// page and no link to one, which is how it stays until the first list is out.
//
// A list that is missing, unreachable or wrong never takes the page away and
// never stops a Rime release from being deployed: the site keeps the copy it
// already serves. To take every version down, publish a list with none in it.
// Only when neither the list nor the site's own copy can be read does a build
// fail, because then it would drop the page without knowing.
// ─────────────────────────────────────────────────────────────────────────────
import { appendFileSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { FEED_URL, readFeed } from "../src/lib/darkroom-feed.mjs";

const OUT = join(resolve(dirname(fileURLToPath(import.meta.url)), ".."), "content/darkroom.json");
const LIVE_URL = "https://rimeos.com/darkroom.json";

const MOST = 1024 * 1024; // about two thousand versions
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function text(res) {
  const parts = [];
  let size = 0;
  for await (const part of res.body ?? []) {
    size += part.length;
    if (size > MOST) throw new Error(`more than ${MOST} bytes`);
    parts.push(part);
  }
  return Buffer.concat(parts).toString("utf8");
}

/** { feed } when it reads, { missing: true } when every try says 404, { error } otherwise. */
export async function load(url, get = fetch, pause = 1000) {
  let error;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await wait(pause * attempt);
    try {
      const res = await get(url, { headers: { "Cache-Control": "no-cache" }, signal: AbortSignal.timeout(20_000) });
      // A list published a moment ago can still answer 404.
      if (res.status === 404) continue;
      if (!res.ok) { error = `HTTP ${res.status}`; continue; }
      return { feed: readFeed(JSON.parse(await text(res))) };
    } catch (e) { error = e.message; }
  }
  return error ? { error } : { missing: true };
}

/** What the site should show, given what the list and the live site answered. */
export function choose(list, live) {
  if (list.feed) return { feed: list.feed };
  const why = list.missing ? "there is no list" : `the list can't be used (${list.error})`;
  if (live.feed) return { feed: live.feed, warning: `Darkroom: ${why}; keeping what rimeos.com shows now` };
  if (live.missing) return { feed: null, warning: list.missing ? undefined : `Darkroom: ${why}; no page yet` };
  return { fatal: `Darkroom: ${why}, and rimeos.com/darkroom.json can't be read either (${live.error})` };
}

export const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
/** Does the live site show what was built? Built without a list, it has no JSON either. */
export const shows = (live, built) => (built ? same(live.feed, built) : !!live.missing);
const say = (feed) => (feed?.releases.length ? `${feed.releases.length} version(s), newest ${feed.releases[0].version}` : "nothing released");

async function main(args) {
  const from = args.includes("--from") ? args[args.indexOf("--from") + 1] : null;
  if (from) {
    const feed = readFeed(JSON.parse(readFileSync(from, "utf8")));
    writeFileSync(OUT, JSON.stringify(feed, null, 2) + "\n");
    console.log(`content/darkroom.json from ${from}: ${say(feed)}`);
    return;
  }
  if (args.includes("--check-deployed")) {
    const built = existsSync(OUT) ? readFeed(JSON.parse(readFileSync(OUT, "utf8"))) : null;
    for (let attempt = 0; attempt < 6; attempt++) {
      if (attempt) await wait(10_000);
      if (shows(await load(LIVE_URL), built)) { console.log(`rimeos.com shows Darkroom as built: ${say(built)}`); return; }
    }
    console.error(`::error::rimeos.com/darkroom.json is not what was deployed (${say(built)})`);
    process.exit(1);
  }
  const [list, live] = await Promise.all([load(FEED_URL), load(LIVE_URL)]);
  const want = choose(list, live);
  if (args.includes("--check-live")) {
    // Anything but a good list means there is nothing to deploy for.
    const stale = !!list.feed && !same(list.feed, live.feed) && !(live.missing && !list.feed.releases.length);
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `stale=${stale}\n`);
    if (want.warning || want.fatal) console.log(`::warning::${want.warning ?? want.fatal}`);
    console.log(stale ? `rimeos.com/darkroom is behind: the list has ${say(list.feed)}` : "Darkroom on rimeos.com is up to date");
    return;
  }
  if (want.fatal) { console.error(`::error::${want.fatal}`); process.exit(1); }
  if (want.warning) console.log(`::warning::${want.warning}`);
  if (want.feed) writeFileSync(OUT, JSON.stringify(want.feed, null, 2) + "\n");
  else rmSync(OUT, { force: true });
  console.log(`Darkroom: ${say(want.feed)}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main(process.argv.slice(2));
