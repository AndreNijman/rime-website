// The published installer, from content/installer.json. Every page that names
// it imports `installer`, so a build with a missing or impossible value stops
// here instead of publishing a page with a hole in it.
import data from "../../content/installer.json";

export type WindowsApp = { name: string; url: string; bytes: number; sha256: string };
export type Installer = {
  version: string; publishedAt: string; name: string; url: string; bytes: number; sha256: string;
  checksumUrl: string | null; notesUrl: string | null; attested: boolean;
  disk: { plain: number; gaming: number; partitionPlain: number; partitionGaming: number };
  windowsApp: WindowsApp | null;
};

// Where the ISO is served from: too large for a GitHub release asset.
const HOST = "downloads.rimeos.com";
const text = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";
const https = (v: unknown) => text(v) && URL.canParse(v) && new URL(v).protocol === "https:";
const sha = (v: unknown) => typeof v === "string" && /^[0-9a-f]{64}$/.test(v) && !/^(.)\1+$/.test(v);
const size = (v: unknown) => Number.isSafeInteger(v) && (v as number) > 0;

export function parseInstaller(raw: Record<string, any>): Installer {
  const bad: string[] = [];
  const need = (ok: boolean, what: string) => { if (!ok) bad.push(what); };
  need(text(raw.version), "version: the installer's version");
  need(text(raw.publishedAt) && !Number.isNaN(Date.parse(raw.publishedAt)), "publishedAt: the day it was published, YYYY-MM-DD");
  need(text(raw.name) && /^[\w.-]+\.iso$/.test(raw.name), "name: the ISO's file name");
  need(https(raw.url) && new URL(raw.url).host === HOST && raw.url.endsWith(`/${raw.name}`), `url: https://${HOST}/…/<name>, ending in the file name above`);
  need(size(raw.bytes) && raw.bytes > 1e9, "bytes: the ISO's exact size in bytes");
  need(sha(raw.sha256), "sha256: 64 lower-case hex digits");
  need(raw.checksumUrl === null || https(raw.checksumUrl), "checksumUrl: an https address, or null");
  need(raw.notesUrl === null || https(raw.notesUrl), "notesUrl: an https address, or null");
  need(typeof raw.attested === "boolean", "attested: true or false");
  for (const k of ["plain", "gaming", "partitionPlain", "partitionGaming"]) need(size(raw.disk?.[k]), `disk.${k}: a whole number of GB`);
  const w = raw.windowsApp;
  need(w === null || (text(w?.name) && https(w?.url) && size(w?.bytes) && sha(w?.sha256)), "windowsApp: name, url, bytes and sha256, or null");
  if (bad.length) throw new Error(`content/installer.json is not ready to publish:\n  - ${bad.join("\n  - ")}`);
  return raw as Installer;
}

export const installer = parseInstaller(data);
export const gb = (bytes: number) => (bytes / 1e9).toFixed(2) + " GB";
/** The smallest usual USB stick that holds the ISO (decimal GB, as sold). */
export const stickGB = [4, 8, 16, 32, 64].find((s) => s * 1e9 * 0.95 > installer.bytes) ?? 64;
