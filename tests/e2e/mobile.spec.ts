import { expect, test } from "@playwright/test";
import { createGroup, openAddExpense, saveExpense, signUp, uniq } from "./helpers";

test("mobile: menu sheet, add expense, no horizontal overflow", async ({ page }) => {
  await signUp(page, "Mo Bile", `${uniq("mo")}@unsplit.test`);
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.getByRole("link", { name: "All expenses" })).toBeVisible();
  await page.keyboard.press("Escape");
  // The top bar stays pinned while the page scrolls.
  await page.evaluate(() => window.scrollTo(0, 600));
  const top = await page.getByRole("button", { name: "Open menu" }).evaluate((el) => el.getBoundingClientRect().top);
  expect(top).toBeGreaterThanOrEqual(0);
  expect(top).toBeLessThan(60);
  await page.getByRole("button", { name: "Start a group" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByPlaceholder(/Lisbon trip/).fill("Flat");
  await dialog.getByRole("button", { name: "Add a person" }).click();
  await dialog.getByLabel("Name", { exact: true }).first().fill("Roomie");
  await dialog.getByRole("button", { name: /^Create( group)?$/ }).click();
  await expect(page).toHaveURL(/\/groups\//);
  const ex = await openAddExpense(page);
  await ex.getByLabel("Description", { exact: true }).fill("Rent");
  await ex.getByLabel("Amount", { exact: true }).fill("1200");
  await saveExpense(page, ex);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  expect(overflow).toBe(false);
  void createGroup;
});

test("mobile: settle up from home opens prefilled and records from the sheet's top bar", async ({ page }) => {
  await signUp(page, "Mo Settle", `${uniq("ms")}@unsplit.test`);
  await page.getByRole("button", { name: "Start a group" }).click();
  const create = page.getByRole("dialog");
  await create.getByPlaceholder(/Lisbon trip/).fill("Vibes with the Noida 37 running buddies and friends");
  await create.getByRole("button", { name: "Add a person" }).click();
  await create.getByLabel("Name", { exact: true }).first().fill("Beena");
  await create.getByRole("button", { name: /^Create( group)?$/ }).click();
  await expect(page).toHaveURL(/\/groups\//);
  const ex = await openAddExpense(page);
  await ex.getByLabel("Description", { exact: true }).fill("Cab");
  await ex.getByLabel("Amount", { exact: true }).fill("80");
  await saveExpense(page, ex);

  await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Home" }).click();
  await page.getByRole("main").getByRole("button", { name: "Settle up" }).last().click();
  const dialog = page.getByRole("dialog", { name: "Settle up" });
  await expect(dialog.locator("#scope")).toContainText("Vibes");
  await expect(dialog.getByLabel("Payer")).toContainText("Beena");
  await expect(dialog.getByLabel("Recipient")).toContainText("You");
  await expect(dialog.getByLabel("Amount", { exact: true })).toHaveValue("40.00");
  // Picking the person already on the other side swaps the two instead of leaving Beena -> Beena.
  await dialog.getByLabel("Recipient").click();
  await page.getByRole("option", { name: "Beena" }).click();
  await expect(dialog.getByLabel("Payer")).toContainText("You");
  await expect(dialog.getByLabel("Recipient")).toContainText("Beena");
  await dialog.getByLabel("Payer").click();
  await page.getByRole("option", { name: "Beena" }).click();
  await expect(dialog.getByLabel("Payer")).toContainText("Beena");
  await expect(dialog.getByLabel("Recipient")).toContainText("You");
  await expect(dialog.getByLabel("Amount", { exact: true })).toHaveValue("40.00");
  await dialog.getByRole("button", { name: "Record", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Nobody owes you.")).toBeVisible();
  // A long group name truncates instead of widening Home past the screen.
  expect(await page.evaluate(() => window.innerWidth)).toBe(await page.evaluate(() => document.documentElement.clientWidth));
});

test("mobile: a finger sliding across the month chart is followed below the axis and past both ends", async ({ page }) => {
  await signUp(page, "Mo Slide", `${uniq("sl")}@unsplit.test`);
  await page.getByRole("button", { name: "Start a group" }).click();
  const create = page.getByRole("dialog");
  await create.getByPlaceholder(/Lisbon trip/).fill("Flat");
  await create.getByRole("button", { name: "Add a person" }).click();
  await create.getByLabel("Name", { exact: true }).first().fill("Roomie");
  await create.getByRole("button", { name: /^Create( group)?$/ }).click();
  await expect(page).toHaveURL(/\/groups\//);

  // A bar at each end of the chart's six months, for a finger to land on.
  const now = new Date();
  const oldest = new Date(now.getFullYear(), now.getMonth() - 5, 15);
  for (const date of [oldest, now]) {
    const ex = await openAddExpense(page);
    await ex.getByLabel("Description", { exact: true }).fill("Rent");
    await ex.getByLabel("Amount", { exact: true }).fill("1200");
    await ex.getByLabel("Date", { exact: true }).fill([date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, "0")).join("-"));
    await saveExpense(page, ex);
  }

  await page.goto("/charts");
  const chart = page.locator("figure").first();
  const bars = chart.locator(".recharts-bar-rectangle path");
  await expect(bars.first()).toBeVisible();
  await chart.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  const plot = (await chart.locator(".recharts-cartesian-grid").boundingBox())!;
  const below = plot.y + plot.height + 40;
  const month = (d: Date) => d.toLocaleString("en-US", { month: "long" }) + (d.getFullYear() === now.getFullYear() ? "" : ` ${d.getFullYear()}`);

  /** The headline, the lit bar and the lane are all on this end of the chart. */
  const expectOn = async (end: "oldest" | "newest") => {
    const [lit, dimmed] = end === "oldest" ? [bars.first(), bars.last()] : [bars.last(), bars.first()];
    await expect(chart.getByText(month(end === "oldest" ? oldest : now), { exact: true })).toBeVisible();
    await expect(lit).toHaveAttribute("fill-opacity", "1");
    await expect(dimmed).toHaveAttribute("fill-opacity", "0.4");
    const lane = (await chart.locator("[data-lane]").boundingBox())!;
    expect(Math.floor(((lane.x + lane.width / 2 - plot.x) / plot.width) * 6)).toBe(end === "oldest" ? 0 : 5);
  };

  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", x = 0, y = 0) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  /** Lands on a bar, slides sideways off it, then drifts below the axis on the way to `to`. */
  const slide = async (from: typeof bars, to: number) => {
    // once the bars have grown in: until then each redraw swaps them, and there may be none to measure
    let bar = await from.boundingBox();
    await expect.poll(async () => {
      const last = bar;
      bar = await from.boundingBox();
      return bar !== null && bar.height > 0 && bar.y === last?.y && bar.height === last.height;
    }, { intervals: [100] }).toBe(true);
    if (!bar) throw new Error("no bar to land on");
    const x = bar.x + bar.width / 2, y = bar.y + bar.height / 2;
    await touch("touchStart", x, y);
    for (let i = 1; i <= 20; i++) {
      await touch("touchMove", x + ((to - x) * i) / 20, i <= 5 ? y : y + ((below - y) * (i - 5)) / 15);
      // a frame between moves, as from a finger: the chart redraws, and swaps its bars, between them
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(done)));
    }
  };

  await slide(bars.last(), plot.x - 10);
  await expectOn("oldest");
  await touch("touchEnd");
  await expectOn("oldest"); // the month stays picked once the finger lifts
  await slide(bars.first(), plot.x + plot.width + 6);
  await expectOn("newest");
  await touch("touchEnd");
  await expectOn("newest");
});
