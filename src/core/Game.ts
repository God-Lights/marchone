import * as THREE from "three";
import { initRapier, PhysicsWorld } from "../physics/world";
import { PlayerBody, PLAYER } from "../player/PlayerBody";
import { Avatar, type AnimState } from "../player/avatar";
import { CameraRig } from "../camera/rig";
import { Input } from "../controls/input";
import { Hud, describeLocation } from "../ui/hud";
import { buildStadium, type StadiumWorld } from "../world/stadiumWorld";
import { SeatIndex } from "../interactions/seatIndex";
import { Ambience } from "../audio/ambience";
import { DynamicResolution, PRESETS, type QualityPreset } from "./quality";
import { Emitter } from "./events";
import { loadProfile, loadSettings, saveProfile, saveSettings, type Profile, type Settings } from "./storage";
import { GROUND_Y, WALL_R, toPolar } from "../data/stadium";
import { clamp, damp, wrapPi } from "../utils/math";
import { DEFAULT_SCORE } from "../stadium/field/scoreboard";

export type ModeId = "freeRoam" | "seatView" | "groundTour" | "gameDay";
export interface GameEvents extends Record<string, unknown> { pause: void; resume: void; progress: { p: number; label: string } }

const STEP = 1 / 60;

export class Game {
  readonly events = new Emitter<GameEvents>();
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly rig = new CameraRig();
  readonly input: Input;
  readonly hud: Hud;
  readonly phys: PhysicsWorld;
  readonly stadium: StadiumWorld;
  readonly seatIndex: SeatIndex;
  readonly player: PlayerBody;
  readonly avatar: Avatar;
  readonly audio = new Ambience();
  settings: Settings;
  profile: Profile;
  mode: ModeId = "freeRoam";
  paused = true;
  photo = false;
  seated = -1;
  private sun = new THREE.DirectionalLight(0xfff0dc, 1.7);
  private hemi = new THREE.HemisphereLight(0xe6edff, 0x8d7a70, 0.7);
  private preset!: QualityPreset;
  private drs = new DynamicResolution(60);
  private raf = 0;
  private last = 0;
  private acc = 0;
  private prev = new THREE.Vector3();
  private heading = 0;
  private jumpWas = false;
  private fpsAcc = { t: 0, n: 0, v: 0 };
  private cullT = 0;
  private resizeObs: ResizeObserver;
  private sections: Array<{ mesh: THREE.InstancedMesh; c: THREE.Vector3; r: number }> = [];
  private scoreT = 0;
  private lookSeat = new THREE.Vector3();
  frames = 0;
  private photoVert = 0;

