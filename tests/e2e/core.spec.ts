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
  await expect(page.getByText(/You created the group/)).toHaveCount(0);
  // Back keeps each visit's filter, also between two visits of this page (the second one from the palette).
  // The sidebar link while here keeps the list: the entry it makes, the one Back comes to, has this filter.
  await page.getByRole("link", { name: "Recent activity" }).click();
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("option", { name: "Recent activity" }).click();
  await page.getByRole("button", { name: "Expenses", exact: true }).click();
  await expect(page.getByText(/Bea Moreno paid you/)).toHaveCount(0);
  await page.goBack();
  await expect(page.getByRole("button", { name: "Payments" })).toHaveAttribute("aria-pressed", "true");
  // Forward finds the filter picked there after the last navigation: only its list coming in kept it.
  await page.goForward();
  await expect(page.getByRole("button", { name: "Expenses", exact: true })).toHaveAttribute("aria-pressed", "true");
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

test("placeholder claim: Bea signs up with the invited email and sees the group", async ({ page, browser }) => {
  // Alex, in another window, looks at Recent activity before Bea has done anything: every row is his own, so nothing is unread.
  const other = await browser.newPage();
  await logIn(other, alex.email);
  await other.getByRole("link", { name: "Recent activity" }).click();
  // A row only the feed draws (the dashboard lists the payment too): once it shows, the page is kept on his device.
  await expect(other.getByText(/You created the group/)).toBeVisible();
  await other.getByRole("link", { name: "Dashboard" }).click();

  await signUp(page, "Bea M", bea.email);
  await expect(page.getByRole("link", { name: groupName }).first()).toBeVisible();
  await page.getByRole("link", { name: groupName }).first().click();
  await expect(page.getByRole("link", { name: /Dinner at the fish place/ })).toBeVisible();
  // Bea's view of the dashboard shows she owes Alex
  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(page.getByRole("heading", { name: "You owe" })).toBeVisible();

  // A row that comes in after Alex's first visit shows as new on his next one, which starts from the page kept on his device, where everything is read.
  await page.getByRole("link", { name: groupName }).first().click();
  await page.getByRole("link", { name: /Dinner at the fish place/ }).click();
  await page.getByLabel("Add a comment").fill("Alex, have a look");
  await page.getByRole("button", { name: "Post comment" }).click();
  await expect(page.getByText("Alex, have a look")).toBeVisible();
  await other.getByRole("link", { name: "Recent activity" }).click();
  await expect(other.getByRole("listitem").filter({ hasText: "Alex, have a look" }).getByText("Unread")).toHaveCount(1);
  await other.close();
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
  await page.getByRole("radio", { name: "Dot grid" }).click();
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-accent", "coral");
  await expect(html).toHaveAttribute("data-pattern", "dots");
  // the owed and owe colours the other way round: only amounts change, so the attribute is what there is to see here
  await page.getByRole("combobox", { name: "Owed / owe colours" }).click();
  await page.getByRole("option", { name: "Set B" }).click();
  await expect(html).toHaveAttribute("data-colorset", "B");
  // saved on the account: the look survives a reload
  await page.reload();
  await expect(html).toHaveAttribute("data-accent", "coral");
  await expect(page.getByRole("radio", { name: "Dot grid" })).toHaveAttribute("aria-checked", "true");
  await page.goto("/expenses/recurring");
  await expect(page.getByText("Nothing repeats yet")).toBeVisible();
});

