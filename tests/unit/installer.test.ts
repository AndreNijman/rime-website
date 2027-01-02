import { describe, expect, it, vi } from "vitest";
const good = {
  version: "test", publishedAt: "2027-01-01", name: "rime-os-x86_64.iso", url: "https://downloads.rimeos.com/rime-os-x86_64.iso",
  bytes: 6_000_000_000, sha256: "0123456789abcdef".repeat(4), checksumUrl: null, notesUrl: null, attested: false,
  disk: { plain: 16, gaming: 19, partitionPlain: 14, partitionGaming: 16 }, windowsApp: null,
};
// The real file is allowed to be unfinished while a release is prepared; the
// rules are tested on their own data, and the build checks the real one.
vi.mock("../../content/installer.json", () => ({ default: good }));
const { parseInstaller } = await import("../../src/lib/installer");

describe("content/installer.json", () => {
  it("accepts a complete record", () => expect(parseInstaller(good).name).toBe(good.name));
  it.each([
    ["version", null], ["publishedAt", null], ["url", null], ["url", "http://downloads.rimeos.com/rime-os-x86_64.iso"], ["url", "https://example.com/rime-os-x86_64.iso"], ["url", "https://downloads.rimeos.com/other.iso"], ["bytes", null], ["bytes", 0],
    ["bytes", "6000000000"], ["sha256", null], ["sha256", ""], ["sha256", "0".repeat(64)], ["sha256", "abc"], ["name", "rime.img"],
    ["windowsApp", { name: "rime-windows-installer.exe" }],
  ])("refuses %s = %j", (key, value) => {
    expect(() => parseInstaller({ ...good, [key]: value })).toThrow(new RegExp(`not ready to publish[\\s\\S]*${key}`));
  });
});
