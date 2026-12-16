import { expect, test } from "@playwright/test";
import { enterMode, state, waitFor } from "./helpers";

/** Touch controls with synthetic pointer events (multi-touch: joystick + look at once, no Pointer Lock). */
test("touch joystick moves, right-hand drag looks, buttons work, layouts fit", async ({ page }) => {
  await enterMode(page, "freeRoam");
  const tc = page.getByTestId("touch-controls");
  await expect(tc).toBeVisible();
  const vp = page.viewportSize()!;
  const s0 = await state(page);
  const yaw0 = await page.evaluate(() => window.__gocheok.state.yaw);
  await page.evaluate(({ w, h }) => {
    const fire = (el: Element, type: string, id: number, x: number, y: number) =>
      el.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: "touch", clientX: x, clientY: y, bubbles: true, cancelable: true, isPrimary: id === 1 }));
    const left = document.querySelector(".tc-left")!, right = document.querySelector(".tc-right")!;
    fire(left, "pointerdown", 1, w * 0.15, h * 0.7);
    fire(right, "pointerdown", 2, w * 0.7, h * 0.5);
    let k = 0;
    const iv = setInterval(() => {
      k++;
      fire(left, "pointermove", 1, w * 0.15, h * 0.7 - 50); // push joystick forward
      fire(right, "pointermove", 2, w * 0.7 + k * 12, h * 0.5); // drag to look
      if (k > 25) { clearInterval(iv); (window as any).__touchDone = true; }
    }, 40);
  }, { w: vp.width, h: vp.height });
  await page.waitForFunction(() => (window as any).__touchDone, null, { timeout: 30_000 });
  await waitFor(page, (s) => Math.hypot(s.pos.x - s0.pos.x, s.pos.z - s0.pos.z) > 2, 40_000);
  const yaw1 = await page.evaluate(() => window.__gocheok.state.yaw);
  expect(Math.abs(yaw1 - yaw0)).toBeGreaterThan(0.1);
  // jump button
  const y0 = (await state(page)).pos.y;
  await page.evaluate(() => {
    const b = document.querySelector(".tc-jump")!;
    b.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 9, pointerType: "touch", bubbles: true, cancelable: true }));
    b.dispatchEvent(new PointerEvent("pointerup", { pointerId: 9, pointerType: "touch", bubbles: true }));
  });
  await waitFor(page, (s) => s.pos.y > y0 + 0.2, 10_000);
  // HUD stays inside the viewport
  const box = await page.locator(".hud-map canvas").boundingBox();
  expect(box!.x + box!.width).toBeLessThanOrEqual(vp.width);
  expect(box!.y + box!.height).toBeLessThan(vp.height);
});
