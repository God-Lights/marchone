import { TouchControls } from "./touch";
import { pollGamepad } from "./gamepad";

/** Aggregated per-frame input from keyboard, mouse, touch and gamepad. */
export class Input {
  moveX = 0; moveZ = 0; run = false;
  lookX = 0; lookY = 0; // accumulated radians-equivalent pixels, consumed by the camera each frame
  private pressed = new Set<string>();
  private edges = new Set<string>();
  private keys = new Set<string>();
  locked = false;
  touch: TouchControls | null = null;
  usingTouch = false;
  private dragging = false;
  private lastPtr = { x: 0, y: 0 };
  private padRun = false;
  enabled = true;
  private cleanups: Array<() => void> = [];
  onEscape: (() => void) | null = null;
  private wantLock: () => boolean = () => true;

  constructor(private canvas: HTMLCanvasElement, private root: HTMLElement) {
    const on = <K extends keyof WindowEventMap>(t: Window | Document | HTMLElement, ev: string, fn: (e: any) => void, opts?: AddEventListenerOptions) => {
      t.addEventListener(ev, fn, opts);
      this.cleanups.push(() => t.removeEventListener(ev, fn, opts));
    };
    on(window, "keydown", (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      if (e.code === "Escape") { this.onEscape?.(); return; }
      if (!this.enabled) return;
      if (!this.keys.has(e.code)) this.edges.add(e.code);
      this.keys.add(e.code);
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab"].includes(e.code)) e.preventDefault();
    });
    on(window, "keyup", (e: KeyboardEvent) => { this.keys.delete(e.code); });
    on(window, "blur", () => { this.keys.clear(); this.dragging = false; });
    on(canvas, "pointerdown", (e: PointerEvent) => {
      if (e.pointerType === "touch") return; // touch handled by TouchControls
      if (!this.enabled) return;
      this.dragging = true; this.lastPtr = { x: e.clientX, y: e.clientY };
      if (this.wantLock() && canvas.requestPointerLock && !this.locked) {
        try { const p = canvas.requestPointerLock() as unknown; if (p && typeof (p as Promise<void>).catch === "function") (p as Promise<void>).catch(() => {}); } catch { /* optional */ }
      }
    });
    on(window, "pointerup", (e: PointerEvent) => { if (e.pointerType !== "touch") this.dragging = false; });
    on(window, "pointermove", (e: PointerEvent) => {
      if (e.pointerType === "touch" || !this.enabled) return;
      if (this.locked) { this.lookX += e.movementX; this.lookY += e.movementY; return; }
      if (this.dragging) {
        this.lookX += e.clientX - this.lastPtr.x; this.lookY += e.clientY - this.lastPtr.y;
        this.lastPtr = { x: e.clientX, y: e.clientY };
      }
    });
    on(document, "pointerlockchange", () => { this.locked = document.pointerLockElement === canvas; });
    on(canvas, "contextmenu", (e: Event) => e.preventDefault());
  }

  setLockPolicy(fn: () => boolean) { this.wantLock = fn; }
  mountTouch(visible: boolean) {
    if (!this.touch) this.touch = new TouchControls(this.root, this);
    this.touch.setVisible(visible);
  }
  releaseLock() { if (document.pointerLockElement) document.exitPointerLock?.(); }

  /** Called once per frame before reading values. */
  update() {
    let x = 0, z = 0;
    if (this.enabled) {
      if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) z += 1;
      if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) z -= 1;
      if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) x += 1;
      if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) x -= 1;
    }
    let run = this.enabled && (this.keys.has("ShiftLeft") || this.keys.has("ShiftRight"));
    const t = this.touch;
    if (t && this.enabled) {
      x += t.moveX; z += t.moveZ;
      this.lookX += t.takeLookX() ; this.lookY += t.takeLookY();
      if (t.run) run = true;
      for (const e of t.takeEdges()) this.edges.add(e);
    }
    const g = this.enabled ? pollGamepad(this) : null;
    if (g) {
      x += g.x; z += g.z; this.lookX += g.lx; this.lookY += g.ly;
      if (g.run) run = true;
      for (const e of g.edges) this.edges.add(e);
    }
    this.moveX = Math.max(-1, Math.min(1, x));
    this.moveZ = Math.max(-1, Math.min(1, z));
    this.run = run;
    void this.padRun;
  }
  /** True once per press. Names: Jump, Interact, ToggleView, Photo, Pause, Up, Down. */
  consume(name: string): boolean {
    const codes: Record<string, string[]> = {
      Jump: ["Space"], Interact: ["KeyE", "KeyF"], ToggleView: ["KeyV"], Photo: ["KeyP"], Pause: ["Tab"], Map: ["KeyM"], HideHud: ["KeyH"],
    };
    let hit = false;
    for (const c of codes[name] ?? []) if (this.edges.delete(c)) hit = true;
    if (this.edges.delete(`touch:${name}`) || this.edges.delete(`pad:${name}`)) hit = true;
    return hit;
  }
  /** Held state for photo-mode vertical movement. */
  held(code: string) { return this.enabled && this.keys.has(code); }
  takeLook(): { x: number; y: number } {
    const r = { x: this.lookX, y: this.lookY };
    this.lookX = 0; this.lookY = 0;
    return r;
  }
  clearEdges() { this.edges.clear(); }
  dispose() { this.cleanups.forEach((f) => f()); this.touch?.dispose(); }
}

function isTyping(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
}
