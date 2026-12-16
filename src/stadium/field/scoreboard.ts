import * as THREE from "three";
import { CollisionSet, textTexture } from "../../world/geo";
import { CENTER, WALL_R } from "../../data/stadium";

export interface ScoreState { home: number; away: number; inning: number; top: boolean; balls: number; strikes: number; outs: number; note: string }
export const DEFAULT_SCORE: ScoreState = { home: 0, away: 0, inning: 1, top: true, balls: 0, strikes: 0, outs: 0, note: "UNOFFICIAL FAN PROJECT" };

function draw(g: CanvasRenderingContext2D, w: number, h: number, s: ScoreState) {
  g.fillStyle = "#07070b"; g.fillRect(0, 0, w, h);
  const grad = g.createLinearGradient(0, 0, 0, h); grad.addColorStop(0, "#3b0818"); grad.addColorStop(1, "#12030a");
  g.fillStyle = grad; g.fillRect(12, 12, w - 24, h - 24);
  g.textBaseline = "middle"; g.textAlign = "center";
  g.fillStyle = "#ffd9e2"; g.font = "bold 72px sans-serif";
  g.fillText("GOCHEOK SKY DOME", w / 2, 78);
  // teams
  g.font = "bold 120px sans-serif";
  g.fillStyle = "#fff"; g.fillText("AWAY", w * 0.17, 250); g.fillText("HOME", w * 0.17, 400);
  g.fillStyle = "#ff3d6e"; g.font = "bold 190px monospace";
  g.fillText(String(s.away).padStart(2, " "), w * 0.42, 250); g.fillText(String(s.home).padStart(2, " "), w * 0.42, 400);
  // inning
  g.fillStyle = "#ffd24a"; g.font = "bold 150px sans-serif";
  g.fillText(`${s.top ? "▲" : "▼"}${s.inning}`, w * 0.66, 260);
  g.font = "bold 46px sans-serif"; g.fillStyle = "#fff"; g.fillText("INNING", w * 0.66, 380);
  // BSO
  const lamp = (x: number, y: number, on: boolean, col: string) => { g.beginPath(); g.arc(x, y, 26, 0, Math.PI * 2); g.fillStyle = on ? col : "#2a2a30"; g.fill(); };
  const rows: [string, number, number, string][] = [["B", s.balls, 3, "#46d36b"], ["S", s.strikes, 2, "#ffd24a"], ["O", s.outs, 2, "#ff3d3d"]];
  rows.forEach(([lab, n, max, col], r) => {
    g.fillStyle = "#fff"; g.font = "bold 62px sans-serif"; g.fillText(lab, w * 0.82, 210 + r * 92);
    for (let i = 0; i < max; i++) lamp(w * 0.87 + i * 70, 210 + r * 92, i < n, col);
  });
  g.fillStyle = "#c9a0ab"; g.font = "bold 40px sans-serif"; g.fillText(s.note, w / 2, h - 36);
}

export interface Scoreboard { group: THREE.Group; collision: CollisionSet; texture: THREE.CanvasTexture; set(s: ScoreState): void }

export function buildScoreboard(): Scoreboard {
  const group = new THREE.Group();
  group.name = "scoreboard";
  let state = { ...DEFAULT_SCORE };
  const texture = textTexture(2048, 512, (g, w, h) => draw(g, w, h, state));
  const W = 46, H = 12, cy = 21;
  const R = WALL_R - 2.2; // against the centre-field wall
  const cx = CENTER.x, cz = CENTER.z + R;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
  screen.position.set(cx, cy, cz - 0.55);
  screen.rotation.y = Math.PI; // faces -Z toward the field
  group.add(screen);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(W + 1.6, H + 1.6, 1), new THREE.MeshStandardMaterial({ color: 0x1b1b22, metalness: 0.6, roughness: 0.5 }));
  frame.position.set(cx, cy, cz);
  group.add(frame);
  const legMat = new THREE.MeshStandardMaterial({ color: 0x555a66, metalness: 0.7, roughness: 0.5 });
  for (const sx of [-W / 2 + 2, W / 2 - 2]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(1, cy - H / 2, 1), legMat);
    leg.position.set(cx + sx, (cy - H / 2) / 2 + 5, cz);
    group.add(leg);
  }
  const collision = new CollisionSet();
  collision.boxes.push({ x: cx, y: cy, z: cz, hx: W / 2 + 0.8, hy: H / 2 + 0.8, hz: 0.5, yaw: 0 });
  return {
    group, collision, texture,
    set(s) { state = s; const c = texture.image as HTMLCanvasElement; draw(c.getContext("2d")!, c.width, c.height, state); texture.needsUpdate = true; },
  };
}
