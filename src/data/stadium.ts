/**
 * Single source of truth for stadium dimensions. Meters. Home plate = origin, +Z toward center
 * field, +X toward the third-base / left-field side, Y up. Both the render meshes and the physics
 * colliders are generated from this module (see docs/STADIUM_SPEC.md for sourced vs estimated).
 */
import { DEG, clamp, lerp } from "../utils/math";

/** [S] = from public sources. [E] = game estimate (no public figure). */
export const FIELD = {
  foulPole: 99, //          [S] Seoul city / Wikipedia: 99 m (325 ft)
  center: 122, //           [S] 122 m (400 ft)
  fenceHeight: 4.0, //      [S] Seoul city: 4 m (Wikipedia lists 3.8 m)
  baseLine: 27.431, //      [S] 90 ft regulation
  moundDist: 18.44, //      [S] 60 ft 6 in regulation
  backstop: 17, //          [E]
  warningTrack: 4.5, //     [E]
} as const;

export const ROOF_HEIGHT = 67.59; //  [S] ground to roof, sisul/Seoul city
export const REAL_SEATS = 16601; //   [S] sisul (other sources: 16,744)

/** Plan center of the bowl / roof (not home plate). [E] */
export const CENTER = { x: 0, z: 45 } as const;
/** Plaza / ground-level concourse height above the field floor. [E] */
export const GROUND_Y = 5.5; // == L1.y, asserted in tests
/** Exterior wall radius from CENTER. [E] */
export const WALL_R = 122;
/** Roof spring height at the wall (above field). [E] */
export const ROOF_EDGE_Y = 26;
export const FRONT_OFFSET = 3.5; // stand front wall distance from the playing area outline [E]

export function fenceRadius(theta: number): number {
  const t = clamp(Math.abs(theta), 0, 45 * DEG);
  return FIELD.foulPole + (FIELD.center - FIELD.foulPole) * Math.cos(2 * t);
}

export function polar(phi: number, r: number): { x: number; z: number } {
  return { x: CENTER.x + r * Math.sin(phi), z: CENTER.z + r * Math.cos(phi) };
}
/** Inverse of polar(): angle from +Z around CENTER and radius. */
export function toPolar(x: number, z: number): { phi: number; r: number } {
  const dx = x - CENTER.x, dz = z - CENTER.z;
  return { phi: Math.atan2(dx, dz), r: Math.hypot(dx, dz) };
}

// ---- playing-area outline (convex, CCW in the x/z plane) ----
function buildOutline(): Array<[number, number]> {
  const pts: Array<[number, number]> = [[-12, -FIELD.backstop], [12, -FIELD.backstop]];
  for (let d = 45; d >= -45; d -= 3) {
    const t = d * DEG, r = fenceRadius(t);
    pts.push([r * Math.sin(t), r * Math.cos(t)]);
  }
  return pts;
}
export const OUTLINE = buildOutline();

function segDist(px: number, pz: number, a: [number, number], b: [number, number]): number {
  const abx = b[0] - a[0], abz = b[1] - a[1];
  const t = clamp(((px - a[0]) * abx + (pz - a[1]) * abz) / (abx * abx + abz * abz), 0, 1);
  return Math.hypot(px - (a[0] + abx * t), pz - (a[1] + abz * t));
}
export function outlineSignedDist(px: number, pz: number): number {
  let d = Infinity, inside = true;
  for (let i = 0; i < OUTLINE.length; i++) {
    const a = OUTLINE[i]!, b = OUTLINE[(i + 1) % OUTLINE.length]!;
    if ((b[0] - a[0]) * (pz - a[1]) - (b[1] - a[1]) * (px - a[0]) < 0) inside = false;
    d = Math.min(d, segDist(px, pz, a, b));
  }
  return inside ? -d : d;
}

const RIN_STEP = 0.5 * DEG;
const RIN_N = Math.round((360 * DEG) / RIN_STEP);
const RIN_TABLE: number[] = [];
for (let i = 0; i <= RIN_N; i++) {
  const phi = -Math.PI + i * RIN_STEP;
  let lo = 0, hi = 300;
  for (let k = 0; k < 40; k++) {
    const mid = (lo + hi) / 2, p = polar(phi, mid);
    if (outlineSignedDist(p.x, p.z) < FRONT_OFFSET) lo = mid; else hi = mid;
  }
  RIN_TABLE.push((lo + hi) / 2);
}
/** Radius (from CENTER) of the stand front wall in direction phi. */
export function rIn(phi: number): number {
  let u = (phi + Math.PI) / RIN_STEP;
  u = ((u % RIN_N) + RIN_N) % RIN_N;
  const i = Math.floor(u);
  return lerp(RIN_TABLE[i]!, RIN_TABLE[i + 1]!, u - i);
}

