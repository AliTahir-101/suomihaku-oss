import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("connected explorer links nodes, years and municipality values accessibly", async ({
  page,
  isMobile,
}) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/en/statistics/explore?area=KU837");
  await expect(
    page.getByRole("heading", { name: "Connected Finland." }),
  ).toBeVisible();
  const legend = page.getByRole("region", { name: "Graph colour legend" });
  await expect(legend).toContainText("Residents · 2025 · residents");
  await legend.getByText("Exact municipality values", { exact: true }).click();
  await expect(
    legend.getByRole("row", { name: "Tampere 263,337", exact: true }),
  ).toBeVisible();
  await legend.getByText("Exact municipality values", { exact: true }).click();
  const panel = page.getByRole("complementary", {
    name: "Selected connection details",
  });
  const graph = page.getByRole("region", { name: "Interactive connections" });
  const canvas = graph.locator(".network-canvas");
  await expect(canvas).toHaveAttribute("data-ready", "true");
  expect(Number(await canvas.getAttribute("data-node-count"))).toBeGreaterThan(
    300,
  );
  await page
    .getByLabel("What would you like to know?")
    .selectOption({ label: "Residents" });
  await expect(panel.locator(".connected-value")).toHaveText("263,337");
  await page.getByLabel("Statistics year").selectOption("2020");
  await expect(panel.locator(".connected-value")).toHaveText("241,009");
  await page
    .getByLabel("What would you like to know?")
    .selectOption({ label: "Ages 65+" });
  await expect(
    panel.getByRole("heading", { name: "Ages 65+", exact: true }),
  ).toBeVisible();
  await panel.locator("[data-point]").first().focus();
  await expect(panel.getByRole("tooltip")).toBeVisible();
  await panel.locator("[data-point]").last().press("Enter");
  await expect(page.getByLabel("Statistics year")).toHaveValue("2025");
  const controls = panel.locator(".network-panel-controls");
  await expect(legend).toContainText("Ages 65+ · 2025 · % of residents");
  const controlOffset = () =>
    controls.evaluate(
      (el) =>
        el.getBoundingClientRect().top -
        el.parentElement!.getBoundingClientRect().top,
    );
  const controlTop = await controlOffset();
  const scrollable = panel.getByRole("region", { name: "Explorer details" });
  await scrollable.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  expect(await controlOffset()).toBeCloseTo(controlTop, 0);
  expect(await scrollable.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await scrollable.evaluate((el) => {
    el.scrollTop = 0;
  });
  const zoomBefore = Number(await canvas.getAttribute("data-zoom"));
  await graph.getByRole("button", { name: "Zoom in" }).click();
  expect(Number(await canvas.getAttribute("data-zoom"))).toBeGreaterThan(
    zoomBefore * 1.3,
  );
  expect(Number(await canvas.getAttribute("data-zoom"))).toBeLessThan(
    zoomBefore * 1.5,
  );
  const motion = graph.getByRole("button", { name: "Gentle motion" });
  await expect(canvas).toHaveAttribute("data-motion-sample", /.+/);
  const moving = await canvas.getAttribute("data-motion-sample");
  await expect
    .poll(() => canvas.getAttribute("data-motion-sample"))
    .not.toBe(moving);
  await motion.click();
  await expect(motion).toHaveAttribute("aria-pressed", "false");
  const stopped = await canvas.getAttribute("data-motion-sample");
  await page.waitForTimeout(200);
  expect(await canvas.getAttribute("data-motion-sample")).toBe(stopped);
  await motion.click();
  await expect(motion).toHaveAttribute("aria-pressed", "true");
  await graph.getByRole("button", { name: "Fit network" }).click();
  if (!isMobile) {
    await canvas.hover();
    await page.waitForTimeout(300);
    const wheelStart = Number(await canvas.getAttribute("data-zoom"));
    await page.mouse.wheel(0, -100);
    await expect
      .poll(async () => Number(await canvas.getAttribute("data-zoom")))
      .toBeGreaterThan(wheelStart * 1.35);
    expect(Number(await canvas.getAttribute("data-zoom"))).toBeLessThan(
      wheelStart * 1.48,
    );
  }
  for (let step = 0; step < 7; step++)
    await graph.getByRole("button", { name: "Zoom in" }).click();
  await expect(canvas).toHaveAttribute("data-labels", "visible");
  await graph.getByRole("button", { name: "Fit network" }).click();
  await panel
    .getByRole("button", { name: "Display options", exact: true })
    .click();
  await panel.getByRole("checkbox", { name: /Annual values/ }).uncheck();
  await expect(graph.locator(".network-caption")).toContainText(
    "visible points",
  );
  await panel.getByText("Adjust spacing", { exact: true }).click();
  await panel.getByRole("button", { name: "Rearrange points" }).click();
  await expect(page.getByLabel("Find a node")).toHaveCount(0);
  await expect(page.getByLabel("Choose a node")).toHaveCount(0);
  await page.getByLabel("Choose a place").selectOption("KU091");
  await page
    .getByRole("button", { name: "Show this place", exact: true })
    .click();
  await expect(page).toHaveURL(/area=KU091/);
  const serviceOption = await page
    .getByLabel("What would you like to know?")
    .locator('option[value^="service:"]')
    .first()
    .getAttribute("value");
  expect(serviceOption).toBeTruthy();
  await page
    .getByLabel("What would you like to know?")
    .selectOption(serviceOption!);
  await expect(
    panel.getByRole("link", { name: "Open official service" }),
  ).toHaveAttribute("href", /^https:\/\/www.suomi.fi\/services\//);
  await expect(
    panel.locator(".service-connections article").first(),
  ).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByLabel("Appearance").selectOption("light");
  await expect(canvas).toHaveAttribute("data-graph-theme", "light");
  await expect(graph).toHaveCSS("background-color", "rgb(241, 247, 250)");
  await page.getByLabel("Appearance").selectOption("dark");
  await expect(canvas).toHaveAttribute("data-graph-theme", "dark");
  await expect(graph).toHaveCSS("background-color", "rgb(5, 8, 13)");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(motion).toBeDisabled();
  await expect(motion).toHaveAttribute("aria-pressed", "false");
  await expect(canvas).toHaveCSS("animation-name", "none");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});
test("connected explorer retains values and municipality form without JavaScript", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(
    (process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000") +
      "/en/statistics/explore?area=KU837",
  );
  await page
    .getByText("Explore as a list and see values", { exact: true })
    .click();
  await expect(
    page.getByRole("row", { name: "Residents 263,337 residents" }),
  ).toBeVisible();
  await page.getByLabel("Choose a place").selectOption("KU091");
  await page
    .getByRole("button", { name: "Show this place", exact: true })
    .click();
  await expect(page).toHaveURL(/area=KU091/);
  await context.close();
});
