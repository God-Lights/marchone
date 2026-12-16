import * as THREE from "three";
import { CollisionSet, MeshBuilder, type RGB } from "../../world/geo";
import { CENTER, L1, rIn } from "../../data/stadium";
import { DEG } from "../../utils/math";
import { signMesh } from "../exterior/exterior";

interface Spot { phiDeg: number; o: number; kind: "shop" | "kiosk" | "toilet" | "info" }

/** Shops, kiosks and guidance on the concourse levels (simplified virtual facilities). */
export function buildConcourse(): { group: THREE.Group; collision: CollisionSet; signs: Array<{ x: number; y: number; z: number; text: string }> } {
  const group = new THREE.Group();
  group.name = "concourse";
  const collision = new CollisionSet();
  const mb = new MeshBuilder();
  const signs: Array<{ x: number; y: number; z: number; text: string }> = [];

  const spots: Spot[] = [
    // outfield deck (wide): goods shop + food court
    { phiDeg: -22, o: 21, kind: "shop" },
    { phiDeg: 22, o: 21, kind: "shop" },
    { phiDeg: -45, o: 21, kind: "kiosk" }, { phiDeg: -8, o: 21, kind: "kiosk" }, { phiDeg: 8, o: 21, kind: "kiosk" }, { phiDeg: 45, o: 21, kind: "kiosk" },
    // L1 ring corridor
    { phiDeg: -140, o: 11.6, kind: "kiosk" }, { phiDeg: 140, o: 11.6, kind: "kiosk" },
    { phiDeg: -80, o: 11.6, kind: "kiosk" }, { phiDeg: 80, o: 11.6, kind: "kiosk" },
    { phiDeg: -160, o: 11.6, kind: "toilet" }, { phiDeg: 160, o: 11.6, kind: "info" },
  ];
  const LABEL: Record<Spot["kind"], [string, string]> = {
    shop: ["굿즈샵", "GOODS SHOP (virtual)"], kiosk: ["매점", "SNACKS (virtual)"], toilet: ["화장실", "RESTROOM"], info: ["안내", "INFORMATION"],
  };
  const COLOR: Record<Spot["kind"], RGB> = { shop: [0.55, 0.12, 0.28], kiosk: [0.85, 0.78, 0.6], toilet: [0.7, 0.75, 0.82], info: [0.7, 0.8, 0.85] };
  for (const s of spots) {
    const phi = s.phiDeg * DEG;
    const w = s.kind === "shop" ? 14 : 4.2, d = s.kind === "shop" ? 8 : 2.2, h = s.kind === "shop" ? 5 : 2.8;
    const R = rIn(phi) + s.o;
    const x = CENTER.x + R * Math.sin(phi), z = CENTER.z + R * Math.cos(phi);
    mb.box(x, L1.y + h / 2, z, w, h, d, phi, COLOR[s.kind]);
    mb.box(x, L1.y + h + 0.15, z, w + 0.6, 0.3, d + 0.6, phi, [0.3, 0.06, 0.15]); // roof / awning
    collision.boxes.push({ x, y: L1.y + h / 2, z, hx: w / 2, hy: h / 2, hz: d / 2, yaw: phi });
    const [t, sub] = LABEL[s.kind];
    const sign = signMesh(t, s.kind === "shop" ? sub : "", Math.min(w, 5.5), 1.1);
    const inward = R - d / 2 - 0.06;
    sign.position.set(CENTER.x + inward * Math.sin(phi), L1.y + h - 0.65, CENTER.z + inward * Math.cos(phi));
    sign.rotation.y = phi + Math.PI;
    group.add(sign);
    // counter inside the front (visible through the open face)
    signs.push({ x, y: L1.y, z, text: t });
  }
  group.add(new THREE.Mesh(mb.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })));

  // guidance signs at each entrance tunnel mouth
  const tunnelSigns: Array<[number, string]> = [[180, "정문 EXIT / 1층 ↔ 그라운드"], [118, "3루 방면 ↑ 2~4층 계단"], [-118, "1루 방면 ↑ 2~4층 계단"], [62, "외야 3루측"], [-62, "외야 1루측"]];
  for (const [d, text] of tunnelSigns) {
    const phi = d * DEG, R = rIn(phi) + L1.o + 3;
    const sg = signMesh("안내", text, 4.4, 1.6, "#143a66");
    sg.position.set(CENTER.x + R * Math.sin(phi), L1.y + 3.2, CENTER.z + R * Math.cos(phi));
    sg.rotation.y = phi + Math.PI;
    group.add(sg);
  }
  return { group, collision, signs };
}

/** Cheer stands (응원단상) and skybox exteriors. */
export function buildStructures(): { group: THREE.Group; collision: CollisionSet } {
  const group = new THREE.Group();
  group.name = "structures";
  const collision = new CollisionSet();
  const mb = new MeshBuilder();
  for (const s of [-1, 1]) {
    const phi = s * 133 * DEG, R = rIn(phi) + L1.o - 2.2;
    const x = CENTER.x + R * Math.sin(phi), z = CENTER.z + R * Math.cos(phi);
    mb.box(x, L1.y + 0.5, z, 7, 1.0, 3.2, phi, [0.3, 0.06, 0.17]); // stage
    mb.box(x, L1.y + 2.6, z - 0 , 7.2, 0.18, 0.18, phi, [0.8, 0.8, 0.85]);
    collision.boxes.push({ x, y: L1.y + 0.5, z, hx: 3.5, hy: 0.5, hz: 1.6, yaw: phi });
    const label = signMesh("응원단상", "", 4.2, 0.9);
    const inward = R - 1.7;
    label.position.set(CENTER.x + inward * Math.sin(phi), L1.y + 2.0, CENTER.z + inward * Math.cos(phi));
    label.rotation.y = phi + Math.PI;
    group.add(label);
  }
  // skybox band: glass-fronted suites on the L2 landing (exterior look only)
  const glass = new MeshBuilder();
  for (const s of [-1, 1]) {
    for (let k = 0; k < 9; k++) {
      const phi = s * (125 + k * 6.1) * DEG;
      const R = rIn(phi) + L1.o + 10.8;
      const x = CENTER.x + R * Math.sin(phi), z = CENTER.z + R * Math.cos(phi);
      mb.box(x, L1.y + 4.0 + 1.7, z, 4.8, 3.4, 3.6, phi, [0.18, 0.18, 0.22]);
      glass.box(x - Math.sin(phi) * 1.9, L1.y + 4.0 + 1.8, z - Math.cos(phi) * 1.9, 4.4, 2.0, 0.1, phi, [0.6, 0.8, 0.95]);
    }
  }
  group.add(new THREE.Mesh(mb.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })));
  group.add(new THREE.Mesh(glass.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.45, roughness: 0.1, metalness: 0.4 })));
  return { group, collision };
}
