// ─── The bar at runtime ──────────────────────────────────────────────────────
// What opens from the plates in the middle of the top edge:
//   site map + search    the plates themselves, grown ("sheet"), as the Shell's
//                        clock grows into its dashboard
//   download             a card that falls out of them on a neck ("card")
// Both bodies are four springs and an outline (motion/body.ts, plates.js); the
// contents have their final layout from the first frame and are clipped to it.
// Every trigger stays a real link: this only upgrades them.
// ─────────────────────────────────────────────────────────────────────────────
import { barGroup, onScreen } from "../geometry/bar.mjs";
import { BarBody } from "../motion/body";
import { initSearch } from "./search";
import { showCapsule, initCopy } from "./capsule";

// The same test the stylesheet makes, so the two never disagree about which
// plates are showing.
const PHONE = window.matchMedia("(max-width: 760px)");
const COARSE = window.matchMedia("(pointer: coarse)");
const GROUPS = { wide: barGroup("wide"), phone: barGroup("phone") };
const ease = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

type Surface = { name: "bloom" | "pour"; el: HTMLElement; body: BarBody; trigger: HTMLElement | null; layout: () => void };

export function initFrame(): void {
  const found = document.querySelector<HTMLElement>("[data-frame]");
  if (!found) return;
  const frame: HTMLElement = found;
  document.documentElement.classList.add("js");

  let W = 0, H = 0, g = GROUPS.wide;
  const measure = () => {
    W = document.documentElement.clientWidth; H = window.innerHeight;
    g = PHONE.matches ? GROUPS.phone : GROUPS.wide;
  };
  measure();
  const plates = () => ({ l: W / 2 - g.w / 2, r: W / 2 + g.w / 2, y: 0, h: g.h });

  const bloomEl = document.querySelector<HTMLElement>("[data-bloom]")!;
  const pourEl = document.querySelector<HTMLElement>("[data-pour]")!;
  const bloomTrigger = frame.querySelector<HTMLElement>("[data-bloom-trigger]");
  const searchTrigger = frame.querySelector<HTMLElement>("[data-search-trigger]");
  const pourTrigger = frame.querySelector<HTMLElement>("[data-pour-trigger]");

  function surface(name: Surface["name"], el: HTMLElement, trigger: HTMLElement | null, size: () => { w: number; h: number }): Surface {
    const path = el.querySelector<SVGPathElement>("[data-path]")!, neck = el.querySelector<SVGPathElement>("[data-neck]");
    const reveal = el.querySelector<HTMLElement>("[data-reveal]")!, content = el.querySelector<HTMLElement>("[data-content]")!;
    let dims = { w: 0, h: 0 };
    const body: BarBody = new BarBody({
      kind: name === "bloom" ? "sheet" : "card",
      k: () => g.k, out: () => ({ w: W, h: H }), plate: plates, from: () => W / 2, size: () => dims,
      style: () => g.style, group: () => onScreen(g, W),
      onFrame: (b) => {
        const [d, more] = b.paths(), p = b.progress;
        path.setAttribute("d", d);
        neck?.setAttribute("d", more);
        reveal.style.clipPath = d ? `path("${d}")` : "";
        // A card carries what is in it down with it; a sheet uncovers it.
        if (name === "pour") content.style.transform = `translate(${((b.f.l + b.f.r) / 2 - W / 2).toFixed(2)}px, ${(b.f.y - b.rest().y).toFixed(2)}px)`;
        content.style.opacity = String(b.isOpen ? ease(0.16, 0.62, p) : ease(0.45, 0.95, p));
      },
      onAlive: (alive) => {
        el.hidden = !alive;
        el.toggleAttribute("inert", !alive);
        if (name === "bloom") frame.toggleAttribute("data-sheet", alive);
        if (!alive) { path.setAttribute("d", ""); neck?.setAttribute("d", ""); if (name === "bloom") search.reset(); }
      },
    });
    const layout = () => {
      dims = size();
      const r = body.rest();
      Object.assign(content.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${dims.w}px`, height: `${dims.h}px` });
      body.refit();
    };
    return { name, el, body, trigger, layout };
  }

  const bloom = surface("bloom", bloomEl, bloomTrigger, () =>
    PHONE.matches ? { w: W - 16, h: Math.min(H - 64, 640) } : { w: Math.min(940, W - 48), h: Math.min(500, H - 72) });
  const pour = surface("pour", pourEl, pourTrigger, () => {
    // The card is as tall as what is in it at its own width, measured unseen.
    const c = pourEl.querySelector<HTMLElement>("[data-content]")!, w = Math.min(440, W - 24), was = pourEl.hidden;
    pourEl.style.visibility = "hidden"; pourEl.hidden = false;
    c.style.width = `${w}px`; c.style.height = "auto";
    const h = Math.ceil(c.scrollHeight);
    pourEl.hidden = was; pourEl.style.visibility = "";
    return { w, h: Math.min(h, H - g.h - 32) };
  });
  const surfaces = [bloom, pour];

  // ── open / close, focus, keys ─────────────────────────────────────────────
  function open(s: Surface, trigger: HTMLElement | null) {
    for (const o of surfaces) if (o !== s) close(o, false);
    s.trigger = trigger;
    s.layout();
    s.body.setOpen(true);             // the layer is there at once, so it can take focus now
    trigger?.setAttribute("aria-expanded", "true");
    frame.dataset.open = s.name;
    const lens = bloomEl.querySelector<HTMLInputElement>("[data-lens-input]");
    // On a touch screen, focusing the field raises the keyboard: only the
    // search plate does that (and synchronously, inside the tap, or iOS won't
    // show it). The site map takes focus as a dialog instead.
    if (COARSE.matches) {
      if (s === bloom && trigger === searchTrigger) lens?.focus({ preventScroll: true });
      else s.el.focus({ preventScroll: true });
      return;
    }
    requestAnimationFrame(() => (s === bloom ? lens : pourEl.querySelector<HTMLElement>("a, .sha-chip"))?.focus({ preventScroll: true }));
  }
  function close(s: Surface, restore = true) {
    if (!s.body.isOpen) return;
    s.body.setOpen(false);
    s.trigger?.setAttribute("aria-expanded", "false");
    if (frame.dataset.open === s.name) delete frame.dataset.open;
    if (restore) s.trigger?.focus({ preventScroll: true });
  }
  const wire = (t: HTMLElement | null, s: Surface) => t?.addEventListener("click", (e) => {
    e.preventDefault();
    s.body.isOpen ? close(s) : open(s, t);
  });
  wire(bloomTrigger, bloom); wire(searchTrigger, bloom); wire(pourTrigger, pour);
  for (const s of surfaces)
    s.el.querySelectorAll("[data-close]").forEach((c) => c.addEventListener("click", () => close(s, c.tagName === "BUTTON")));

  document.addEventListener("keydown", (e) => {
    const s = surfaces.find((x) => x.body.isOpen);
    if (e.key === "Escape" && s) {
      // The field clears first, as the Shell's launcher does.
      if (s === bloom && search.hasQuery()) { search.clear(); return; }
      e.preventDefault();
      close(s);
    } else if (e.key === "/" && !s && !isTyping(e.target)) {
      e.preventDefault();
      open(bloom, searchTrigger);
    } else if (e.key === "Tab" && s) trapFocus(e, s.el);
  });

  const search = initSearch(bloomEl, () => {});
  // The desktop placeholder does not fit a phone's field.
  const lensInput = bloomEl.querySelector<HTMLInputElement>("[data-lens-input]"), wide = lensInput?.placeholder ?? "";

  // ── over the photograph, or past it ───────────────────────────────────────
  const hero = document.querySelector<HTMLElement>(".page-hero");
  const words = hero ? [...hero.children] as HTMLElement[] : [];
  const past = () => {
    if (!hero) return;
    frame.toggleAttribute("data-past", hero.getBoundingClientRect().bottom < g.h + 8);
    // Over the photograph the bar has nothing behind its links, so the page's
    // own words fade out on their way under it (.page-hero > [data-under]).
    const tops = words.map((w) => w.getBoundingClientRect().top);
    words.forEach((w, i) => {
      const under = g.h - tops[i];
      w.toggleAttribute("data-under", under > -24);
      if (under > -24) w.style.setProperty("--under", `${under}px`);
      else w.style.removeProperty("--under");
    });
  };
  window.addEventListener("scroll", past, { passive: true });

  const onResize = () => {
    measure();
    surfaces.forEach((s) => s.layout());
    if (lensInput) lensInput.placeholder = PHONE.matches ? "Search the site" : wide;
    past();
  };
  window.addEventListener("resize", onResize, { passive: true });
  onResize();
  initCopy();
  document.querySelectorAll<HTMLAnchorElement>("[data-download-start]").forEach((a) =>
    a.addEventListener("click", () => showCapsule("Download started")));
}

function isTyping(t: EventTarget | null) {
  const el = t as HTMLElement | null;
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
}

function trapFocus(e: KeyboardEvent, root: HTMLElement) {
  const f = [...root.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input, [tabindex]:not([tabindex="-1"])')]
    .filter((x) => !x.closest("[hidden]") && x.offsetParent !== null);
  if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  else if (!root.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
}
