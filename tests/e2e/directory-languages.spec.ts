import { chooseOption } from "./select-helper";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("named languages, donut keyboard selection and immediate map tooltip", async ({
  page,
}, info) => {
  await page.goto("/en/statistics");
  await chooseOption(page.getByLabel("Municipality", { exact: true }), "SSS");
  const section = page.getByRole("region", {
    name: "Named mother tongues",
    exact: true,
  });
  await expect(section.getByLabel("Language history")).toHaveValue("Finnish");
  const shares = await section
    .locator("tbody tr td:last-child")
    .allTextContents();
  const observed = shares
    .filter((value) => value.endsWith("%"))
    .map(parseFloat);
  expect(observed).toEqual([...observed].sort((a, b) => b - a));
  await expect(section.getByRole("row", { name: /Urdu 9,512/ })).toBeVisible();
  await chooseOption(section.getByLabel("Language history"), "hi");
  await expect(
    section.getByRole("heading", { name: /Hindi in/ }),
  ).toBeVisible();
  await chooseOption(page.getByLabel("Map measure"), "named:en");
  if (info.project.name === "desktop") {
    await page.locator('[data-area="KU091"]').hover({ force: true });
    await expect(page.getByRole("tooltip")).toContainText("Helsinki");
    await expect(page.getByRole("tooltip")).toContainText("English");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("tooltip")).toHaveCount(0);
  }
  const age = page.getByRole("region", { name: "Age groups", exact: true });
  const segment = age.getByRole("button", { name: /Under 15:.*Show trend/ });
  await segment.focus();
  await page.keyboard.press("Enter");
  await expect(segment).toHaveAttribute("aria-pressed", "true");
  await chooseOption(page.getByLabel("Municipality", { exact: true }), "KU020");
  await chooseOption(section.getByLabel("Language history"), "ur");
  await expect(section.locator(".population-number")).toHaveText("Withheld");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
test("PTV directory labels sample coverage and safely links to source", async ({
  page,
}) => {
  await page.goto("/en/services");
  await expect(
    page.getByRole("heading", {
      name: "Find help across Finland.",
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.locator(".service-card")).toHaveCount(3);
  await expect(page.getByText(/three-service captured sample/)).toBeVisible();
  await expect(
    page.locator(".service-card a[href*=\'suomi.fi/services/\']").first(),
  ).toHaveAttribute("href", /^https:\/\/www.suomi.fi\/services\/[a-f0-9-]+$/);
  await chooseOption(page.getByLabel("Municipality", { exact: true }), "091");
  await page.getByRole("button", { name: "Search services" }).click();
  await expect(page.locator(".service-card")).toHaveCount(3);
  await page.locator(".service-channel summary").first().click();
  await expect(page.getByText(/Published by:/).first()).toBeVisible();
  await expect(page.locator(".service-channel[open]")).toBeVisible();
  await page.getByLabel("Search service names").fill("no-match-unique-123");
  await page.getByRole("button", { name: "Search services" }).click();
  await expect(page.locator(".service-card")).toHaveCount(0);
  await expect(page.getByText(/No matching services/)).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.emulateMedia({ colorScheme: "dark" });
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