test("keyboard: skip link, and focus goes back to what opened a dialog", async ({ page }) => {
  await logIn(page, alex.email);
  // logIn returns on the URL alone: wait for the shell, or the Tab lands on an empty page
  await expect(page.getByRole("main")).toBeVisible();
  // the first Tab stop jumps over the sidebar and the top bar, into the page
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  await expect(page).toHaveURL(/\/dashboard$/);
  // and it is where focus goes back to when a modal opened from there closes
  await page.keyboard.press("/");
  await expect(page.getByPlaceholder("Search expenses, groups, friends…")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("main")).toBeFocused();
  // a dialog opened from code has no trigger element: focus returns to the button that opened it
  const add = page.getByRole("button", { name: "Add expense" }).first();
  await add.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Add an expense" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(add).toBeFocused();
  // a dialog opened from the palette goes back to what the palette was opened from
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("option", { name: "Add expense" }).click();
  await expect(page.getByRole("dialog", { name: "Add an expense" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(add).toBeFocused();
  // under 640px a sheet opened from a picker row goes back to the picker's button, and the sheet under it to what opened it
  await page.setViewportSize({ width: 500, height: 800 });
  const plus = page.getByRole("navigation", { name: "Primary" }).getByRole("button", { name: "Add expense" });
  await plus.focus();
  await page.keyboard.press("Enter");
  const withButton = page.getByRole("dialog", { name: "Add an expense" }).getByRole("combobox", { name: "Group or friend" });
  await withButton.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("dialog").last().getByText("New group").click();
  await expect(page.getByRole("dialog", { name: "New group" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(withButton).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(plus).toBeFocused();
});

test("time zone picker: only the rows near the view are in the DOM, in the popover and in the phone sheet", async ({ page }) => {
  await signUp(page, "Zoe Zone", `${uniq("zoe")}@unsplit.test`);
  await page.goto("/account/preferences");
  const zones: string[] = await page.evaluate(() => Intl.supportedValuesOf("timeZone"));
  const last = zones[zones.length - 1];
  const trigger = page.getByRole("combobox", { name: "Time zone", exact: true });
  const options = page.getByRole("option");
  const option = (zone: string) => page.getByRole("option", { name: zone, exact: true });

  // popover: a few dozen rows of the 400+, and the keys still reach every one
  await trigger.click();
  await expect(option(zones[0])).toHaveAttribute("aria-selected", "true");
  await expect(option(zones[0])).toHaveAttribute("aria-setsize", String(zones.length));
  for (let i = 0; i < 25; i++) await page.keyboard.press("ArrowDown");
  await expect(option(zones[25])).toHaveAttribute("aria-selected", "true");
  await expect(option(zones[25])).toBeInViewport();
  await page.keyboard.press("End");
  await expect(option(last)).toHaveAttribute("aria-selected", "true");
  await expect(option(last)).toBeInViewport();
  expect(await options.count()).toBeLessThan(120);
  // End from a row that is in the DOM only because it is highlighted (the last row of a chunk of ten, the list scrolled away):
  // cmdk moves the highlight to the first row if that row leaves the DOM in the same commit.
  const edge = Math.floor((zones.length - 11) / 10) * 10 - 1; // the last row of the chunk before the one End keeps for the row ten above the last: cmdk jumps only when the highlighted row is the last to leave the DOM
  for (let i = zones.length - 1; i > edge; i--) await page.keyboard.press("ArrowUp");
  await expect(option(zones[edge])).toHaveAttribute("aria-selected", "true");
  await page.getByRole("listbox").evaluate((el) => el.scrollTo(0, 0));
  await expect(option(zones[15])).toBeAttached();
  await page.keyboard.press("End");
  await expect(option(last)).toHaveAttribute("aria-selected", "true");
  // keys that arrive back to back (queued repeats, a macro) and end in a jump: End still lands on the last row
  await page.keyboard.press("Home");
  for (let i = 0; i < 100; i++) await page.keyboard.press("ArrowDown");
  await expect(option(zones[75])).toHaveCount(0); // the burst below moves the highlight into rows that are not in the DOM yet
  await Promise.all([...Array(21).fill("ArrowUp"), "End"].map((key) => page.keyboard.press(key)));
  await expect(option(last)).toHaveAttribute("aria-selected", "true");
  // a search starts at its top, though cmdk scrolls to the row that was highlighted (the last zone is still listed for "p")
  await page.keyboard.type("p");
  await expect(options.first()).toHaveAttribute("aria-selected", "true");
  await expect(options.first()).toBeInViewport();
  await page.keyboard.press("Backspace");
  // a search ranks the whole list, not only the rows in the DOM; Enter takes the highlighted row
  await page.keyboard.type("london");
  await expect(option("Europe/London")).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Enter");
  await expect(trigger).toHaveText("Europe/London");
  await expect(trigger).toBeFocused();

  // under 640px: the sheet opens on the chosen row, with only the rows around it in the DOM
  await page.setViewportSize({ width: 500, height: 800 });
  await trigger.click();
  const list = page.getByRole("listbox", { name: "Time zone" });
  const chosen = list.getByRole("option", { selected: true });
  await expect(chosen).toHaveText("Europe/London");
  await expect(chosen).toHaveAttribute("aria-setsize", String(zones.length));
  expect(await list.getByRole("option").count()).toBeLessThan(100);
  const offCentre = await chosen.evaluate((el) => {
    const row = el.getBoundingClientRect();
    const box = el.closest('[role="listbox"]')!.getBoundingClientRect();
    return Math.abs(row.top + row.height / 2 - (box.top + box.height / 2));
  });
  expect(offCentre).toBeLessThan(2);
  // a row that holds keyboard focus stays in the DOM when the list is scrolled away from it
  await chosen.focus();
  await list.evaluate((el) => el.scrollTo(0, 0));
  await expect(list.locator('[aria-posinset="1"]')).toBeInViewport();
  await expect(chosen).toBeFocused();
  // the rows follow the scroll to the last one
  await list.evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await expect(list.locator(`[aria-posinset="${zones.length}"]`)).toBeInViewport();
  expect(await list.getByRole("option").count()).toBeLessThan(100);
  // a search starts at its first match, wherever the list was scrolled to
  await expect(list.getByRole("option", { name: "America/Chicago" })).toHaveCount(0);
  const search = page.getByRole("searchbox", { name: "Search time zones" });
  await search.fill("america");
  await expect(list.getByRole("option", { name: "America/Adak" })).toBeInViewport();
  // and it reaches a row that was not in the DOM before it, typed the way a zone is shown; choosing it closes the sheet
  await search.fill("America/Chic");
  await list.getByRole("option", { name: "America/Chicago" }).click();
  await expect(list).toBeHidden();
  await expect(trigger).toHaveText("America/Chicago");
});
