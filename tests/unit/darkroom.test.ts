// Darkroom's list of versions: what is let onto the page, and what happens to
// the page when the list is missing, unreachable or wrong.
import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { FILES, newestFor, readFeed } from "../../src/lib/darkroom-feed.mjs";
import { choose, load } from "../../scripts/sync-darkroom.mjs";

const example = () => JSON.parse(readFileSync("tests/fixtures/darkroom-feed.json", "utf8"));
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
    f.releases[0].files.push({ system: "haiku", kind: "hpkg" }, { ...f.releases[0].files[0], kind: "aab" });
    expect(readFeed(f)).toEqual(readFeed(example()));
  });
  test.each([
    ["another host", { url: "https://example.com/Darkroom-0.1.10.apk" }],
    ["another repository", { url: "https://github.com/someone/rime-darkroom/releases/download/v0.1.10/Darkroom-0.1.10.apk" }],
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
  test("refuses a version listed twice, a bad date and notes that aren't text", () => {
    for (const spoil of [(f: any) => (f.releases[1].version = "0.1.10"), (f: any) => (f.releases[0].date = "4 January"), (f: any) => (f.releases[0].notes = [{}])]) {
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
  test("404 is missing; a page that isn't a list is an error", async () => {
    expect(await load("x", answer(404))).toEqual({ missing: true });
    expect((await load("x", answer(200, "<html>"))).error).toBeTruthy();
    expect((await load("x", answer(200, JSON.stringify(example())))).feed).toEqual(feed);
  }, 15_000);
});
