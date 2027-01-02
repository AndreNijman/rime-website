// Phones (spec §4.4, §11.2): no page scrolls sideways at 390 or 320 px, and
// every control a thumb can hit is at least 44 × 44 px. Inline links in
// running text are exempt (WCAG 2.5.8), as are the visually hidden radios
// whose label is the target. Chromium and WebKit; Firefox has no mobile mode.
import { test, expect } from "@playwright/test";
import sharp from "sharp";
import { PAGES, useScheme } from "./pages";

const EXTRA = ["/docs/updating", "/docs/shortcuts", "/journal/springs-on-the-wall-clock"];
for (const [w, h] of [[390, 844], [320, 640]] as const)
  test.describe(`phone ${w}`, () => {
    test.skip(({ browserName }) => browserName === "firefox", "no isMobile in Firefox");
    test.use({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
    for (const path of [...PAGES, ...EXTRA])
      test(`fits and has 44 px targets: ${path}`, async ({ page }) => {
        await page.goto(path);
        await page.waitForTimeout(300);
        const r = await page.evaluate(() => {
          const small: string[] = [];
          for (const el of document.querySelectorAll<HTMLElement>("a[href], button, input, select, summary")) {
            if (el.closest(".fluid-layer, [hidden], .stage-desk")) continue;
            if (el.matches(".segmented-opt input, .f-chip input, .rail-item input")) continue;
            const cs = getComputedStyle(el), rc = el.getBoundingClientRect();
            if (cs.display === "none" || cs.visibility === "hidden" || !rc.width || !rc.height) continue;
            if (el.tagName === "A" && cs.display === "inline" && el.closest("p, li, td, dd, figcaption")) continue;
            if (rc.width < 43.5 || rc.height < 43.5) small.push(`${el.tagName} "${(el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 30)}" ${Math.round(rc.width)}×${Math.round(rc.height)}`);
          }
          return { sw: document.documentElement.scrollWidth, vw: document.documentElement.clientWidth, small };
        });
        expect(r.sw, "scrolls sideways").toBeLessThanOrEqual(r.vw);
        expect(r.small, r.small.join("\n")).toEqual([]);
      });
  });

test.describe("phone frame", () => {
  test.skip(({ browserName }) => browserName === "firefox", "no isMobile in Firefox");
  for (const scheme of ["dark", "light"] as const)
    test(`the clock's plate is one solid colour from the screen's edge down (${scheme})`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await useScheme(page, scheme);
      await page.goto("/download");
      await page.waitForTimeout(300);
      const png = await page.screenshot({ clip: { x: 0, y: 0, width: 390, height: 50 } });
      const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
      const s = info.width / 390;
      const px = (y: number) => { const i = (Math.round(y * s) * info.width + Math.round(195 * s)) * info.channels; return [data[i], data[i + 1], data[i + 2]]; };
      const plate = scheme === "dark" ? [0, 0, 0] : [255, 248, 244];
      for (const y of [0, 3, 46]) expect(Math.max(...px(y).map((v, i) => Math.abs(v - plate[i]))), `plate at y ${y}`).toBeLessThanOrEqual(3);
    });
});

test.describe("phone surfaces", () => {
  test.skip(({ browserName }) => browserName === "firefox", "no isMobile in Firefox");
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  test("the site map opens as a dialog, not a keyboard, and closes from its own button", async ({ page }) => {
    await page.goto("/");
    await page.tap("[data-bloom-trigger]");
    await expect(page.locator("#site-bloom")).toBeVisible();
    await expect(page.locator("#site-bloom")).toBeFocused();
    await page.tap(".lens-close");
    await expect(page.locator("#site-bloom")).toBeHidden();
    await page.tap("[data-search-trigger]");
    await expect(page.locator("#lens-input")).toBeFocused();
  });
  test("the download card hangs under the bar, on the screen, with 44 px targets", async ({ page }) => {
    await page.goto("/");
    await page.tap(".frame-download");
    const card = page.locator("#download-pour .pour-content");
    await expect(card).toBeVisible();
    await page.waitForTimeout(900);
    const box = (await card.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(50);
    expect(box.y + box.height).toBeLessThanOrEqual(844);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    for (const b of await page.locator("#download-pour a.btn, #download-pour .sha-chip").all())
      expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  });
});
