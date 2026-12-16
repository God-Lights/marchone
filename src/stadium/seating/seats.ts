import * as THREE from "three";
import { MeshBuilder, type RGB } from "../../world/geo";
import type { SeatKind, SeatTable } from "./layout";

export const SEAT_COLORS: Record<SeatKind, number> = {
  table: 0x3a3340,
  burgundy: 0x8a1236,
  darkBurgundy: 0x4f0c20,
  family: 0x2f7a57,
  outfield: 0x6b1a33,
  reserved: 0x56506a,
};

function seatGeometry(table: boolean): THREE.BufferGeometry {
  const mb = new MeshBuilder();
  const w: RGB = [1, 1, 1], d: RGB = [0.5, 0.5, 0.5];
  mb.box(0, 0.42, 0.02, 0.44, 0.07, 0.4, 0, w); // cushion
  mb.box(0, 0.74, -0.2, 0.44, 0.52, 0.06, 0, w); // back
  mb.box(-0.235, 0.55, 0, 0.03, 0.04, 0.34, 0, d); // arm rests
  mb.box(0.235, 0.55, 0, 0.03, 0.04, 0.34, 0, d);
  mb.box(0, 0.2, -0.05, 0.05, 0.4, 0.05, 0, d); // pedestal
  if (table) mb.box(0, 0.78, 0.5, 0.5, 0.03, 0.26, 0, [0.85, 0.85, 0.85]);
  return mb.geometry();
}

export interface SeatMeshes { group: THREE.Group; perSection: THREE.InstancedMesh[]; total: number }

/** One InstancedMesh per section (frustum culling + per-zone visibility), shared geometry/material. */
export function buildSeats(t: SeatTable): SeatMeshes {
  const group = new THREE.Group();
  group.name = "seats";
  const geo = { normal: seatGeometry(false), table: seatGeometry(true) };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 });
  const perSection: THREE.InstancedMesh[] = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  for (const sec of t.sections) {
    const im = new THREE.InstancedMesh(sec.kind === "table" ? geo.table : geo.normal, mat, sec.count);
    im.name = `seats-${sec.id}`;
    im.castShadow = false; im.receiveShadow = true;
    im.userData.section = sec.index;
    c.setHex(SEAT_COLORS[sec.kind]);
    for (let i = 0; i < sec.count; i++) {
      const k = sec.first + i;
      q.setFromAxisAngle(up, t.yaw[k]!);
      p.set(t.x[k]!, t.y[k]!, t.z[k]!);
      m.compose(p, q, s);
      im.setMatrixAt(i, m);
      im.setColorAt(i, c);
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
    group.add(im);
    perSection.push(im);
  }
  return { group, perSection, total: t.count };
}
