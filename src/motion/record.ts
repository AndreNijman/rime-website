// Record a panel's body offline, frame by frame, with the class the live ones
// run (body.ts): for the scrubber on the Shell page and for the tests.
import { BarBody, type Frame } from "./body";
import * as Plates from "../vendor/rime-shell/plates.mjs";
import * as M from "../vendor/rime-shell/motion.mjs";

/** The Shell's Dashboard on a 1920 px wide desktop: the clock with music beside it, and the sheet they grow into. */
export const SCREEN = { w: 1920, h: 1200 };
const S = Plates.STYLES.drift;
const GROUP = Plates.layout(S, SCREEN.w / 2, 86, Plates.room(S, 120, 1), 0, 1);
export const PLATE = { l: GROUP.x0, r: GROUP.x3, y: 0, h: S.h };
const SHEET = { w: 944, h: 312 };

export type Sample = Frame & { t: number; d: string };

function body() {
  return new BarBody({
    kind: "sheet", k: () => 1, out: () => SCREEN, plate: () => PLATE, from: () => SCREEN.w / 2, size: () => SHEET,
    style: () => S, group: () => GROUP, spring: (role) => M.spring(role, 1, false),
  });
}

/**
 * Open at t = 0 and, if `closeAt` is given, close at that time (ms): the
 * reversal. Steps at `hz` frames per second until it is at rest.
 */
export function record(opts: { hz?: number; closeAt?: number; maxMs?: number } = {}): Sample[] {
  const dt = 1 / (opts.hz ?? 240), b = body(), out: Sample[] = [];
  b.begin(true);
  const push = (i: number) => out.push({ ...b.f, t: i * dt * 1000, d: b.paths()[0] });
  push(0);
  let closed = false;
  for (let i = 1; i * dt * 1000 <= (opts.maxMs ?? 2400); i++) {
    if (opts.closeAt !== undefined && !closed && i * dt * 1000 >= opts.closeAt) { b.begin(false); closed = true; }
    const moving = b.advance(dt);
    push(i);
    if (!moving && (opts.closeAt === undefined || closed)) break;
  }
  return out;
}

/** The sample at time t (ms), the nearest one: at 240 a second there is no need to draw between two. */
export function at(rec: Sample[], t: number): Sample {
  let lo = 0, hi = rec.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (rec[m].t <= t) lo = m; else hi = m; }
  return t - rec[lo].t <= rec[hi].t - t ? rec[lo] : rec[hi];
}
