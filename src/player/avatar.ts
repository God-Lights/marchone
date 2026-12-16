import * as THREE from "three";
import { CAP_COLORS, HAIR_COLORS, SKIN_TONES, type Profile } from "../core/storage";
import { textTexture } from "../world/geo";

export type AnimState = "idle" | "walk" | "run" | "sit" | "jump";

const UNI = {
  home: { jersey: "#f4f1ea", trim: "#6d1230", pants: "#ece8e0" },
  away: { jersey: "#5a0f2a", trim: "#e9d2da", pants: "#4a4a52" },
} as const;

function jerseyTex(p: Profile, side: "front" | "back"): THREE.CanvasTexture {
  const u = UNI[p.uniform];
  return textTexture(256, 256, (g, w, h) => {
    g.fillStyle = u.jersey; g.fillRect(0, 0, w, h);
    g.fillStyle = u.trim; g.fillRect(0, 0, w, 14); g.fillRect(w / 2 - 6, 0, 12, 40);
    g.textAlign = "center"; g.fillStyle = u.trim;
    if (side === "back") {
      g.font = `bold ${p.name.length > 7 ? 30 : 40}px sans-serif`; g.fillText(p.name.toUpperCase(), w / 2, 76);
      g.font = "bold 150px sans-serif"; g.fillText(String(p.number), w / 2, 220);
    } else {
      g.font = "bold 46px sans-serif"; g.fillText("GL", w / 2, 100);
      g.font = "bold 100px sans-serif"; g.fillText(String(p.number), w / 2, 210);
    }
  });
}

export class Avatar {
  readonly root = new THREE.Group();
  private pivot = new THREE.Group();
  private legL = new THREE.Group(); private legR = new THREE.Group();
  private shinL = new THREE.Group(); private shinR = new THREE.Group();
  private armL = new THREE.Group(); private armR = new THREE.Group();
  private torso!: THREE.Mesh; private head = new THREE.Group();
  private mats: Record<string, THREE.MeshStandardMaterial> = {};
  private capGroup = new THREE.Group();
  private hair!: THREE.Mesh;
  private texFront?: THREE.CanvasTexture; private texBack?: THREE.CanvasTexture;
  private phase = 0;
  state: AnimState = "idle";
  private t = 0;
  private blend = { sit: 0 };

