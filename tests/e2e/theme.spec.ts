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
  const control = page.getByRole("combobox", { name: "Appearance" });
  await expect(control).toHaveValue("system");
  const scheme = () =>
    page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
  expect(await scheme()).toBe("dark");
  await control.selectOption("light");
  expect(await scheme()).toBe("light");
  await page.reload();
  await expect(control).toHaveValue("light");
  expect(await scheme()).toBe("light");
  await control.selectOption("dark");
  await page.emulateMedia({ colorScheme: "light" });
  for (const path of [
    "/en",
    "/en/statistics",
    "/en/businesses",
    "/en/about",
    "/fi",
  ]) {
    await page.goto(path);
    await expect(control).toHaveValue("dark");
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
  await control.selectOption("system");
  expect(await scheme()).toBe("light");
  await page.emulateMedia({ colorScheme: "dark" });
  expect(await scheme()).toBe("dark");
  await control.focus();
  await expect(control).toBeFocused();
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
  await page.getByRole("combobox", { name: "Appearance" }).selectOption("dark");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page
    .getByRole("combobox", { name: "Appearance" })
    .selectOption("light");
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
    "Life in Finland",
  );
  await context.close();
});
test("appearance synchronizes across tabs and ignores invalid stored values", async ({
  page,
  context,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("suomihaku-theme-v1", "invalid"),
  );
  await page.goto("/en");
  await expect(page.getByRole("combobox", { name: "Appearance" })).toHaveValue(
    "system",
  );
  const other = await context.newPage();
  await other.goto("/en");
  await page.getByRole("combobox", { name: "Appearance" }).selectOption("dark");
  await expect(other.getByRole("combobox", { name: "Appearance" })).toHaveValue(
    "dark",
  );
  await other.evaluate(() => localStorage.removeItem("suomihaku-theme-v1"));
  await expect(page.getByRole("combobox", { name: "Appearance" })).toHaveValue(
    "system",
  );
  await other.close();
});
test("a slow tab catches preference changes made before hydration", async ({
  page,
  context,
}) => {
  await page.goto("/en");
  await expect(
    page.getByRole("combobox", { name: "Appearance" }),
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
      other.getByRole("combobox", { name: "Appearance" }),
    ).toBeDisabled();
    await page
      .getByRole("combobox", { name: "Appearance" })
      .selectOption("dark");
    release();
    await expect(
      other.getByRole("combobox", { name: "Appearance" }),
    ).toBeEnabled();
    await expect(
      other.getByRole("combobox", { name: "Appearance" }),
    ).toHaveValue("dark");
  } finally {
    release();
    await other.close();
  }
});
