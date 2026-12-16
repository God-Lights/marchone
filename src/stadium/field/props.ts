import * as THREE from "three";
import { CollisionSet, MeshBuilder, textTexture } from "../../world/geo";
import { DEG } from "../../utils/math";

/** Dugouts, bullpens, backstop net (decorative models; swap for GLB later). */
export function buildFieldProps(): { group: THREE.Group; collision: CollisionSet } {
  const group = new THREE.Group();
  group.name = "field-props";
  const collision = new CollisionSet();
  const mb = new MeshBuilder();

  for (const s of [-1, 1]) {
    // long axis parallel to the foul line, 9.5 m off it on the foul side, 14 m from home
    const cx = s * 16.6, cz = 3.2;
    const yaw = s > 0 ? -Math.PI / 4 : Math.PI / 4;
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    // local (lx,lz) -> world; local +z faces the field
    const lbox = (lx: number, ly: number, lz: number, sx: number, sy: number, sz: number, col: [number, number, number]) =>
      mb.box(cx + lx * c + lz * sn, ly, cz - lx * sn + lz * c, sx, sy, sz, yaw, col);
    lbox(0, 1.15, -1.7, 16, 2.3, 0.25, [0.12, 0.12, 0.17]); // back wall
    lbox(-8, 1.15, 0, 0.25, 2.3, 3.6, [0.12, 0.12, 0.17]); lbox(8, 1.15, 0, 0.25, 2.3, 3.6, [0.12, 0.12, 0.17]);
    lbox(0, 2.42, 0.2, 16.6, 0.22, 4.4, [0.45, 0.08, 0.22]); // roof
    lbox(0, 0.45, -1.1, 14, 0.4, 0.55, [0.55, 0.4, 0.25]); // bench
    lbox(0, 0.05, 0.3, 15.6, 0.1, 3.2, [0.3, 0.3, 0.34]); // floor
    collision.boxes.push({ x: cx, y: 1.3, z: cz, hx: 8.2, hy: 1.3, hz: 2.0, yaw });
  }
  // bullpens: mound + plate + benches beside the foul lines
  for (const s of [-1, 1]) {
    mb.box(s * 45, 0.08, 36, 3, 0.16, 3, 0, [0.63, 0.38, 0.24]);
    mb.box(s * 45, 0.18, 36, 0.5, 0.05, 0.14, 0, [0.95, 0.95, 0.93]);
    mb.box(s * 48.5, 0.45, 41, 6, 0.9, 0.5, s > 0 ? -Math.PI / 4 : Math.PI / 4, [0.2, 0.2, 0.26]);
  }
  group.add(new THREE.Mesh(mb.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide })));

  // backstop safety net (arc behind home plate)
  const nt = textTexture(64, 64, (g, w, h) => { g.strokeStyle = "rgba(15,15,18,.9)"; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.moveTo(0, 0); g.lineTo(0, h); g.stroke(); });
  nt.wrapS = nt.wrapT = THREE.RepeatWrapping;
  const net = new MeshBuilder();
  const R = 16, H = 9, n = 24;
  for (let i = 0; i < n; i++) {
    const a = (130 + (100 * i) / n) * DEG, b = (130 + (100 * (i + 1)) / n) * DEG;
    const u0 = (i * 100 * DEG * R) / 24 / n * 24 / 1.0 / 1.2, u1 = ((i + 1) * 100 * DEG * R) / n / 1.2;
    net.quad([R * Math.sin(a), 0, R * Math.cos(a)], [R * Math.sin(b), 0, R * Math.cos(b)], [R * Math.sin(b), H, R * Math.cos(b)], [R * Math.sin(a), H, R * Math.cos(a)], [1, 1, 1], [[u0, 0], [u1, 0], [u1, H / 1.2], [u0, H / 1.2]]);
  }
  group.add(new THREE.Mesh(net.geometry(true), new THREE.MeshBasicMaterial({ map: nt, transparent: true, side: THREE.DoubleSide, depthWrite: false })));
  return { group, collision };
}
