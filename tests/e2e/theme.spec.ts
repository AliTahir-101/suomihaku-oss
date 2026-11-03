import { chooseTheme } from "./theme-helper";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("system theme, explicit preference, persistence and dark accessibility", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/en");
  const control = page.getByRole("button", { name: /^Appearance:/ });
  await expect(control).toHaveAttribute("data-preference", "system");
  const scheme = () =>
    page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
  expect(await scheme()).toBe("dark");
  await chooseTheme(page, "light");
  expect(await scheme()).toBe("light");
  await page.reload();
  await expect(control).toHaveAttribute("data-preference", "light");
  expect(await scheme()).toBe("light");
  await chooseTheme(page, "dark");
  await page.emulateMedia({ colorScheme: "light" });
  for (const path of ["/en", "/en/statistics", "/en/about"]) {
    await page.goto(path);
    await expect(control).toHaveAttribute("data-preference", "dark");
    expect(await scheme()).toBe("dark");
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
          .analyze()
      ).violations,
    ).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.goto("/en");
  await page.screenshot({
    path: `test-results/${info.project.name}-dark.png`,
    fullPage: true,
    caret: "initial",
  });
  await chooseTheme(page, "system");
  expect(await scheme()).toBe("light");
  await page.emulateMedia({ colorScheme: "dark" });
  expect(await scheme()).toBe("dark");
  await control.focus();
  await expect(control).toBeFocused();
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(
    await page
      .locator(".theme-sun")
      .evaluate((el) => getComputedStyle(el).transitionDuration),
  ).toBe("0s");
  expect(
    await page.evaluate(() => localStorage.getItem("suomihaku-theme-v1")),
  ).toBeNull();
  expect(errors).toEqual([]);
});

test("blocked storage does not break appearance controls", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("Storage disabled");
      },
    });
  });
  await page.goto("/en");
  await chooseTheme(page, "dark");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await chooseTheme(page, "light");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("system dark rendering works without JavaScript", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    colorScheme: "dark",
  });
  const page = await context.newPage();
  await page.goto(`${baseURL}/en`);
  expect(
    await page.evaluate(
      () => getComputedStyle(document.documentElement).colorScheme,
    ),
  ).toBe("dark");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Get to know Finland. Find your footing.",
  );
  await context.close();
});
test("appearance syncs across tabs and ignores invalid stored values", async ({
  page,
  context,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("suomihaku-theme-v1", "invalid"),
  );
  await page.goto("/en");
  await expect(
    page.getByRole("button", { name: /^Appearance:/ }),
  ).toHaveAttribute("data-preference", "system");
  const other = await context.newPage();
  await other.goto("/en");
  await chooseTheme(page, "dark");
  await expect(
    other.getByRole("button", { name: /^Appearance:/ }),
  ).toHaveAttribute("data-preference", "dark");
  await chooseTheme(other, "light");
  await expect(
    page.getByRole("button", { name: /^Appearance:/ }),
  ).toHaveAttribute("data-preference", "light");
  await other.close();
});
test("a slow tab reconciles preference changes before hydration", async ({
  page,
  context,
}) => {
  await page.goto("/en");
  await expect(
    page.getByRole("button", { name: /^Appearance:/ }),
  ).toBeEnabled();
  const other = await context.newPage();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await other.route("**/_next/static/**/*.js", async (route) => {
    await gate;
    await route.continue();
  });
  try {
    await other.goto("/en", { waitUntil: "commit" });
    await expect(
      other.getByRole("button", { name: /^Appearance:/ }),
    ).toBeDisabled();
    await chooseTheme(page, "dark");
    release();
    await expect(
      other.getByRole("button", { name: /^Appearance:/ }),
    ).toBeEnabled();
    await expect(
      other.getByRole("button", { name: /^Appearance:/ }),
    ).toHaveAttribute("data-preference", "dark");
  } finally {
    release();
    await other.close();
  }
});