  private constructor(readonly host: HTMLElement, readonly canvas: HTMLCanvasElement, stadium: StadiumWorld, phys: PhysicsWorld) {
    this.settings = loadSettings();
    this.profile = loadProfile();
    this.stadium = stadium; this.phys = phys;
    const coarse = matchMedia("(pointer:coarse)").matches;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !coarse, powerPreference: "high-performance" });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.drs = new DynamicResolution(coarse ? 30 : 60);
    this.input = new Input(canvas, host);
    this.input.setLockPolicy(() => this.settings.pointerLock && !this.photo && !this.input.usingTouch);
    this.input.onEscape = () => this.onEscape();

    // lights, sky, fog
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.22));
    this.sun.position.set(30, 70, -20);
    this.sun.shadow.camera.left = this.sun.shadow.camera.bottom = -48;
    this.sun.shadow.camera.right = this.sun.shadow.camera.top = 48;
    this.sun.shadow.camera.near = 1; this.sun.shadow.camera.far = 180;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.05;
    const sky = document.createElement("canvas"); sky.width = 4; sky.height = 256;
    const g = sky.getContext("2d")!; const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, "#5f8fc4"); gr.addColorStop(0.6, "#b9d2e6"); gr.addColorStop(1, "#e4ebf0");
    g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
    const skyTex = new THREE.CanvasTexture(sky); skyTex.colorSpace = THREE.SRGBColorSpace;
    this.scene.background = skyTex;
    this.scene.fog = new THREE.Fog(0xd5dfe8, 260, 900);
    this.scene.add(stadium.group);

    // sections for distance culling
    stadium.seatMeshes.perSection.forEach((mesh) => {
      mesh.computeBoundingSphere();
      this.sections.push({ mesh, c: mesh.boundingSphere!.center.clone(), r: mesh.boundingSphere!.radius });
    });

    this.seatIndex = new SeatIndex(stadium.seats);
    phys.addCollision(stadium.collision);
    const sp = stadium.spawns.plaza;
    this.player = new PlayerBody(phys, sp.x, sp.y, sp.z);
    this.avatar = new Avatar(this.profile);
    this.scene.add(this.avatar.root);
    this.hud = new Hud(host, {
      pause: () => this.requestPause(), photo: () => this.togglePhoto(), view: () => this.toggleView(), stand: () => this.stand(),
      shot: () => this.screenshot(), exitPhoto: () => this.togglePhoto(), interact: () => this.interact(),
      hideHud: () => this.hud.setHidden(true), showHud: () => this.hud.setHidden(false), vert: (v) => { this.photoVert = v; },
    }, stadium.seats);
    this.hud.photoFovInput().addEventListener("input", (e) => this.rig.setFov(Number((e.target as HTMLInputElement).value)));
    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(host);
    this.applySettings();
    this.resize();
    this.hud.setHidden(true);
    this.exposeTestHooks();
  }

  static async create(host: HTMLElement, onProgress: (p: number, label: string) => void): Promise<Game> {
    onProgress(0.02, "물리 엔진 초기화");
    await initRapier();
    const phys = new PhysicsWorld();
    const stadium = await buildStadium((p, l) => onProgress(0.05 + p * 0.9, l));
    const canvas = document.createElement("canvas");
    canvas.className = "game-canvas";
    canvas.setAttribute("data-testid", "game-canvas");
    host.insertBefore(canvas, host.firstChild);
    onProgress(0.97, "렌더러 준비");
    return new Game(host, canvas, stadium, phys);
  }

  // ------------------------------------------------------------ settings
  applySettings(s: Settings = this.settings) {
    this.settings = s;
    const coarse = matchMedia("(pointer:coarse)").matches;
    const q = s.quality === "auto" ? (coarse ? "low" : "medium") : s.quality;
    this.preset = PRESETS[q];
    const shadows = this.preset.shadows;
    if (this.renderer.shadowMap.enabled !== shadows) {
      this.renderer.shadowMap.enabled = shadows;
      this.scene.traverse((o) => { const m = (o as THREE.Mesh).material; (Array.isArray(m) ? m : m ? [m] : []).forEach((mm) => { mm.needsUpdate = true; }); });
    }
    this.sun.castShadow = shadows;
    if (this.sun.shadow.mapSize.x !== this.preset.shadowSize) {
      this.sun.shadow.mapSize.set(this.preset.shadowSize, this.preset.shadowSize);
      this.sun.shadow.map?.dispose(); this.sun.shadow.map = null;
    }
    (this.scene.fog as THREE.Fog).far = this.preset.fogFar;
    this.drs.scale = s.quality === "auto" ? this.drs.scale : 1;
    this.rig.setFov(s.fov);
    if (!this.photo) this.rig.view = s.cameraMode;
    this.audio.setVolume(s.volume);
    this.hud.setMinimapVisible(s.minimap);
    const touchOn = s.touch === "on" || (s.touch === "auto" && (matchMedia("(pointer:coarse)").matches || "ontouchstart" in window));
    this.input.usingTouch = touchOn;
    this.input.mountTouch(touchOn && !this.paused);
    this.resize();
  }
  updateSettings(patch: Partial<Settings>) { this.applySettings({ ...this.settings, ...patch }); saveSettings(this.settings); }
  updateProfile(p: Profile) { this.profile = p; this.avatar.apply(p); saveProfile(p); }

  resize() {
    const w = this.host.clientWidth || window.innerWidth, h = this.host.clientHeight || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, this.preset.pixelRatioCap) * (this.settings.quality === "auto" ? this.drs.scale : 1);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.canvas.style.width = "100%"; this.canvas.style.height = "100%";
    this.rig.resize(w, h);
  }

  // ------------------------------------------------------------ modes
  start(mode: ModeId, seat?: number) {
    this.stand(true);
    if (this.photo) this.togglePhoto();
    this.mode = mode;
    const sp = this.stadium.spawns;
    if (mode === "groundTour") { this.player.teleport(sp.ground.x, sp.ground.y, sp.ground.z); this.rig.yaw = 0; }
    else if (mode === "seatView") { this.player.teleport(sp.plaza.x, sp.plaza.y, sp.plaza.z); }
    else { this.player.teleport(sp.plaza.x, sp.plaza.y, sp.plaza.z); this.rig.yaw = 0; }
    this.rig.pitch = 0;
    this.prev.set(this.player.x, this.player.y, this.player.z);
    this.stadium.scoreboard.set(mode === "gameDay" ? { ...DEFAULT_SCORE, note: "GAME DAY PROTOTYPE · UNOFFICIAL" } : DEFAULT_SCORE);
    this.audio.level = mode === "gameDay" ? 0.6 : 0.25;
    if (mode === "seatView" && seat !== undefined && seat >= 0) this.sit(seat);
    this.resume();
    this.hud.toast(mode === "freeRoam" ? "자유 탐험 — 정문으로 입장하세요" : mode === "groundTour" ? "가상 그라운드 투어" : mode === "seatView" ? "좌석 체험" : "Game Day (후속 개발 프로토타입)");
  }
  requestPause() { this.pause(); this.events.emit("pause", undefined); }
  pause() {
    this.paused = true; cancelAnimationFrame(this.raf); this.raf = 0;
    this.input.releaseLock(); this.input.enabled = false; this.audio.suspend();
    this.input.touch?.setVisible(false);
    this.hud.setHidden(true);
  }
  resume() {
    if (!this.paused && this.raf) return;
    this.paused = false; this.input.enabled = true; this.input.clearEdges();
    this.audio.start(); this.audio.resume();
    this.input.touch?.setVisible(this.input.usingTouch);
    this.hud.setHidden(this.photo ? false : false);
    this.last = performance.now(); this.acc = 0;
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(this.frame);
    this.events.emit("resume", undefined);
  }
  private onEscape() {
    if (this.paused) return;
    if (this.photo) { this.togglePhoto(); return; }
    this.requestPause();
  }

  // ------------------------------------------------------------ seats
  sit(seat: number) {
    const t = this.stadium.seats;
    this.seated = seat;
    this.player.enabled = false;
    this.player.teleport(t.x[seat]!, t.y[seat]!, t.z[seat]!);
    this.rig.seatYaw = t.yaw[seat]!;
    this.rig.yaw = t.yaw[seat]!; this.rig.pitch = -0.08;
    const sec = t.sections[t.section[seat]!]!;
    this.hud.setSeat(`${sec.name} ${sec.label}구역 · ${t.row[seat]}열 ${t.num[seat]}번`);
    this.hud.toast("착석했습니다");
  }
  stand(silent = false) {
    if (this.seated < 0) return;
    const t = this.stadium.seats, s = this.seated;
    this.seated = -1; this.rig.seatYaw = null;
    this.player.enabled = true;
    const f = { x: Math.sin(t.yaw[s]!), z: Math.cos(t.yaw[s]!) };
    this.player.teleport(t.x[s]! + f.x * 0.45, t.y[s]! + 0.05, t.z[s]! + f.z * 0.45);
    this.hud.setSeat(null);
    if (!silent) this.hud.toast("일어났습니다");
  }
  interact() {
    if (this.seated >= 0) return this.stand();
    const s = this.seatIndex.nearest(this.player.x, this.player.y, this.player.z);
    if (s >= 0) this.sit(s);
  }

  // ------------------------------------------------------------ view / photo
  toggleView() {
    this.rig.view = this.rig.view === "first" ? "third" : "first";
    this.hud.toast(this.rig.view === "first" ? "1인칭 시점" : "3인칭 시점");
  }
  togglePhoto() {
    this.photo = !this.photo;
    if (this.photo) {
      this.rig.photoPos.copy(this.rig.camera.position);
      this.hud.setPhoto(true); this.hud.setHidden(false);
      this.hud.photoFovInput().value = String(Math.round(this.rig.camera.fov));
      this.input.releaseLock();
      this.avatar.setVisible(true);
    } else {
      this.hud.setPhoto(false);
      this.rig.setFov(this.settings.fov);
    }
    this.photoVert = 0;
    this.input.touch?.setVisible(this.input.usingTouch); // joystick + look stay active in photo mode
  }
  screenshot() {
    this.renderer.render(this.scene, this.rig.camera);
    const hud = this.hud.hidden;
    this.canvas.toBlob((b) => {
      if (!b) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(b); a.download = `gocheok-photo-${Date.now()}.png`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      this.hud.toast("PNG를 저장했습니다");
      void hud;
    }, "image/png");
  }

  // ------------------------------------------------------------ loop
  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const dtRaw = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.step(dtRaw, now);
    this.renderer.render(this.scene, this.rig.camera);
    this.frames++;
  };

  private step(dt: number, now: number) {
    const inp = this.input;
    inp.update();
    const look = inp.takeLook();
    if (inp.consume("ToggleView")) this.toggleView();
    if (inp.consume("Photo")) this.togglePhoto();
    if (inp.consume("Pause")) { this.requestPause(); return; }
    if (inp.consume("HideHud") && this.photo) this.hud.setHidden(!this.hud.hidden);
    const interact = inp.consume("Interact");
    const jump = inp.consume("Jump") || (inp.held("Space") && this.player.grounded);
    this.rig.applyLook(look.x, look.y, this.settings.sensitivity, this.settings.invertY);

    if (this.photo) {
      const mv = { x: inp.moveX, z: inp.moveZ, y: (inp.held("KeyE") ? 1 : 0) - (inp.held("KeyQ") ? 1 : 0) + this.photoVert };
      this.rig.updatePhoto(dt, mv, inp.run);
      this.avatar.update(dt, "idle", 0);
      this.finishFrame(dt, now);
      return;
    }

    if (this.seated >= 0) {
      if (interact || jump || Math.hypot(inp.moveX, inp.moveZ) > 0.6) this.stand();
    } else if (interact) {
      this.interact();
    }

    this.acc += dt;
    let steps = 0;
    this.prev.set(this.player.x, this.player.y, this.player.z);
    while (this.acc >= STEP && steps < 8) {
      if (this.seated < 0) this.player.step(STEP, { x: inp.moveX, z: inp.moveZ, run: inp.run, jump: jump && steps === 0 }, this.rig.yaw);
      this.acc -= STEP; steps++;
    }
    if (steps === 8) this.acc = 0;
    const alpha = this.acc / STEP;
    const px = this.prev.x + (this.player.x - this.prev.x) * alpha, pz = this.prev.z + (this.player.z - this.prev.z) * alpha;
    const py = this.prev.y + (this.player.y - this.prev.y) * alpha;
    // vertical smoothing: steps do not shake the camera
    this.player.smoothY = this.seated >= 0 ? py : damp(this.player.smoothY, py, this.player.grounded ? 14 : 40, dt);
    if (Math.abs(this.player.smoothY - py) > 1.2) this.player.smoothY = py;

    const seatedNow = this.seated >= 0;
    const eye = new THREE.Vector3(px, this.player.smoothY + (seatedNow ? 1.18 : PLAYER.eye) * this.profile.height, pz);
    if (seatedNow) { const t = this.stadium.seats; eye.set(t.x[this.seated]!, t.y[this.seated]! + 1.2, t.z[this.seated]!); }
    this.rig.updateBody(dt, eye, this.phys, this.player.collider);

    // avatar
    const sp = this.player.speedXZ;
    if (seatedNow) this.heading = this.stadium.seats.yaw[this.seated]!;
    else if (sp > 0.4) this.heading += wrapPi(Math.atan2(this.player.vx, this.player.vz) - this.heading) * Math.min(1, dt * 12);
    const st: AnimState = seatedNow ? "sit" : !this.player.grounded ? "jump" : sp > 5 ? "run" : sp > 0.5 ? "walk" : "idle";
    this.avatar.setVisible(this.rig.view === "third" || this.photo);
    this.avatar.place(px, seatedNow ? this.stadium.seats.y[this.seated]! + 0.05 : this.player.smoothY - 0.0, pz, this.heading);
    this.avatar.update(dt, st, sp);
    this.jumpWas = jump;

    this.finishFrame(dt, now);
    this.updateHudAndWorld(dt, now, px, py, pz);
  }

  private finishFrame(dt: number, now: number) {
    // sun follows the camera for shadows
    const c = this.rig.camera.position;
    this.sun.target.position.set(c.x, c.y - 2, c.z);
    this.sun.position.set(c.x + 24, c.y + 60, c.z - 18);
    // performance tracking
    this.fpsAcc.t += dt; this.fpsAcc.n++;
    if (this.fpsAcc.t >= 0.5) { this.fpsAcc.v = this.fpsAcc.n / this.fpsAcc.t; this.fpsAcc.t = 0; this.fpsAcc.n = 0; if (this.settings.showFps) this.hud.setFps(`${Math.round(this.fpsAcc.v)} FPS · ${this.drs.scale.toFixed(2)}x`); else this.hud.setFps(null); }
    if (this.settings.quality === "auto" && this.drs.update(dt * 1000)) this.resize();
    this.cullT -= dt;
    if (this.cullT <= 0) {
      this.cullT = 0.4;
      const cd = this.preset.seatCullDist;
      for (const s of this.sections) s.mesh.visible = c.distanceTo(s.c) - s.r < cd;
    }
    void now;
  }

  private updateHudAndWorld(dt: number, now: number, x: number, y: number, z: number) {
    const loc = describeLocation(x, y, z);
    this.hud.setLocation(loc.place, loc.floor);
    this.hud.drawMinimap(x, z, this.rig.yaw, now);
    const { r } = toPolar(x, z);
    this.audio.setLevel((this.mode === "gameDay" ? 0.65 : 0.28) * (r > WALL_R + 8 ? 0.25 : 1));
    if (this.seated < 0) {
      const s = this.seatIndex.nearest(x, y, z);
      if (s >= 0) {
        const t = this.stadium.seats, sec = t.sections[t.section[s]!]!;
        this.hud.setPrompt(this.input.usingTouch ? `착석 · ${sec.label}구역 ${t.row[s]}열 ${t.num[s]}번` : `[E] 착석 · ${sec.label}구역 ${t.row[s]}열 ${t.num[s]}번`);
      } else this.hud.setPrompt(null);
    } else this.hud.setPrompt(null);
    if (this.mode === "gameDay") {
      this.scoreT += dt;
      if (this.scoreT > 6) {
        this.scoreT = 0;
        const s = { ...DEFAULT_SCORE, note: "GAME DAY PROTOTYPE · UNOFFICIAL" };
        const k = Math.floor(now / 6000);
        s.away = (k * 3) % 5; s.home = (k * 2) % 7; s.inning = 1 + (k % 9); s.top = k % 2 === 0; s.balls = k % 4; s.strikes = k % 3; s.outs = k % 3;
        this.stadium.scoreboard.set(s);
      }
    }
    void GROUND_Y; void clamp; void this.lookSeat; void this.jumpWas;
  }

  // ------------------------------------------------------------ test hooks / dispose
  private exposeTestHooks() {
    const g = this;
    (window as unknown as { __gocheok: unknown }).__gocheok = {
      get state() {
        return {
          mode: g.mode, paused: g.paused, photo: g.photo, view: g.rig.view, seated: g.seated, grounded: g.player.grounded,
          pos: { x: g.player.x, y: g.player.y, z: g.player.z }, yaw: g.rig.yaw, recoveries: g.player.recoveries,
          quality: g.preset.name, frames: g.frames, fps: g.fpsAcc.v, seatCount: g.stadium.seats.count,
          floor: describeLocation(g.player.x, g.player.y, g.player.z),
        };
      },
      teleport: (x: number, y: number, z: number) => g.player.teleport(x, y, z),
      setYaw: (yaw: number, pitch = 0) => { g.rig.yaw = yaw; g.rig.pitch = pitch; },
      camera: (x: number, y: number, z: number, yaw: number, pitch: number) => { g.rig.photoPos.set(x, y, z); g.rig.camera.position.set(x, y, z); g.rig.yaw = yaw; g.rig.pitch = pitch; g.photo = true; },
      sit: (i: number) => g.sit(i), stand: () => g.stand(), interact: () => g.interact(),
      nearestSeat: () => g.seatIndex.nearest(g.player.x, g.player.y, g.player.z),
      findSeat: (sec: number, row: number, num: number) => g.seatIndex.find(sec, row, num),
      stats: () => ({ calls: g.renderer.info.render.calls, triangles: g.renderer.info.render.triangles, geometries: g.renderer.info.memory.geometries, textures: g.renderer.info.memory.textures, colliders: g.stadium.stats.colliders, heapMB: ((performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0) / 1048576, dpr: g.renderer.getPixelRatio() }),
      game: g,
    };
  }
  dispose() {
    cancelAnimationFrame(this.raf);
    this.resizeObs.disconnect(); this.input.dispose(); this.hud.dispose(); this.audio.dispose(); this.renderer.dispose(); this.canvas.remove();
  }
}
