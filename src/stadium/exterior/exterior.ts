import * as THREE from "three";
import { CollisionSet, MeshBuilder, textTexture, type RGB, type Vec3 } from "../../world/geo";
import { CENTER, GROUND_Y, ROOF_EDGE_Y, TUNNELS_DEG, TUNNEL_HALF_DEG, WALL_R, MAIN_GATE_PHI, polar } from "../../data/stadium";
import { DEG, mulberry32 } from "../../utils/math";

const pt = (r: number, phi: number, y: number): Vec3 => [CENTER.x + r * Math.sin(phi), y, CENTER.z + r * Math.cos(phi)];

function ring(mb: MeshBuilder, r0: number, r1: number, y: number, col: RGB, step = 3 * DEG) {
  const n = Math.round((2 * Math.PI) / step);
  for (let i = 0; i < n; i++) {
    const a = -Math.PI + (i / n) * 2 * Math.PI, b = -Math.PI + ((i + 1) / n) * 2 * Math.PI;
    mb.quad(pt(r0, a, y), pt(r1, a, y), pt(r1, b, y), pt(r0, b, y), col);
  }
}
function signTex(text: string, sub: string, w = 1024, h = 256, bg = "#5e0d27"): THREE.CanvasTexture {
  return textTexture(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#f3d7de"; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle";
    const fit = (px: number, maxW: number) => { while (px > 16) { g.font = `bold ${px}px sans-serif`; if (g.measureText(text).width <= maxW) break; px -= 4; } return px; };
    fit(Math.min(sub ? 110 : 130, h * 0.62), w - 60);
    g.fillText(text, w / 2, sub ? h * 0.4 : h / 2);
    if (sub) { let sp = 52; while (sp > 14) { g.font = `bold ${sp}px sans-serif`; if (g.measureText(sub).width <= w - 60) break; sp -= 2; } g.fillStyle = "#f3d7de"; g.fillText(sub, w / 2, h * 0.76); }
  });
}
export function signMesh(text: string, sub: string, w: number, h: number, bg?: string): THREE.Mesh {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: signTex(text, sub, 1024, Math.round((1024 * h) / w), bg), toneMapped: false }));
}

