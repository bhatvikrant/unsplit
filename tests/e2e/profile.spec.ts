import { expect, test } from "@playwright/test";
import { signUp, uniq } from "./helpers";

test("a drawn avatar replaces the photo, and Remove brings the generated face back", async ({ page }) => {
  await signUp(page, "Priya Tester", `${uniq("priya")}@unsplit.test`);
  await page.goto("/account/profile");
  // A password account has no sign-in photo, so the page shows the generated face and no image.
  const picture = page.locator("main [data-slot='avatar-image']");
  await expect(page.getByRole("button", { name: "Pick an avatar" })).toBeVisible();
  await expect(picture).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Remove|Use Google photo/ })).toHaveCount(0);

  await page.getByRole("button", { name: "Pick an avatar" }).click();
  const dialog = page.getByRole("dialog", { name: "Pick an avatar" });
  await expect(dialog.getByRole("radio")).toHaveCount(12);
  await dialog.getByRole("button", { name: "Shuffle" }).click();
  await dialog.getByRole("radio", { name: "Avatar 3" }).click();
  await expect(dialog.getByRole("radio", { name: "Avatar 3" })).toBeChecked();
  await dialog.getByRole("button", { name: "Use this avatar" }).click();
  await expect(dialog).toBeHidden();
  // The face is stored like a photo and served from the backend, not kept as a data URI.
  await expect(picture).toHaveAttribute("src", /^https?:/);

  // Without a Google photo the way back is "Remove"; with one, the same button reads "Use Google photo".
  await page.getByRole("button", { name: "Remove" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Remove" }).click();
  await expect(picture).toHaveCount(0);
});
