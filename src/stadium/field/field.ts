import * as THREE from "three";
import { BASES, FIELD, fenceRadius } from "../../data/stadium";
import { CollisionSet, MeshBuilder, textTexture, type RGB } from "../../world/geo";
import { DEG, mulberry32 } from "../../utils/math";

const WHITE: RGB = [0.95, 0.95, 0.93];

function worldUV(g: THREE.BufferGeometry, scale: number) {
  const p = g.getAttribute("position");
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) / scale; uv[i * 2 + 1] = p.getZ(i) / scale; }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}

function turfTexture(): THREE.CanvasTexture {
  const t = textTexture(256, 256, (g, w, h) => {
    const rnd = mulberry32(7);
    for (let band = 0; band < 2; band++) {
      g.fillStyle = band ? "#2f7d3a" : "#37893f";
      g.fillRect(0, (band * h) / 2, w, h / 2);
    }
    for (let i = 0; i < 2600; i++) {
      const l = 30 + rnd() * 20;
      g.fillStyle = `hsla(${112 + rnd() * 14},45%,${l}%,0.25)`;
      g.fillRect(rnd() * w, rnd() * h, 1.5, 2.5);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
export function adTexture(): THREE.CanvasTexture {
  const names = ["GL", "MARCHONE", "FAN PROJECT", "GOCHEOK TOUR", "SKY DOME", "NOT OFFICIAL"];
  const t = textTexture(2048, 128, (g, w, h) => {
    const cols = ["#6d1230", "#1b1b22", "#8a1c3d", "#222a3a", "#5b0f27", "#2a2a2a"];
    const cw = w / names.length;
    names.forEach((n, i) => {
      g.fillStyle = cols[i]!; g.fillRect(i * cw, 0, cw, h);
      g.fillStyle = "#f5e6e9"; g.font = "bold 56px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText(n, i * cw + cw / 2, h / 2 + 2);
      g.fillStyle = "rgba(255,255,255,.25)"; g.fillRect(i * cw, 0, 3, h);
    });
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

function strip(mb: MeshBuilder, x0: number, z0: number, x1: number, z1: number, w: number, y: number, c: RGB) {
  const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz);
  const nx = (-dz / l) * (w / 2), nz = (dx / l) * (w / 2);
  mb.quad([x0 - nx, y, z0 - nz], [x0 + nx, y, z0 + nz], [x1 + nx, y, z1 + nz], [x1 - nx, y, z1 - nz], c);
}

export function buildField(): { group: THREE.Group; collision: CollisionSet; fenceMaterials: THREE.Material[] } {
  const group = new THREE.Group();
  group.name = "field";
  const collision = new CollisionSet();

  // ---- turf ----
  const turf = turfTexture();
  const turfMat = new THREE.MeshStandardMaterial({ map: turf, roughness: 0.95 });
  const plane = new THREE.PlaneGeometry(300, 200);
  plane.rotateX(-Math.PI / 2); plane.translate(0, 0, 45);
  worldUV(plane, 8);
  const turfMesh = new THREE.Mesh(plane, turfMat);
  turfMesh.receiveShadow = true;
  group.add(turfMesh);
  collision.boxes.push({ x: 0, y: -1, z: 45, hx: 150, hy: 1, hz: 110, yaw: 0 });

  // ---- dirt ----
  const dirtMat = new THREE.MeshStandardMaterial({ color: 0xa4623b, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const dirt = (x: number, z: number, r: number, y: number) => {
    const g = new THREE.CircleGeometry(r, 48); g.rotateX(-Math.PI / 2); g.translate(x, y, z);
    const m = new THREE.Mesh(g, dirtMat); m.receiveShadow = true; group.add(m);
  };
  dirt(0, 17.5, 28.5, 0.012);
  // grass cut-out inside the diamond (same turf, uv in world space)
  const diamond = new THREE.Shape([new THREE.Vector2(0, -4.4), new THREE.Vector2(-15, -19.4), new THREE.Vector2(0, -34.4), new THREE.Vector2(15, -19.4)]);
  const dg = new THREE.ShapeGeometry(diamond); dg.rotateX(-Math.PI / 2); dg.translate(0, 0.02, 0); // z = -shape.y, normal up
  worldUV(dg, 8);
  const grass = new THREE.Mesh(dg, new THREE.MeshStandardMaterial({ map: turf, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  grass.receiveShadow = true; group.add(grass);
  dirt(BASES.mound.x, BASES.mound.z, 5.2, 0.03);
  for (const b of [BASES.first, BASES.second, BASES.third]) dirt(b.x, b.z, 3.2, 0.03);
  dirt(0, 0, 7.5, 0.03);

  // ---- warning track + fence ----
  const mb = new MeshBuilder();
  const fenceMb = new MeshBuilder(); // collision / wall body
  const adMb = new MeshBuilder();
  const N = 60;
  const trackColor: RGB = [0.58, 0.25, 0.2];
  for (let i = 0; i < N; i++) {
    const t0 = (-45 + (90 * i) / N) * DEG, t1 = (-45 + (90 * (i + 1)) / N) * DEG;
    const r0 = fenceRadius(t0), r1 = fenceRadius(t1);
    const w = FIELD.warningTrack;
    const p = (t: number, r: number, y: number): [number, number, number] => [r * Math.sin(t), y, r * Math.cos(t)];
    mb.quad(p(t0, r0 - w, 0.025), p(t0, r0, 0.025), p(t1, r1, 0.025), p(t1, r1 - w, 0.025), trackColor);
    // wall face (inner, facing field)
    const H = FIELD.fenceHeight;
    fenceMb.quad(p(t0, r0 - 0.05, 0), p(t1, r1 - 0.05, 0), p(t1, r1 - 0.05, H), p(t0, r0 - 0.05, H), [0.12, 0.28, 0.2]);
    fenceMb.quad(p(t0, r0 + 0.3, 0), p(t0, r0 + 0.3, H), p(t1, r1 + 0.3, H), p(t1, r1 + 0.3, 0), [0.1, 0.2, 0.15]);
    fenceMb.quad(p(t0, r0 - 0.05, H), p(t1, r1 - 0.05, H), p(t1, r1 + 0.3, H), p(t0, r0 + 0.3, H), [0.95, 0.8, 0.2]);
    // ad band, slightly in front of the padding; uv runs along the arc
    const u0 = (t0 * r0) / 24, u1 = (t1 * r1) / 24;
    adMb.quad(p(t0, r0 - 0.07, 0.35), p(t1, r1 - 0.07, 0.35), p(t1, r1 - 0.07, 1.65), p(t0, r0 - 0.07, 1.65), [1, 1, 1],
      [[u0, 0], [u1, 0], [u1, 1], [u0, 1]]);
  }
  // lines (foul lines run home -> pole on the fence)
  for (const s of [-1, 1]) {
    const r = FIELD.foulPole;
    strip(mb, 0, 0, (s * r) / Math.SQRT2, r / Math.SQRT2, 0.13, 0.05, WHITE);
  }
  // batter's boxes + catcher's box outline
  for (const s of [-1, 1]) {
    const x0 = s * 0.37, x1 = s * 1.59;
    const z0 = -0.92, z1 = 0.92;
    strip(mb, x0, z0, x1, z0, 0.05, 0.06, WHITE); strip(mb, x0, z1, x1, z1, 0.05, 0.06, WHITE);
    strip(mb, x0, z0, x0, z1, 0.05, 0.06, WHITE); strip(mb, x1, z0, x1, z1, 0.05, 0.06, WHITE);
  }
  // home plate (pentagon, point toward the catcher) + bases + rubber
  const hp: [number, number][] = [[-0.216, 0.216], [0.216, 0.216], [0.216, 0], [0, -0.216], [-0.216, 0]];
  for (let i = 1; i < hp.length - 1; i++)
    mb.tri([hp[0]![0], 0.075, hp[0]![1]], [hp[i]![0], 0.075, hp[i]![1]], [hp[i + 1]![0], 0.075, hp[i + 1]![1]], WHITE);
  for (const b of [BASES.first, BASES.second, BASES.third]) mb.box(b.x, 0.07, b.z, 0.38, 0.1, 0.38, Math.PI / 4, WHITE);
  mb.box(0, 0.3, FIELD.moundDist, 0.6, 0.06, 0.15, 0, WHITE);

  const baseMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  group.add(new THREE.Mesh(mb.geometry(), baseMat));
  const fenceMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
  const fence = new THREE.Mesh(fenceMb.geometry(), fenceMat);
  fence.castShadow = true; fence.receiveShadow = true;
  group.add(fence);
  const ad = adTexture();
  ad.repeat.set(1, 1);
  const adMat = new THREE.MeshStandardMaterial({ map: ad, roughness: 0.5, emissive: new THREE.Color(0x331018), emissiveMap: ad, emissiveIntensity: 0.6, side: THREE.DoubleSide });
  group.add(new THREE.Mesh(adMb.geometry(true), adMat));
  collision.tri.push(fenceMb.collision());

  // mound
  const mound = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.3, 0.28, 32), dirtMat);
  mound.position.set(BASES.mound.x, 0.14, BASES.mound.z);
  mound.receiveShadow = true;
  group.add(mound);

  // foul poles
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xf2c200, roughness: 0.5 });
  for (const s of [-1, 1]) {
    const r = FIELD.foulPole;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 22, 8), poleMat);
    pole.position.set((s * r) / Math.SQRT2, 11, r / Math.SQRT2 + 0.3);
    pole.castShadow = true;
    group.add(pole);
    collision.boxes.push({ x: pole.position.x, y: 11, z: pole.position.z, hx: 0.12, hy: 11, hz: 0.12, yaw: 0 });
  }
  return { group, collision, fenceMaterials: [adMat] };
}
