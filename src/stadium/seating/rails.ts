import * as THREE from "three";
import { CollisionSet, MeshBuilder, textTexture, type Vec3 } from "../../world/geo";
import { DEG } from "../../utils/math";
import { CENTER, FIELD_GATES_DEG, FIELD_GATE_HALF_DEG, T1_FRONT_Y, rIn } from "../../data/stadium";
import { adTexture } from "../field/field";

function netTexture(): THREE.CanvasTexture {
  const t = textTexture(64, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = "rgba(20,20,24,0.85)"; g.lineWidth = 4;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.moveTo(0, 0); g.lineTo(0, h); g.stroke();
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

const pt = (phi: number, o: number, y: number): Vec3 => {
  const R = rIn(phi) + o;
  return [CENTER.x + R * Math.sin(phi), y, CENTER.z + R * Math.cos(phi)];
};

/** Allowed phi spans (radians) for the T1 front barrier: everything but the field gates. */
function barrierSpans(): Array<[number, number]> {
  const g = FIELD_GATE_HALF_DEG, [a, b] = FIELD_GATES_DEG;
  return [[-180, a! - g], [a! + g, b! - g], [b! + g, 180]].map(([x, y]) => [x! * DEG, y! * DEG]);
}

export function buildRails(): { group: THREE.Group; collision: CollisionSet; nets: THREE.Mesh } {
  const group = new THREE.Group();
  group.name = "rails";
  const collision = new CollisionSet();
  const step = 2 * DEG;
  const glass = new MeshBuilder(), bars = new MeshBuilder(), wall = new MeshBuilder(), ads = new MeshBuilder(), net = new MeshBuilder();
  const H0 = T1_FRONT_Y, H1 = T1_FRONT_Y + 1.3;
  let arc = 0;
  for (const [s0, s1] of barrierSpans()) {
    const n = Math.max(1, Math.ceil((s1 - s0) / step));
    for (let j = 0; j < n; j++) {
      const a = s0 + ((s1 - s0) * j) / n, b = s0 + ((s1 - s0) * (j + 1)) / n;
      const o = 0.06;
      glass.quad(pt(a, o, H0), pt(b, o, H0), pt(b, o, H1), pt(a, o, H1), [0.8, 0.9, 1]);
      const top = H1 + 0.04;
      bars.quad(pt(a, o - 0.04, top), pt(b, o - 0.04, top), pt(b, o + 0.04, top), pt(a, o + 0.04, top), [0.75, 0.75, 0.78]);
      const p = pt(a, o, H0);
      bars.box(p[0], H0 + 0.65, p[2], 0.05, 1.3, 0.05, 0, [0.6, 0.6, 0.65]);
      // collision wall (taller than autostep, thin double sided)
      wall.quad(pt(a, o, H0 - 0.5), pt(b, o, H0 - 0.5), pt(b, o, H1 + 0.6), pt(a, o, H1 + 0.6), [1, 1, 1]);
      // advertising band on the front wall (field side)
      const pa = pt(a, -0.04, 0.12), pb = pt(b, -0.04, 0.12);
      const len = Math.hypot(pb[0] - pa[0], pb[2] - pa[2]);
      const u0 = arc / 24, u1 = (arc + len) / 24; arc += len;
      ads.quad(pt(a, -0.04, 0.12), pt(b, -0.04, 0.12), pt(b, -0.04, 0.92), pt(a, -0.04, 0.92), [1, 1, 1], [[u0, 0], [u1, 0], [u1, 1], [u0, 1]]);
      // protective net behind home plate region and along the dugouts (|phi| > 118 deg)
      const mid = Math.abs((a + b) / 2) / DEG;
      if (mid > 118) net.quad(pt(a, 0.1, H1), pt(b, 0.1, H1), pt(b, 0.1, H1 + 5.5), pt(a, 0.1, H1 + 5.5), [1, 1, 1], [[arc / 1.2, 0], [(arc + len) / 1.2, 0], [(arc + len) / 1.2, 4.6], [arc / 1.2, 4.6]]);
    }
  }
  const gm = new THREE.Mesh(glass.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.22, roughness: 0.1, side: THREE.DoubleSide, depthWrite: false }));
  group.add(gm);
  group.add(new THREE.Mesh(bars.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.4 })));
  const adTex = adTexture();
  group.add(new THREE.Mesh(ads.geometry(true), new THREE.MeshStandardMaterial({ map: adTex, emissiveMap: adTex, emissive: new THREE.Color(0x442030), emissiveIntensity: 0.7, side: THREE.DoubleSide })));
  const nt = netTexture();
  const nets = new THREE.Mesh(net.geometry(true), new THREE.MeshBasicMaterial({ map: nt, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  nets.name = "safety-nets";
  group.add(nets);
  collision.tri.push(wall.collision());
  return { group, collision, nets };
}