export function buildExterior(): { group: THREE.Group; collision: CollisionSet; spawn: { x: number; y: number; z: number; yaw: number } } {
  const group = new THREE.Group();
  group.name = "exterior";
  const collision = new CollisionSet();
  const rnd = mulberry32(2015);

  // ---- ground: plaza, sidewalk, road, far ground ----
  const gm = new MeshBuilder(), plazaMb = new MeshBuilder();
  ring(plazaMb, WALL_R - 0.2, 188, GROUND_Y, [0.74, 0.72, 0.7]);
  ring(plazaMb, 188, 196, GROUND_Y, [0.6, 0.6, 0.6]); // sidewalk
  collision.tri.push(plazaMb.collision());
  const road = new MeshBuilder();
  ring(road, 196, 214, GROUND_Y - 0.01, [0.16, 0.16, 0.18]);
  ring(road, 214, 222, GROUND_Y, [0.6, 0.6, 0.6]);
  ring(road, 205.8, 206.2, GROUND_Y + 0.012, [0.9, 0.85, 0.3]);
  const roadCol = new MeshBuilder();
  roadCol.pos.push(...road.pos); roadCol.col.push(...road.col); roadCol.uv.push(...road.uv);
  collision.tri.push(roadCol.collision());
  ring(gm, 222, 520, GROUND_Y - 0.08, [0.3, 0.42, 0.28], 6 * DEG);
  const groundCol = new MeshBuilder();
  ring(groundCol, 222, 360, GROUND_Y - 0.08, [0, 0, 0], 6 * DEG);
  collision.tri.push(groundCol.collision());
  const std = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide });
  for (const b of [plazaMb, road, gm]) { const m = new THREE.Mesh(b.geometry(), std); m.receiveShadow = true; group.add(m); }

  // ---- outer wall: concrete skirt with gate openings + glass facade ----
  const wallLow = new MeshBuilder(), wallHigh = new MeshBuilder();
  const n = 240;
  const yLow = GROUND_Y + 8, yTop = ROOF_EDGE_Y + 2;
  const wallCol = new MeshBuilder();
  for (let i = 0; i < n; i++) {
    const a = -Math.PI + (i / n) * 2 * Math.PI, b = -Math.PI + ((i + 1) / n) * 2 * Math.PI;
    const mid = ((a + b) / 2) / DEG;
    const gate = TUNNELS_DEG.some((t) => Math.abs(angDiff(mid, t)) < TUNNEL_HALF_DEG + 0.4);
    const c: RGB = [0.78, 0.76, 0.74];
    if (!gate) {
      wallLow.quad(pt(WALL_R, a, GROUND_Y - 0.2), pt(WALL_R, b, GROUND_Y - 0.2), pt(WALL_R, b, yLow), pt(WALL_R, a, yLow), c);
      wallCol.quad(pt(WALL_R, a, GROUND_Y - 1), pt(WALL_R, b, GROUND_Y - 1), pt(WALL_R, b, yLow), pt(WALL_R, a, yLow), c);
    }
    wallHigh.quad(pt(WALL_R, a, yLow), pt(WALL_R, b, yLow), pt(WALL_R, b, yTop), pt(WALL_R, a, yTop), [0.55, 0.7, 0.78]);
    wallCol.quad(pt(WALL_R, a, yLow), pt(WALL_R, b, yLow), pt(WALL_R, b, yTop), pt(WALL_R, a, yTop), c);
  }
  collision.tri.push(wallCol.collision());
  group.add(new THREE.Mesh(wallLow.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide })));
  group.add(new THREE.Mesh(wallHigh.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, metalness: 0.4, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })));
  // mullions
  const mull = new THREE.InstancedMesh(new THREE.BoxGeometry(0.35, yTop - yLow, 0.5), new THREE.MeshStandardMaterial({ color: 0x4a4f59, metalness: 0.7, roughness: 0.4 }), 120);
  const mm = new THREE.Matrix4(), mq = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * 2 * Math.PI;
    mq.setFromAxisAngle(up, a);
    const p = pt(WALL_R + 0.25, a, (yLow + yTop) / 2);
    mm.compose(new THREE.Vector3(p[0], p[1], p[2]), mq, new THREE.Vector3(1, 1, 1));
    mull.setMatrixAt(i, mm);
  }
  group.add(mull);
  // roof-edge compression ring (dark band)
  const rim = new MeshBuilder();
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * 2 * Math.PI, b = ((i + 1) / 120) * 2 * Math.PI;
    rim.quad(pt(WALL_R + 0.6, a, yTop), pt(WALL_R + 0.6, b, yTop), pt(WALL_R + 0.6, b, yTop + 3.2), pt(WALL_R + 0.6, a, yTop + 3.2), [0.28, 0.12, 0.2]);
  }
  group.add(new THREE.Mesh(rim.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide })));

  // ---- signage ----
  const main = signMesh("GOCHEOK SKY DOME", "고척 스카이돔", 34, 8.5);
  const mp = pt(WALL_R + 1.0, MAIN_GATE_PHI, GROUND_Y + 12.8);
  main.position.set(mp[0], mp[1], mp[2]);
  main.rotation.y = 0; // faces -Z (outside the home-plate side)
  main.rotation.y = Math.PI;
  group.add(main);
  const fan = signMesh("비공식 팬 프로젝트", "Unofficial fan project - not affiliated with KBO / Kiwoom Heroes", 18, 4.6, "#222");
  const fp = polar(MAIN_GATE_PHI - 0.22, WALL_R + 28);
  fan.position.set(fp.x, GROUND_Y + 4.5, fp.z);
  fan.rotation.y = Math.PI;
  group.add(fan);
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.5, 0.3), new THREE.MeshStandardMaterial({ color: 0x333333 }));
  post.position.set(fp.x, GROUND_Y + 2.25, fp.z); group.add(post);

  // ---- ticket booths, info + convenience (boxes with signs) ----
  const booth = new MeshBuilder();
  const place = (phiOff: number, r: number, w: number, d: number, h: number, label: string, sub: string, col: RGB) => {
    const phi = MAIN_GATE_PHI + phiOff, p = polar(phi, r);
    booth.box(p.x, GROUND_Y + h / 2, p.z, w, h, d, phi, col);
    collision.boxes.push({ x: p.x, y: GROUND_Y + h / 2, z: p.z, hx: w / 2, hy: h / 2, hz: d / 2, yaw: phi });
    const s = signMesh(label, sub, w, 1.0, "#5e0d27");
    const q = polar(phi, r - d / 2 - 0.05);
    s.position.set(q.x, GROUND_Y + h - 0.7, q.z);
    s.rotation.y = phi + Math.PI;
    group.add(s);
  };
  place(-0.075, WALL_R + 14, 7, 3.2, 3.2, "매표소", "TICKET", [0.85, 0.82, 0.8]);
  place(0.075, WALL_R + 14, 7, 3.2, 3.2, "매표소", "TICKET", [0.85, 0.82, 0.8]);
  place(-0.17, WALL_R + 14, 8, 4, 3.4, "안내센터", "INFO", [0.82, 0.84, 0.88]);
  place(0.17, WALL_R + 14, 8, 4, 3.4, "화장실 / 편의시설", "RESTROOM", [0.82, 0.84, 0.88]);
  // canopy
  const cp = polar(MAIN_GATE_PHI, WALL_R + 8);
  booth.box(cp.x, GROUND_Y + 6.2, cp.z, 26, 0.5, 8, 0, [0.4, 0.08, 0.2]);
  for (const sx of [-12, -4, 4, 12]) booth.box(cp.x + sx, GROUND_Y + 3.1, cp.z + 3, 0.5, 6.2, 0.5, 0, [0.7, 0.7, 0.72]);
  group.add(new THREE.Mesh(booth.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })));

  // ---- trees along the plaza ----
  const treeN = 70;
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.35, 3, 6), new THREE.MeshStandardMaterial({ color: 0x5a4332 }), treeN);
  const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.4, 1), new THREE.MeshStandardMaterial({ color: 0x3e7d3c, roughness: 1 }), treeN);
  for (let i = 0; i < treeN; i++) {
    const a = (i / treeN) * 2 * Math.PI, r = 150 + rnd() * 30;
    const p = pt(r, a, GROUND_Y);
    if (Math.abs(angDiff(a / DEG, 180)) < 14) { mm.makeScale(0, 0, 0); trunk.setMatrixAt(i, mm); crown.setMatrixAt(i, mm); continue; }
    const sc = 0.8 + rnd() * 0.7;
    mm.compose(new THREE.Vector3(p[0], GROUND_Y + 1.5 * sc, p[2]), new THREE.Quaternion(), new THREE.Vector3(sc, sc, sc));
    trunk.setMatrixAt(i, mm);
    mm.compose(new THREE.Vector3(p[0], GROUND_Y + 4.2 * sc, p[2]), new THREE.Quaternion(), new THREE.Vector3(sc, sc * 1.1, sc));
    crown.setMatrixAt(i, mm);
    collision.boxes.push({ x: p[0], y: GROUND_Y + 1.5, z: p[2], hx: 0.3, hy: 1.5, hz: 0.3, yaw: 0 });
  }
  group.add(trunk, crown);

  // ---- distant city blocks (instanced boxes) ----
  const bN = 160;
  const bld = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xb9bcc4, roughness: 0.9 }), bN);
  const tint = new THREE.Color();
  for (let i = 0; i < bN; i++) {
    const a = rnd() * 2 * Math.PI, r = 250 + rnd() * 220;
    const w = 14 + rnd() * 22, d = 14 + rnd() * 22, h = 18 + rnd() * rnd() * 90;
    const p = pt(r, a, GROUND_Y);
    mm.compose(new THREE.Vector3(p[0], GROUND_Y + h / 2, p[2]), new THREE.Quaternion().setFromAxisAngle(up, rnd() * 3), new THREE.Vector3(w, h, d));
    bld.setMatrixAt(i, mm);
    bld.setColorAt(i, tint.setHSL(0.6 + rnd() * 0.08, 0.08, 0.62 + rnd() * 0.22));
  }
  group.add(bld);

  const sp = polar(MAIN_GATE_PHI, WALL_R + 44);
  return { group, collision, spawn: { x: sp.x, y: GROUND_Y + 0.05, z: sp.z, yaw: 0 } };
}

function angDiff(a: number, b: number): number {
  return ((a - b + 540) % 360) - 180;
}
