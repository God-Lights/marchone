import { BASES, CENTER, FIELD, FRONT_OFFSET, GROUND_Y, OUTLINE, WALL_R, outlineSignedDist, toPolar } from "../data/stadium";
import type { SeatTable } from "../stadium/seating/layout";
import { SEAT_HEX } from "./palette";
import { ICON } from "./icons";
import { DEG } from "../utils/math";

export interface HudCallbacks { pause(): void; photo(): void; view(): void; stand(): void; shot(): void; exitPhoto(): void; interact(): void; hideHud(): void; showHud(): void; vert(v: number): void }

const MAP = 168, EXTENT = 135;
const mx = (x: number) => MAP / 2 - ((x - CENTER.x) / EXTENT) * (MAP / 2);
const my = (z: number) => MAP / 2 - ((z - CENTER.z) / EXTENT) * (MAP / 2);

export function floorOf(x: number, y: number, z: number): string {
  const { r } = toPolar(x, z);
  if (r > WALL_R + 0.5) return "외부";
  if (y < 1.6 && outlineSignedDist(x, z) < FRONT_OFFSET - 0.4) return "그라운드";
  if (y < GROUND_Y - 0.3) return "1층(하단)";
  if (y < 9.2) return y < GROUND_Y + 0.7 ? "1층 콩코스" : "2층";
  if (y < 13.2) return "3층";
  return "4층";
}
export function describeLocation(x: number, y: number, z: number): { place: string; floor: string } {
  const floor = floorOf(x, y, z);
  const { phi, r } = toPolar(x, z);
  const deg = phi / DEG, a = Math.abs(deg);
  if (floor === "외부") return { place: Math.abs(deg) > 150 ? "정문 광장" : "경기장 외부 광장", floor };
  if (floor === "그라운드") {
    const dh = Math.hypot(x, z);
    return { place: dh < 29 ? "그라운드 · 내야" : x === 0 && false ? "" : "그라운드 · 외야", floor };
  }
  const side = a > 150 ? "홈 플레이트 후면" : a > 100 ? (deg > 0 ? "3루 내야" : "1루 내야") : a > 62 ? (deg > 0 ? "3루 파울폴 쪽" : "1루 파울폴 쪽") : (deg > 0 ? "좌측 외야" : deg < 0 ? "우측 외야" : "중앙 외야");
  void r;
  return { place: `${floor.replace("(하단)", "")} · ${side}`, floor };
}

export class Hud {
  readonly el: HTMLDivElement;
  private loc: HTMLDivElement; private floorEl: HTMLDivElement; private prompt: HTMLButtonElement; private fps: HTMLDivElement;
  private mapWrap: HTMLDivElement; private mapBg: HTMLCanvasElement; private map: HTMLCanvasElement;
  private seatBox: HTMLDivElement; private toastEl: HTMLDivElement; private photoBar: HTMLDivElement; private top: HTMLDivElement;
  private notice: HTMLDivElement;
  hidden = false;
  private lastMap = 0;

  constructor(host: HTMLElement, private cb: HudCallbacks, seats: SeatTable) {
    this.el = document.createElement("div");
    this.el.className = "hud";
    this.el.setAttribute("data-testid", "hud");
    this.el.innerHTML = `
      <div class="hud-loc"><div class="hud-place" data-k="place"></div><div class="hud-floor" data-k="floor"></div></div>
      <div class="hud-top">
        <div class="hud-map" data-testid="minimap"><canvas width="${MAP}" height="${MAP}"></canvas><span class="hud-n">CF</span></div>
        <div class="hud-btns">
          <button class="icon-btn" data-a="photo" title="포토 모드 (P)" aria-label="포토 모드">${ICON.camera}</button>
          <button class="icon-btn" data-a="view" title="시점 전환 (V)" aria-label="시점 전환">${ICON.person}</button>
          <button class="icon-btn" data-a="pause" title="일시정지 (Esc)" aria-label="일시정지">${ICON.pause}</button>
        </div>
      </div>
      <div class="hud-fps" data-k="fps" hidden></div>
      <button class="hud-prompt" data-a="interact" hidden></button>
      <div class="hud-seat" hidden><div class="seat-title" data-k="seat"></div><div class="seat-sub">실측 시야가 아닌 게임용 근사 모델입니다</div><button class="btn small" data-a="stand">${ICON.stand}<span>일어나기 (E)</span></button></div>
      <div class="hud-toast" hidden></div>
      <div class="hud-photo" hidden>
        <label>FOV <input type="range" min="20" max="100" value="60" data-k="photofov" /></label>
        <button class="btn" data-a="shot">${ICON.download}<span>PNG 저장</span></button>
        <button class="btn ghost" data-a="hideHud" data-testid="photo-hide">${ICON.close}<span>HUD 숨김</span></button>
        <button class="btn ghost" data-hold="1" data-v="1" aria-label="상승">${ICON.stand}<span>상승</span></button>
        <button class="btn ghost" data-hold="1" data-v="-1" aria-label="하강">${ICON.download}<span>하강</span></button>
        <button class="btn ghost" data-a="exitPhoto">${ICON.close}<span>나가기</span></button>
        <span class="photo-hint">WASD/조이스틱 이동 · Q/E 상하 · Shift 빠르게 · 드래그로 시점 · H HUD 숨김</span>
      </div>
      <button class="icon-btn hud-restore" data-a="showHud" data-testid="hud-restore" aria-label="HUD 보이기">${ICON.camera}</button>
      <div class="hud-notice">비공식 팬 프로젝트 · KBO/키움 히어로즈와 무관</div>`;
    host.appendChild(this.el);
    this.top = this.el.querySelector(".hud-top")!;
    this.loc = this.el.querySelector('[data-k="place"]')!; this.floorEl = this.el.querySelector('[data-k="floor"]')!;
    this.prompt = this.el.querySelector(".hud-prompt")!; this.fps = this.el.querySelector('[data-k="fps"]')!;
    this.mapWrap = this.el.querySelector(".hud-map")!; this.map = this.mapWrap.querySelector("canvas")!;
    this.seatBox = this.el.querySelector(".hud-seat")!; this.toastEl = this.el.querySelector(".hud-toast")!;
    this.photoBar = this.el.querySelector(".hud-photo")!; this.notice = this.el.querySelector(".hud-notice")!;
    this.mapBg = this.renderMapBackground(seats);
    this.el.querySelectorAll<HTMLElement>("[data-hold]").forEach((b) => {
      const v = Number(b.dataset.v);
      const down = (e: Event) => { e.preventDefault(); this.cb.vert(v); };
      const up = () => this.cb.vert(0);
      b.addEventListener("pointerdown", down); b.addEventListener("pointerup", up); b.addEventListener("pointercancel", up); b.addEventListener("pointerleave", up);
    });
    this.el.querySelectorAll<HTMLElement>("[data-a]").forEach((b) => {
      b.addEventListener("click", (e) => { e.stopPropagation(); (this.cb as unknown as Record<string, () => void>)[b.dataset.a!]!(); });
    });
  }

