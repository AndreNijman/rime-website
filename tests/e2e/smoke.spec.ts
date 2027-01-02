// Every page loads with no console errors and no CSP violations, in every engine.
import { test, expect } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import { parse } from "yaml";
import { PAGES } from "./pages";
for (const path of PAGES) {
  test(`loads cleanly: ${path}`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    await page.addInitScript(() => document.addEventListener("securitypolicyviolation", (e) => console.error(`CSP: ${e.violatedDirective} ${e.blockedURI}`)));
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();
    await page.waitForTimeout(400);
    expect(errors, errors.join("\n")).toEqual([]);
  });
}
test("the canonical URL drops ?from=", async ({ page }) => {
  await page.goto("/updates/2026.09.28.4?from=2026.09.27.3");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://rimeos.com/updates/2026.09.28.4");
  await expect(page.locator("[data-from]")).toContainText("You updated from APEX-OS 2026.09.27.3");
  await expect(page.locator("[data-crossed] li").first()).toBeVisible();
});
test("a rollback is not celebrated", async ({ page }) => {
  await page.goto("/updates/2026.09.28.3?from=2026.09.28.4");
  await expect(page.locator("[data-from]")).toContainText("rollback");
  await expect(page.locator("[data-crossed]")).toBeHidden();
});
test("release JSON matches its page", async ({ request }) => {
  const j = await (await request.get("/updates/2026.09.28.4.json")).json();
  expect(j.id).toBe("2026.09.28.4");
  expect(j.notes).toBe("https://rimeos.com/updates/2026.09.28.4");
  // The newest record, read from content/updates rather than typed here:
  // releases now arrive without anyone editing this file. Maintenance builds
  // have a page but are never the latest.
  const records = readdirSync("content/updates").map((d) => parse(readFileSync(`content/updates/${d}/release.yaml`, "utf8")));
  const newest = records.filter((r) => !r.maintenance && r.changes.length).sort((a, b) => +new Date(b.date) - +new Date(a.date))[0];
  const idx = await (await request.get("/updates/index.json")).json();
  expect(idx.latest).toBe(newest.id);
  const latest = await (await request.get(`/updates/${newest.id}.json`)).json();
  expect(latest.provenance.imageDigest).toBe(newest.provenance.imageDigest);
  // …and one published fact that must never change.
  const first = await (await request.get("/updates/2026.09.29.json")).json();
  expect(first.provenance.imageDigest).toBe("sha256:4d6ab78de40e79e4111d899ff620e08b8039b91ad76e60da8efcca80a12ccd23");
});

test("the top photograph's words fade out before the bar's links", async ({ page }) => {
  await page.goto("/docs");
  const h1 = page.locator(".page-hero h1");
  await expect(h1).not.toHaveAttribute("data-under", "");
  // The heading's middle under the bar, the photograph still behind it.
  await h1.evaluate((el) => { const r = el.getBoundingClientRect(); scrollTo({ top: r.top + r.height / 2 - 10, behavior: "instant" }); });
  await expect(h1).toHaveAttribute("data-under", "");
  const { under, bar, mask } = await h1.evaluate((el) => ({
    under: el.getBoundingClientRect().top + parseFloat(el.style.getPropertyValue("--under")),
    bar: document.querySelector("[data-frame]")!.getBoundingClientRect().bottom,
    mask: getComputedStyle(el).maskImage,
  }));
  expect(Math.abs(under - bar)).toBeLessThanOrEqual(1);
  expect(mask).toContain("linear-gradient");
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await expect(h1).not.toHaveAttribute("data-under", "");
});
