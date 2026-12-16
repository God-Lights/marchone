import type { Quality } from "./storage";

export interface QualityPreset {
  name: Exclude<Quality, "auto">; pixelRatioCap: number; shadows: boolean; shadowSize: number; seatCullDist: number; fogFar: number;
}
export const PRESETS: Record<Exclude<Quality, "auto">, QualityPreset> = {
  low: { name: "low", pixelRatioCap: 1, shadows: false, shadowSize: 512, seatCullDist: 150, fogFar: 700 },
  medium: { name: "medium", pixelRatioCap: 1.25, shadows: true, shadowSize: 1024, seatCullDist: 230, fogFar: 900 },
  high: { name: "high", pixelRatioCap: 1.75, shadows: true, shadowSize: 2048, seatCullDist: 9999, fogFar: 1200 },
  ultra: { name: "ultra", pixelRatioCap: 2, shadows: true, shadowSize: 4096, seatCullDist: 9999, fogFar: 1600 },
};

/**
 * Dynamic resolution: keeps frame time near the target by scaling the render resolution
 * between 0.5x and 1x of the preset's pixel-ratio cap. Used in "auto" and as a safety net.
 */
export class DynamicResolution {
  scale = 1;
  private ema = 16.7;
  private cool = 0;
  constructor(public targetFps: number) {}
  update(dtMs: number): boolean {
    this.ema += (dtMs - this.ema) * 0.05;
    this.cool -= dtMs;
    if (this.cool > 0) return false;
    const target = 1000 / this.targetFps;
    let changed = false;
    if (this.ema > target * 1.15 && this.scale > 0.5) { this.scale = Math.max(0.5, this.scale - 0.1); changed = true; }
    else if (this.ema < target * 0.8 && this.scale < 1) { this.scale = Math.min(1, this.scale + 0.05); changed = true; }
    if (changed) this.cool = 1200;
    return changed;
  }
  get fps() { return 1000 / this.ema; }
}