  photoFovInput(): HTMLInputElement { return this.el.querySelector('[data-k="photofov"]')!; }

  private renderMapBackground(seats: SeatTable): HTMLCanvasElement {
    const c = document.createElement("canvas"); c.width = c.height = MAP;
    const g = c.getContext("2d")!;
    g.fillStyle = "#1a0a10"; g.fillRect(0, 0, MAP, MAP);
    g.beginPath(); g.arc(mx(CENTER.x), my(CENTER.z), (WALL_R / EXTENT) * (MAP / 2), 0, Math.PI * 2);
    g.fillStyle = "#3b2a30"; g.fill(); g.strokeStyle = "#a07080"; g.lineWidth = 1.5; g.stroke();
    // seats as dots
    for (let i = 0; i < seats.count; i += 2) {
      const sec = seats.sections[seats.section[i]!]!;
      g.fillStyle = SEAT_HEX[sec.kind];
      g.fillRect(mx(seats.x[i]!), my(seats.z[i]!), 1.2, 1.2);
    }
    // field
    g.beginPath();
    OUTLINE.forEach(([x, z], i) => (i ? g.lineTo(mx(x), my(z)) : g.moveTo(mx(x), my(z))));
    g.closePath(); g.fillStyle = "#2f7d3a"; g.fill();
    g.beginPath(); g.arc(mx(0), my(17.5), (28.5 / EXTENT) * (MAP / 2), 0, Math.PI * 2); g.fillStyle = "#a4623b"; g.fill();
    g.fillStyle = "#fff";
    for (const b of [BASES.home, BASES.first, BASES.second, BASES.third]) g.fillRect(mx(b.x) - 1.5, my(b.z) - 1.5, 3, 3);
    void FIELD;
    return c;
  }

  setHidden(h: boolean) { this.hidden = h; this.el.classList.toggle("hidden", h); }
  setLocation(place: string, floor: string) { if (this.loc.textContent !== place) this.loc.textContent = place; if (this.floorEl.textContent !== floor) this.floorEl.textContent = floor; }
  setPrompt(text: string | null) { this.prompt.hidden = !text; if (text && this.prompt.textContent !== text) this.prompt.textContent = text; }
  setFps(text: string | null) { this.fps.hidden = !text; if (text) this.fps.textContent = text; }
  setSeat(text: string | null) { this.seatBox.hidden = !text; if (text) this.el.querySelector('[data-k="seat"]')!.textContent = text; }
  setPhoto(on: boolean) { this.photoBar.hidden = !on; this.top.style.display = on ? "none" : ""; this.loc.parentElement!.style.display = on ? "none" : ""; }
  setMinimapVisible(v: boolean) { this.mapWrap.style.display = v ? "" : "none"; }
  toast(msg: string) {
    this.toastEl.textContent = msg; this.toastEl.hidden = false;
    clearTimeout((this as unknown as { _t?: number })._t);
    (this as unknown as { _t?: number })._t = window.setTimeout(() => { this.toastEl.hidden = true; }, 2400);
  }
  drawMinimap(x: number, z: number, yaw: number, now: number) {
    if (now - this.lastMap < 50) return;
    this.lastMap = now;
    const g = this.map.getContext("2d")!;
    g.drawImage(this.mapBg, 0, 0);
    const px = mx(x), pz = my(z);
    g.save(); g.translate(px, pz);
    // yaw 0 faces +Z = map up; positive yaw turns toward +X = map left
    g.rotate(-yaw);
    g.beginPath(); g.moveTo(0, -7); g.lineTo(5, 5); g.lineTo(0, 2); g.lineTo(-5, 5); g.closePath();
    g.fillStyle = "#ffd24a"; g.strokeStyle = "#000"; g.lineWidth = 1; g.fill(); g.stroke();
    g.restore();
  }
  dispose() { this.el.remove(); }
}
