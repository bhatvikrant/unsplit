import { expect, test } from "@playwright/test";
import { createGroup, openAddExpense, saveExpense, signUp, uniq } from "./helpers";

test("archive: a group and a friend leave the lists, and come back", async ({ page }) => {
  await signUp(page, "Alex Tester", `${uniq("arch")}@example.com`);
  await createGroup(page, "Old trip", [{ name: "Bea" }]);
  const nav = page.getByRole("navigation", { name: "Main" });
  const group = nav.getByRole("link", { name: /Old trip/ });
  const bea = nav.getByRole("link", { name: /Bea/ });

  // The group: archived in its settings, listed under Archived, back with Unarchive.
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByLabel("Archive this group").click();
  await expect(group).toHaveCount(0);
  await page.goto("/archived");
  const row = page.getByRole("listitem").filter({ hasText: "Old trip" });
  await row.getByRole("button", { name: "Unarchive" }).click();
  await expect(row).toHaveCount(0);
  await expect(group).toBeVisible();

  // The friend: hidden while settled, back for as long as there is a balance.
  await bea.click();
  await page.getByRole("button", { name: "Archive", exact: true }).click();
  await expect(bea).toHaveCount(0);
  const dialog = await openAddExpense(page);
  await dialog.getByLabel("Amount").fill("20");
  await dialog.getByLabel("Description").fill("Coffee");
  await saveExpense(page, dialog);
  await expect(bea).toBeVisible();

  // Each of the three is in the person's own activity.
  await page.goto("/activity");
  for (const line of ["You archived the group", "You unarchived the group", "You archived Bea"]) await expect(page.getByText(line)).toBeVisible();
});
