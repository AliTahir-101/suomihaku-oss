import { test, expect } from "@playwright/test";

test.skip(process.env.E2E_SELECTOR_AUDIT !== "1", "Requires the populated local review database");

// Run against the populated local review app; no production data is modified.
for (const [path, minimum] of [
  ["/en/services", 4],
  ["/en/statistics", 6],
  ["/en/statistics/origins", 4],
  ["/en/statistics/compare", 8],
  ["/en/weather", 3],
] as const) {
  test(`touch search and stored selection across ${path}`, async ({ page, isMobile }) => {
    test.skip(!isMobile, "Touch audit uses mobile Chromium and WebKit");
    test.setTimeout(120_000);
    await page.goto(path);
    const controls = page.locator('input[role="combobox"]');
    await expect.poll(() => controls.count()).toBeGreaterThanOrEqual(minimum);
    const ids = await controls.evaluateAll(elements => elements.map(el => el.getAttribute("aria-label") || Array.from((el as HTMLInputElement).labels?.[0]?.childNodes ?? []).filter(n => n.nodeType === Node.TEXT_NODE).map(n => n.textContent).join("").trim()));
    for (const id of ids) {
      // Reset dependencies so changing the year cannot remove later controls' data.
      await page.goto(path);
      await page.evaluate(() => { document.documentElement.style.scrollBehavior = "auto"; });
      const control = page.getByRole("combobox", { name: id, exact: true }).and(page.locator("input"));
      await expect(control).toBeVisible();
      await expect(control).toBeEnabled();
      await expect.poll(() => control.locator("..").locator("select option").count()).toBeGreaterThan(1);
      const option = await control.locator("..").locator("select").evaluate(el => {
        const select = el as unknown as HTMLSelectElement;
        const option = Array.from(select.options).find(o => !o.disabled && o.value !== select.value && o.value !== "location");
        return option ? { value: option.value, label: option.label } : null;
      });
      expect(option, `Alternate option for ${path} ${id}`).not.toBeNull();
      await control.tap();
      await control.fill("zzzz-no-matching-option");
      const popup = page.locator(".searchable-popup");
      await expect(popup.getByRole("option")).toHaveCount(0);
      await control.fill(option!.label);
      await popup.getByRole("option", { name: option!.label, exact: true }).tap();
      await expect(control).toHaveAttribute("aria-expanded", "false");
      await expect(control).toHaveValue(option!.label);
      await expect(control.locator("..").locator("select")).toHaveValue(option!.value);
    }
  });
}

test("touch-selected filters submit and language multi-selection persists", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Mobile flow");
  test.setTimeout(90_000);
  async function choose(label: string, option: string) {
    const control = page.getByRole("combobox", { name: label, exact: true }).and(page.locator("input"));
    await control.tap();
    await control.fill(option);
    await page.locator(".searchable-popup").getByRole("option", { name: option, exact: true }).tap();
    await expect(control).toHaveValue(option);
  }
  await page.goto("/en/services");
  await choose("Municipality", "Tampere");
  await page.getByRole("button", { name: "Search services", exact: true }).tap();
  await expect(page).toHaveURL(/municipality=837/);
  await expect(page.getByRole("combobox", { name: "Municipality", exact: true })).toHaveValue("Tampere");
  await page.goto("/en/statistics/origins");
  await choose("Age group", "25 - 34");
  await page.getByRole("button", { name: "Update view", exact: true }).tap();
  await expect(page).toHaveURL(/age=25-34/);
  await page.goto("/en/statistics/compare");
  await choose("Municipality 1", "Jyväskylä");
  await page.locator('.comparison-options summary').tap();
  await page.getByRole('searchbox', { name: 'Search languages' }).fill('English');
  const english = page.getByRole('checkbox', {name:'English',exact:true});
  await expect(english).toBeChecked();await english.tap();await expect(english).not.toBeChecked();await english.tap();
  await page.getByRole("button", { name: "Compare municipalities", exact: true }).tap();
  await expect(page).toHaveURL(/KU179/, { timeout: 30_000 });
  await expect(page).toHaveURL(/languages=.*en/);
  await page.goto('/en/weather');
  const hour=page.getByLabel('Choose an hour', {exact:true});
  await expect(hour).toBeVisible();
  const label=await hour.locator('option').nth(2).textContent();
  await hour.selectOption('2');
  await expect(page.locator('.weather-selected-hour')).toContainText(label!);
});
