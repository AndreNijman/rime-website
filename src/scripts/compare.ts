// Dragging the divider in Darkroom's window (DarkroomCompare.astro). A mouse or
// pen moves it from where it is pressed. A finger has to go sideways first, so
// a swipe up or down that starts on the photo still scrolls the page; a tap
// moves the divider there. The range input holds the value, and brings the
// arrow keys, Home, End and screen readers with it.
export function initCompare(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>("[data-compare]").forEach((box) => {
    const view = box.querySelector<HTMLElement>("[data-compare-view]")!;
    const range = box.querySelector<HTMLInputElement>("[data-compare-range]")!;
    if (view.dataset.ready !== undefined) return;
    view.dataset.ready = "";
    range.hidden = false;

    const show = (at: number) => {
      box.style.setProperty("--at", `${at}%`);
      range.setAttribute("aria-valuetext", `${Math.round(at)}% before`);
    };
    const moveTo = (x: number) => {
      const r = view.getBoundingClientRect();
      const at = Math.min(100, Math.max(0, ((x - r.left) / r.width) * 100));
      range.value = String(Math.round(at));
      show(at);
    };
    range.addEventListener("input", () => show(Number(range.value)));
    show(Number(range.value)); // a reload can bring back where it was left

    let held: number | null = null;
    let waiting: { x: number; y: number } | null = null; // a finger that hasn't gone anywhere yet
    view.addEventListener("pointerdown", (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      held = e.pointerId;
      view.setPointerCapture(e.pointerId);
      if (e.pointerType === "touch") waiting = { x: e.clientX, y: e.clientY };
      else moveTo(e.clientX);
    });
    view.addEventListener("pointermove", (e) => {
      if (e.pointerId !== held) return;
      if (waiting) {
        const across = Math.abs(e.clientX - waiting.x);
        if (across < 6 || across <= Math.abs(e.clientY - waiting.y)) return;
        waiting = null;
      }
      moveTo(e.clientX);
    });
    const release = () => { held = null; waiting = null; };
    view.addEventListener("pointerup", (e) => {
      if (e.pointerId !== held) return;
      moveTo(e.clientX);
      release();
    });
    // With touch-action: pan-y the browser sends this when it takes a vertical
    // swipe for scrolling.
    view.addEventListener("pointercancel", release);

    // The other photo loads before it is asked for, so changing doesn't flash.
    const warm = () => view.querySelectorAll("img").forEach((img) => { img.loading = "eager"; });
    const strip = box.querySelector("fieldset")!;
    strip.addEventListener("pointerenter", warm, { once: true });
    strip.addEventListener("focusin", warm, { once: true });
  });
}
