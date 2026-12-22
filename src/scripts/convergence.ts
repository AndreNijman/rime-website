// Plays Convergence once per browser session: the hexagon appears whole, then
// its top plate drifts one lattice step down the cut (see Convergence.astro).
import { Spring } from "../motion/spring";
import { BASE, effect, isReduced, spatial } from "../motion/policy";

const KEY = "rime.converged";
export function runConvergence(): void {
  const el = document.querySelector<HTMLElement>("[data-convergence]");
  if (!el) return;
  let seen = false;
  try { seen = sessionStorage.getItem(KEY) === "1"; sessionStorage.setItem(KEY, "1"); } catch { /* storage blocked: play it */ }
  if (seen || isReduced() || spatial(BASE.hero) === 0) return;
  const top = el.querySelector<SVGPathElement>('[data-plate="top"]');
  const plates = [...el.querySelectorAll<SVGPathElement>("[data-plate]")];
  const [dx, dy] = (el.dataset.step ?? "").split(" ").map(Number);
  if (!top || plates.length !== 2 || !Number.isFinite(dx) || !Number.isFinite(dy)) return;
  el.dataset.play = "1";
  // The top plate starts where it sat in the uncut hexagon.
  const place = (k: number) => top.setAttribute("transform", `translate(${(dx * (1 - k)).toFixed(3)} ${(dy * (1 - k)).toFixed(3)})`);
  place(0);
  const fade = effect(BASE.fadeIn);
  const shown = plates.map((p) => p.animate([{ opacity: 0 }, { opacity: 1 }], { duration: fade, fill: "forwards" }));
  const s = new Spring({ value: 0, response: BASE.hero / 1000, dampingFraction: 0.92 });
  s.onStep = () => place(s.value);
  // Hold the whole hexagon for a beat, then let it drift.
  window.setTimeout(() => s.setTarget(1), fade + 120);
  s.onSettled = () => {
    top.removeAttribute("transform");
    delete el.dataset.play;
    shown.forEach((a) => a.cancel());
  };
}
