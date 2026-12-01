import { expect, test, type Page } from "@playwright/test";
import { signUp, uniq } from "./helpers";

/**
 * Dialogs and bottom sheets rest on whole pixels (src/index.css, "Whole pixels for dialogs and sheets"). On a
 * fraction of one, a 1x screen (what this project runs at) draws their text and hairlines soft. Every case
 * here sat on a fraction before those tokens: half of an odd height, 18% down the screen, a 92dvh cap, 94%
 * or 88% of the screen's height, a 22.5px line of text.
 */
const MODAL = '[data-slot="dialog-content"], [data-slot="alert-dialog-content"], [data-slot="sheet-content"], [data-slot="drawer-content"]';

/** What is left over a whole pixel in the x, y, width and height of the topmost open dialog or sheet, once it has stopped moving. */
async function fractions(page: Page) {
  const modal = page.locator(MODAL).last();
  await expect(modal).toBeVisible();
  await expect.poll(() => modal.evaluate((el) => el.getAnimations().length)).toBe(0);
  return modal.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return [r.x % 1, r.y % 1, r.width % 1, r.height % 1];
  });
}

test("dialogs rest on whole pixels", async ({ page }) => {
  await signUp(page, "Pia Pixel", `${uniq("pia")}@unsplit.test`);
  await page.goto("/account");
  const dialogs = {
    "Add a friend": () => page.getByRole("button", { name: "Add a friend" }).first().click(),
    "the search palette": () => page.keyboard.press("ControlOrMeta+k"),
    "a confirmation": () => page.getByRole("button", { name: /Log out of all devices/ }).click(),
  };
  // A pixel apart: whatever a dialog's height, the space left around it is odd at one of the two.
  for (const height of [900, 901]) {
    await page.setViewportSize({ width: 1440, height });
    for (const [name, open] of Object.entries(dialogs)) {
      await open();
      expect(await fractions(page), `${name} at 1440x${height}`).toEqual([0, 0, 0, 0]);
      await page.keyboard.press("Escape");
      await expect(page.locator(MODAL)).toHaveCount(0);
    }
  }
  // Short enough that Add expense is cut off at its cap, 92% of the screen's height.
  await page.setViewportSize({ width: 1440, height: 501 });
  await page.getByRole("button", { name: "Add expense" }).first().click();
  expect(await fractions(page), "Add expense, capped, at 1440x501").toEqual([0, 0, 0, 0]);
});

test.describe("at a phone's width", () => {
  // 94% and 88% of 844 both end in a fraction.
  test.use({ viewport: { width: 390, height: 844 } });

  test("bottom sheets rest on whole pixels", async ({ page }) => {
    await signUp(page, "Pia Pixel", `${uniq("pia")}@unsplit.test`);
    await page.getByRole("button", { name: "Add expense" }).first().click();
    expect(await fractions(page), "the Add expense sheet").toEqual([0, 0, 0, 0]);
    // a picker's sheet, over it
    await page.getByRole("combobox", { name: /^Currency:/ }).click();
    expect(await fractions(page), "the currency picker").toEqual([0, 0, 0, 0]);
    // vaul pins the sheet underneath where it has got to 500ms after the picker closes. Its slide back is made to outlast
    // that, so the pin is always well short of rest (as it is, a few thousandths of a pixel, or none when the timer is late).
    await page.addStyleTag({ content: '[data-slot="sheet-content"] { transition-duration: 5s !important }' });
    await page.keyboard.press("Escape");
    await expect(page.locator('[data-slot="drawer-content"]')).toHaveCount(0);
    await expect.poll(() => fractions(page), "the Add expense sheet, once the picker over it has closed").toEqual([0, 0, 0, 0]);
    await page.keyboard.press("Escape");
    await expect(page.locator(MODAL)).toHaveCount(0);
    // a sheet as tall as its content, which ends in half a pixel
    await page.goto("/activity");
    await page.getByRole("button", { name: /filter by date/ }).click();
    expect(await fractions(page), "the activity period sheet").toEqual([0, 0, 0, 0]);
  });
});
