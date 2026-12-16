import type { Input } from "./input";

const prev: Record<number, boolean> = {};
const dz = (v: number) => (Math.abs(v) < 0.18 ? 0 : v);

export interface PadState { x: number; z: number; lx: number; ly: number; run: boolean; edges: string[] }

/** Standard-mapping gamepad: sticks move/look, A jump, X interact, Y view, RB photo, Start pause. */
export function pollGamepad(_input: Input): PadState | null {
  const pads = typeof navigator !== "undefined" && navigator.getGamepads ? navigator.getGamepads() : [];
  const p = pads.find((g) => g && g.connected);
  if (!p) return null;
  const edges: string[] = [];
  const edge = (i: number, name: string) => {
    const down = !!p.buttons[i]?.pressed;
    if (down && !prev[i]) edges.push(`pad:${name}`);
    prev[i] = down;
  };
  edge(0, "Jump"); edge(2, "Interact"); edge(3, "ToggleView"); edge(5, "Photo"); edge(9, "Pause");
  return {
    x: dz(p.axes[0] ?? 0), z: -dz(p.axes[1] ?? 0), lx: dz(p.axes[2] ?? 0) * 14, ly: dz(p.axes[3] ?? 0) * 14,
    run: !!p.buttons[10]?.pressed || !!p.buttons[7]?.pressed, edges,
  };
}
