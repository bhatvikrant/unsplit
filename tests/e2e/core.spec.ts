import { expect, test, type Locator, type Page } from "@playwright/test";
import { createGroup, logIn, logOut, openAddExpense, saveExpense, signUp, synced, uniq } from "./helpers";

test.describe.configure({ mode: "serial" });

const alex = { name: "Alex Tester", email: `${uniq("alex")}@unsplit.test` };
const bea = { name: "Bea Moreno", email: `${uniq("bea")}@unsplit.test` };
const groupName = `Trip ${uniq("g")}`;

/** The "Split" row opens a list of methods (a popover here, a sheet on phones). */
async function chooseSplit(page: Page, dialog: Locator, method: string) {
  await dialog.getByRole("button", { name: /^Split:/ }).click();
  await page.getByRole("option", { name: new RegExp(`^${method}`) }).click();
}

test("sign up, create group, equal split, balances", async ({ page }) => {
  await signUp(page, alex.name, alex.email);
  await expect(page.getByText("Nothing to split yet")).toBeVisible();
  await createGroup(page, groupName, [{ name: bea.name, email: bea.email }, { name: "Chris Okafor" }]);

  const dialog = await openAddExpense(page);
  await dialog.getByLabel("Description", { exact: true }).fill("Dinner at the fish place");
  await dialog.getByLabel("Amount", { exact: true }).fill("100");
  await expect(dialog.getByText("US$33.34").or(dialog.getByText("$33.34"))).toBeVisible();
  await saveExpense(page, dialog);
  await expect(page.getByRole("link", { name: /Dinner at the fish place/ })).toBeVisible();
  // Alex paid 100, owes 33.34 -> lent 66.66
  await expect(page.getByText(/66\.66/).first()).toBeVisible();
});

