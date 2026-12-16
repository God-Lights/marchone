import * as THREE from "three";
import { MeshBuilder } from "../../world/geo";
import { textTexture } from "../../world/geo";
import { CENTER, L1, LOWER_PROFILE, UPPER_PROFILE, rIn } from "../../data/stadium";
import type { SeatTable } from "./layout";

/** Section number plates (one texture atlas, one merged mesh) on posts over each landing. */
export function buildSectionSigns(t: SeatTable): THREE.Group {
  const group = new THREE.Group();
  group.name = "section-signs";
  const cols = 4, cw = 512, ch = 160;
  const rowsN = Math.ceil(t.sections.length / cols);
  const tex = textTexture(cols * cw, rowsN * ch, (g) => {
    t.sections.forEach((s, i) => {
      const x = (i % cols) * cw, y = Math.floor(i / cols) * ch;
      g.fillStyle = "#5e0d27"; g.fillRect(x, y, cw, ch);
      g.strokeStyle = "#f3d7de"; g.lineWidth = 6; g.strokeRect(x + 6, y + 6, cw - 12, ch - 12);
      g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle";
      g.font = "bold 74px sans-serif"; g.fillText(s.label, x + cw / 2, y + 62);
      g.font = "bold 32px sans-serif"; g.fillText(s.name, x + cw / 2, y + 122);
    });
  });
  const plates = new MeshBuilder();
  const posts = new MeshBuilder();
  const topRow: Record<string, { o: number; y: number }> = {};
  for (const prof of [LOWER_PROFILE, UPPER_PROFILE.IN]) for (const r of prof.rows) topRow[r.tier] = { o: r.o + r.tread + 0.4, y: r.y };
  t.sections.forEach((s, i) => {
    const tr = topRow[s.tier]!;
    const phi = (s.phi0 + s.phi1) / 2;
    const R = rIn(phi) + tr.o;
    const cx = CENTER.x + R * Math.sin(phi), cz = CENTER.z + R * Math.cos(phi);
    const yaw = phi + Math.PI; // plate faces the field
    const y0 = tr.y + 1.9, w = 2.4, h = 0.75;
    const tx = Math.cos(phi), tz = -Math.sin(phi); // tangent
    const a: [number, number, number] = [cx - tx * w / 2, y0, cz - tz * w / 2];
    const b: [number, number, number] = [cx + tx * w / 2, y0, cz + tz * w / 2];
    const bt: [number, number, number] = [b[0], y0 + h, b[2]], at: [number, number, number] = [a[0], y0 + h, a[2]];
    const u0 = (i % cols) / cols, u1 = u0 + 1 / cols, v1 = 1 - Math.floor(i / cols) / rowsN, v0 = v1 - 1 / rowsN;
    // plate seen from the field side (inward): A at +tangent side
    plates.quad(b, a, at, bt, [1, 1, 1], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
    void yaw;
    posts.box(a[0], tr.y + 0.95, a[2], 0.07, 1.9 + 0.2, 0.07, 0, [0.35, 0.35, 0.38]);
    posts.box(b[0], tr.y + 0.95, b[2], 0.07, 1.9 + 0.2, 0.07, 0, [0.35, 0.35, 0.38]);
  });
  const pm = new THREE.Mesh(plates.geometry(true), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
  const sm = new THREE.Mesh(posts.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
  group.add(pm, sm);
  void L1;
  return group;
}
