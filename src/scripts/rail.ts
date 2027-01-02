// Choosing a wallpaper: the stage it drives changes first, then the site takes
// its palette and its photograph.
import { stageById, initStages } from "./stage";
import { BASE, effect, spatial } from "../motion/policy";
import { currentScheme, onSchemeChange } from "./prefs";

type SceneData = {
  id: string; name: string; kind: string; note: string;
  roles: Record<"dark" | "light", Record<string, string>>;
  img: { src: string; srcset: Record<string, string> };
};

const KEY = "rime.palette";
const store = (v: string) => { try { localStorage.setItem(KEY, v); } catch { /* blocked */ } };
const stored = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

export function initRails(): void {
  initStages();
  document.querySelectorAll<HTMLElement>("[data-rail]").forEach((rail) => {
    if (rail.dataset.bound) return;
    rail.dataset.bound = "1";
    const scenes: SceneData[] = JSON.parse(rail.dataset.scenes ?? "[]");
    const byId = new Map(scenes.map((s) => [s.id, s]));
    const stage = stageById(rail.dataset.rail!);
    const nameEl = rail.querySelector<HTMLElement>("[data-role-scene]");
    const schemeEl = rail.querySelector<HTMLElement>("[data-role-scheme]");
    const hex = (id: string) => {
      const s = byId.get(id); if (!s) return;
      const sc = currentScheme();
      if (nameEl) nameEl.textContent = s.name;
      if (schemeEl) schemeEl.textContent = sc;
      rail.querySelectorAll<HTMLElement>("[data-hex]").forEach((el) => { el.textContent = s.roles[sc][el.dataset.hex!] ?? ""; });
    };
    let pending = 0;
    const choose = (id: string, animate: boolean) => {
      const s = byId.get(id); if (!s) return;
      stage?.setScene(id, s.img);
      hex(id);
      clearTimeout(pending);
      const delay = animate ? spatial(BASE.contentDelay) + effect(BASE.state) : 0;
      pending = window.setTimeout(() => { document.documentElement.dataset.palette = id; }, delay);
    };
    rail.addEventListener("change", (e) => {
      const id = (e.target as HTMLInputElement).value;
      store(id);
      choose(id, true);
    });
    onSchemeChange(() => hex(rail.querySelector<HTMLInputElement>("input:checked")?.value ?? ""));
    const want = stored();
    if (want && byId.has(want)) {
      const input = rail.querySelector<HTMLInputElement>(`input[value="${want}"]`);
      if (input) input.checked = true;
      stage?.setScene(want, byId.get(want)!.img);
    }
    hex(rail.querySelector<HTMLInputElement>("input:checked")?.value ?? scenes[0].id);
  });
}
