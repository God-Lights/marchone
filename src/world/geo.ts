import * as THREE from "three";

export type Vec3 = [number, number, number];
export type RGB = [number, number, number];

/** Collision payload kept separate from render meshes (simplified, no seats/decor). */
export interface TriMeshData { vertices: Float32Array; indices: Uint32Array }
export interface BoxData { x: number; y: number; z: number; hx: number; hy: number; hz: number; yaw: number }
export class CollisionSet {
  tri: TriMeshData[] = [];
  boxes: BoxData[] = [];
  merge(o: CollisionSet) { this.tri.push(...o.tri); this.boxes.push(...o.boxes); }
}

const EPS = 1e-9;
/** Accumulates flat-shaded triangles with per-vertex colours. */
export class MeshBuilder {
  pos: number[] = [];
  col: number[] = [];
  uv: number[] = [];
  tri(a: Vec3, b: Vec3, c: Vec3, color: RGB, uvs?: [number, number][]) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    if (cx * cx + cy * cy + cz * cz < EPS) return;
    this.pos.push(...a, ...b, ...c);
    this.col.push(...color, ...color, ...color);
    if (uvs) this.uv.push(uvs[0]![0], uvs[0]![1], uvs[1]![0], uvs[1]![1], uvs[2]![0], uvs[2]![1]);
    else this.uv.push(0, 0, 0, 0, 0, 0);
  }
  /** Quad A,B,C,D; triangles ABC + ACD. uv pairs optional. */
  quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, color: RGB, uvs?: [number, number][]) {
    this.tri(a, b, c, color, uvs && [uvs[0]!, uvs[1]!, uvs[2]!]);
    this.tri(a, c, d, color, uvs && [uvs[0]!, uvs[2]!, uvs[3]!]);
  }
  /** Axis-aligned-in-local box rotated about Y; all 6 faces. */
  box(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, yaw: number, color: RGB) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const P = (lx: number, ly: number, lz: number): Vec3 => [cx + lx * c + lz * s, cy + ly, cz - lx * s + lz * c];
    const x = sx / 2, y = sy / 2, z = sz / 2;
    const v = [P(-x, -y, -z), P(x, -y, -z), P(x, y, -z), P(-x, y, -z), P(-x, -y, z), P(x, -y, z), P(x, y, z), P(-x, y, z)] as Vec3[];
    this.quad(v[4]!, v[5]!, v[6]!, v[7]!, color); // +z
    this.quad(v[1]!, v[0]!, v[3]!, v[2]!, color); // -z
    this.quad(v[5]!, v[1]!, v[2]!, v[6]!, color); // +x
    this.quad(v[0]!, v[4]!, v[7]!, v[3]!, color); // -x
    this.quad(v[7]!, v[6]!, v[2]!, v[3]!, color); // +y
    this.quad(v[0]!, v[1]!, v[5]!, v[4]!, color); // -y
  }
  get triangleCount() { return this.pos.length / 9; }
  geometry(withUv = false): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    if (withUv) g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
  collision(): TriMeshData {
    const n = this.pos.length / 3;
    const idx = new Uint32Array(n);
    for (let i = 0; i < n; i++) idx[i] = i;
    return { vertices: Float32Array.from(this.pos), indices: idx };
  }
}

export function disposeTree(o: THREE.Object3D) {
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    m.geometry?.dispose?.();
  });
}

/** Canvas text texture helper (CanvasTexture, sRGB). */
export function textTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d")!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
