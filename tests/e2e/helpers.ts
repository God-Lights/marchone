import { expect, type Page } from "@playwright/test";

export interface GState {
  mode: string; paused: boolean; photo: boolean; view: string; seated: number; grounded: boolean;
  pos: { x: number; y: number; z: number }; recoveries: number; frames: number; seatCount: number;
}
declare global { interface Window { __gocheok: { state: GState; teleport(x: number, y: number, z: number): void; setYaw(y: number, p?: number): void; game: any; stats(): any } } }

/** Fails the test on page errors and console errors (401 from /api/me while signed out is expected). */
export function watchErrors(page: Page): string[] {
  const errs: string[] = [];
  page.on("pageerror", (e) => errs.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const t = m.text();
    if (/401|Unauthorized/.test(t)) return;
    errs.push(`console.error: ${t}`);
  });
  return errs;
}
export const state = (page: Page) => page.evaluate(() => window.__gocheok.state);

export async function enterMode(page: Page, mode: "freeRoam" | "groundTour" | "gameDay") {
  await page.goto("/");
  await page.getByTestId("menu-enter").click();
  await page.getByTestId(`mode-${mode}`).click();
  await page.waitForFunction(() => (window.__gocheok?.state.frames ?? 0) > 5, null, { timeout: 150_000 });
}
export async function tp(page: Page, x: number, y: number, z: number, yaw: number) {
  await page.evaluate(([x, y, z, yaw]) => { window.__gocheok.teleport(x, y, z); window.__gocheok.setYaw(yaw, 0); }, [x, y, z, yaw] as const);
}
export async function waitFor(page: Page, fn: (s: GState) => boolean, ms = 60_000) {
  await expect.poll(async () => { try { return fn(await state(page)); } catch { return false; } }, { timeout: ms, intervals: [300] }).toBe(true);
}
