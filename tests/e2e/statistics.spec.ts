import { chooseOption } from "./select-helper";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("municipality map, exact tables, year filters and accessible themes", async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.goto("/en/statistics");
  await expect(
    page.getByRole("heading", { name: "A place for your next chapter." }),
  ).toBeVisible();
  await expect(page.getByLabel("Municipality", { exact: true })).toBeVisible();
  const spacing = await page.locator(".named-languages").evaluate((el) => ({
    top: el.getBoundingClientRect().top,
    previousBottom: el.previousElementSibling!.getBoundingClientRect().bottom,
  }));
  expect(spacing.top - spacing.previousBottom).toBeGreaterThanOrEqual(24);

  await chooseOption(page.getByLabel("Municipality", { exact: true }), "KU837");
  const area = page.getByRole("region", { name: "Selected area statistics" });
  await expect(
    area.getByRole("heading", { name: "Tampere", exact: true }),
  ).toBeVisible();
  await expect(area.locator(".population-number")).toHaveText("263,337");
  await chooseOption(page.getByLabel("Reference year"), "2020");
  await expect(area.locator(".population-number")).toHaveText("241,009");
  await expect(area.locator(".area-changes")).toContainText("Unavailable");
  await chooseOption(page.getByLabel("Map measure"), "population");
  await expect(
    page.getByRole("region", { name: "Municipality map" }),
  ).toContainText("not density");
  await chooseOption(page.getByLabel("Reference year"), "2025");
  await page.locator('[data-area="KU148"]').click();
  await expect(
    area.getByRole("heading", { name: "Inari", exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("Municipality", { exact: true })).toHaveValue(
    "Hämeenlinna",
  );
  await page
    .getByText("Open the full comparison table", { exact: true })
    .click();
  await expect(
    page
      .getByRole("region", { name: "Municipality comparison" })
      .locator("tbody tr"),
  ).toHaveCount(308);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("statistics retain exact values without JavaScript", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(
    (process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000") + "/en/statistics",
  );
  await page
    .getByRole("link", {
      name: "View this page without animations or JavaScript",
    })
    .click();
  await page.getByText(/^Exact values for /).click();
  await expect(
    page.getByRole("table", { name: /Population and annual change/ }),
  ).toBeVisible();
  await expect(page.locator(".statistics-provenance")).toContainText(
    "Statistics Finland",
  );
  await expect(
    page
      .getByRole("region", { name: "Age groups", exact: true })
      .getByRole("table")
      .first(),
  ).toBeVisible();
  await expect(
    page
      .getByRole("region", { name: "Registered mother tongue", exact: true })
      .getByRole("table")
      .first(),
  ).toBeVisible();
  await context.close();
});

test("demographic map layers, profiles, trends and exact comparisons", async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.goto("/en/statistics");
  await chooseOption(page.getByLabel("Municipality", { exact: true }), "SSS");
  const age = page.getByRole("region", { name: "Age groups", exact: true });
  const language = page.getByRole("region", {
    name: "Registered mother tongue",
    exact: true,
  });
  await expect(age.getByRole("row", { name: "Under 15 14.3%" })).toBeVisible();
  await chooseOption(page.getByLabel("Map measure"), "age:vaesto_yli64_p");
  const map = page.getByRole("region", {
    name: "Municipality map",
    exact: true,
  });
  await expect(map.locator('[aria-live="polite"]')).toContainText("23.8%");
  await chooseOption(page.getByLabel("Reference year"), "2024");
  await expect(
    language.getByRole("row").filter({ hasText: "Other mother tongues" }),
  ).toContainText("610,148");
  await chooseOption(
    page.getByLabel("Map measure"),
    "language:vaesto_kieli_ulk",
  );
  await expect(map.locator('[aria-live="polite"]')).toContainText("10.83%");
  await chooseOption(page.getByLabel("Language trend"), "vaesto_kieli_se");
  await expect(
    language.getByRole("heading", { name: "Sámi over time" }),
  ).toBeVisible();
  await chooseOption(
    page.getByLabel("Age trend", { exact: true }),
    "vaesto_alle15_p",
  );
  await expect(
    age.getByRole("heading", { name: "Under 15 over time" }),
  ).toBeVisible();
  await chooseOption(page.getByLabel("Municipality", { exact: true }), "KU148");
  await expect(age).toContainText("Inari · 31 December 2024");
  await page
    .getByText("Open the full comparison table", { exact: true })
    .click();
  const comparison = page.getByRole("region", {
    name: "Municipality comparison",
  });
  await expect(
    comparison.getByRole("columnheader", {
      name: "Other mother tongues (% of residents)",
    }),
  ).toBeVisible();
  await expect(comparison.locator("tbody tr")).toHaveCount(308);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("chart details support focus, hover, tap and dismissal without native hover labels", async ({
  page,
}, info) => {
  await page.goto("/en/statistics");
  await expect(
    page.getByRole("button", { name: /^Appearance:/ }),
  ).toBeEnabled();
  await expect(page.locator(".chart-interaction svg title")).toHaveCount(0);
  const age = page.getByRole("region", { name: "Age groups", exact: true });
  const segment = age.getByRole("button", { name: /Under 15:.*Show trend/ });
  await segment.focus();
  await expect(age.getByRole("tooltip")).toContainText("Under 15");
  await expect(age.getByRole("tooltip")).toContainText("of residents");
  await page.keyboard.press("Escape");
  await expect(age.getByRole("tooltip")).toHaveCount(0);
  const point = age.locator(".trend-dot").last();
  if (info.project.name === "mobile") await point.tap();
  else await point.hover();
  await expect(age.getByRole("tooltip")).toContainText("2025");
  await expect(age.getByRole("tooltip")).toContainText("Helsinki");
  await point.focus();
  await expect(point).toHaveAttribute("aria-describedby", /.+/);
  await page.keyboard.press("Escape");
  await expect(age.getByRole("tooltip")).toHaveCount(0);
  const population = page.getByRole("region", {
    name: "Selected area statistics",
  });
  await population.locator(".trend-dot").last().focus();
  await expect(population.getByRole("tooltip")).toContainText("residents");
  await page
    .getByRole("heading", { name: "A place for your next chapter." })
    .click();
  await expect(page.getByRole("tooltip")).toHaveCount(0);
});

test("map and line details stay outside the plot; bars expose details", async ({
  page,
}, info) => {
  await page.goto("/en/statistics");
  await expect(
    page.getByRole("button", { name: /^Appearance:/ }),
  ).toBeEnabled();
  const map = page.getByRole("region", {
    name: "Municipality map",
    exact: true,
  });
  const municipality = map.locator('[data-area="KU148"]');
  await municipality.click();
  await expect(map.getByRole("tooltip")).toContainText("Inari");
  const tip = await map.getByRole("tooltip").boundingBox();
  const plot = await map.locator("svg").boundingBox();
  expect(tip!.y + tip!.height).toBeLessThanOrEqual(plot!.y);
  await map.locator('[data-area="KU091"]').click();
  await expect(page.getByLabel("Municipality", { exact: true })).toHaveValue(
    "Helsinki",
  );
  const area = page.getByRole("region", { name: "Selected area statistics" });
  await area.locator(".trend-dot").last().focus();
  // Read both rectangles in one frame: mobile focus can scroll between awaits.
  const gap = await area.evaluate((element) => {
    const tip = element
      .querySelector('[role="tooltip"]')!
      .getBoundingClientRect();
    const plot = element.querySelector("svg")!.getBoundingClientRect();
    return plot.top - tip.bottom;
  });
  expect(gap).toBeGreaterThanOrEqual(0);
  const languages = page.getByRole("region", {
    name: "Named mother tongues",
    exact: true,
  });
  const bar = languages.locator(".language-history [data-point]").last();
  if (info.project.name === "mobile") await bar.tap();
  else await bar.hover();
  await expect(languages.getByRole("tooltip")).toContainText("Urdu");
  await expect(languages.getByRole("tooltip")).toContainText("1,883 residents");
  await bar.focus();
  await page.keyboard.press("Escape");
  await expect(languages.getByRole("tooltip")).toHaveCount(0);
  await page.goto("/en/statistics/origins");
  const rank = page.locator(".origin-bars [data-point]").first();
  await rank.focus();
  await expect(page.getByRole("tooltip")).toContainText("moves");
  await page.locator(".origin-trend [data-point]").last().focus();
  await expect(
    page
      .getByRole("region", { name: "Selected country trend" })
      .getByRole("tooltip"),
  ).toContainText("2025");
});

test("map measures expose different units and age shares disclose count limitation", async ({
  page,
}) => {
  await page.goto("/en/statistics");
  const measure = page.getByRole("combobox", {
    name: "Map measure",
    exact: true,
  });
  const summary = page.locator(".map-selection-summary");
  await expect(summary).toContainText("Annual population growth");
  await expect(summary).toContainText("%");
  const before = await page.locator('[data-area="KU091"]').getAttribute("fill");
  await chooseOption(measure, "population");
  await expect(summary).toContainText("Population count");
  await expect(summary).toContainText("residents");
  expect(
    await page.locator('[data-area="KU091"]').getAttribute("fill"),
  ).not.toBe(before);
  await expect(
    page.getByRole("region", { name: "Age groups", exact: true }),
  ).toContainText("not exact counts");
});

test("optional group comparisons preserve default trends and accessible yearly details", async ({
  page,
}) => {
  await page.goto("/en/statistics");
  for (const title of ["Age groups", "Registered mother tongue"]) {
    const section = page.getByRole("region", { name: title, exact: true });
    await expect(
      section.getByRole("group", {
        name: "Compare group shares over time",
        exact: true,
      }),
    ).toHaveCount(0);
    await section
      .getByRole("button", { name: "Compare groups with a line chart" })
      .click();
    const comparison = section.getByRole("group", {
      name: "Compare group shares over time",
      exact: true,
    });
    await expect(comparison).toBeVisible();
    const year = comparison.locator("[data-point]").first();
    await page.mouse.move(0, 0);
    await year.focus();
    await expect(section.getByRole("tooltip")).toContainText(
      "Share of residents",
    );
    await expect(section.getByRole("tooltip")).toContainText(
      title === "Age groups" ? "Under 15" : "Finnish",
    );
    await page.keyboard.press("Escape");
    await expect(section.getByRole("tooltip")).toHaveCount(0);
    await section.getByLabel("Focus the scale on these values").check();
    await expect(section).toContainText("(focused range)");
    await section
      .getByText("Compare groups: exact yearly values", { exact: true })
      .click();
    await expect(
      section.getByRole("table", { name: /Share of residents/ }),
    ).toBeVisible();
    await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
    expect(
      (await new AxeBuilder({ page }).include(".comparison-trends").analyze())
        .violations,
    ).toEqual([]);
    await page.emulateMedia({ colorScheme: "light" });
    expect(
      (await new AxeBuilder({ page }).include(".comparison-trends").analyze())
        .violations,
    ).toEqual([]);
    await section
      .getByRole("button", { name: "Show single-group trend" })
      .click();
    await expect(comparison).toHaveCount(0);
  }
});
