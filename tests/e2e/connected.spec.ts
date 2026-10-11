import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("connected explorer links nodes, years and municipality values accessibly", async ({
  page,
}) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/en/statistics/explore?area=KU837");
  await expect(
    page.getByRole("heading", { name: "Connected Finland." }),
  ).toBeVisible();
  const panel = page.getByRole("complementary", {
    name: "Selected connection details",
  });
  const graph = page.getByRole("region", { name: "Interactive connections" });
  const canvas = graph.locator(".network-canvas");
  await expect(canvas).toHaveAttribute("data-ready", "true");
  expect(Number(await canvas.getAttribute("data-node-count"))).toBeGreaterThan(
    300,
  );
  await page.getByLabel("Choose a node").selectOption({ label: "Residents" });
  await expect(panel.locator(".connected-value")).toHaveText("263,337");
  await page.getByLabel("Statistics year").selectOption("2020");
  await expect(panel.locator(".connected-value")).toHaveText("241,009");
  await page.getByLabel("Choose a node").selectOption({ label: "Ages 65+" });
  await expect(
    panel.getByRole("heading", { name: "Ages 65+", exact: true }),
  ).toBeVisible();
  await panel.locator("[data-point]").first().focus();
  await expect(panel.getByRole("tooltip")).toBeVisible();
  await panel.locator("[data-point]").last().press("Enter");
  await expect(page.getByLabel("Statistics year")).toHaveValue("2025");
  await graph.getByRole("button", { name: "Zoom in" }).click();
  await graph.getByRole("button", { name: "Fit network" }).click();
  await panel.getByRole("button", { name: "Filters", exact: true }).click();
  await panel.getByRole("checkbox", { name: /Annual values/ }).uncheck();
  await expect(graph.locator(".network-caption")).toContainText(
    "visible nodes",
  );
  await panel.getByText("Forces & display", { exact: true }).click();
  await panel.getByRole("button", { name: "Arrange network" }).click();
  await page.getByLabel("Find a node").fill("Helsinki");
  await expect(page.getByLabel("Choose a node").locator("option")).toHaveCount(
    2,
  );
  await page.getByLabel("Choose a node").selectOption("place:KU091");
  await expect(page).toHaveURL(/area=KU091/);
  await page.getByLabel("Find a node").fill("");
  await page.getByLabel("Explore a municipality").selectOption("KU091");
  await page.getByRole("button", { name: "Explore", exact: true }).click();
  await expect(page).toHaveURL(/area=KU091/);
  const serviceOption = await page
    .getByLabel("Choose a node")
    .locator('option[value^="service:"]')
    .first()
    .getAttribute("value");
  expect(serviceOption).toBeTruthy();
  await page.getByLabel("Choose a node").selectOption(serviceOption!);
  await expect(
    panel.getByRole("link", { name: "Open official service" }),
  ).toHaveAttribute("href", /^https:\/\/www.suomi.fi\/services\//);
  await expect(
    panel.locator(".service-connections article").first(),
  ).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByLabel("Appearance").selectOption("dark");
  await page.emulateMedia({ reducedMotion: "reduce" });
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
  await page.getByLabel("Explore a municipality").selectOption("KU091");
  await page.getByRole("button", { name: "Explore", exact: true }).click();
  await expect(page).toHaveURL(/area=KU091/);
  await context.close();
});
