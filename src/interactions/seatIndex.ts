import type { SeatTable } from "../stadium/seating/layout";

/** Spatial hash for finding the nearest seat to the player. */
export class SeatIndex {
  private cells = new Map<number, number[]>();
  private readonly cell = 3;
  constructor(private t: SeatTable) {
    for (let i = 0; i < t.count; i++) {
      const k = this.key(t.x[i]!, t.z[i]!);
      const a = this.cells.get(k);
      if (a) a.push(i); else this.cells.set(k, [i]);
    }
  }
  private key(x: number, z: number) { return (Math.floor(x / this.cell) + 512) * 4096 + (Math.floor(z / this.cell) + 512); }
  nearest(x: number, y: number, z: number, maxXZ = 1.5, maxDY = 1.1): number {
    let best = -1, bd = Infinity;
    const cx = Math.floor(x / this.cell), cz = Math.floor(z / this.cell);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const a = this.cells.get((cx + i + 512) * 4096 + (cz + j + 512));
      if (!a) continue;
      for (const s of a) {
        const dy = Math.abs(this.t.y[s]! - y);
        if (dy > maxDY) continue;
        const d = Math.hypot(this.t.x[s]! - x, this.t.z[s]! - z);
        if (d < maxXZ && d < bd) { bd = d; best = s; }
      }
    }
    return best;
  }
  find(sectionIndex: number, row: number, num: number): number {
    const s = this.t.sections[sectionIndex];
    if (!s) return -1;
    for (let i = s.first; i < s.first + s.count; i++) if (this.t.row[i] === row && this.t.num[i] === num) return i;
    return -1;
  }
}
