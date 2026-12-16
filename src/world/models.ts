import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { CollisionSet } from "./geo";

/**
 * GLB replacement hook. Procedural parts can be swapped for authored models without touching
 * the generators: add entries here and put the files under public/assets/models/.
 * The manifest is intentionally empty today, so no model path is referenced.
 */
export interface ModelEntry {
  /** name of the procedural child group/mesh to replace (e.g. "roof", "scoreboard") */
  replaces: string;
  url: string; // e.g. "/assets/models/roof.glb" (must exist)
  position?: [number, number, number];
  scale?: number;
  /** optional simplified collision GLB (triangles are read from its meshes) */
  collisionUrl?: string;
}
export const MODEL_MANIFEST: ModelEntry[] = [];

export async function applyModelOverrides(root: THREE.Object3D, collision: CollisionSet, manifest: ModelEntry[] = MODEL_MANIFEST): Promise<number> {
  if (manifest.length === 0) return 0;
  const loader = new GLTFLoader();
  let applied = 0;
  for (const m of manifest) {
    try {
      const gltf = await loader.loadAsync(m.url);
      const old = root.getObjectByName(m.replaces);
      old?.removeFromParent();
      if (m.position) gltf.scene.position.set(...m.position);
      if (m.scale) gltf.scene.scale.setScalar(m.scale);
      root.add(gltf.scene);
      if (m.collisionUrl) {
        const c = await loader.loadAsync(m.collisionUrl);
        c.scene.updateMatrixWorld(true);
        c.scene.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (!mesh.isMesh) return;
          const g = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
          const pos = g.getAttribute("position");
          const idx = g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: pos.count }, (_, i) => i);
          collision.tri.push({ vertices: Float32Array.from(pos.array), indices: idx });
        });
      }
      applied++;
    } catch (e) { console.warn("model override failed, keeping procedural part:", m.url, e); }
  }
  return applied;
}
