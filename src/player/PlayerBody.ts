import { RAPIER, type PhysicsWorld } from "../physics/world";
import { damp } from "../utils/math";

export interface MoveInput { x: number; z: number; run: boolean; jump: boolean }
export const PLAYER = { radius: 0.3, halfCyl: 0.55, eye: 1.62, walk: 3.4, run: 6.8, jump: 5.6, gravity: 18 } as const;
const CENTER_Y = PLAYER.halfCyl + PLAYER.radius; // feet -> capsule centre

/** Capsule + Rapier Kinematic Character Controller. Position refers to the feet. */
export class PlayerBody {
  readonly body: RAPIER.RigidBody;
  readonly collider: RAPIER.Collider;
  private kcc: RAPIER.KinematicCharacterController;
  x = 0; y = 0; z = 0;
  vx = 0; vy = 0; vz = 0;
  grounded = false;
  enabled = true;
  private lastSafe = { x: 0, y: 0, z: 0 };
  private safeTimer = 0;
  /** Smoothed camera base height: avoids stair jitter. */
  smoothY = 0;
  recoveries = 0;

  constructor(private phys: PhysicsWorld, x: number, y: number, z: number) {
    const w = phys.world;
    this.body = w.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y + CENTER_Y, z));
    this.collider = w.createCollider(RAPIER.ColliderDesc.capsule(PLAYER.halfCyl, PLAYER.radius), this.body);
    this.kcc = w.createCharacterController(0.02);
    this.kcc.setUp({ x: 0, y: 1, z: 0 });
    this.kcc.setSlideEnabled(true);
    this.kcc.enableAutostep(0.56, 0.2, false);
    this.kcc.enableSnapToGround(0.65);
    this.kcc.setMaxSlopeClimbAngle((50 * Math.PI) / 180);
    this.kcc.setMinSlopeSlideAngle((60 * Math.PI) / 180);
    this.kcc.setApplyImpulsesToDynamicBodies(false);
    this.teleport(x, y, z);
  }

  teleport(x: number, y: number, z: number) {
    this.x = x; this.y = y; this.z = z;
    this.vx = this.vy = this.vz = 0;
    this.body.setTranslation({ x, y: y + CENTER_Y, z }, true);
    this.body.setNextKinematicTranslation({ x, y: y + CENTER_Y, z });
    this.lastSafe = { x, y, z };
    this.smoothY = y;
    this.phys.world.step();
  }

  /** One fixed physics step. `yaw` rotates the local (x right, z forward) input into world space. */
  step(dt: number, input: MoveInput, yaw: number) {
    if (!this.enabled) return;
    const speed = input.run ? PLAYER.run : PLAYER.walk;
    const len = Math.hypot(input.x, input.z);
    const ix = len > 1 ? input.x / len : input.x, iz = len > 1 ? input.z / len : input.z;
    // camera yaw 0 looks toward +Z; right is -X
    const sin = Math.sin(yaw), cos = Math.cos(yaw);
    const tx = (iz * sin - ix * cos) * speed;
    const tz = (iz * cos + ix * sin) * speed;
    const accel = this.grounded ? 14 : 3.5;
    this.vx = damp(this.vx, tx, accel, dt);
    this.vz = damp(this.vz, tz, accel, dt);
    if (this.grounded && this.vy <= 0) this.vy = -1;
    if (input.jump && this.grounded) { this.vy = PLAYER.jump; this.grounded = false; }
    this.vy -= PLAYER.gravity * dt;
    if (this.vy < -40) this.vy = -40;

    this.kcc.computeColliderMovement(this.collider, { x: this.vx * dt, y: this.vy * dt, z: this.vz * dt });
    const m = this.kcc.computedMovement();
    this.grounded = this.kcc.computedGrounded();
    if (this.grounded && this.vy < 0) this.vy = 0;
    if (this.vy > 0 && m.y < this.vy * dt * 0.5) this.vy = 0; // bumped a ceiling
    const t = this.body.translation();
    const nx = t.x + m.x, ny = t.y + m.y, nz = t.z + m.z;
    this.body.setNextKinematicTranslation({ x: nx, y: ny, z: nz });
    this.phys.world.step();
    this.x = nx; this.y = ny - CENTER_Y; this.z = nz;

    // fall / NaN recovery
    if (!Number.isFinite(this.x + this.y + this.z) || this.y < -6 || Math.abs(this.x) > 700 || Math.abs(this.z) > 700) {
      this.recoveries++;
      this.teleport(this.lastSafe.x, this.lastSafe.y + 0.3, this.lastSafe.z);
      return;
    }
    this.safeTimer += dt;
    if (this.grounded && this.safeTimer > 0.4) {
      this.safeTimer = 0;
      this.lastSafe = { x: this.x, y: this.y, z: this.z };
    }
  }

  get speedXZ() { return Math.hypot(this.vx, this.vz); }
  dispose() {
    this.phys.world.removeCollider(this.collider, false);
    this.phys.world.removeRigidBody(this.body);
    this.phys.world.removeCharacterController(this.kcc);
  }
}
