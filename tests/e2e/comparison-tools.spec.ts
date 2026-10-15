import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { chooseTheme } from "./theme-helper";
const url = "/en/statistics/compare?areas=KU091,KU837,KU049,KU853&year=2025";

test("two export actions copy the same complete data as CSV without extra requests", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text: string) => {
          (window as Window & { copied?: string }).copied = text;
        },
      },
    });
  });
  await page.goto(url);
  const tools = page.locator(".comparison-table-heading .comparison-tools");
  await expect(tools.getByRole("button")).toHaveCount(2);
  const copy = tools.getByRole("button", {
    name: "Copy comparison values",
    exact: true,
  });
  await expect(copy).toBeEnabled();
  const requests: string[] = [];
  page.on("request", (r) => {
    if (
      ["fetch", "xhr"].includes(r.resourceType()) &&
      r.headers()["next-router-prefetch"] !== "1"
    ) requests.push(r.url());
  });
  await copy.click();
  await expect(tools.getByRole("status")).toHaveText(
    "Comparison values copied.",
  );
  const event = page.waitForEvent("download");
  await tools
    .getByRole("button", { name: "Download selected data (CSV)", exact: true })
    .click();
  const csv = await readFile((await (await event).path())!, "utf8");
  const copied = await page.evaluate(
    () => (window as Window & { copied?: string }).copied,
  );
  expect(copied).toContain(csv.replace(/^\uFEFF/, ""));
  expect(copied).toContain("Blank values are not zero");
  expect(csv).toContain('"current_service_listings"');
  expect(requests).toEqual([]);
});

test("clipboard denial gives a usable CSV fallback", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async () => {
          throw new Error("denied");
        },
      },
    }),
  );
  await page.goto(url);
  await page
    .getByRole("button", { name: "Copy comparison values", exact: true })
    .click();
  await expect(
    page.getByText(
      "Copy was blocked by your browser. Download the CSV instead.",
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: "Download selected data (CSV)",
      exact: true,
    }),
  ).toBeEnabled();
});

test("compact export icons are accessible in both themes", async ({ page }) => {
  await page.goto(url);
  await expect(
    page.getByRole("button", { name: "Copy comparison values", exact: true }),
  ).toBeEnabled();
  for (const theme of ["light", "dark"] as const) {
    await chooseTheme(page, theme);
    expect(
      (
        await new AxeBuilder({ page })
          .include(".comparison-tools")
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
});


test("browser clipboard receives actual comparison values", async ({ page, context }) => {
  await page.goto(url);
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: new URL(page.url()).origin });
  await page.getByRole("button", { name: "Copy comparison values", exact: true }).click();
  await expect(page.getByText("Comparison values copied.", { exact: true })).toBeVisible();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain('"municipality_code"');
  expect(text).toContain('"KU091"');
  expect(text).toContain('"snapshot"');
});
