import * as THREE from "three";
import { CollisionSet, MeshBuilder, textTexture } from "../../world/geo";

/** Dugouts, bullpens, backstop (decorative models; swap for GLB later). */
export function buildFieldProps(): { group: THREE.Group; collision: CollisionSet } {
  const group = new THREE.Group();
  group.name = "field-props";
  const collision = new CollisionSet();
  const mb = new MeshBuilder();
  // dugouts along the foul lines (roof + back wall, open to the field)
  for (const s of [-1, 1]) {
    const yaw = s * (Math.PI / 4) * -1; // long axis parallel to the foul line
    const cx = s * 14.9, cz = 2.2 + 0 ; // 9 m off the line near mid-way home..base
    const cx2 = cx + 0, cz2 = cz + 6;
    const w = 14, d = 3.2;
    const fx = Math.sin(yaw + Math.PI / 4 * 0), fz = Math.cos(yaw);
    void fx; void fz;
    // dugout body: back wall, roof, bench, floor sunken look
    mb.box(cx2, 1.2, cz2, w, 2.4, 0.3, -yaw + Math.PI / 2 * 0 + (s > 0 ? Math.PI / 4 : -Math.PI / 4) - 0, [0.2, 0.2, 0.24]);
    mb.box(cx2, 2.55, cz2, w, 0.25, d, (s > 0 ? Math.PI / 4 : -Math.PI / 4), [0.35, 0.08, 0.2]);
    collision.boxes.push({ x: cx2, y: 1.3, z: cz2, hx: w / 2, hy: 1.3, hz: d / 2, yaw: (s > 0 ? Math.PI / 4 : -Math.PI / 4) });
  }
  // bullpen mounds / benches near the foul poles
  for (const s of [-1, 1]) {
    mb.box(s * 47, 0.12, 41, 2.6, 0.24, 2.6, 0, [0.63, 0.38, 0.24]);
    mb.box(s * 52, 0.45, 38, 6, 0.9, 0.5, Math.PI / 4 * -s, [0.25, 0.25, 0.3]);
  }
  group.add(new THREE.Mesh(mb.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide })));
  // backstop net behind home plate
  const nt = textTexture(64, 64, (g, w, h) => { g.strokeStyle = "rgba(15,15,18,.9)"; g.lineWidth = 4; g.strokeRect(0, 0, w, h); });
  nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.repeat.set(24, 8);
  const net = new THREE.Mesh(new THREE.CylinderGeometry(15.5, 15.5, 9, 40, 1, true, Math.PI * 0.62, Math.PI * 0.76), new THREE.MeshBasicMaterial({ map: nt, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  net.position.set(0, 5.2, 15.5 - 15.5 - 0.0 + 0); // pivot at home; arc faces +Z side removed below
  net.rotation.y = Math.PI; net.position.set(0, 5.2, 0);
  group.add(net);
  return { group, collision };
}
