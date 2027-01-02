// /darkroom, built from tests/fixtures/darkroom-feed.json (CI does that; here:
// npm run darkroom -- --from tests/fixtures/darkroom-feed.json, then a build).
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { hasDarkroom } from "./pages";
const feed = JSON.parse(readFileSync("tests/fixtures/darkroom-feed.json", "utf8"));

test.describe("darkroom", () => {
  test.skip(!hasDarkroom, "built without a Darkroom list");
  test.use({ javaScriptEnabled: false });
  test("each system gets its newest file, and the notes are shown as written", async ({ page }) => {
    await page.goto("/darkroom");
    const link = (s: string) => page.locator(`[data-darkroom-download="${s}"]`);
    await expect(link("android")).toHaveAttribute("href", feed.releases[0].files[0].url);
    await expect(link("windows")).toHaveAttribute("href", feed.releases[1].files[1].url);
    await expect(link("linux")).toHaveAttribute("href", feed.releases[0].files[1].url);
    await expect(page.locator("#notes li")).toHaveText(feed.releases[0].notes);
    await expect(page.locator("#install")).toContainText("unknown publisher");
  });
  test("earlier versions open with their notes and files", async ({ page }) => {
    await page.goto("/darkroom");
    const old = page.locator("[id='v0.1.9']");
    await expect(old.getByText(feed.releases[1].notes[0])).toBeHidden();
    await old.locator("summary").click();
    await expect(old.getByText(feed.releases[1].notes[0])).toBeVisible();
    await expect(old.getByText(feed.releases[1].files[0].sha256).first()).toBeVisible();
    await expect(old.locator(`a[href="${feed.releases[1].files[0].url}"]`)).toBeVisible();
  });
  test("the rest of the site leads there", async ({ page }) => {
    for (const path of ["/", "/download", "/sitemap", "/source"]) {
      await page.goto(path);
      await expect(page.locator('main a[href="/darkroom"]').first(), path).toBeVisible();
    }
  });
});