  constructor(p: Profile) {
    const std = (c: string) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 });
    this.mats = { skin: std("#e2b48f"), jersey: std("#f4f1ea"), pants: std("#ece8e0"), shoes: std("#1b1b22"), cap: std("#5e0d27"), hair: std("#16110e") };
    const box = (w: number, h: number, d: number, m: THREE.Material, y = 0) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); mesh.position.y = y; mesh.castShadow = true; return mesh;
    };
    this.root.add(this.pivot);
    // pelvis height 0.92
    const hip = new THREE.Group(); hip.position.y = 0.92; this.pivot.add(hip);
    this.torso = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.58, 0.25), [this.mats.jersey!, this.mats.jersey!, this.mats.jersey!, this.mats.pants!, this.mats.jersey!, this.mats.jersey!]);
    this.torso.position.y = 0.34; this.torso.castShadow = true; hip.add(this.torso);
    // legs
    for (const [leg, shin, x] of [[this.legL, this.shinL, 0.11], [this.legR, this.shinR, -0.11]] as const) {
      leg.position.set(x, 0.0, 0); hip.add(leg);
      const th = box(0.17, 0.45, 0.18, this.mats.pants!, -0.225); leg.add(th);
      shin.position.y = -0.45; leg.add(shin);
      shin.add(box(0.15, 0.4, 0.16, this.mats.pants!, -0.2));
      shin.add(box(0.16, 0.08, 0.26, this.mats.shoes!, -0.43)).position.z = 0.05;
    }
    // arms
    for (const [arm, x] of [[this.armL, 0.29], [this.armR, -0.29]] as const) {
      arm.position.set(x, 0.58, 0); hip.add(arm);
      arm.add(box(0.12, 0.34, 0.13, this.mats.jersey!, -0.17));
      arm.add(box(0.1, 0.3, 0.11, this.mats.skin!, -0.47));
    }
    // head
    this.head.position.y = 0.76; hip.add(this.head);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), this.mats.skin); skull.position.y = 0.13; skull.castShadow = true; this.head.add(skull);
    this.hair = new THREE.Mesh(new THREE.SphereGeometry(0.138, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), this.mats.hair); this.hair.position.y = 0.14; this.head.add(this.hair);
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), this.mats.cap); crown.position.y = 0.16;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.015, 16, 1, false, -Math.PI / 2, Math.PI), this.mats.cap);
    brim.position.set(0, 0.17, 0.0); brim.rotation.y = Math.PI / 2 * 0; brim.scale.set(1, 1, 1.45);
    brim.position.z = 0.05;
    this.capGroup.add(crown, brim); this.head.add(this.capGroup);
    this.root.traverse((o) => { (o as THREE.Mesh).castShadow = true; });
    this.apply(p);
  }

  apply(p: Profile) {
    const u = UNI[p.uniform];
    this.mats.jersey!.color.set(u.jersey); this.mats.pants!.color.set(u.pants);
    this.mats.skin!.color.set(SKIN_TONES[p.skin] ?? SKIN_TONES[1]); this.mats.hair!.color.set(HAIR_COLORS[p.hair] ?? HAIR_COLORS[0]);
    this.mats.cap!.color.set(CAP_COLORS[p.capColor] ?? CAP_COLORS[0]);
    this.capGroup.visible = p.cap;
    this.texFront?.dispose(); this.texBack?.dispose();
    this.texFront = jerseyTex(p, "front"); this.texBack = jerseyTex(p, "back");
    const mk = (t: THREE.Texture) => new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 });
    const mats = this.torso.material as THREE.Material[];
    mats[4]?.dispose(); mats[5]?.dispose();
    mats[4] = mk(this.texFront); mats[5] = mk(this.texBack);
    this.root.scale.set(p.build, p.height, p.build);
  }
  get jerseyCanvas(): HTMLCanvasElement { return this.texBack!.image as HTMLCanvasElement; }

  setVisible(v: boolean) { this.root.visible = v; }
  place(x: number, y: number, z: number, heading: number) {
    this.root.position.set(x, y, z);
    this.root.rotation.y = heading;
  }

  update(dt: number, state: AnimState, speed: number) {
    this.state = state;
    this.t += dt;
    const target = state === "sit" ? 1 : 0;
    this.blend.sit += (target - this.blend.sit) * Math.min(1, dt * 10);
    const s = this.blend.sit;
    const freq = state === "run" ? 11 : 7;
    if (state === "walk" || state === "run") this.phase += dt * freq * Math.max(0.4, speed / (state === "run" ? 6.8 : 3.4));
    const amp = state === "run" ? 0.95 : state === "walk" ? 0.55 : 0;
    const sw = Math.sin(this.phase) * amp;
    const idle = state === "idle" ? Math.sin(this.t * 1.8) * 0.02 : 0;
    this.legL.rotation.x = sw * (1 - s) - (Math.PI / 2) * s;
    this.legR.rotation.x = -sw * (1 - s) - (Math.PI / 2) * s;
    const knee = (state === "run" ? Math.max(0, -Math.sin(this.phase)) * 1.1 : Math.max(0, -Math.sin(this.phase)) * 0.5) * (1 - s);
    this.shinL.rotation.x = Math.max(0, Math.sin(this.phase + Math.PI)) * (state === "run" ? 1.1 : 0.5) * (1 - s) + s * (Math.PI / 2);
    this.shinR.rotation.x = knee * (1 - s) + s * (Math.PI / 2);
    this.armL.rotation.x = (-sw * 0.9) * (1 - s) + (state === "jump" ? -2.4 : 0) + 0.15 * s;
    this.armR.rotation.x = (sw * 0.9) * (1 - s) + (state === "jump" ? -2.4 : 0) + 0.15 * s;
    this.armL.rotation.z = 0.05 + idle; this.armR.rotation.z = -0.05 - idle;
    this.pivot.position.y = state === "sit" ? -0.38 * s : Math.abs(Math.sin(this.phase)) * (state === "run" ? 0.07 : 0.03);
    this.pivot.rotation.x = state === "run" ? 0.18 : 0;
    this.head.rotation.x = -this.pivot.rotation.x;
  }
  dispose() {
    this.texFront?.dispose(); this.texBack?.dispose();
    this.root.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); });
  }
}
