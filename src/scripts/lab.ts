// The Motion Lab: record the Dashboard opening (or turned round halfway) with
// the Shell's own code, then scrub through it or play it back.
import { record, at, type Sample } from "../motion/record";
import { isReduced, onMotionChange } from "../motion/policy";

const HALF = 170;   // ms: when the second replay turns round

export function initLab(): void {
  const lab = document.querySelector<HTMLElement>("[data-lab]");
  if (!lab || lab.dataset.bound) return;
  lab.dataset.bound = "1";
  const $ = <T extends Element>(q: string) => lab.querySelector<T>(q)!;
  const body = $<SVGPathElement>("[data-lab-body]"), range = $<HTMLInputElement>("[data-lab-t]"), tout = $<HTMLOutputElement>("[data-lab-tout]");
  const buttons = [$<HTMLButtonElement>("[data-lab-play]"), $<HTMLButtonElement>("[data-lab-play-real]")];
  const read = (k: string, v: string) => { $(`[data-r="${k}"]`).textContent = v; };

  const recs: Record<string, Sample[]> = { open: record(), reverse: record({ closeAt: HALF }) };
  let rec = recs.open;
  const end = () => rec[rec.length - 1].t;

  function draw(t: number) {
    const s = at(rec, t);
    body.setAttribute("d", s.d);
    tout.value = `${Math.round(t)} ms`;
    read("w", String(Math.round(s.r - s.l))); read("h", String(Math.round(s.h))); read("v", `${Math.round(s.dh)} px/s`);
  }
  function setMode(m: string) {
    stop();
    rec = recs[m];
    range.max = String(Math.round(end()));
    range.value = String(m === "open" ? Math.round(end()) : HALF);
    draw(+range.value);
  }
  $('[data-name="lab-mode"]').addEventListener("change", (e) => setMode((e.target as HTMLInputElement).value));
  range.addEventListener("input", () => { stop(); draw(+range.value); });

  let raf = 0;
  function start(speed: number) {
    stop();
    const t0 = performance.now();
    const frame = (now: number) => {
      const t = Math.min(end(), Math.max(0, now - t0) * speed);
      range.value = String(t);
      draw(t);
      if (t < end()) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  }
  function stop() { cancelAnimationFrame(raf); }
  buttons.forEach((b, i) => b.addEventListener("click", () => start(i ? 1 : 0.25)));
  // A replay travels: under Reduce Motion the slider still works, the buttons do not.
  const gate = () => { const r = isReduced(); buttons.forEach((b) => { b.disabled = r; }); if (r) stop(); };
  onMotionChange(gate);
  gate();
  setMode("open");
}
