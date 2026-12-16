import * as THREE from "three";
import type { PhysicsWorld, RAPIER } from "../physics/world";
import { clamp, damp, wrapPi } from "../utils/math";

export type ViewMode = "first" | "third";
const LOOK = 0.0024;

/** Owns the camera: first/third person, collision-safe orbit, seat view and free photo camera. */
export class CameraRig {
  readonly camera = new THREE.PerspectiveCamera(72, 1, 0.08, 1400);
  yaw = 0; pitch = 0;
  view: ViewMode = "first";
  private tpDist = 4.2;
  private tmp = new THREE.Euler(0, 0, 0, "YXZ");
  photoPos = new THREE.Vector3();
  /** Seat view limits. */
  seatYaw: number | null = null;

  applyLook(dx: number, dy: number, sens: number, invert: boolean) {
    this.yaw -= dx * LOOK * sens;
    this.pitch = clamp(this.pitch - dy * LOOK * sens * (invert ? -1 : 1), -1.45, 1.45);
    if (this.seatYaw !== null) {
      const d = clamp(wrapPi(this.yaw - this.seatYaw), -1.9, 1.9);
      this.yaw = this.seatYaw + d;
      this.pitch = clamp(this.pitch, -0.7, 0.9);
    }
    this.yaw = wrapPi(this.yaw);
  }
  private orient() {
    this.tmp.set(this.pitch, this.yaw + Math.PI, 0, "YXZ");
    this.camera.quaternion.setFromEuler(this.tmp);
  }
  forward(out = new THREE.Vector3()): THREE.Vector3 {
    return out.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
  }

  /** eye: head position (already smoothed). */
  updateBody(dt: number, eye: THREE.Vector3, phys: PhysicsWorld, exclude: RAPIER.Collider | undefined) {
    this.orient();
    if (this.view === "first") {
      this.camera.position.copy(eye);
      return;
    }
    const f = this.forward();
    const target = eye.clone().add(new THREE.Vector3(0, -0.1, 0));
    let want = 4.2;
    const hit = phys.raycast(target.x, target.y, target.z, -f.x, -f.y, -f.z, want + 0.4, exclude);
    if (hit !== null) want = Math.max(0.5, hit - 0.35);
    this.tpDist = want < this.tpDist ? want : damp(this.tpDist, want, 6, dt);
    this.camera.position.copy(target).addScaledVector(f, -this.tpDist);
    // right shoulder offset
    const right = new THREE.Vector3(-Math.cos(this.yaw), 0, Math.sin(this.yaw));
    this.camera.position.addScaledVector(right, 0.35 * Math.min(1, this.tpDist / 2));
  }

  updatePhoto(dt: number, move: { x: number; y: number; z: number }, fast: boolean) {
    this.orient();
    const sp = (fast ? 18 : 6) * dt;
    const f = this.forward();
    const right = new THREE.Vector3(-Math.cos(this.yaw), 0, Math.sin(this.yaw));
    this.photoPos.addScaledVector(f, move.z * sp).addScaledVector(right, move.x * sp);
    this.photoPos.y += move.y * sp;
    this.camera.position.copy(this.photoPos);
  }
  setFov(fov: number) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
  resize(w: number, h: number) { this.camera.aspect = w / Math.max(1, h); this.camera.updateProjectionMatrix(); }
}
