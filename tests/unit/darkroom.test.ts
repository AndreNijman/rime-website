// Darkroom's list of versions: what is let onto the page, and what happens to
// the page when the list is missing, unreachable or wrong.
import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { FILES, newestFor, readFeed } from "../../src/lib/darkroom-feed.mjs";
import { choose, load, shows } from "../../scripts/sync-darkroom.mjs";

const example = () => JSON.parse(readFileSync("tests/fixtures/darkroom-feed.json", "utf8"));
// Answers in turn; the last one from then on.
const answers = (...list: Array<[number, string?]>) => { let i = 0; return (async () => { const [status, body = ""] = list[Math.min(i++, list.length - 1)]; return new Response(body, { status }); }) as unknown as typeof fetch; };
const answer = (status: number, body = "") => (async () => new Response(body, { status })) as unknown as typeof fetch;

describe("reading the list", () => {
  test("newest first by number, whatever order it came in", () => {
    const f = example(); f.releases.reverse();
    expect(readFeed(f).releases.map((r: any) => r.version)).toEqual(["0.1.10", "0.1.9", "0.1.8"]);
  });
  test("a system the newest version leaves out keeps its last one", () => {
    const { releases } = readFeed(example());
    expect(newestFor(releases, "android")!.version).toBe("0.1.10");
    expect(newestFor(releases, "windows")!.version).toBe("0.1.9");
    expect(newestFor([], "linux")).toBeNull();
  });
  test("systems, kinds and fields it doesn't know are passed over", () => {
    const f = example();
    f.releases[0].later = 1;
    f.releases[0].files.push({ system: "haiku", kind: "hpkg" }, { ...f.releases[0].files[0], kind: "aab" }, { ...f.releases[0].files[0], arch: "x86_64" }, { ...f.releases[0].files[1], arch: "arm64" }, { system: "toString" });
    expect(readFeed(f)).toEqual(readFeed(example()));
  });
  test.each([
    ["another host", { url: "https://example.com/Darkroom-0.1.10.apk" }],
    ["another repository", { url: "https://github.com/someone/rime-darkroom/releases/download/v0.1.10/Darkroom-0.1.10.apk" }],
    ["another version's address", { url: FILES + "v0.1.9/Darkroom-0.1.10.apk" }],
    ["a way out of the folder", { url: FILES + "../../x/Darkroom-0.1.10.apk" }],
    ["a name that isn't the file's", { name: "Other.apk" }],
    ["no checksum", { sha256: "abc" }],
    ["no size", { size: 0 }],
  ])("refuses a file with %s", (_, change) => {
    const f = example(); Object.assign(f.releases[0].files[0], change);
    expect(() => readFeed(f)).toThrow();
  });
  test.each([[{ format: 2 }], [{ app: "other" }], [{ releases: null }]])("refuses %j", (change) => {
    expect(() => readFeed({ ...example(), ...change })).toThrow();
  });
  test("refuses a version listed twice, a day that doesn't exist, notes that aren't text and two files for one system", () => {
    for (const spoil of [(f: any) => (f.releases[1].version = "0.1.10"), (f: any) => (f.releases[0].date = "4 January"), (f: any) => (f.releases[0].date = "2027-02-31"), (f: any) => (f.releases[0].notes = [{}]), (f: any) => f.releases[0].files.push(f.releases[0].files[0])]) {
      const f = example(); spoil(f);
      expect(() => readFeed(f)).toThrow();
    }
  });
});

describe("what the site shows", () => {
  const feed = readFeed(example());
  test("a good list, always", () => expect(choose({ feed }, { error: "down" }).feed).toBe(feed));
  test("no list yet and no page yet: no page, no complaint", () => expect(choose({ missing: true }, { missing: true })).toEqual({ feed: null, warning: undefined }));
  test("a missing, broken or unreachable list keeps what is live", () => {
    for (const list of [{ missing: true }, { error: "HTTP 500" }]) {
      const r = choose(list, { feed });
      expect(r.feed).toBe(feed);
      expect(r.warning).toContain("keeping");
    }
  });
  test("when neither can be read the build stops", () => expect(choose({ error: "a" }, { error: "b" }).fatal).toBeTruthy());
  test("404 is missing; a page that isn't a list, or a huge one, is an error", async () => {
    expect(await load("x", answer(404), 0)).toEqual({ missing: true });
    expect((await load("x", answer(200, "<html>"), 0)).error).toBeTruthy();
    expect((await load("x", answer(200, JSON.stringify({ ...example(), pad: "x".repeat(1024 * 1024) })), 0)).error).toContain("more than");
    expect((await load("x", answer(200, JSON.stringify(example())), 0)).feed).toEqual(feed);
  });
  test("one 404 is not enough to call it missing", async () => {
    expect((await load("x", answers([404], [200, JSON.stringify(example())]), 0)).feed).toEqual(feed);
    expect((await load("x", answers([404], [500], [404]), 0)).error).toBe("HTTP 500");
  });
  test("after a deploy the site must show what was built", () => {
    const none = { ...feed, releases: [] };
    expect(shows({ feed }, feed)).toBe(true);
    expect(shows({ feed: none }, feed)).toBe(false);
    expect(shows({ missing: true }, feed)).toBe(false);
    expect(shows({ feed: none }, none)).toBe(true);
    expect(shows({ missing: true }, null)).toBe(true);
    expect(shows({ feed }, null)).toBe(false);
    expect(shows({ error: "down" }, null)).toBe(false);
  });
});
