import { expect, test } from "@playwright/test";
import { enterMode, state, waitFor } from "./helpers";

/** Real touch taps (Playwright hit-testing): HUD buttons must not be covered by touch zones. */
test("HUD buttons are tappable on touch; photo mode keeps move/look and HUD hide/restore", async ({ page }) => {
  await enterMode(page, "freeRoam");
  await page.getByRole("button", { name: "포토 모드" }).tap();
  await waitFor(page, (s) => s.photo, 5_000);
  await expect(page.getByTestId("touch-controls")).toBeVisible();
  await page.getByTestId("photo-hide").tap();
  await expect(page.getByTestId("hud-restore")).toBeVisible();
  await page.getByTestId("hud-restore").tap();
  await expect(page.getByRole("button", { name: /PNG 저장/ })).toBeVisible();
  await page.getByRole("button", { name: /나가기/ }).tap();
  await waitFor(page, (s) => !s.photo, 5_000);
  await page.getByRole("button", { name: "일시정지" }).tap();
  await expect(page.getByTestId("pause-resume")).toBeVisible();
  await page.getByTestId("pause-resume").tap();
  await waitFor(page, (s) => !s.paused, 5_000);
  expect((await state(page)).paused).toBe(false);
});
