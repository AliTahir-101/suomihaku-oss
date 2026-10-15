import AxeBuilder from "@axe-core/playwright";
import { chooseTheme } from "./theme-helper";
import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { chooseOption } from "./select-helper";
const url = "/en/statistics/compare?areas=KU091,KU837,KU049,KU853&year=2025";

test("save, reopen, export and remove applied comparison without background requests", async ({
  page,
}) => {
  await page.goto(url);
  await page.locator(".comparison-tools-trigger").click();
  await chooseOption(
    page.getByRole("combobox", { name: "Flat size", exact: true }),
    "2",
  );
  await chooseOption(
    page.getByRole("combobox", { name: "Employment measure", exact: true }),
    "tyokay-tyottomyysaste",
  );
  const quarter = await page
    .getByRole("combobox", { name: "Housing quarter", exact: true })
    .inputValue();
  await page.getByText("Saved comparisons", { exact: false }).first().click();
  await page
    .getByRole("textbox", { name: "Comparison name", exact: true })
    .fill("My saved places");
  await expect(
    page.getByRole("button", { name: "Save comparison", exact: true }),
  ).toBeEnabled();
  const requests: string[] = [];
  page.on("request", (r) => {
    if (r.resourceType() === "fetch" || r.resourceType() === "xhr")
      requests.push(r.url());
  });
  await page
    .getByRole("button", { name: "Save comparison", exact: true })
    .click();
  await expect(
    page.getByRole("link", { name: "My saved places", exact: true }),
  ).toBeVisible();
  const downloadEvent = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download selected data (CSV)", exact: true })
    .click();
  const download = await downloadEvent;
  const csv = await readFile((await download.path())!, "utf8");
  expect(csv).toContain('"tyokay-tyottomyysaste"');
  expect(csv).toContain('"asvu_keskineliovuokra:rooms-2"');
  expect(csv).not.toContain('"asvu_keskineliovuokra:rooms-1"');
  expect(csv).toContain(`"${quarter}"`);
  expect(csv).toContain('"current_service_listings"');
  expect(csv).toContain('"not_published"');
  expect(requests).toEqual([]);
  await page.reload();
  await page.locator(".comparison-tools-trigger").click();
  await page.getByText("Saved comparisons", { exact: false }).first().click();
  await page
    .getByRole("link", { name: "My saved places", exact: true })
    .click();
  await expect(
    page.getByRole("combobox", { name: "Flat size", exact: true }),
  ).toHaveValue("Two-room flat");
  await expect(
    page.getByRole("combobox", { name: "Employment measure", exact: true }),
  ).toHaveValue("Unemployment rate");
  if (
    !(await page.locator(".comparison-tools-menu").getAttribute("open")) &&
    !(await page.locator(".comparison-tools-panel").isVisible())
  )
    await page.locator(".comparison-tools-trigger").click();
  if (
    !(await page
      .getByRole("button", { name: "Remove My saved places", exact: true })
      .isVisible())
  )
    await page.getByText("Saved comparisons", { exact: false }).first().click();
  await page
    .getByRole("button", { name: "Remove My saved places", exact: true })
    .click();
  await expect(
    page.getByRole("link", { name: "My saved places", exact: true }),
  ).toHaveCount(0);
});

test("blocked browser storage is explained and does not prevent CSV download", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("blocked", "SecurityError");
    };
  });
  await page.goto(url);
  await page.locator(".comparison-tools-trigger").click();
  await page.getByText("Saved comparisons", { exact: false }).first().click();
  await page
    .getByRole("button", { name: "Save comparison", exact: true })
    .click();
  await expect(
    page.getByText(
      "Your browser could not save this comparison. Check its storage settings.",
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: "Download selected data (CSV)",
      exact: true,
    }),
  ).toBeEnabled();
});

test("unavailable reference year and malformed saved storage remain honest and usable", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("suomihaku:comparisons:v1", "invalid-json"),
  );
  await page.goto(url.replace("year=2025", "year=2099"));
  await page.locator(".comparison-tools-trigger").click();
  await expect(
    page.getByRole("heading", {
      name: "A fair comparison is not available yet",
    }),
  ).toBeVisible();
  const event = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download selected data (CSV)", exact: true })
    .click();
  const csv = await readFile((await (await event).path())!, "utf8");
  expect(csv).toContain(
    '"2099","vaerak-vaesto","Population","","people","unavailable"',
  );
  expect(csv).toContain('"not_published"');
});

test("saved comparison controls are translated in every interface language", async ({
  page,
}) => {
  for (const [locale, label] of [
    ["fi", "Tallennetut vertailut"],
    ["sv", "Sparade jämförelser"],
    ["ru", "Сохранённые сравнения"],
  ]) {
    await page.goto(url.replace("/en/", `/${locale}/`));
    await page.locator(".comparison-tools-trigger").click();
    await expect(
      page.locator(".comparison-tools-panel > details > summary").first(),
    ).toContainText(label);
    await expect(page.locator(".comparison-tools")).not.toContainText(
      "Download selected data",
    );
  }
});

test("expanded comparison tools remain accessible in both themes", async ({
  page,
}, testInfo) => {
  await page.goto(url);
  await page.locator(".comparison-tools-trigger").click();
  await page
    .locator(".comparison-tools-panel > details > summary")
    .first()
    .click();
  await expect(
    page.getByRole("button", { name: "Save comparison", exact: true }),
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
    await page.locator(".comparison-tools").screenshot({
      path: testInfo.outputPath(`comparison-tools-${theme}.png`),
    });
  }
});

test("optional tools occupy only a compact row until requested", async ({
  page,
}) => {
  await page.goto(url);
  await expect(
    page.locator(".comparison-table-heading .comparison-tools-trigger"),
  ).toBeVisible();
  await expect(page.locator(".comparison-table-heading")).toContainText(
    "People, life stages and language groups",
  );
  await expect(
    page.getByRole("button", {
      name: "Download selected data (CSV)",
      exact: true,
    }),
  ).toBeHidden();
  const box = await page.locator(".comparison-tools").boundingBox();
  expect(box!.height).toBeLessThanOrEqual(55);
  await page.locator(".comparison-tools-trigger").focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("button", {
      name: "Download selected data (CSV)",
      exact: true,
    }),
  ).toBeVisible();
  await page.locator(".comparison-tools-trigger").click();
  await expect(
    page.getByRole("button", {
      name: "Download selected data (CSV)",
      exact: true,
    }),
  ).toBeHidden();
});