test("exact, percent, shares, adjustment and itemized splits validate and save", async ({ page }) => {
  await logIn(page, alex.email);
  await page.getByRole("link", { name: groupName }).first().click();

  // Exact: whoever is left blank splits the rest, so it always adds up unless it goes over
  let dialog = await openAddExpense(page);
  await dialog.getByLabel("Description", { exact: true }).fill("Taxi");
  await dialog.getByLabel("Amount", { exact: true }).fill("30");
  await chooseSplit(page, dialog, "Exact amounts");
  await expect(dialog.getByLabel("Chris Okafor amount")).toHaveAttribute("placeholder", "10.00");
  await dialog.getByLabel("Alex Tester amount").fill("12");
  await expect(dialog.getByLabel("Bea Moreno amount")).toHaveAttribute("placeholder", "9.00");
  await expect(dialog.getByLabel("Chris Okafor amount")).toHaveAttribute("placeholder", "9.00");
  await dialog.getByLabel("Bea Moreno amount").fill("25");
  await expect(dialog.getByText("Amounts are $7.00 over the total")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Save" })).toBeDisabled();
  await dialog.getByLabel("Bea Moreno amount").fill("8");
  await expect(dialog.getByLabel("Chris Okafor amount")).toHaveAttribute("placeholder", "10.00");
  await expect(dialog.getByText(/over the total|short of the total/)).toHaveCount(0);
  await saveExpense(page, dialog);

  // Percent
  dialog = await openAddExpense(page);
  await dialog.getByLabel("Description", { exact: true }).fill("Museum tickets");
  await dialog.getByLabel("Amount", { exact: true }).fill("45");
  await chooseSplit(page, dialog, "Percentages");
  await dialog.getByLabel("Alex Tester percent").fill("50");
  await dialog.getByLabel("Bea Moreno percent").fill("25");
  await dialog.getByLabel("Chris Okafor percent").fill("25");
  await saveExpense(page, dialog);

  // Shares with multiple payers
  dialog = await openAddExpense(page);
  await dialog.getByLabel("Description", { exact: true }).fill("Groceries");
  await dialog.getByLabel("Amount", { exact: true }).fill("60");
  await dialog.getByRole("button", { name: /^Paid by:/ }).click();
  await page.getByRole("option", { name: /^Several people/ }).click();
  await dialog.getByLabel("Alex Tester paid").fill("40");
  await dialog.getByLabel("Bea Moreno paid").fill("20");
  await chooseSplit(page, dialog, "Shares");
  await dialog.getByLabel("Alex Tester shares").fill("2");
  await dialog.getByLabel("Bea Moreno shares").fill("1");
  await dialog.getByLabel("Chris Okafor shares").fill("1");
  await saveExpense(page, dialog);

  // Adjustment
  dialog = await openAddExpense(page);
  await dialog.getByLabel("Description", { exact: true }).fill("Wine");
  await dialog.getByLabel("Amount", { exact: true }).fill("40");
  await chooseSplit(page, dialog, "Adjustment");
  await dialog.getByLabel("Alex Tester extra").fill("10");
  await saveExpense(page, dialog);

  // Itemized: total is derived from items
  dialog = await openAddExpense(page);
  await dialog.getByLabel("Description", { exact: true }).fill("Lunch");
  await chooseSplit(page, dialog, "Itemized");
  await dialog.getByLabel("Item 1 name").fill("Burger");
  await dialog.getByLabel("Item 1 price").fill("12");
  await dialog.getByRole("button", { name: "Add item" }).click();
  await dialog.getByLabel("Item 2 name").fill("Salad");
  await dialog.getByLabel("Item 2 price").fill("8");
  await dialog.getByLabel("Tax").fill("2");
  await expect(dialog.getByLabel("Amount", { exact: true })).toHaveValue("22.00");
  await saveExpense(page, dialog);

  await expect(page.getByRole("link", { name: /Lunch/ })).toBeVisible();
});

test("expense detail: comment, edit, delete, restore", async ({ page }) => {
  await logIn(page, alex.email);
  await page.getByRole("link", { name: groupName }).first().click();
  await page.getByRole("link", { name: /Taxi/ }).click();
  await expect(page.getByRole("heading", { name: "Taxi" })).toBeVisible();

  await page.getByLabel("Add a comment").fill("Split three ways, thanks!");
  await page.getByRole("button", { name: "Post comment" }).click();
  await expect(page.getByText("Split three ways, thanks!")).toBeVisible();

  await page.getByRole("button", { name: "Edit" }).click();
  const dialog = page.getByRole("dialog", { name: "Edit expense" });
  await expect(dialog.getByLabel("Amount", { exact: true })).toHaveValue("30.00");
  await dialog.getByLabel("Description", { exact: true }).fill("Taxi to the airport");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("heading", { name: "Taxi to the airport" })).toBeVisible();
  await expect(page.getByText(/changed description/)).toBeVisible();

  await page.getByRole("button", { name: "Delete expense" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).last().click();
  await expect(page).toHaveURL(/\/groups\//);
  await expect(page.getByRole("link", { name: /Taxi to the airport/ })).toHaveCount(0);

  await page.goto("/trash");
  await expect(page.getByText("Taxi to the airport")).toBeVisible();
  await page.getByRole("button", { name: "Restore" }).first().click();
  await expect(page.getByText("Nothing deleted")).toBeVisible();
});

test("settle up, activity feed, search, totals, export", async ({ page }) => {
  await logIn(page, alex.email);
  await page.getByRole("link", { name: groupName }).first().click();
  await page.getByRole("button", { name: "Settle up" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Settle up" });
  await dialog.getByLabel("Payer").click();
  await page.getByRole("option", { name: "Bea Moreno" }).click();
  await dialog.getByLabel("Recipient").click();
  await page.getByRole("option", { name: "You" }).click();
  await expect(dialog.getByLabel("Amount", { exact: true })).not.toHaveValue("");
  await dialog.getByLabel("Amount", { exact: true }).fill("20");
  await dialog.getByRole("button", { name: "Record payment" }).click();
  await expect(dialog).toBeHidden();
  await synced(page);
  await expect(page.getByRole("link", { name: /Bea Moreno paid you/ })).toBeVisible();

  await page.getByRole("link", { name: "Recent activity" }).click();
  await expect(page.getByText(/Bea Moreno paid you/)).toBeVisible();
  await page.getByRole("button", { name: "Payments" }).click();
  await expect(page.getByText(/Bea Moreno paid you/)).toBeVisible();
  await expect(page.getByText(/Dinner at the fish place/)).toHaveCount(0);
  await page.getByRole("button", { name: "Clear" }).click();

  await page.getByRole("button", { name: "Search" }).click();
  await page.getByRole("combobox", { name: "Search expenses" }).fill("museum");
  await page.getByRole("combobox", { name: "Search expenses" }).press("Enter");
  await expect(page.getByRole("link", { name: /Museum tickets/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Groceries/ })).toHaveCount(0);

  await page.getByRole("link", { name: groupName }).first().click();
  await page.getByRole("link", { name: "Totals" }).click();
  await expect(page.getByText("Total group spending")).toBeVisible();
  await page.getByRole("link", { name: "Charts" }).click();
  await expect(page.getByRole("heading", { name: "By category" })).toBeVisible();

  await page.getByRole("link", { name: "Expenses", exact: true }).first().click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export as spreadsheet" }).click();
  expect((await download).suggestedFilename()).toMatch(/\.csv$/);
});

test("group settings: simplify debts, whiteboard, remove blocked while unsettled", async ({ page }) => {
  await logIn(page, alex.email);
  await page.getByRole("link", { name: groupName }).first().click();
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("switch").first().click();
  await expect(page.getByRole("switch").first()).toBeChecked();
  await page.getByPlaceholder(/Notes for everyone/).fill("Wifi: fishplace / 12345");
  await page.getByRole("button", { name: "Save whiteboard" }).click();
  // disabled again once the saved whiteboard matches the field
  await expect(page.getByRole("button", { name: "Save whiteboard" })).toBeDisabled();
  await page.getByRole("button", { name: /Remove Chris Okafor/ }).click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(page.getByText(/settled up in this group before being removed/)).toBeVisible();
  await page.getByRole("link", { name: groupName }).first().click();
  await expect(page.getByText("Wifi: fishplace / 12345")).toBeVisible();
  await expect(page.getByText("simplified debts")).toBeVisible();
});

test("placeholder claim: Bea signs up with the invited email and sees the group", async ({ page }) => {
  await signUp(page, "Bea M", bea.email);
  await expect(page.getByRole("link", { name: groupName }).first()).toBeVisible();
  await page.getByRole("link", { name: groupName }).first().click();
  await expect(page.getByRole("link", { name: /Dinner at the fish place/ })).toBeVisible();
  // Bea's view of the dashboard shows she owes Alex
  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(page.getByRole("heading", { name: "You owe" })).toBeVisible();
  await logOut(page);
});

test("friend page, non-group expense, account settings", async ({ page }) => {
  await logIn(page, alex.email);
  await page.getByRole("button", { name: "Add a friend" }).click();
  const dialog = page.getByRole("dialog", { name: "Add a friend" });
  await dialog.getByLabel("Name").fill("Dana Solo");
  await dialog.getByRole("button", { name: "Add friend" }).click();
  await expect(page).toHaveURL(/\/friends\//);
  await expect(page.getByRole("heading", { name: "Dana Solo", exact: true })).toBeVisible();

  const ex = await openAddExpense(page);
  await ex.getByLabel("Description", { exact: true }).fill("Concert ticket");
  await ex.getByLabel("Amount", { exact: true }).fill("80");
  await saveExpense(page, ex);
  await expect(page.getByText(/40\.00/).first()).toBeVisible();

  await page.goto("/account/profile");
  await page.getByLabel("Name").fill("Alex T.");
  await page.getByLabel("Name").blur();
  // saved on blur: the account switcher at the foot of the sidebar shows the new name
  await expect(page.getByRole("button", { name: /Alex T\./ })).toBeVisible();
  await page.goto("/account/notifications");
  await page.getByRole("switch").first().click();
  await page.goto("/account/style");
  await page.getByRole("radio", { name: "Coral" }).click();
  await page.getByRole("radio", { name: "Dots" }).click();
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-accent", "coral");
  await expect(html).toHaveAttribute("data-pattern", "dots");
  // saved on the account: the look survives a reload
  await page.reload();
  await expect(html).toHaveAttribute("data-accent", "coral");
  await expect(page.getByRole("radio", { name: "Dots" })).toHaveAttribute("aria-checked", "true");
  await page.goto("/expenses/recurring");
  await expect(page.getByText("Nothing repeats yet")).toBeVisible();
});
