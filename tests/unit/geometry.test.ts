// The Shell's plates, as the site uses them: the bar it lays out, and a body
// swept through real recorded trajectories (open, close, reversals) with every
// number finite, starting on the bar's plate and ending on its panel.
import { expect, test } from "vitest";
import { barGroup, onScreen } from "../../src/geometry/bar.mjs";
import { BarBody } from "../../src/motion/body";
import { PLATE, SCREEN, record } from "../../src/motion/record";
import * as M from "../../src/vendor/rime-shell/motion.mjs";

const nums = (d: string) => (d.match(/-?\d+(\.\d+)?(e-?\d+)?/g) ?? []).map(Number);

test.each(["wide", "phone"] as const)("the %s bar's plates are in order, inside the group and wide enough to press", (size) => {
  const g = barGroup(size), ps = Object.values(g.plates).sort((a, b) => a.l - b.l);
  expect(ps).toHaveLength(3);
  for (const n of nums(g.path)) expect(Number.isFinite(n)).toBe(true);
  let last = 0;
  for (const p of ps) {
    expect(p.l).toBeGreaterThanOrEqual(last - 1);
    expect(p.r - p.l).toBeGreaterThanOrEqual(44);
    expect(p.r).toBeLessThanOrEqual(g.w + 1);
    last = p.r;
  }
  expect(g.h).toBeGreaterThanOrEqual(44);
});
test("on a screen the group stands in the middle", () => {
  for (const W of [320, 390, 1440, 2560]) {
    const s = onScreen(barGroup(W < 760 ? "phone" : "wide"), W);
    expect((s.x0 + s.x3) / 2).toBeCloseTo(W / 2, 0);
    expect(s.x0).toBeGreaterThanOrEqual(0);
    expect(s.x3).toBeLessThanOrEqual(W);
  }
});
test("the Dashboard stays on the screen and finite along every trajectory", () => {
  for (const rec of [record(), record({ closeAt: 120 }), record({ closeAt: 260 }), record({ hz: 60 }), record({ hz: 144, closeAt: 200 })])
    for (const s of rec) {
      for (const n of nums(s.d)) expect(Number.isFinite(n)).toBe(true);
      expect(s.l).toBeGreaterThanOrEqual(0);
      expect(s.r).toBeLessThanOrEqual(SCREEN.w);
      expect(s.r).toBeGreaterThan(s.l);
      expect(s.y + s.h).toBeLessThanOrEqual(SCREEN.h);
    }
});
test("a card comes to rest under the bar, centred on what was pressed, and goes away again", () => {
  const g = barGroup("wide");
  const b = new BarBody({
    kind: "card", k: () => g.k, out: () => ({ w: 1440, h: 900 }), from: () => 720, size: () => ({ w: 440, h: 380 }),
    plate: () => { const s = onScreen(g, 1440); return { l: s.x0, r: s.x3, y: 0, h: g.h }; },
    style: () => g.style, group: () => onScreen(g, 1440), spring: (role) => M.spring(role, 1, false),
  });
  b.begin(true);
  for (let i = 0; i < 480 && b.advance(1 / 240); i++);
  expect(b.f.r - b.f.l).toBeCloseTo(440, 0);
  expect((b.f.l + b.f.r) / 2).toBeCloseTo(720, 0);
  expect(b.f.h).toBeCloseTo(380, 0);
  expect(b.f.y).toBeGreaterThanOrEqual(g.h);
  b.begin(false);
  for (let i = 0; i < 480 && b.advance(1 / 240); i++);
  expect(b.alive).toBe(false);
});
test("the recorded sheet grows out of the clock's plates", () => {
  const [first] = record();
  expect(first.l).toBeGreaterThanOrEqual(PLATE.l - 1);
  expect(first.r).toBeLessThanOrEqual(PLATE.r + 1);
});
