import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test.skip(
  process.env.E2E_HOUSING_ESTIMATE !== "1",
  "Requires populated local rent data",
);
test("optional rent estimate uses selected rates and preserves missing values", async ({
  page,
}) => {
  await page.goto(
    "/en/statistics/compare?areas=KU091%2CKU837%2CKU049&year=2025#housing-heading",
  );
  const section = page.locator('section[aria-labelledby="housing-heading"]');
  await expect(
    section.getByText("Typical monthly rent and range", { exact: true }),
  ).toHaveCount(0);
  await expect(section.locator(".economy-rent-row")).toHaveCount(0);
  const estimate = section.locator(".rent-estimate");
  await expect(estimate.locator("input")).toHaveCount(0);
  await estimate.locator("summary").first().click();
  await expect(estimate.getByTestId("estimate-flat-type")).toContainText(
    "One-room flat",
  );
  await expect(
    estimate.getByRole("button", { name: "50 m²", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const input = estimate.getByRole("spinbutton", { name: "Floor area (m²)" });
  const rates = section.locator(":scope > details").first();
  await rates.locator("summary").click();
  const rate = Number(
    (await rates.locator("tbody tr").first().locator("td").innerText()).replace(
      /,/g,
      "",
    ),
  );
  await estimate.getByTestId("rent-estimate-values").locator("summary").click();
  const amount = estimate
    .getByTestId("rent-estimate-values")
    .locator("tbody tr")
    .first()
    .locator("td")
    .first();
  const parse = (s: string) => Number(s.replace(/[^0-9.]/g, ""));
  expect(parse(await amount.innerText())).toBe(Math.round(rate * 50));
  let requests = 0;
  page.on("request", (r) => {
    if (r.url().includes("/api/")) requests++;
  });
  for (const size of [30, 40, 50, 70]) {
    const preset = estimate.getByRole("button", {
      name: `${size} m²`,
      exact: true,
    });
    await preset.click();
    await expect(preset).toHaveAttribute("aria-pressed", "true");
    await expect
      .poll(async () => parse(await amount.innerText()))
      .toBe(Math.round(rate * size));
    await expect(input).toHaveCount(0);
  }
  await estimate
    .getByRole("button", { name: "Custom size", exact: true })
    .click();
  await expect(input).toHaveValue("70");
  await input.focus();
  const layout = await input.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    const parent = el.closest(".rent-estimate")!.getBoundingClientRect();
    const css = getComputedStyle(el);
    return {
      left: rect.left - parent.left,
      right: parent.right - rect.right,
      padding: parseFloat(css.paddingLeft),
      height: rect.height,
    };
  });
  expect(layout.left).toBeGreaterThanOrEqual(4);
  expect(layout.right).toBeGreaterThanOrEqual(4);
  expect(layout.padding).toBeGreaterThanOrEqual(10);
  expect(layout.height).toBeGreaterThanOrEqual(44);
  await input.fill("100");
  await expect(amount).toContainText(String(Math.round(rate * 100)).slice(-3));
  expect(parse(await amount.innerText())).toBe(Math.round(rate * 100));
  expect(requests).toBe(0);
  await expect(
    estimate
      .getByTestId("rent-estimate-values")
      .locator("tbody tr")
      .nth(2)
      .locator("td")
      .first(),
  ).not.toContainText("€");
  await input.fill("");
  await expect(estimate.getByRole("status")).toBeVisible();
  await input.fill("501");
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await input.fill("50");
  await page.evaluate(() => {
    const url = new URL(location.href);
    url.searchParams.set("rooms", "2");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  });
  await expect(estimate.getByTestId("estimate-flat-type")).toContainText(
    "Two-room flat",
  );
  await expect(estimate.getByTestId("rent-area-note")).toContainText(
    "not your floor area",
  );
  await expect(input).toHaveValue("50");
  const advertised = estimate.locator(".advertised-rent-comparison");
  await advertised.locator("summary").click();
  await advertised.getByLabel("Advertised monthly rent (€)").fill("1000");
  await expect(advertised.getByTestId("advertised-rate-formula")).toContainText(
    "20.00 €/m²",
  );
  await expect(advertised.locator("tbody tr").first()).toContainText(
    "Percentage difference",
  );
  await expect(advertised.locator("tbody tr").nth(2)).toContainText(
    "Not published",
  );
  await advertised.getByLabel("Advertised monthly rent (€)").fill("0");
  await expect(advertised.getByRole("status")).toBeVisible();
  await advertised.getByLabel("Advertised monthly rent (€)").fill("1000");
  for (const theme of ["light", "dark"]) {
    await page.evaluate(
      (t) => document.documentElement.setAttribute("data-theme", t),
      theme,
    );
    expect(
      (await new AxeBuilder({ page }).include(".rent-estimate").analyze())
        .violations,
    ).toEqual([]);
  }
});
