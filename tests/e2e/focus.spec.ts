import { expect, test } from "@playwright/test";
import { signUp, uniq } from "./helpers";

/**
 * Keyboard focus lands clear of the top bar and the phone tab bar, and a press never moves the page. A focused
 * control has a scroll margin (src/index.css, under "--tabbar-h") only while the keyboard is in use: src/main.tsx
 * marks the page on a press and clears the mark on a key.
 */
// Short enough that most of a page starts below the tab bar.
test.use({ viewport: { width: 390, height: 600 } });

test("Tab lands clear of the bars, and a pressed field has no scroll margin", async ({ page }) => {
  await signUp(page, "Tab Key", `${uniq("tab")}@unsplit.test`);
  await page.goto("/account/style");
  await expect(page.getByRole("combobox", { name: "Corners" })).toBeVisible();
  // How far the focused control of the page reaches under the top bar or the tab bar; 0 when it is clear, or when focus is in a bar.
  const hidden = () =>
    page.evaluate(() => {
      const el = document.activeElement!;
      if (!document.getElementById("main")!.contains(el)) return 0;
      const box = el.getBoundingClientRect();
      const head = document.querySelector("header")!.getBoundingClientRect().bottom;
      const bar = document.querySelector('nav[aria-label="Primary"]')!.getBoundingClientRect().top;
      return Math.max(0, head - box.top, box.bottom - bar);
    });
  // Down the page, then back up it: Tab used to stop under the tab bar, Shift+Tab under the top bar.
  for (const key of ["Tab", "Shift+Tab"]) {
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press(key);
      expect(await hidden(), `press ${i + 1} of ${key}`).toBeLessThan(1);
    }
  }

  const margin = () => page.evaluate(() => getComputedStyle(document.activeElement!).scrollMarginTop);
  await page.goto("/account/profile");
  // A press: the field takes focus and shows it, but has no margin for a browser to move the page by.
  await page.getByLabel("Name", { exact: true }).click();
  expect(await margin()).toBe("0px");
  // A modifier on its own moves no focus: a Shift or Ctrl click stays a press.
  await page.keyboard.press("Shift");
  expect(await margin()).toBe("0px");
  // A key: the next stop has it again.
  await page.keyboard.press("Tab");
  expect(await margin()).not.toBe("0px");
  // A made-up press with no button down is not one: framer-motion sends it for Enter on a control with a press gesture.
  await page.evaluate(() => document.activeElement!.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })));
  expect(await margin()).not.toBe("0px");
  // A mouse-down with no pointer-down before it is one: Safari sends the first press after a drag that way.
  await page.evaluate(() => document.activeElement!.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, buttons: 1 })));
  expect(await margin()).toBe("0px");
});

// In a bottom sheet the bar is the sheet's own, stuck to the top of its scroll area (src/components/ui/responsive-dialog.tsx).
test("Tab inside a sheet lands clear of its top bar, and wrapping round shows the control it lands on", async ({ page }) => {
  await signUp(page, "Sheet Key", `${uniq("sheet")}@unsplit.test`);
  await page.getByRole("button", { name: "Start a group" }).click();
  const sheet = page.locator('[data-slot="sheet-content"]');
  // Rows of fields until the form is taller than the sheet.
  for (let i = 0; i < 5; i++) await sheet.getByRole("button", { name: "Add a person" }).click();
  // How far the focused control reaches under the sheet's bar or past the end of its scroll area, a frame after the key (when the sheet moves it); 0 for the bar's own buttons.
  const hidden = () =>
    page.evaluate(async () => {
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      const el = document.activeElement!;
      const body = document.querySelector('[data-slot="sheet-body"]')!;
      const bar = body.querySelector('[data-slot="sheet-header"]')!;
      if (!body.contains(el) || bar.contains(el)) return 0;
      const box = el.getBoundingClientRect();
      return Math.max(0, bar.getBoundingClientRect().bottom - box.top, box.bottom - body.getBoundingClientRect().bottom);
    });
  // Down the form and round to its start, then back up it and round to its end: the focus trap wraps without scrolling.
  for (const key of ["Tab", "Shift+Tab"]) {
    for (let i = 0; i < 24; i++) {
      await page.keyboard.press(key);
      expect(await hidden(), `press ${i + 1} of ${key}`).toBeLessThan(1);
    }
  }
});
