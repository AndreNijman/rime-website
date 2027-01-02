// ─── The bar's plates (web) ──────────────────────────────────────────────────
// Rime Shell's Drift bar at the site's size: the three black plates in its
// middle, laid out and drawn by the Shell's own plates.js. The Shell's bar is
// 36 px high; the site draws it 44 px high, and 50 on a phone so every part of
// it is a full touch target. Everything scales with that.
//
// The plates' contents have fixed widths, so the server can draw the exact
// shapes and nothing moves when the script arrives.
// ─────────────────────────────────────────────────────────────────────────────
import * as Plates from "../vendor/rime-shell/plates.mjs";

/** The Shell's Drift plates; a phone's are the same shapes with less beside the words. */
const DRIFT = Plates.STYLES.drift;
/** Heights (px) and the plates' contents: search, the page's name, download. */
export const SIZES = {
  wide: { h: 44, left: 76, clock: 132, right: 92, style: DRIFT },
  phone: { h: 50, left: 20, clock: 118, right: 20, style: { ...DRIFT, pad: 12, clockPad: 12 } },
};

/**
 * The group in its own coordinates, from x = 0 to `w`.
 * @param {"wide" | "phone"} size
 */
export function barGroup(size) {
  const s = SIZES[size], style = s.style, k = s.h / style.h;
  const clock = s.clock + 2 * style.clockPad * k;
  const left = Plates.room(style, s.left, k), right = Plates.room(style, s.right, k);
  const w = Math.ceil((left + clock + right) / 2) * 2;
  const group = Plates.layout(style, w / 2, clock, left, right, k);
  /** @type {Record<string, { l: number, r: number }>} */
  const plates = Object.fromEntries(group.plates.map((p) => [p.id, { l: Math.round(p.l), r: Math.round(p.r) }]));
  return { k, style, h: s.h, w, group, path: Plates.group(style, group, k), plates };
}

/**
 * The same group in a screen's coordinates: what a sheet grows out of.
 * @param {ReturnType<typeof barGroup>} g
 * @param {number} W the screen's width
 */
export function onScreen(g, W) {
  return Plates.layout(g.style, W / 2, g.group.x2 - g.group.x1, g.group.x1 - g.group.x0, g.group.x3 - g.group.x2, g.k);
}
