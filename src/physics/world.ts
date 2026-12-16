import RAPIER from "@dimforge/rapier3d-compat";
import type { CollisionSet } from "../world/geo";

let initPromise: Promise<void> | null = null;
export function initRapier(): Promise<void> {
  return (initPromise ??= RAPIER.init());
}

/** Thin wrapper around the Rapier world. Only simplified collision data enters it. */
export class PhysicsWorld {
  readonly world: RAPIER.World;
  colliderCount = 0;
  triangleCount = 0;
  constructor() {
    this.world = new RAPIER.World({ x: 0, y: 0, z: 0 }); // gravity is applied by the character controller
    this.world.timestep = 1 / 60;
  }
  addCollision(set: CollisionSet) {
    for (const t of set.tri) {
      const desc = RAPIER.ColliderDesc.trimesh(t.vertices, t.indices);
      this.world.createCollider(desc);
      this.colliderCount++;
      this.triangleCount += t.indices.length / 3;
    }
    for (const b of set.boxes) {
      const h = b.yaw / 2;
      const desc = RAPIER.ColliderDesc.cuboid(b.hx, b.hy, b.hz)
        .setTranslation(b.x, b.y, b.z)
        .setRotation({ x: 0, y: Math.sin(h), z: 0, w: Math.cos(h) });
      this.world.createCollider(desc);
      this.colliderCount++;
    }
    this.world.step(); // build broad phase so queries work immediately
  }
  /** Distance to the first hit along dir (unit), or null. */
  raycast(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number, exclude?: RAPIER.Collider): number | null {
    const hit = this.world.castRay(new RAPIER.Ray({ x: ox, y: oy, z: oz }, { x: dx, y: dy, z: dz }), max, true, undefined, undefined, exclude);
    return hit ? hit.timeOfImpact : null;
  }
}
export { RAPIER };
