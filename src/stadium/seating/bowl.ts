/**
 * Stand terraces, concourse floors and tunnels, generated as sector strips from the stand
 * cross-section (data/stadium.ts). Render geometry and collision data come from the same
 * profile but are separate objects.
 */
import * as THREE from "three";
import { MeshBuilder, CollisionSet, type RGB, type Vec3 } from "../../world/geo";
import { DEG } from "../../utils/math";
import {
  CENTER, FIELD_GATES_DEG, FIELD_GATE_HALF_DEG, LOWER_PROFILE, TUNNELS_DEG, TUNNEL_HALF_DEG, UPPER_PROFILE,
  WALL_R, rIn, type Profile, type ProfilePt, L1, ZONES,
} from "../../data/stadium";

const STEP = 1.5 * DEG;
const TREAD: RGB = [0.62, 0.61, 0.6];
const RISER: RGB = [0.46, 0.45, 0.46];
const DECK: RGB = [0.55, 0.52, 0.5];
const CAP: RGB = [0.4, 0.4, 0.42];

function P(pt: ProfilePt, phi: number): Vec3 {
  const rin = rIn(phi);
  const R = pt.toWall ? WALL_R - 0.45 : rin + pt.o;
  return [CENTER.x + R * Math.sin(phi), pt.y, CENTER.z + R * Math.cos(phi)];
}
const drop = (v: Vec3): Vec3 => [v[0], 0, v[2]];

export interface Sector { phi0: number; phi1: number; profile: ProfilePt[]; capStart?: boolean; capEnd?: boolean }

export function addSector(mb: MeshBuilder, s: Sector) {
  const n = Math.max(1, Math.ceil((s.phi1 - s.phi0) / STEP));
  const pts = s.profile;
  for (let j = 0; j < n; j++) {
    const a = s.phi0 + ((s.phi1 - s.phi0) * j) / n, b = s.phi0 + ((s.phi1 - s.phi0) * (j + 1)) / n;
    for (let k = 0; k < pts.length - 1; k++) {
      const p = pts[k]!, q = pts[k + 1]!;
      const flat = Math.abs(p.y - q.y) < 1e-6;
      const col = flat ? (p.toWall || q.toWall ? DECK : TREAD) : RISER;
      mb.quad(P(p, a), P(q, a), P(q, b), P(p, b), col);
    }
  }
  const cap = (phi: number, end: boolean) => {
    for (let k = 0; k < pts.length - 1; k++) {
      const p = P(pts[k]!, phi), q = P(pts[k + 1]!, phi);
      if (end) mb.quad(p, q, drop(q), drop(p), CAP);
      else mb.quad(p, drop(p), drop(q), q, CAP);
    }
  };
  if (s.capStart) cap(s.phi0, false);
  if (s.capEnd) cap(s.phi1, true);
}

/** Angular intervals (radians) of the lower ring and field gates. */
export function lowerRings(): Sector[] {
  const g = FIELD_GATE_HALF_DEG;
  const gates = FIELD_GATES_DEG.map((d) => d);
  const gateProfile: ProfilePt[] = [{ o: -6, y: 0 }, ...LOWER_PROFILE.pts.slice(1)];
  const out: Sector[] = [
    { phi0: -180 * DEG, phi1: (gates[0]! - g) * DEG, profile: LOWER_PROFILE.pts },
    { phi0: (gates[0]! + g) * DEG, phi1: (gates[1]! - g) * DEG, profile: LOWER_PROFILE.pts },
    { phi0: (gates[1]! + g) * DEG, phi1: 180 * DEG, profile: LOWER_PROFILE.pts },
  ];
  for (const d of gates) out.push({ phi0: (d - g) * DEG, phi1: (d + g) * DEG, profile: gateProfile, capStart: true, capEnd: true });
  return out;
}

/** Upper-stand sectors per zone, with entrance-tunnel gaps. Degrees. */
export function upperRings(): Array<Sector & { zone: "IN" | "MID" | "OUT" }> {
  const t = TUNNEL_HALF_DEG, o = ZONES.outMax, m = ZONES.midMax;
  const list: Array<[number, number, "IN" | "MID" | "OUT"]> = [[-(o - t), o - t, "OUT"]];
  for (const s of [-1, 1]) {
    const seg = (a: number, b: number, z: "IN" | "MID") => list.push([Math.min(s * a, s * b), Math.max(s * a, s * b), z]);
    seg(o + t, m, "MID");
    seg(m, 118 - t, "IN");
    seg(118 + t, 180 - t, "IN");
  }
  return list.map(([a, b, zone]) => ({ phi0: a * DEG, phi1: b * DEG, zone, profile: UPPER_PROFILE[zone].pts, capStart: true, capEnd: true }));
}

export function tunnelFloors(): Sector[] {
  return TUNNELS_DEG.map((d) => ({
    phi0: (d - TUNNEL_HALF_DEG) * DEG, phi1: (d + TUNNEL_HALF_DEG) * DEG,
    profile: [{ o: L1.o, y: L1.y }, { o: L1.o, y: L1.y, toWall: true }],
  }));
}

export function buildBowl(): { mesh: THREE.Mesh; collision: CollisionSet; triangles: number } {
  const mb = new MeshBuilder();
  for (const s of lowerRings()) addSector(mb, s);
  for (const s of upperRings()) addSector(mb, s);
  for (const s of tunnelFloors()) addSector(mb, s);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(mb.geometry(), mat);
  mesh.name = "bowl";
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  const collision = new CollisionSet();
  collision.tri.push(mb.collision());
  return { mesh, collision, triangles: mb.triangleCount };
}
