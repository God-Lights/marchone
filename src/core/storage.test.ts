import { describe, expect, it } from "vitest";
import { DEFAULT_PROFILE, sanitizeProfile, sanitizeSettings } from "./storage";

describe("storage sanitising", () => {
  it("clamps the jersey number to 0..99", () => {
    expect(sanitizeProfile({ number: 150 }).number).toBe(99);
    expect(sanitizeProfile({ number: -5 }).number).toBe(0);
    expect(sanitizeProfile({ number: 12.4 }).number).toBe(12);
    expect(sanitizeProfile({ number: "x" }).number).toBe(DEFAULT_PROFILE.number);
  });
  it("trims and limits the name and strips markup characters", () => {
    expect(sanitizeProfile({ name: "  <b>ABCDEFGHIJKLMNOP  " }).name).toBe("bABCDEFGHIJK");
    expect(sanitizeProfile({ name: "   " }).name).toBe(DEFAULT_PROFILE.name);
  });
  it("falls back on garbage", () => {
    expect(sanitizeSettings(null).quality).toBe("auto");
    expect(sanitizeSettings({ quality: "nope", fov: 999 }).fov).toBe(100);
  });
});
