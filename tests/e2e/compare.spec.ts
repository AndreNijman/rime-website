// The before and after divider in Darkroom's window, on home and /darkroom.
import { test, expect, type Page } from "@playwright/test";
import { hasDarkroom } from "./pages";

test.skip(!hasDarkroom, "built without a Darkroom list");

const at = (page: Page) => page.locator("[data-compare]").evaluate((el) => parseFloat(getComputedStyle(el).getPropertyValue("--at")));
async function view(page: Page, path: string) {
  await page.goto(path);
  const v = page.locator("[data-compare-view]");
  await v.scrollIntoViewIfNeeded();
  await expect(v).toHaveAttribute("data-ready", "");
  await v.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  return (await v.boundingBox())!;
}

for (const path of ["/", "/darkroom"])
  test(`the mouse drags the divider: ${path}`, async ({ page }) => {
    const b = await view(page, path);
    const y = b.y + b.height / 2;
    await page.mouse.move(b.x + b.width / 2, y);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width * 0.2, y, { steps: 5 });
    expect(await at(page)).toBeCloseTo(20, 0);
    // past the edge it stops, and keeps hold
    await page.mouse.move(b.x + b.width + 80, y, { steps: 5 });
    expect(await at(page)).toBe(100);
    await page.mouse.move(b.x + b.width * 0.7, y, { steps: 5 });
    await page.mouse.up();
    await page.mouse.move(b.x + b.width * 0.3, y);
    expect(await at(page)).toBeCloseTo(70, 0);
    const line = (await page.locator(".cmp-line").boundingBox())!;
    expect(Math.abs(line.x + line.width / 2 - (b.x + b.width * 0.7))).toBeLessThan(2);
  });

test("the arrow keys move the divider", async ({ page }) => {
  await view(page, "/");
  const range = page.getByRole("slider", { name: /before the edit/ });
  await range.focus();
  await page.keyboard.press("ArrowRight");
  expect(await at(page)).toBe(51);
  await expect(range).toHaveAttribute("aria-valuetext", "51% before");
  await page.keyboard.press("Home");
  expect(await at(page)).toBe(0);
});

test("the filmstrip changes the photo, and Evelyn is credited", async ({ page }) => {
  await view(page, "/");
  await expect(page.locator('[data-photo="lanterns"]')).toBeVisible();
  await page.getByRole("radio", { name: "Old plane" }).check();
  await expect(page.locator('[data-photo="plane"]')).toBeVisible();
  await expect(page.locator('[data-photo="lanterns"]')).toBeHidden();
  await expect.poll(() => page.locator('[data-photo="plane"] img').evaluateAll((els) => els.every((i) => (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth > 0))).toBe(true);
  await expect(page.locator("[data-compare]")).toContainText("Plane photo by Evelyn");
});

test.describe("touch", () => {
  test.skip(({ browserName }) => browserName !== "chromium", "real touch input needs Chromium's protocol");
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  test("a sideways swipe or a tap moves the divider; an upward one scrolls the page", async ({ page }) => {
    const b = await view(page, "/");
    const cdp = await page.context().newCDPSession(page);
    const swipe = async (x0: number, y0: number, x1: number, y1: number) => {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x0, y: y0 }] });
      for (let i = 1; i <= 10; i++) {
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x0 + ((x1 - x0) * i) / 10, y: y0 + ((y1 - y0) * i) / 10 }] });
        await page.waitForTimeout(16);
      }
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    };
    const mid = b.y + b.height / 2;
    await swipe(b.x + b.width * 0.5, mid, b.x + b.width * 0.8, mid);
    expect(await at(page)).toBeCloseTo(80, 0);
    await page.touchscreen.tap(b.x + b.width * 0.6, mid);
    expect(await at(page)).toBeCloseTo(60, 0);
    const before = await page.evaluate(() => scrollY);
    await swipe(b.x + b.width * 0.3, mid, b.x + b.width * 0.3, mid - 200);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before + 50);
    expect(await at(page)).toBeCloseTo(60, 0);
  });
});
