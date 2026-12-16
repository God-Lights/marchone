import type { Input } from "./input";

const ICONS = {
  jump: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
  run: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 4l7 8-7 8M4 4l7 8-7 8"/></svg>',
  act: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></svg>',
  view: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3.2"/><path d="M5 20c1-4 4-6 7-6s6 2 7 6"/></svg>',
};

const cap = (el: HTMLElement, id: number) => { try { el.setPointerCapture(id); } catch { /* synthetic or released pointer */ } };

/**
 * Left virtual joystick + right-hand look drag + buttons. Pointer Events with per-pointer
 * tracking so joystick, look drag and buttons work simultaneously (multi-touch). No Pointer Lock.
 */
export class TouchControls {
  moveX = 0; moveZ = 0; run = false;
  private lx = 0; private ly = 0;
  private edges: string[] = [];
  private el: HTMLDivElement;
  private stick: HTMLDivElement; private knob: HTMLDivElement;
  private joyId: number | null = null; private lookId: number | null = null;
  private joyOrigin = { x: 0, y: 0 }; private lastLook = { x: 0, y: 0 };
  private cleanups: Array<() => void> = [];

  constructor(root: HTMLElement, _input: Input) {
    const el = (this.el = document.createElement("div"));
    el.className = "tc";
    el.setAttribute("data-testid", "touch-controls");
    el.innerHTML = `
      <div class="tc-zone tc-left"><div class="tc-stick"><div class="tc-knob"></div></div></div>
      <div class="tc-zone tc-right"></div>
      <div class="tc-btns">
        <button class="tc-btn tc-jump" data-act="Jump" aria-label="점프">${ICONS.jump}</button>
        <button class="tc-btn tc-run" data-hold="run" aria-label="달리기">${ICONS.run}</button>
        <button class="tc-btn tc-use" data-act="Interact" aria-label="상호작용">${ICONS.act}</button>
        <button class="tc-btn tc-view small" data-act="ToggleView" aria-label="시점 전환">${ICONS.view}</button>
      </div>`;
    root.appendChild(el);
    this.stick = el.querySelector(".tc-stick")!;
    this.knob = el.querySelector(".tc-knob")!;
    const left = el.querySelector<HTMLElement>(".tc-left")!, right = el.querySelector<HTMLElement>(".tc-right")!;
    const on = (t: HTMLElement | Window, ev: string, fn: (e: PointerEvent) => void) => {
      t.addEventListener(ev, fn as EventListener, { passive: false });
      this.cleanups.push(() => t.removeEventListener(ev, fn as EventListener));
    };
    const R = 56;
    on(left, "pointerdown", (e) => {
      if (this.joyId !== null) return;
      e.preventDefault(); this.joyId = e.pointerId; cap(left, e.pointerId);
      this.joyOrigin = { x: e.clientX, y: e.clientY };
      this.stick.style.display = "block";
      this.stick.style.left = `${e.clientX - left.getBoundingClientRect().left - 60}px`;
      this.stick.style.top = `${e.clientY - left.getBoundingClientRect().top - 60}px`;
    });
    on(left, "pointermove", (e) => {
      if (e.pointerId !== this.joyId) return;
      e.preventDefault();
      let dx = e.clientX - this.joyOrigin.x, dy = e.clientY - this.joyOrigin.y;
      const l = Math.hypot(dx, dy);
      if (l > R) { dx = (dx / l) * R; dy = (dy / l) * R; }
      this.knob.style.transform = `translate(${dx}px,${dy}px)`;
      const nx = dx / R, ny = dy / R;
      this.moveX = Math.abs(nx) < 0.12 ? 0 : nx;
      this.moveZ = Math.abs(ny) < 0.12 ? 0 : -ny;
      this.run = l > R * 0.97 ? true : this.runBtn;
    });
    const endJoy = (e: PointerEvent) => {
      if (e.pointerId !== this.joyId) return;
      this.joyId = null; this.moveX = 0; this.moveZ = 0; this.run = this.runBtn;
      this.knob.style.transform = "translate(0,0)"; this.stick.style.display = "none";
    };
    on(left, "pointerup", endJoy); on(left, "pointercancel", endJoy);
    on(right, "pointerdown", (e) => {
      if (this.lookId !== null) return;
      e.preventDefault(); this.lookId = e.pointerId; cap(right, e.pointerId);
      this.lastLook = { x: e.clientX, y: e.clientY };
    });
    on(right, "pointermove", (e) => {
      if (e.pointerId !== this.lookId) return;
      e.preventDefault();
      this.lx += (e.clientX - this.lastLook.x) * 1.4; this.ly += (e.clientY - this.lastLook.y) * 1.4;
      this.lastLook = { x: e.clientX, y: e.clientY };
    });
    const endLook = (e: PointerEvent) => { if (e.pointerId === this.lookId) this.lookId = null; };
    on(right, "pointerup", endLook); on(right, "pointercancel", endLook);
    el.querySelectorAll<HTMLButtonElement>(".tc-btn").forEach((b) => {
      on(b, "pointerdown", (e) => {
        e.preventDefault(); e.stopPropagation(); cap(b, e.pointerId);
        b.classList.add("down");
        if (b.dataset.act) this.edges.push(`touch:${b.dataset.act}`);
        if (b.dataset.hold === "run") { this.runBtn = true; this.run = true; }
      });
      const up = (e: PointerEvent) => {
        b.classList.remove("down");
        if (b.dataset.hold === "run") { this.runBtn = false; this.run = this.joyId !== null && Math.hypot(this.moveX, this.moveZ) > 0.97; }
        void e;
      };
      on(b, "pointerup", up); on(b, "pointercancel", up);
    });
  }
  private runBtn = false;
  setVisible(v: boolean) { this.el.style.display = v ? "block" : "none"; if (!v) { this.moveX = this.moveZ = 0; } }
  get visible() { return this.el.style.display !== "none"; }
  takeLookX() { const v = this.lx; this.lx = 0; return v; }
  takeLookY() { const v = this.ly; this.ly = 0; return v; }
  takeEdges(): string[] { const e = this.edges; this.edges = []; return e; }
  dispose() { this.cleanups.forEach((f) => f()); this.el.remove(); }
}
