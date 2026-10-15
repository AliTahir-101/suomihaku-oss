import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("shared statistics charts support themes, local selection and exact values", async ({
  page,
}) => {
  await page.goto("/en/statistics?municipality=KU091&year=2024");
  await page.addStyleTag({ content: "html {scroll-behavior:auto!important}" });
  let calls = 0;
  page.on("request", (r) => {
    if (r.url().includes("/api/")) calls++;
  });
  const charts = page.locator(".shared-echart");
  await expect(charts.first()).toBeAttached();
  for (const chart of await charts.all()) {
    await chart.scrollIntoViewIfNeeded();
    await expect(chart.locator("svg")).toBeVisible();
  }
  const options = page.locator(".composition-options").first();
  await options.scrollIntoViewIfNeeded();
  const buttons = options.getByRole("button");
  const before = calls,
    top = await page.evaluate(() => scrollY);
  const times: number[] = [];
  for (const theme of ["dark", "light"]) {
    await page.evaluate(
      (t) => document.documentElement.setAttribute("data-theme", t),
      theme,
    );
    const start = Date.now();
    await buttons.nth(1).focus();
    await page.keyboard.press("Enter");
    await expect(buttons.nth(1)).toHaveAttribute("aria-pressed", "true");
    times.push(Date.now() - start);
    expect(Math.abs((await page.evaluate(() => scrollY)) - top)).toBeLessThan(
      80,
    );
    expect(
      (await new AxeBuilder({ page }).include(".composition-echart").analyze())
        .violations,
    ).toEqual([]);
    await buttons.first().click();
  }
  expect(calls).toBe(before);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  console.log("Statistics selection ms", times);
  expect(Math.max(...times)).toBeLessThan(2000);
  await charts.first().scrollIntoViewIfNeeded();
  await page.screenshot({
    path: `artifacts/statistics-echarts-${test.info().project.name}.png`,
  });
});
