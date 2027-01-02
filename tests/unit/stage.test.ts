// The published recordings (src/data/stage.json, scripts/build-stage.mjs):
// what the stages need to exist, exists, and was recorded from the Shell the
// site says it shows.
import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import stage from "../../src/data/stage.json";
import { SITE } from "../../src/data/site";

type Clip = { from: string; to: string; box: number[]; duration: number; settle: number; av1: string; h264: string };
type Variant = { scene: string; scheme: string; rest?: unknown; dashboard?: unknown; quick?: unknown; agents?: unknown; clips: Record<string, Clip> };
const V = stage.variants as unknown as Record<string, Variant>;
const CORE = ["dashboard", "quick", "network", "notifications"].flatMap((a) => [`rest-${a}`, `${a}-rest`]);
const SCENES = ["rime-bird", "rime-city"], SCHEMES = ["dark", "light"];
const pub = (p: string) => join(__dirname, "../../public", p);

describe("recorded stage", () => {
  it("was recorded from the Shell revision the site says it shows", () => {
    expect(stage.shell.startsWith(SITE.recorded.shell)).toBe(true);
  });

  it("has both wallpapers, dark and light, with their stills and every panel in and out", () => {
    for (const scene of SCENES) for (const scheme of SCHEMES) {
      const v = V[`${scene}-${scheme}`];
      expect(v, `${scene}-${scheme}`).toBeTruthy();
      for (const s of ["rest", "dashboard", "quick"] as const) expect(v[s], `${scene}-${scheme} ${s} still`).toBeTruthy();
      for (const c of CORE) expect(v.clips[c], `${scene}-${scheme} ${c}`).toBeTruthy();
    }
  });

  it("has the Dashboard with agents switched on, as a scene of its own", () => {
    for (const scheme of SCHEMES) {
      const v = V[`rime-agents-${scheme}`];
      expect(v?.agents, `${scheme} still`).toBeTruthy();
      for (const c of ["rest-agents", "agents-rest"]) expect(v.clips[c], `${scheme} ${c}`).toBeTruthy();
    }
  });

  it("keeps every clip inside the frame, settling within its length, with both codecs on disk", () => {
    const [W, H] = stage.size;
    for (const [k, v] of Object.entries(V))
      for (const [name, c] of Object.entries(v.clips)) {
        const [x, y, w, h] = c.box;
        expect(x >= 0 && y >= 0 && x + w <= W && y + h <= H, `${k}/${name} box`).toBe(true);
        expect(c.settle).toBeLessThanOrEqual(c.duration);
        expect(c.duration).toBeGreaterThan(0.1);
        expect(name).toBe(`${c.from}-${c.to}`);
        expect(existsSync(pub(c.av1)) && existsSync(pub(c.h264)), `${k}/${name} files`).toBe(true);
      }
  });
});
