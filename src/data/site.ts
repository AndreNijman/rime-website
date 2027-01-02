import { hasDarkroom } from "../lib/darkroom";
// Site-wide facts and navigation (spec §4.2). Pages link by these; nothing
// else hard-codes a repository URL.
export const SITE = {
  name: "Rime",
  domain: "rimeos.com",
  url: "https://rimeos.com",
  tagline: "A Linux system that moves as one.",
  description:
    "Rime is a Linux operating system built as one piece: a signed system that updates in one step and can go back, a desktop coloured by your wallpaper, and coding agents that work in a sandbox and reach root only when you approve it.",
  repos: {
    os: "https://github.com/AndreNijman/rime-os",
    shell: "https://github.com/AndreNijman/rime-shell",
    website: "https://github.com/AndreNijman/rime-website",
    darkroom: "https://github.com/AndreNijman/rime-darkroom",
  },
  // The OS and Shell revisions this site's product claims were checked against.
  pinned: { os: "865a3f478", shell: "e8eccbbf" },
  // The Shell revision the recordings show (src/data/stage.json). Older than
  // `pinned` until the stages are recorded again, so every stage says so.
  recorded: { shell: "9161e30c", when: "September 2026" },
  // Spec §6.4 held /agents back until the product was ready; it was published
  // on 2026-09-29.
  agentsPublished: true,
};

export type NavItem = { label: string; href: string; note?: string };
export type NavGroup = { label: string; href: string; items: NavItem[] };

export const NAV: NavGroup[] = [
  {
    label: "Rime", href: "/",
    items: [
      { label: "Overview", href: "/" },
      { label: "Why Rime", href: "/why" },
      { label: "Journal", href: "/journal" },
      { label: "Source", href: "/source" },
      // Only once a version of it is out (src/lib/darkroom.ts).
      ...(hasDarkroom ? [{ label: "Darkroom photo editor", href: "/darkroom" }] : []),
    ],
  },
  {
    label: "Shell", href: "/shell",
    items: [
      { label: "The frame", href: "/shell#frame" },
      { label: "Dashboard", href: "/shell#dashboard" },
      { label: "Right panel", href: "/shell#right" },
      { label: "Settings", href: "/shell#nexus" },
      { label: "Notifications", href: "/shell#notifications" },
      { label: "Lock screen", href: "/shell#lock" },
      { label: "Motion", href: "/shell#motion" },
    ],
  },
  {
    label: "System", href: "/system",
    items: [
      { label: "Updates", href: "/system#updates" },
      { label: "Rollback", href: "/system#rollback" },
      { label: "Packages", href: "/system#packages" },
      { label: "Recovery", href: "/system#recovery" },
      { label: "Firewall", href: "/system#firewall" },
      { label: "Security", href: "/security" },
    ],
  },
  {
    label: "Agents", href: "/agents",
    items: [
      { label: "Sessions", href: "/agents#sessions" },
      { label: "Agent Center", href: "/agents#center" },
      { label: "Sandbox", href: "/agents#sandbox" },
      { label: "Privilege", href: "/agents#privilege" },
      { label: "Credentials", href: "/agents#secrets" },
      { label: "Rime Remote", href: "/agents#remote" },
    ],
  },
  {
    label: "Personalise", href: "/personalise",
    items: [
      { label: "Wallpaper to palette", href: "/personalise#palette" },
      { label: "What follows the wallpaper", href: "/personalise#follows" },
      { label: "Accessibility", href: "/personalise#accessibility" },
    ],
  },
  {
    label: "Updates", href: "/updates",
    items: [
      { label: "All releases", href: "/updates" },
      { label: "Latest", href: "/updates/latest" },
      { label: "Feeds", href: "/updates#feeds" },
    ],
  },
  {
    label: "Docs", href: "/docs",
    items: [
      { label: "Install", href: "/docs/install" },
      { label: "Updating", href: "/docs/updating" },
      { label: "Rolling back", href: "/docs/rollback" },
      { label: "Recovery", href: "/docs/recovery" },
    ],
  },
  {
    label: "Download", href: "/download",
    items: [
      { label: "Installer", href: "/download" },
      { label: "Requirements", href: "/download#requirements" },
      { label: "Verify", href: "/download#verify" },
    ],
  },
];

export const FOOTER: NavItem[][] = [
  [
    { label: "Download", href: "/download" },
    { label: "Why Rime", href: "/why" },
    { label: "Agents", href: "/agents" },
    { label: "Docs", href: "/docs" },
    { label: "Updates", href: "/updates" },
    { label: "Journal", href: "/journal" },
    ...(hasDarkroom ? [{ label: "Darkroom", href: "/darkroom" }] : []),
  ],
  [
    { label: "Source", href: "/source" },
    { label: "Security", href: "/security" },
    { label: "Privacy", href: "/privacy" },
    { label: "Brand", href: "/brand" },
  ],
];

/** The section label the frame's centre notch shows for a path. */
export function sectionFor(path: string): string {
  const p = path.replace(/\.html$/, "").replace(/\/index$/, "").replace(/\/$/, "") || "/";
  if (p === "/") return "Overview";
  const top = "/" + p.split("/")[1];
  const map: Record<string, string> = {
    "/shell": "Shell", "/system": "System", "/agents": "Agents", "/why": "Why Rime", "/personalise": "Personalise", "/security": "Security",
    "/download": "Download", "/install": "Install", "/docs": "Docs", "/updates": "Updates",
    "/journal": "Journal", "/source": "Source", "/privacy": "Privacy", "/brand": "Brand", "/sitemap": "Site map", "/darkroom": "Darkroom",
  };
  return map[top] ?? "Rime";
}
