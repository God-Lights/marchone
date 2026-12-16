import { describe, expect, it } from "vitest";
import { FIELD, GROUND_Y, L1, fenceRadius, rIn, LOWER_PROFILE, UPPER_PROFILE } from "./stadium";
import { buildSeatTable } from "../stadium/seating/layout";
import { DEG } from "../utils/math";

describe("stadium data", () => {
  it("fence distances match public figures", () => {
    expect(fenceRadius(0)).toBeCloseTo(FIELD.center, 5);
    expect(fenceRadius(45 * DEG)).toBeCloseTo(FIELD.foulPole, 5);
    expect(fenceRadius(-45 * DEG)).toBeCloseTo(FIELD.foulPole, 5);
  });
  it("ground level equals the L1 landing", () => expect(L1.y).toBeCloseTo(GROUND_Y, 5));
  it("stand front radius is sane and symmetric", () => {
    for (const d of [0, 45, 90, 135, 180]) {
      expect(rIn(d * DEG)).toBeGreaterThan(40);
      expect(rIn(d * DEG)).toBeLessThan(95);
      expect(rIn(d * DEG)).toBeCloseTo(rIn(-d * DEG), 1);
    }
  });
  it("profiles are monotonic outward", () => {
    for (const p of [LOWER_PROFILE, UPPER_PROFILE.IN, UPPER_PROFILE.MID]) {
      for (let i = 1; i < p.pts.length; i++) expect(p.pts[i]!.o).toBeGreaterThanOrEqual(p.pts[i - 1]!.o);
    }
  });
  it("seat count is in the 16,000+ range", () => {
    const t = buildSeatTable();
    console.log("SEATS", t.count, t.sections.length, t.sections.map((s) => `${s.label}:${s.count}`).join(" "));
    expect(t.count).toBeGreaterThanOrEqual(16000);
    expect(t.count).toBeLessThan(19000);
  });
});
