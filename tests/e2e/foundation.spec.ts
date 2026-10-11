import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("public navigation, accessibility and honest preview", async ({
  page,
}, testInfo) => {
  const browserErrors: string[] = [];
  const externalRequests: string[] = [];
  page.on("pageerror", (error) => browserErrors.push(error.message));
  page.on("request", (request) => {
    if (!["127.0.0.1", "localhost"].includes(new URL(request.url()).hostname))
      externalRequests.push(request.url());
  });
  for (const [path, heading] of [
    ["/en", "Life in Finland."],
    ["/en/statistics", "A place for your next chapter."],
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      heading,
    );
    await expect(
      page.getByText("Development preview", { exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const accessibility = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(accessibility.violations).toEqual([]);
  }
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "Search", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", {
      name: "What would you like to know about Finland?",
    }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Something helpful is brewing" }),
  ).toBeDisabled();
  await page.screenshot({
    path: `test-results/${testInfo.project.name}-search.png`,
    fullPage: true,
  });
  expect(browserErrors).toEqual([]);
  expect(externalRequests).toEqual([]);
});
test("keyboard skip link, locale selection, not found and headers", async ({
  page,
  request,
}) => {
  await page.goto("/en");
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to content" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();
  await page.getByRole("link", { name: "Suomi", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "fi");
  await page.getByRole("link", { name: "English", exact: true }).click();
  await expect(
    page.getByRole("link", { name: "Businesses", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Business sign-in", exact: true }),
  ).toHaveCount(0);
  expect((await request.get("/en/businesses")).status()).toBe(404);
  expect((await request.get("/fi")).status()).toBe(200);
  const missing = await request.get("/en/does-not-exist");
  expect(missing.status()).toBe(404);
  const health = await request.get("/api/health");
  expect(health.status()).toBe(200);
  expect(health.headers()["cache-control"]).toContain("no-store");
  expect(health.headers()["x-content-type-options"]).toBe("nosniff");
  expect(health.headers()["x-frame-options"]).toBe("DENY");
  expect(health.headers()["content-security-policy"]).toContain(
    "frame-ancestors 'none'",
  );
});
test("reduced motion preference", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/en");
  expect(
    await page.evaluate(
      () => getComputedStyle(document.documentElement).scrollBehavior,
    ),
  ).toBe("auto");
});

test("floating back-to-top link returns to the header", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/en/statistics");
  const link = page.getByRole("link", { name: "Back to top" });
  await page.getByRole("contentinfo").scrollIntoViewIfNeeded();
  await expect(link).toHaveCSS("position", "fixed");
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
  await link.click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(5);
  await expect(page.locator("#page-top")).toBeFocused();
});
