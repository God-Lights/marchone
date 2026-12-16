import { expect, test } from "@playwright/test";
import { enterMode, state, tp, waitFor, watchErrors } from "./helpers";

test.describe("menu + GL login", () => {
  test("login is a button, nothing redirects automatically", async ({ page }) => {
    await page.goto("/");
    const login = page.getByTestId("gl-login");
    await expect(login).toBeVisible();
    await expect(login).toHaveAttribute("href", "/auth/login");
    await page.waitForTimeout(1500);
    expect(new URL(page.url()).pathname).toBe("/");
    for (const id of ["menu-enter", "menu-seats", "menu-character", "menu-settings", "menu-credits"]) await expect(page.getByTestId(id)).toBeVisible();
    await expect(page.getByText("비공식 팬 프로젝트이며")).toBeVisible();
  });
});

test.describe("gameplay", () => {
  test("free roam: moves, stays grounded, walks through the gate, no console errors", async ({ page }) => {
    const errs = watchErrors(page);
    await enterMode(page, "freeRoam");
    const s0 = await state(page);
    expect(s0.mode).toBe("freeRoam");
    await page.keyboard.down("KeyW");
    await waitFor(page, (s) => Math.hypot(s.pos.x - s0.pos.x, s.pos.z - s0.pos.z) > 5);
    await page.keyboard.up("KeyW");
    expect((await state(page)).grounded).toBe(true);
    // through the main gate: entrance tunnel at the home-plate side, then into the concourse
    await tp(page, 0, 5.55, -90, 0);
    await page.keyboard.down("ShiftLeft"); await page.keyboard.down("KeyW");
    await waitFor(page, (s) => s.pos.z > -60, 90_000);
    await page.keyboard.up("KeyW"); await page.keyboard.up("ShiftLeft");
    const s1 = await state(page);
    expect(s1.pos.y).toBeGreaterThan(5);
    expect(s1.recoveries).toBe(0);
    expect(errs).toEqual([]);
  });

  test("stairs: descends to the field edge and climbs to the 4th floor; walls stop the player", async ({ page }) => {
    await enterMode(page, "freeRoam");
    // L1 landing behind home, facing the field: stairs down to the front row, rail stops the player
    await tp(page, 0, 5.55, -34, 0);
    await page.keyboard.down("ShiftLeft"); await page.keyboard.down("KeyW");
    await waitFor(page, (s) => s.pos.y < 1.3, 60_000);
    await page.waitForTimeout(2500);
    const front = await state(page);
    await page.keyboard.up("KeyW");
    expect(front.pos.z).toBeLessThan(-19); // blocked by the front rail, did not fall onto the field
    expect(front.pos.y).toBeGreaterThan(0.9);
    // climb outward from the 1st-base-side landing; ends at the outer wall on the 4th level
    await tp(page, 32.7, 5.55, -11.6, 2.618);
    await page.keyboard.down("KeyW");
    await waitFor(page, (s) => s.pos.y > 14.5, 90_000);
    await page.waitForTimeout(6000);
    await page.keyboard.up("KeyW"); await page.keyboard.up("ShiftLeft");
    const top = await state(page);
    expect(top.pos.y).toBeGreaterThan(14.5);
    expect(Math.hypot(top.pos.x, top.pos.z - 45)).toBeLessThan(122); // never passes the exterior wall
    expect(top.recoveries).toBe(0);
  });

  test("jump leaves the ground and lands again", async ({ page }) => {
    await enterMode(page, "freeRoam");
    const y0 = (await state(page)).pos.y;
    await page.keyboard.press("Space");
    await waitFor(page, (s) => s.pos.y > y0 + 0.3, 10_000);
    await waitFor(page, (s) => s.grounded && Math.abs(s.pos.y - y0) < 0.1, 20_000);
  });

  test("fall recovery returns the player to a safe spot", async ({ page }) => {
    await enterMode(page, "freeRoam");
    await page.waitForTimeout(1500);
    await page.evaluate(() => window.__gocheok.game.player.body.setTranslation({ x: 0, y: -40, z: -120 }, true));
    await waitFor(page, (s) => s.recoveries >= 1 && s.pos.y > 0, 20_000);
  });

  test("view toggle V switches first/third person", async ({ page }) => {
    await enterMode(page, "freeRoam");
    expect((await state(page)).view).toBe("first");
    await page.keyboard.press("KeyV");
    await waitFor(page, (s) => s.view === "third", 5_000);
    await page.keyboard.press("KeyV");
    await waitFor(page, (s) => s.view === "first", 5_000);
  });

  test("virtual ground tour spawns on the field and can walk", async ({ page }) => {
    await enterMode(page, "groundTour");
    const s = await state(page);
    expect(s.pos.y).toBeLessThan(1);
    await page.keyboard.down("KeyW");
    await waitFor(page, (n) => Math.hypot(n.pos.x - s.pos.x, n.pos.z - s.pos.z) > 4);
    await page.keyboard.up("KeyW");
    expect((await state(page)).recoveries).toBe(0);
  });

  test("photo mode hides the HUD buttons and saves a PNG", async ({ page }) => {
    await enterMode(page, "freeRoam");
    await page.keyboard.press("KeyP");
    await waitFor(page, (s) => s.photo, 5_000);
    await expect(page.getByRole("button", { name: /PNG 저장/ })).toBeVisible();
    const dl = page.waitForEvent("download");
    await page.getByRole("button", { name: /PNG 저장/ }).click();
    const d = await dl;
    expect(d.suggestedFilename()).toMatch(/\.png$/);
    const path = await d.path();
    const { statSync } = await import("node:fs");
    expect(statSync(path!).size).toBeGreaterThan(20_000); // not a blank capture
    await page.keyboard.press("Escape");
    await waitFor(page, (s) => !s.photo, 5_000);
  });

  test("pause menu opens with Escape and resumes", async ({ page }) => {
    await enterMode(page, "freeRoam");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("pause-resume")).toBeVisible();
    await page.getByTestId("pause-resume").click();
    await waitFor(page, (s) => !s.paused, 5_000);
  });
});

