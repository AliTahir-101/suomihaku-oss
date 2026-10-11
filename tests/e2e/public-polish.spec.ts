import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("public presentation, metadata and collapsed exact values", async ({
  page,
  request,
}) => {
  await page.goto("/en/statistics");
  const details = page.locator("details").filter({
    has: page.locator("summary", { hasText: /^Exact values for / }),
  });
  await expect(details).not.toHaveAttribute("open");
  await details.locator("summary").click();
  await expect(details.getByRole("table")).toBeVisible();
  await expect(page.locator(".site-footer")).toContainText(
    "Feel more at home in Finland.",
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "https://suomihaku.fi/en/statistics",
  );
  await expect(
    page.getByText("Open Connected Finland · interactive explorer →"),
  ).toHaveCount(0);
  for (const theme of ["light", "dark"]) {
    await page.evaluate(
      (value) => document.documentElement.setAttribute("data-theme", value),
      theme,
    );
    const style = await page
      .getByLabel("Municipality", { exact: true })
      .evaluate((el) => ({
        padding: getComputedStyle(el).paddingRight,
        image: getComputedStyle(el).backgroundImage,
      }));
    expect(parseFloat(style.padding)).toBeGreaterThanOrEqual(40);
    await expect(page.locator("svg.searchable-chevron").first()).toBeVisible();
  }
  await expect(
    page.locator(".site-footer a[href='mailto:contributor@example.test']"),
  ).toBeVisible();
  await expect(page.locator(".business-interest-note")).toContainText(
    "about future promotions and deal listings.",
  );
  const xml = await (await request.get("/sitemap.xml")).text();
  expect(xml.match(/<loc>/g)).toHaveLength(5);
  expect(xml).not.toMatch(
    /statistics\/explore|businesses|admin|signin|dashboard|\/fi\b|\/sv\b/,
  );
  expect(xml).toContain("https://suomihaku.fi/en/services");
});
test("services pagination preserves filters and fits both themes", async ({
  page,
}) => {
  await page.goto("/en/services?q=library");
  const nav = page.getByRole("navigation", { name: "Service results pages" });
  await expect(nav).toBeVisible();
  await expect(nav.getByText("← Previous", { exact: true })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  const next = nav.getByRole("link", { name: /Next/ });
  // Fixture datasets may fit a single page; live data exercises pagination too.
  if (await next.count()) {
    await expect(next).toHaveAttribute("href", /q=library/);
    await next.click();
    await expect(page).toHaveURL(/page=2/);
    await expect(page.getByLabel("Search service names")).toHaveValue(
      "library",
    );
    await expect(nav.locator('[aria-current="page"]')).toHaveText("2");
  }
  for (const theme of ["light", "dark"]) {
    await page.evaluate(
      (value) => document.documentElement.setAttribute("data-theme", value),
      theme,
    );
    expect(
      (await new AxeBuilder({ page }).include(".service-pagination").analyze())
        .violations,
    ).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
});
