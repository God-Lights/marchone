import * as THREE from "three";
import { MeshBuilder } from "../../world/geo";
import { CENTER, ROOF_EDGE_Y, ROOF_HEIGHT, WALL_R } from "../../data/stadium";
import { DEG } from "../../utils/math";

const TRUSSES = 24;
const RINGS = [24, 48, 72, 96, 118];

/** Roof height (above the field) at plan radius r and angle a from the plan centre. */
export function roofY(r: number, a: number): number {
  const u = Math.min(1, r / WALL_R);
  let y = ROOF_EDGE_Y + (ROOF_HEIGHT - ROOF_EDGE_Y) * (1 - Math.pow(u, 2.15));
  // low central ridge along the field's long axis so the shell is not a plain spherical cap
  const x = r * Math.sin(a);
  y += 2.4 * Math.exp(-Math.pow(x / 38, 2)) * (1 - u * u);
  return y;
}
/** Sag of the membrane between two neighbouring trusses. */
function sag(a: number, r: number): number {
  const sector = (2 * Math.PI) / TRUSSES;
  const f = (((a % sector) + sector) % sector) / sector;
  return 1.1 * Math.pow(Math.sin(Math.PI * f), 2) * Math.min(1, r / 30);
}
const pos = (r: number, a: number, y: number): [number, number, number] => [CENTER.x + r * Math.sin(a), y, CENTER.z + r * Math.cos(a)];

export interface Roof { group: THREE.Group; lightMat: THREE.MeshBasicMaterial; membraneMat: THREE.MeshStandardMaterial }

export function buildRoof(): Roof {
  const group = new THREE.Group();
  group.name = "roof";

  // --- membrane (custom BufferGeometry: polar grid with per-panel sag) ---
  const mb = new MeshBuilder();
  const nA = TRUSSES * 4, nR = 30;
  for (let j = 0; j < nR; j++) {
    const r0 = (j / nR) * WALL_R, r1 = ((j + 1) / nR) * WALL_R;
    for (let i = 0; i < nA; i++) {
      const a0 = (i / nA) * 2 * Math.PI, a1 = ((i + 1) / nA) * 2 * Math.PI;
      const v = (r: number, a: number): [number, number, number] => pos(r, a, roofY(r, a) - sag(a, r));
      const tone = 0.92 + 0.05 * ((i + j) % 2);
      mb.quad(v(r0, a0), v(r0, a1), v(r1, a1), v(r1, a0), [tone, tone * 0.99, tone * 0.96]);
    }
  }
  const membraneMat = new THREE.MeshStandardMaterial({
    vertexColors: true, side: THREE.DoubleSide, roughness: 0.85, metalness: 0,
    emissive: new THREE.Color(0xfff3e0), emissiveIntensity: 0.38, transparent: true, opacity: 0.94,
  });
  const membrane = new THREE.Mesh(mb.geometry(), membraneMat);
  membrane.name = "roof-membrane";
  group.add(membrane);

  // --- steel: radial trusses + ring beams (instanced boxes between two points) ---
  const segs: Array<[THREE.Vector3, THREE.Vector3, number]> = [];
  const V = (r: number, a: number, dy: number) => { const p = pos(r, a, roofY(r, a) + dy); return new THREE.Vector3(p[0], p[1], p[2]); };
  const depth = 3.6, nSeg = 22;
  for (let t = 0; t < TRUSSES; t++) {
    const a = (t / TRUSSES) * 2 * Math.PI;
    for (let k = 0; k < nSeg; k++) {
      const r0 = (k / nSeg) * WALL_R, r1 = ((k + 1) / nSeg) * WALL_R, rm = (r0 + r1) / 2;
      segs.push([V(r0, a, -1.2), V(r1, a, -1.2), 0.32]); // top chord
      segs.push([V(r0, a, -1.2 - depth), V(r1, a, -1.2 - depth), 0.36]); // bottom chord
      segs.push([V(r0, a, -1.2), V(r0, a, -1.2 - depth), 0.18]); // vertical
      segs.push([V(r0, a, -1.2 - depth), V(rm, a, -1.2), 0.16]); // diagonals (Warren)
      segs.push([V(rm, a, -1.2), V(r1, a, -1.2 - depth), 0.16]);
    }
  }
  for (const R of RINGS) {
    const n = 96;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * 2 * Math.PI, a1 = ((i + 1) / n) * 2 * Math.PI;
      segs.push([V(R, a0, -1.2 - depth), V(R, a1, -1.2 - depth), R > 110 ? 0.9 : 0.5]);
    }
  }
  const steel = new THREE.MeshStandardMaterial({ color: 0x8c93a0, metalness: 0.7, roughness: 0.45 });
  const beams = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), steel, segs.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), d = new THREE.Vector3();
  const fwd = new THREE.Vector3(0, 0, 1);
  segs.forEach(([a, b, w], i) => {
    d.subVectors(b, a);
    const len = d.length();
    p.addVectors(a, b).multiplyScalar(0.5);
    q.setFromUnitVectors(fwd, d.normalize());
    s.set(w, w, len);
    m.compose(p, q, s);
    beams.setMatrixAt(i, m);
  });
  beams.instanceMatrix.needsUpdate = true;
  beams.name = "roof-trusses";
  beams.frustumCulled = false; // spans the whole dome
  group.add(beams);

  // --- ceiling lights (emissive instanced panels hung below the trusses) ---
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xfff1cf, toneMapped: false });
  const lampRings = [{ r: 14, n: 12 }, { r: 36, n: 24 }, { r: 60, n: 36 }, { r: 84, n: 48 }, { r: 106, n: 60 }];
  const total = lampRings.reduce((a, b) => a + b.n, 0);
  const lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(2.4, 0.3, 1.6), lightMat, total);
  let li = 0;
  const lq = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  for (const ring of lampRings) {
    for (let i = 0; i < ring.n; i++) {
      const a = ((i + 0.5) / ring.n) * 2 * Math.PI;
      const c = pos(ring.r, a, roofY(ring.r, a) - 1.2 - depth - 0.8);
      lq.setFromAxisAngle(up, a);
      m.compose(new THREE.Vector3(c[0], c[1], c[2]), lq, one);
      lamps.setMatrixAt(li++, m);
    }
  }
  lamps.instanceMatrix.needsUpdate = true;
  lamps.name = "roof-lamps";
  lamps.frustumCulled = false;
  group.add(lamps);
  void DEG;
  return { group, lightMat, membraneMat };
}
