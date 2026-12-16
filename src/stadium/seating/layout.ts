import raw from "../../data/sections.json";
import { DEG } from "../../utils/math";
import { CENTER, rIn, tierRows, type TierId } from "../../data/stadium";

export type SeatKind = "table" | "burgundy" | "darkBurgundy" | "family" | "outfield" | "reserved";
interface RawSection {
  key: string; name: string; tier: TierId; rows: [number, number]; phi: [number, number];
  split: number; kind: SeatKind; mirror?: boolean; sides?: number[];
}
export interface Section {
  index: number; id: string; label: string; name: string; tier: TierId; kind: SeatKind;
  rowFrom: number; rowTo: number; phi0: number; phi1: number; first: number; count: number;
  /** side: 1 = 3B/LF, -1 = 1B/RF */
  side: 1 | -1;
}
export interface SeatTable {
  sections: Section[];
  count: number;
  x: Float32Array; y: Float32Array; z: Float32Array; yaw: Float32Array;
  section: Uint16Array; row: Uint8Array; num: Uint16Array;
}

const TIER_BASE: Record<TierId, number> = { T1: 100, T2: 200, T3: 300, T4: 400 };
export const SEAT_PITCH = (raw as { pitch: number }).pitch;
const AISLE = 0.7;

export function buildSeatTable(): SeatTable {
  const defs = (raw as unknown as { sections: RawSection[] }).sections;
  const sections: Section[] = [];
  const counters: Record<string, number> = { T1: 0, T2: 0, T3: 0, T4: 0 };
  const pending: Array<{ s: Section }> = [];
  // numbering: 1B side (-) then 3B side (+) so labels read left to right from the field
  for (const d of defs) {
    const sides: number[] = d.sides ?? (d.mirror ? [-1, 1] : [1]);
    for (const side of sides) {
      const span = (d.phi[1] - d.phi[0]) / d.split;
      for (let k = 0; k < d.split; k++) {
        const a = d.phi[0] + span * k, b = a + span;
        const [p0, p1] = side > 0 ? [a, b] : [-b, -a];
        counters[d.tier]!++;
        const id = `${d.tier}-${d.key}-${side > 0 ? "3B" : "1B"}-${k + 1}`;
        pending.push({
          s: {
            index: 0, id, label: "", name: d.name, tier: d.tier, kind: d.kind,
            rowFrom: d.rows[0], rowTo: d.rows[1], phi0: p0 * DEG, phi1: p1 * DEG, first: 0, count: 0,
            side: side > 0 ? 1 : -1,
          },
        });
      }
    }
  }
  // stable sort: tier then phi so labels (e.g. 101..) run around the bowl
  pending.sort((a, b) => a.s.tier.localeCompare(b.s.tier) || a.s.phi0 - b.s.phi0);
  const seen: Record<string, number> = {};
  pending.forEach((p, i) => {
    const t = p.s.tier;
    seen[t] = (seen[t] ?? 0) + 1;
    p.s.index = i;
    p.s.label = String(TIER_BASE[t] + seen[t]!);
    sections.push(p.s);
  });

  const xs: number[] = [], ys: number[] = [], zs: number[] = [], yaws: number[] = [], secs: number[] = [], rows: number[] = [], nums: number[] = [];
  for (const s of sections) {
    s.first = xs.length;
    const rowInfo = tierRows(s.tier);
    for (let r = s.rowFrom; r <= s.rowTo; r++) {
      const ri = rowInfo[r];
      if (!ri) continue;
      const dphi = s.phi1 - s.phi0;
      const mid = (s.phi0 + s.phi1) / 2;
      const rm = rIn(mid) + ri.o + 0.55;
      const n = Math.max(1, Math.floor((dphi * rm - AISLE) / SEAT_PITCH));
      for (let k = 0; k < n; k++) {
        const phi = s.phi0 + ((k + 0.5) / n) * dphi;
        const R = rIn(phi) + ri.o + 0.55;
        xs.push(CENTER.x + R * Math.sin(phi));
        zs.push(CENTER.z + R * Math.cos(phi));
        ys.push(ri.y);
        yaws.push(phi + Math.PI);
        secs.push(s.index);
        rows.push(r + 1);
        nums.push(k + 1);
      }
    }
    s.count = xs.length - s.first;
  }
  return {
    sections, count: xs.length,
    x: Float32Array.from(xs), y: Float32Array.from(ys), z: Float32Array.from(zs), yaw: Float32Array.from(yaws),
    section: Uint16Array.from(secs), row: Uint8Array.from(rows), num: Uint16Array.from(nums),
  };
}
