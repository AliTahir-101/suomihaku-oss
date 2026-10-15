import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { chooseOption } from "./select-helper";
test("searchable selectors filter, cancel, use keyboard and submit stored values", async ({
  page,
}) => {
  await page.goto("/en/services?municipality=091&q=library");
  const control = page.getByRole("combobox", {
    name: "Municipality",
    exact: true,
  });
  await expect(control).toHaveValue("Helsinki");
  await control.scrollIntoViewIfNeeded();
  await control.click();
  await control.fill("zzzznotaplace");
  await expect(
    page.getByRole("status").filter({ hasText: "No matches" }),
  ).toBeVisible();
  await control.press("Escape");
  await expect(control).toHaveValue("Helsinki");
  await control.scrollIntoViewIfNeeded();
  await control.click();
  await control.fill("tamp");
  await expect(page.getByRole("option")).toHaveCount(1);
  await control.press("ArrowDown");
  await control.press("Enter");
  await expect(control).toHaveValue("Tampere");
  await page
    .getByRole("button", { name: "Search services", exact: true })
    .click();
  await expect(page).toHaveURL(/municipality=837/);
  await expect(control).toHaveValue("Tampere");
  await control.scrollIntoViewIfNeeded();
  await control.click();
  await control.fill("hels");
  await control.press("Tab");
  await expect(control).toHaveValue("Tampere");
  for (const theme of ["light", "dark"]) {
    await page.evaluate(
      (t) => document.documentElement.setAttribute("data-theme", t),
      theme,
    );
    await control.click();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    const bounds = await page.locator(".searchable-popup").boundingBox();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(
      await page.evaluate(() => innerWidth),
    );
    await control.press("Escape");
  }
});
test("directory and origins submit searchable choices and controlled charts update", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.goto("/en/services");
  await chooseOption(
    page.getByRole("combobox", { name: "Municipality", exact: true }),
    "091",
  );
  await page
    .getByRole("button", { name: "Search services", exact: true })
    .click();
  await expect(page).toHaveURL(/municipality=091/);
  await page.goto("/en/statistics");
  await chooseOption(
    page.getByRole("combobox", { name: "Municipality", exact: true }),
    "KU837",
  );
  await expect(
    page.getByRole("combobox", { name: "Municipality", exact: true }),
  ).toHaveValue("Tampere");
  await chooseOption(
    page.getByRole("combobox", { name: "Map measure", exact: true }),
    "population",
  );
  await expect(page.locator(".map-selection-summary")).toContainText(
    "Population count",
  );
  await page.goto("/en/statistics/origins");
  await chooseOption(
    page.getByRole("combobox", { name: "Age group", exact: true }),
    "25-34",
  );
  await page.getByRole("button", { name: "Update view" }).click();
  await expect(page).toHaveURL(/age=25-34/);
});
test("explorer offers a real next step and selection remains clear in both themes", async ({
  page,
}) => {
  await page.goto("/en/services?municipality=091");
  const card = page.locator(".service-card").first();
  await expect(card.getByRole("heading").first()).not.toBeEmpty();
  await card.getByRole("link", { name: /View connections/ }).click();
  const panel = page.getByRole("complementary", {
    name: "Selected connection details",
  });
  await expect(
    panel.getByRole("link", { name: /Open official service/ }),
  ).toHaveAttribute("href", /^https:/);
  await expect(panel.locator(".connected-contact a").first()).toHaveAttribute(
    "href",
    /^(https?:|tel:)/,
  );
  for (const theme of ["light", "dark"]) {
    await page.evaluate(
      (t) => document.documentElement.setAttribute("data-theme", t),
      theme,
    );
    await panel
      .getByRole("button", { name: "Organisation", exact: true })
      .click();
    await expect(page.locator(".network-canvas")).toHaveAttribute(
      "data-selected-node",
      /^organization:/,
    );
    await expect(page.locator(".network-canvas")).toHaveAttribute(
      "data-selection-outline",
      "4",
    );
    await expect(
      panel.getByRole("heading", { name: "Who is behind this service?" }),
    ).toBeVisible();
  }
  await panel
    .getByRole("link", { name: "More from this organisation" })
    .click();
  await expect(page.locator(".discovery-related")).toContainText(
    "share the publisher",
  );
});

test("every statistics selector accepts a searched option", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.goto("/en/statistics");
  const controls = page.locator('input[role="combobox"]');
  await expect(controls.first()).toBeVisible();
  const count = await controls.count();
  expect(count).toBeGreaterThanOrEqual(5);
  for (let i = 0; i < count; i++) {
    const control = controls.nth(i);
    if (await control.isDisabled()) continue;
    const value = await control.evaluate((el) => {
      const s = el.parentElement!.querySelector("select")!;
      return Array.from(s.options).find(
        (o) => !o.disabled && o.value !== s.value,
      )?.value;
    });
    if (value !== undefined) await chooseOption(control, value);
  }
});
