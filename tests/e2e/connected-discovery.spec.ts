import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("directory opens optional connections and preserves its search context", async ({
  page,
}) => {
  await page.goto("/en/services?municipality=091");
  await expect(page.locator(".network-canvas")).toHaveCount(0);
  await page
    .getByRole("link", { name: /View connections/ })
    .first()
    .click();
  await expect(page).toHaveURL(/municipality=091.*service=/);
  const panel = page.getByRole("complementary", {
    name: "Selected connection details",
  });
  await expect(
    panel.getByRole("link", { name: /Open official service/ }),
  ).toHaveAttribute("href", /^https:/);
  for (const theme of ["light", "dark"]) {
    await page.evaluate(
      (t) => document.documentElement.setAttribute("data-theme", t),
      theme,
    );
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
  await page
    .getByRole("link", { name: "Close connections and return to results" })
    .click();
  await expect(page.locator(".network-canvas")).toHaveCount(0);
  await page.goto("/en/statistics/explore?area=KU091&q=library");
  await expect(page).toHaveURL(/en\/services\?municipality=091&q=library/);
  await expect(
    page.getByRole("link", { name: /Connected Finland/ }),
  ).toHaveCount(0);
});