test.describe("seats", () => {
  test("seat view: pick a seat, sit with sight-line HUD, stand with E", async ({ page }) => {
    const errs = watchErrors(page);
    await page.goto("/");
    await page.getByTestId("menu-seats").click();
    await page.getByTestId("seat-section").selectOption("0");
    await page.getByTestId("seat-row").selectOption("2");
    await page.getByTestId("seat-num").fill("10");
    await page.getByTestId("seat-go").click();
    await waitFor(page, (s) => s.seated >= 0, 150_000);
    await expect(page.getByText("구역 ·")).toBeVisible();
    await expect(page.getByText("게임용 근사 모델")).toBeVisible();
    await page.keyboard.press("KeyE");
    await waitFor(page, (s) => s.seated < 0, 10_000);
    expect(errs).toEqual([]);
  });

  test("free roam: interaction prompt near a seat and E sits", async ({ page }) => {
    await enterMode(page, "freeRoam");
    const idx = await page.evaluate(() => window.__gocheok.game.seatIndex.find(40, 1, 3));
    const seat = await page.evaluate((i) => { const t = window.__gocheok.game.stadium.seats; return { x: t.x[i], y: t.y[i], z: t.z[i] }; }, idx);
    await tp(page, seat.x + 0.2, seat.y + 0.05, seat.z + 0.2, 0);
    await expect(page.locator(".hud-prompt")).toBeVisible({ timeout: 30_000 });
    await page.keyboard.press("KeyE");
    await waitFor(page, (s) => s.seated >= 0, 10_000);
  });
});

test.describe("customization + persistence", () => {
  test("jersey number change persists across reload", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("menu-character").click();
    await page.getByTestId("char-number").fill("42");
    await page.getByTestId("char-name").fill("TESTER");
    await page.getByTestId("uni-away").click();
    await expect(page.getByTestId("svg-number")).toHaveText("42");
    await page.reload();
    await page.getByTestId("menu-character").click();
    await expect(page.getByTestId("char-number")).toHaveValue("42");
    await expect(page.getByTestId("char-name")).toHaveValue("TESTER");
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("gocheok.profile.v1")!));
    expect(saved).toMatchObject({ number: 42, name: "TESTER", uniform: "away" });
  });

  test("number reaches the in-game avatar texture", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => localStorage.setItem("gocheok.profile.v1", JSON.stringify({ name: "ABC", number: 77, uniform: "home" })));
    await page.reload();
    await page.getByTestId("menu-enter").click();
    await page.getByTestId("mode-freeRoam").click();
    await page.waitForFunction(() => (window.__gocheok?.state.frames ?? 0) > 3, null, { timeout: 150_000 });
    const num = await page.evaluate(() => window.__gocheok.game.profile.number);
    expect(num).toBe(77);
    // draw order check: back canvas has non-white ink where the digits are
    const ink = await page.evaluate(() => {
      const c: HTMLCanvasElement = window.__gocheok.game.avatar.jerseyCanvas;
      const d = c.getContext("2d")!.getImageData(60, 120, 140, 100).data;
      let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i]! < 150) n++;
      return n;
    });
    expect(ink).toBeGreaterThan(200);
  });

  test("settings persist across reload", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("menu-settings").click();
    await page.getByTestId("set-quality").selectOption("high");
    await page.getByTestId("set-view").selectOption("third");
    await page.getByTestId("set-fps").check();
    await page.reload();
    const s = await page.evaluate(() => JSON.parse(localStorage.getItem("gocheok.settings.v1")!));
    expect(s).toMatchObject({ quality: "high", cameraMode: "third", showFps: true });
    await page.getByTestId("menu-settings").click();
    await expect(page.getByTestId("set-quality")).toHaveValue("high");
  });
});