// ---- stand cross-section (offsets are metres outward from rIn(phi)) ----
export type TierId = "T1" | "T2" | "T3" | "T4";
export interface TierSpec { id: TierId; rows: number; tread: number; rise: number; landing: number }
export const TIERS: Record<TierId, TierSpec> = {
  T1: { id: "T1", rows: 9, tread: 0.8, rise: 0.5, landing: 6 },
  T2: { id: "T2", rows: 7, tread: 0.8, rise: 0.5, landing: 7 },
  T3: { id: "T3", rows: 6, tread: 0.8, rise: 0.5, landing: 6 },
  T4: { id: "T4", rows: 4, tread: 0.8, rise: 0.5, landing: 0 },
};
export const T1_FRONT_Y = 1.0; // front wall height above the field [E]

export interface ProfilePt { o: number; y: number; toWall?: boolean }
export interface RowInfo { tier: TierId; index: number; o: number; y: number; tread: number }
export interface Profile { pts: ProfilePt[]; rows: RowInfo[] }

/** Walks the tiers; returns the polyline (o,y) and the seat-bearing rows. */
function walk(tiers: TierId[], start: { o: number; y: number } | null, deckToWall: boolean): Profile {
  const pts: ProfilePt[] = [];
  const rows: RowInfo[] = [];
  let o = start?.o ?? 0;
  let y = start ? start.y : T1_FRONT_Y - TIERS.T1.rise;
  pts.push(start ? { o, y } : { o: 0, y: 0 });
  tiers.forEach((id, ti) => {
    const t = TIERS[id];
    for (let i = 0; i < t.rows; i++) {
      y += t.rise;
      pts.push({ o, y }); // riser top
      rows.push({ tier: id, index: i, o, y, tread: t.tread });
      o += t.tread;
      pts.push({ o, y });
    }
    const last = ti === tiers.length - 1;
    if (!last || !deckToWall) {
      if (t.landing > 0) {
        y += t.rise; pts.push({ o, y });
        o += t.landing; pts.push({ o, y });
      }
    }
  });
  if (deckToWall) pts.push({ o, y, toWall: true });
  return { pts, rows };
}
export const LOWER_PROFILE: Profile = walk(["T1"], null, false);
const lowerEnd = LOWER_PROFILE.pts[LOWER_PROFILE.pts.length - 1]!;
/** Level of the ground-floor concourse (L1 landing) where the upper stands begin. */
export const L1 = { o: lowerEnd.o, y: lowerEnd.y };
export type ZoneKind = "IN" | "MID" | "OUT";
export const UPPER_PROFILE: Record<ZoneKind, Profile> = {
  IN: walk(["T2", "T3", "T4"], L1, true),
  MID: walk(["T2", "T3"], L1, true),
  OUT: { pts: [{ o: L1.o, y: L1.y }, { o: L1.o + 0.01, y: L1.y, toWall: true }], rows: [] },
};
/** All seat-bearing rows by tier with the zone profile that holds them. */
export function tierRows(tier: TierId): RowInfo[] {
  if (tier === "T1") return LOWER_PROFILE.rows;
  return UPPER_PROFILE.IN.rows.filter((r) => r.tier === tier);
}

/** Phi (degrees, absolute) boundaries between zones, and entrance tunnels. */
export const ZONES = { outMax: 62, midMax: 90 } as const;
export const TUNNELS_DEG = [-180, -118, -62, 62, 118, 180] as const; // entrance tunnels cut through the upper stands
export const TUNNEL_HALF_DEG = 1.5;
export const FIELD_GATES_DEG = [-100, 100] as const; // ramps from the stands down to the field
export const FIELD_GATE_HALF_DEG = 2.2;
export const MAIN_GATE_PHI = 180 * DEG;

export function zoneOf(phiAbsDeg: number): ZoneKind {
  return phiAbsDeg < ZONES.outMax ? "OUT" : phiAbsDeg < ZONES.midMax ? "MID" : "IN";
}

// ---- base geometry ----
export const BASES = {
  home: { x: 0, z: 0 },
  first: { x: -FIELD.baseLine * Math.SQRT1_2, z: FIELD.baseLine * Math.SQRT1_2 },
  second: { x: 0, z: FIELD.baseLine * Math.SQRT2 },
  third: { x: FIELD.baseLine * Math.SQRT1_2, z: FIELD.baseLine * Math.SQRT1_2 },
  mound: { x: 0, z: FIELD.moundDist },
} as const;
