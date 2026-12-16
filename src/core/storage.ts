import { clamp } from "../utils/math";

export type Quality = "auto" | "low" | "medium" | "high" | "ultra";
export interface Settings {
  quality: Quality; fov: number; sensitivity: number; invertY: boolean; showFps: boolean;
  volume: number; minimap: boolean; cameraMode: "first" | "third"; touch: "auto" | "on" | "off"; pointerLock: boolean;
}
export interface Profile {
  name: string; number: number; uniform: "home" | "away"; cap: boolean; capColor: number; skin: number; hair: number; height: number; build: number;
}
export const CAP_COLORS = ["#5e0d27", "#1b1b22", "#f2f2f2", "#1d3a6e", "#2d6a4f"] as const;
export const SKIN_TONES = ["#f3d2b8", "#e2b48f", "#c68c63", "#9a6540", "#6b4430"] as const;
export const HAIR_COLORS = ["#16110e", "#3b2a1c", "#7a5a34", "#b8b8b8", "#7a1f1f"] as const;

export const DEFAULT_SETTINGS: Settings = {
  quality: "auto", fov: 72, sensitivity: 1, invertY: false, showFps: false, volume: 0.5, minimap: true,
  cameraMode: "first", touch: "auto", pointerLock: true,
};
export const DEFAULT_PROFILE: Profile = {
  name: "PLAYER", number: 7, uniform: "home", cap: true, capColor: 0, skin: 1, hair: 0, height: 1, build: 1,
};
const KEYS = { settings: "gocheok.settings.v1", profile: "gocheok.profile.v1" } as const;

const num = (v: unknown, d: number, lo: number, hi: number) => (typeof v === "number" && Number.isFinite(v) ? clamp(v, lo, hi) : d);
const idx = (v: unknown, d: number, n: number) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v < n ? v : d);

export function sanitizeSettings(raw: unknown): Settings {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const D = DEFAULT_SETTINGS;
  return {
    quality: (["auto", "low", "medium", "high", "ultra"] as const).includes(o.quality as Quality) ? (o.quality as Quality) : D.quality,
    fov: num(o.fov, D.fov, 50, 100), sensitivity: num(o.sensitivity, D.sensitivity, 0.2, 3),
    invertY: o.invertY === true, showFps: o.showFps === true, volume: num(o.volume, D.volume, 0, 1),
    minimap: o.minimap !== false, cameraMode: o.cameraMode === "third" ? "third" : "first",
    touch: o.touch === "on" || o.touch === "off" ? o.touch : "auto", pointerLock: o.pointerLock !== false,
  };
}
export function sanitizeProfile(raw: unknown): Profile {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const D = DEFAULT_PROFILE;
  const name = typeof o.name === "string" ? o.name.replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 12) : D.name;
  return {
    name: name || D.name,
    number: Math.round(num(o.number, D.number, 0, 99)),
    uniform: o.uniform === "away" ? "away" : "home",
    cap: o.cap !== false,
    capColor: idx(o.capColor, D.capColor, CAP_COLORS.length), skin: idx(o.skin, D.skin, SKIN_TONES.length), hair: idx(o.hair, D.hair, HAIR_COLORS.length),
    height: num(o.height, D.height, 0.9, 1.1), build: num(o.build, D.build, 0.9, 1.15),
  };
}

function read<T>(key: string, sanitize: (r: unknown) => T): T {
  try {
    const s = localStorage.getItem(key);
    return sanitize(s ? JSON.parse(s) : null);
  } catch {
    return sanitize(null);
  }
}
function write(key: string, v: unknown) {
  try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* private mode / quota: keep running */ }
}
export const loadSettings = () => read(KEYS.settings, sanitizeSettings);
export const saveSettings = (s: Settings) => write(KEYS.settings, s);
export const loadProfile = () => read(KEYS.profile, sanitizeProfile);
export const saveProfile = (p: Profile) => write(KEYS.profile, p);
