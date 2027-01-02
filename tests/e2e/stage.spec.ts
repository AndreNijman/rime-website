// The recorded stage (ProductStage + stage.ts): every transition is a clip of
// the real shell, chained frame to frame over a still of the desktop.
import { test, expect, type Page } from "@playwright/test";

const visibleClip = (page: Page, stage: string) =>
  page.evaluate((id) => {
    const v = [...document.querySelectorAll<HTMLVideoElement>(`#${id} .stage-clips video`)]
      .filter((x) => getComputedStyle(x).visibility === "visible");
    return v.map((x) => ({ src: x.currentSrc.split("/").pop() ?? "", ended: x.ended || x.paused, paused: x.paused }));
  }, stage);

test.describe("recorded stage", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("opens the Dashboard, pours Wi-Fi out of it, and closes to the desktop", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/shell");
    const stage = page.locator("#shell-stage");
    await stage.scrollIntoViewIfNeeded();
    await stage.locator('.stage-act[data-act="dashboard"]').click();
    await expect(stage.locator('.stage-act[data-act="dashboard"]')).toHaveAttribute("aria-pressed", "true");
    await expect.poll(async () => (await visibleClip(page, "shell-stage"))[0]?.ended, { timeout: 10_000 }).toBe(true);
    expect((await visibleClip(page, "shell-stage"))[0].src).toMatch(/^rest-dashboard\./);

    // From one panel to another it goes back through the desktop, or by a recorded change.
    await stage.locator('.stage-act[data-act="network"]').click();
    await expect.poll(async () => (await visibleClip(page, "shell-stage"))[0]?.src ?? "", { timeout: 15_000 }).toMatch(/-network\./);
    await expect.poll(async () => (await visibleClip(page, "shell-stage"))[0]?.ended, { timeout: 10_000 }).toBe(true);
    expect(await visibleClip(page, "shell-stage")).toHaveLength(1);    // the one before it is hidden

    await stage.locator('.stage-act[data-act="network"]').click();
    await expect.poll(async () => (await visibleClip(page, "shell-stage")).length, { timeout: 10_000 }).toBe(0);
    await expect(stage.locator(".stage")).not.toHaveAttribute("data-open", /./);
  });

  test("under Reduce Motion the settled panel fades in, with nothing travelling", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/shell");
    const stage = page.locator("#shell-stage");
    await stage.scrollIntoViewIfNeeded();
    await stage.locator('.stage-act[data-act="dashboard"]').click();
    await expect(stage.locator(".stage")).toHaveAttribute("data-open", "dashboard");
    await expect.poll(async () => (await visibleClip(page, "shell-stage")).length, { timeout: 10_000 }).toBe(1);
    expect((await visibleClip(page, "shell-stage"))[0].paused).toBe(true);     // its last frame, never played
  });

  test("the Agents page opens the real Dashboard with its agents", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/agents");
    const stage = page.locator("#agents-stage");
    await stage.scrollIntoViewIfNeeded();
    if ((await stage.locator(".stage").getAttribute("data-open")) !== "agents") await stage.locator('.stage-act[data-act="agents"]').click();
    await expect(stage.locator(".stage")).toHaveAttribute("data-open", "agents");
    await expect.poll(async () => (await visibleClip(page, "agents-stage"))[0]?.src ?? "", { timeout: 10_000 }).toMatch(/^rest-agents\./);
  });

  test("the home page's tour runs on its own when motion is full", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    await page.locator("#home-stage").scrollIntoViewIfNeeded();
    await expect(page.locator("#home-stage .stage")).toHaveAttribute("data-open", "dashboard", { timeout: 8_000 });
  });
});
