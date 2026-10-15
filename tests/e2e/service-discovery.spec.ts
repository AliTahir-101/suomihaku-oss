import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { chooseOption } from "./select-helper";
import { chooseTheme } from "./theme-helper";
test.setTimeout(90000);
test("discover help using declared category, municipality and language", async ({
  page,
}) => {
  await page.goto("/en/services");
  await chooseOption(
    page.getByRole("combobox", {
      name: "What do you need help with?",
      exact: true,
    }),
    "work",
  );
  await chooseOption(
    page.getByRole("combobox", { name: "Municipality", exact: true }),
    "091",
  );
  await chooseOption(
    page.getByRole("combobox", { name: "Service language", exact: true }),
    "en",
  );
  await page
    .getByRole("button", { name: "Search services", exact: true })
    .click();
  await expect(page).toHaveURL(/category=work/);
  await expect(page).toHaveURL(/serviceLanguage=en/);
  await expect(page).toHaveURL(/municipality=091/);
  await expect(page.locator(".service-card").first()).toBeVisible();
  const cards = page.locator(".service-card");
  for (const card of await cards.all())
    await expect(
      card.locator("p").filter({ hasText: "Declared service languages:" }),
    ).toContainText("English");
  const next = page.locator('.service-pagination a[rel="next"]');
  await expect(next).toHaveAttribute(
    "href",
    /category=work.*serviceLanguage=en.*page=2/,
  );
  await next.click();
  await expect(page).toHaveURL(/page=2/);
  await page
    .getByRole("link", { name: "View connections →", exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(/serviceLanguage=en/);
  await expect(page.locator("#service-connections")).toBeVisible();
  await page
    .getByRole("link", {
      name: "Close connections and return to results",
      exact: true,
    })
    .click();
  await expect(page.locator(".service-search")).toBeVisible();
  for (const theme of ["light", "dark"] as const) {
    await chooseTheme(page, theme);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
    expect(
      (
        await new AxeBuilder({ page })
          .include(".service-search")
          .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
          .analyze()
      ).violations,
    ).toEqual([]);
  }
  await page.goto(
    "/en/services?category=work&municipality=091&serviceLanguage=hi",
  );
  await expect(
    page.getByRole("status").filter({ hasText: "No services match" }),
  ).toBeVisible();
  await page.goto("/en/services?category=made-up");
  // Streamed Next.js responses may send headers before notFound resolves.
  await expect(page.getByRole("heading", { name: "This page isn't here." })).toBeVisible();
  await expect(page.locator(".service-card")).toHaveCount(0);
});
