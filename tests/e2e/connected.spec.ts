import { test, expect } from "@playwright/test";
test("service graph retains readable labels, zoom and accessible motion controls", async ({
  page,
}) => {
  await page.goto("/en/services?municipality=091");
  await page
    .getByRole("link", { name: /View connections/ })
    .first()
    .click();
  const canvas = page.locator(".network-canvas");
  await expect(canvas).toHaveAttribute("data-ready", "true");
  expect(
    Number(await canvas.getAttribute("data-node-count")),
  ).toBeLessThanOrEqual(7);
  await expect(canvas).toHaveAttribute("data-labels", "visible");
  expect(Number(await canvas.getAttribute("data-rendered-edges"))).toBe(
    Number(await canvas.getAttribute("data-node-count")) - 1,
  );
  await expect(
    page.getByLabel("Include the wider Finland network"),
  ).toHaveCount(0);
  const before = Number(await canvas.getAttribute("data-zoom"));
  await page.getByRole("button", { name: "Zoom in", exact: true }).click();
  await expect
    .poll(async () => Number(await canvas.getAttribute("data-zoom")))
    .toBeGreaterThan(before);
  const motion = page.getByRole("button", { name: "Gentle motion" });
  await expect(canvas).toHaveAttribute("data-motion-sample", /.+/);
  const moving = await canvas.getAttribute("data-motion-sample");
  await expect
    .poll(() => canvas.getAttribute("data-motion-sample"))
    .not.toBe(moving);
  await motion.click();
  await expect(motion).toHaveAttribute("aria-pressed", "false");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(motion).toBeDisabled();
  const gap = await page
    .locator(".discovery-explanation")
    .evaluate(
      (el) =>
        el.getBoundingClientRect().top -
        el.previousElementSibling!.getBoundingClientRect().bottom,
    );
  expect(gap).toBeGreaterThanOrEqual(24);
});
test("official service links and search work without JavaScript", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(
    (process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000") +
      "/en/services?municipality=091",
  );
  const plain = page.getByRole("link", { name: "View this page without animations or JavaScript" });
  if (await plain.isVisible()) await plain.click();
  await expect(
    page.locator('.service-card a[href*="suomi.fi/services"]').first(),
  ).toHaveAttribute("href", /^https:/);
  await page.getByLabel("Municipality", { exact: true }).selectOption("837");
  await page
    .getByRole("button", { name: "Search services", exact: true })
    .click();
  await expect(page).toHaveURL(/municipality=837/);
  await context.close();
});
