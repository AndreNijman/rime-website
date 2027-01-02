// BarBody: an opening arrives and stops, a close releases the surface, and a
// reversal carries its speed over, at any frame rate.
import { expect, test } from "vitest";
import { at, record } from "../../src/motion/record";

test("an opening arrives and stops", () => {
  const rec = record(), last = rec[rec.length - 1];
  expect(last.r - last.l).toBeCloseTo(944, 0);
  expect(last.h).toBeCloseTo(312, 0);
  for (const d of [last.dl, last.dr, last.dy, last.dh]) expect(d).toBe(0);
  expect(last.t).toBeLessThan(2000);
});
test("a reversal halfway bends back instead of restarting from rest", () => {
  const rec = record({ closeAt: 120 }), i = rec.findIndex((s) => s.t >= 120);
  expect(rec[i].h).toBeGreaterThanOrEqual(rec[i - 1].h - 1e-6);      // still growing as it turns
  expect(rec[i + 1].dh).toBeLessThan(rec[i - 1].dh);                  // and already slowing
  expect(Math.max(...rec.map((s) => s.h))).toBeLessThan(312);
  expect(rec[rec.length - 1].h).toBeLessThan(60);                     // back in the bar
});
test("60 and 240 frames a second draw the same motion", () => {
  const a = record({ hz: 60 }), b = record({ hz: 240 });
  for (const t of [100, 200, 300, 500]) expect(Math.abs(at(a, t).h - at(b, t).h)).toBeLessThan(1);
});
