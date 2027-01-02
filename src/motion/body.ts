// ─── BarBody ─────────────────────────────────────────────────────────────────
// rime-shell's src/bar/BarBody.qml for the web: the black body of a panel that
// opens from the bar. Four springs (left, right, top, height), stepped together
// once a frame for the time that passed, and the outline they make, drawn by
// the Shell's own plates.js. It can be turned round at any moment and carries
// on from where it is, at the speed it has.
// ─────────────────────────────────────────────────────────────────────────────
import * as Plates from "../vendor/rime-shell/plates.mjs";
import { step, atRest } from "../vendor/rime-shell/spring.mjs";
import { springRole } from "./policy";
import { MAX_STEP, schedule, unschedule } from "./spring";

export type Kind = "sheet" | "card" | "right" | "left";
export type Frame = { l: number; r: number; y: number; h: number; dl: number; dr: number; dy: number; dh: number };
export type Plate = { l: number; r: number; y: number; h: number };
type Role = Parameters<typeof springRole>[0];

export interface BodySpec {
  kind: Kind;
  k: () => number;                               // the bar's scale
  out: () => { w: number; h: number };           // the screen it is on
  plate: () => Plate;                            // the bar's plates
  from: () => number;                            // the middle of what was pressed
  size: () => { w: number; h: number };          // the panel
  style: () => unknown;                          // the plates' style and their group:
  group?: () => unknown;                         // a sheet parts into them
  spring?: (role: Role) => { response: number; damping: number };
  onFrame?: (body: BarBody) => void;
  onAlive?: (alive: boolean) => void;
}

const AXES = ["l", "r", "y", "h"] as const;
const SPEED = { l: "dl", r: "dr", y: "dy", h: "dh" } as const;

export class BarBody {
  f: Frame = { l: 0, r: 0, y: 0, h: 0, dl: 0, dr: 0, dy: 0, dh: 0 };
  isOpen = false;
  alive = false;
  private last = 0;
  constructor(readonly spec: BodySpec) {}

  rest(): { l: number; r: number; y: number; h: number; x: number } {
    const { kind, k, out, plate, from, size } = this.spec, o = out(), s = size();
    return Plates.rest(kind, true, s.w, s.h, o.w, o.h, plate(), k(), from(), 0);
  }
  /** The body's outline, and the piece that joins it to the bar or the screen's side. */
  paths(): [string, string] {
    const { kind, k, out, plate, style, group } = this.spec;
    if (!this.alive || this.f.h <= 0) return ["", ""];
    return Plates.outline(this.f, kind, true, out().w, plate(), k(), style(), group?.(), this.rest().y);
  }
  /** How far open it is, by its height: 0 at the bar, 1 at rest. */
  get progress(): number {
    const { kind, k, plate, from } = this.spec;
    const h0 = Plates.home(kind, true, from(), plate(), k(), 0).h, h1 = this.rest().h;
    return Math.max(0, Math.min(1, (this.f.h - h0) / Math.max(1, h1 - h0)));
  }

  setOpen(open: boolean): void {
    if (open === this.isOpen) return;
    this.isOpen = open;
    this.go();
  }
  /** The screen or the panel changed size: an open one goes straight there. */
  refit(): void {
    if (!this.alive) return;
    if (this.isOpen) this.land(); else this.go();
  }

  private go(): void {
    this.begin(this.isOpen);
    if (!this.alive) return;
    this.last = performance.now();
    schedule(this.tick);
  }
  /** Turn it round without a clock: whoever calls this steps it with advance(). */
  begin(open: boolean): void {
    const { kind, k, plate, from } = this.spec;
    this.isOpen = open;
    if (open && !this.alive) {
      const s = Plates.start(kind, true, from(), plate(), k(), 0);
      this.f = { l: s.l, r: s.r, y: s.y, h: s.h, dl: 0, dr: 0, dy: s.dy, dh: 0 };
      this.setAlive(true);
    }
  }
  private land(): void {
    const g = this.rest();
    this.f = { l: g.l, r: g.r, y: g.y, h: g.h, dl: 0, dr: 0, dy: 0, dh: 0 };
    unschedule(this.tick);
    this.spec.onFrame?.(this);
  }
  private setAlive(v: boolean): void {
    if (this.alive === v) return;
    this.alive = v;
    this.spec.onAlive?.(v);
  }

  private tick = (now: number) => {
    const dt = Math.max(0, (now - this.last) / 1000);
    this.last = now;
    if (dt > 0) this.advance(Math.min(MAX_STEP, dt));
  };

  /** One step of `dt` seconds; false once it has come to rest. Public for the lab and the tests. */
  advance(dt: number): boolean {
    const { kind, k, plate, from, spring = springRole } = this.spec;
    const goal = this.isOpen ? this.rest() : Plates.home(kind, true, from(), plate(), k(), 0);
    const roles = Plates.roles(kind, true, this.isOpen) as Role[];
    const was = this.f, now = { ...was };
    let still = true;
    AXES.forEach((q, i) => {
      const p = spring(roles[i]), d = SPEED[q];
      const z = p.response > 0 ? step(was[q], was[d], goal[q], p.response, p.damping, dt) : [goal[q], 0];
      const rests = atRest(z[0], z[1], goal[q], 0.1);
      now[q] = rests ? goal[q] : z[0];
      now[d] = rests ? 0 : z[1];
      still = still && rests;
    });
    this.f = now;
    const closed = !this.isOpen && (still || Plates.gone(kind, now, plate(), k()));
    if (closed || still) unschedule(this.tick);
    if (closed) this.setAlive(false);
    this.spec.onFrame?.(this);
    return !(closed || still);
  }
}
