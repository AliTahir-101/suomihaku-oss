import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("Explore navigation works with keyboard, themes and narrow screens", async ({
  page,
}) => {
  await page.goto("/en/services");
  for (const theme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: theme });
    await page.evaluate(
      (value) => document.documentElement.setAttribute("data-theme", value),
      theme,
    );
    const button = page.getByRole("button", {
      name: "Explore Finland",
      exact: true,
    });
    const compact = await button.isVisible();
    if (compact) {
      await button.click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).not.toBeVisible();
      await expect(button).toBeFocused();
      await button.click();
    }
    const nav = compact
      ? page.getByRole("dialog").getByRole("navigation")
      : page.locator(".explore-rail nav");
    await expect(nav.getByRole("link")).toHaveCount(3);
    await expect(
      nav.getByRole("link", { name: /Find services/ }),
    ).toHaveAttribute("aria-current", "page");
    const audit = await new AxeBuilder({ page })
      .include(compact ? ".explore-drawer" : ".explore-rail")
      .analyze();
    expect(audit.violations).toEqual([]);
    if (compact)
      await page.getByRole("button", { name: "Close Explore menu" }).click();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBeTruthy();
  }
  const button = page.getByRole("button", {
    name: "Explore Finland",
    exact: true,
  });
  if (await button.isVisible()) await button.click();
  const nav = (await page.getByRole("dialog").isVisible())
    ? page.getByRole("dialog").getByRole("navigation")
    : page.locator(".explore-rail nav");
  await nav.getByRole("link", { name: /Population & languages/ }).click();
  await expect(page).toHaveURL(/\/en\/statistics$/);
  await expect(page.getByRole("dialog")).not.toBeVisible();
});
