// Darkroom's versions as scripts/sync-darkroom.mjs brought them in. No file,
// or a list with no version in it, means there is no page and no link to one.
import { existsSync, readFileSync } from "node:fs";
import { readFeed, newestFor as newest } from "./darkroom-feed.mjs";

export type DarkroomFile = { system: "android" | "windows" | "linux"; arch: "arm64" | "x86_64"; kind: string; name: string; url: string; size: number; sha256: string };
export type DarkroomRelease = { version: string; date: string; notes: string[]; files: DarkroomFile[] };

const PATH = "content/darkroom.json";
export const feed = (existsSync(PATH) ? readFeed(JSON.parse(readFileSync(PATH, "utf8"))) : null) as { format: 1; app: string; releases: DarkroomRelease[] } | null;
export const darkroomReleases: DarkroomRelease[] = feed?.releases ?? [];
export const hasDarkroom = darkroomReleases.length > 0;
export const newestFor = (system: DarkroomFile["system"]) => newest(darkroomReleases, system) as { version: string; date: string; files: DarkroomFile[] } | null;
export const day = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const mb = (b: number) => Math.round(b / 1e6) + " MB";
export const SYSTEM = { android: "Android", windows: "Windows", linux: "Linux" } as const;
