import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test.skip(
  process.env.E2E_SERVICE_CONTACTS !== "1",
  "Requires populated local PTV data",
);

test("provider contacts are visible without expanding channels", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.goto("/en/services?municipality=091&q=library");
  const actions = page.locator(".service-contact-actions");
  await expect(actions.first()).toBeVisible({ timeout: 30000 });
  const link = actions.locator('a[href^="http"]').first();
  await expect(link).toBeVisible();
  await expect(link.locator("xpath=ancestor::details")).toHaveCount(0);
  for (const a of await actions.locator('a[href^="tel:"]').all())
    await expect(a).toHaveAttribute("href", /^tel:\+?\d{3,15}$/);
  const group = page.locator(".service-contact-group").first();
  await group.locator("summary").click();
  await expect(group.locator("details")).toHaveAttribute("open", "");
  for (const theme of ["light", "dark"]) {
    await page.evaluate(
      (t) => document.documentElement.setAttribute("data-theme", t),
      theme,
    );
    expect(
      (
        await new AxeBuilder({ page })
          .include(".service-contact-group")
          .analyze()
      ).violations,
    ).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 2,
      ),
    ).toBe(true);
  }
  await page
    .locator(".service-card")
    .first()
    .screenshot({ path: "artifacts/service-contact-review.png" });
});
