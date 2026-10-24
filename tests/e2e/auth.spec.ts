import { translator } from "../../src/lib/translate";
import { chooseTheme } from "./theme-helper";
import { chooseOption } from "./select-helper";
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
// Next development compiles auth pages on first navigation in clean CI.
test.setTimeout(60000);
test.describe.configure({ mode: "serial" });
async function login(page: Page, email: string) {
  await page.goto("/en/signin");
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(page).toHaveURL(/check-email/, { timeout: 20000 });
  const response = await page.request.get("/api/dev/mail");
  expect(response.ok()).toBe(true);
  const data = (await response.json()) as {
    messages: Array<{ recipient: string; link: string }>;
  };
  const link = data.messages.find(
    (message) => message.recipient === email.toLowerCase(),
  )?.link;
  expect(link).toBeTruthy();
  // A scanner GET sees only the confirmation page, without consuming the bearer token.
  const scan = await page.request.get(link!.split("#")[0]);
  expect(scan.status()).toBe(200);
  await page.goto(link!);
  await expect(
    page.getByRole("button", { name: "Confirm sign-in" }),
  ).toBeVisible({ timeout: 20000 });
  expect(new URL(page.url()).hash).toBe("");
  await page.getByRole("button", { name: "Confirm sign-in" }).click();
  await expect(page).toHaveURL(/\/en\/dashboard$/);
  return link!;
}
test("verified admin sign-in, scanner protection, logout and token reuse", async ({
  page,
  context,
}) => {
  await page.goto("/en/dashboard");
  await expect(page).toHaveURL(/signin$/);
  const email = process.env.E2E_ADMIN_EMAIL ?? "admin@example.test";
  const link = await login(page, email);
  await expect(
    page.getByRole("heading", { name: "Your workspace." }),
  ).toBeVisible({ timeout: 20000 });
  await expect(
    page.getByRole("link", { name: "Open admin dashboard" }),
  ).toHaveCount(1);
  const cookies = await context.cookies();
  const session = cookies.find(
    (cookie) => cookie.name === "authjs.session-token",
  );
  expect(session?.httpOnly).toBe(true);
  expect(session?.sameSite).toBe("Lax");
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  await page.goto("/en/admin");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect
    .poll(async () =>
      (await context.cookies()).some(
        (cookie) => cookie.name === "authjs.session-token",
      ),
    )
    .toBe(false);
  await expect(page).toHaveURL(/\/en$/);
  await page.goto(link);
  await page.getByRole("button", { name: "Confirm sign-in" }).click();
  await expect(page).not.toHaveURL(/dashboard$/);
  await page.goto("/en/dashboard");
  await expect(page).toHaveURL(/signin/);
});
test("verified admin can inspect jobs and queue one active run", async ({
  page,
}, testInfo) => {
  await login(page, process.env.E2E_ADMIN_EMAIL ?? "admin@example.test");
  await page.getByRole("link", { name: "Open admin dashboard" }).click();
  await expect(
    page.getByRole("heading", { name: "Keep Suomihaku healthy." }),
  ).toBeVisible({ timeout: 20000 });
  await page
    .locator('details[data-job-key="statfin-population-validate"] > summary')
    .click();
  await page.getByRole("button", { name: "Queue validation now" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Run queued" }),
  ).toHaveCount(1);
  await expect(
    page.locator('details[data-job-key="statfin-population-validate"] form'),
  ).toHaveAttribute("aria-busy", "false");
  const origin = new URL(page.url()).origin;
  const calls = await Promise.all(
    [1, 2].map(() =>
      page.request.post("/api/admin/jobs", {
        headers: { Origin: origin },
        data: { action: "run" },
      }),
    ),
  );
  const ids = await Promise.all(
    calls.map(
      async (response) => ((await response.json()) as { id: string }).id,
    ),
  );
  expect(ids[0]).toBeTruthy();
  expect(ids[0]).toBe(ids[1]);
  const importer = page.locator(
    'details[data-job-key="statfin-population-import"]',
  );
  await importer.locator("summary").first().click();
  await chooseOption(importer.getByLabel("Import data source"), "live");
  await expect(importer.getByLabel("Import data source")).toHaveValue(
    "Live Statistics Finland",
  );
  await chooseOption(importer.getByLabel("Import data source"), "fixture");
  await importer.getByRole("button", { name: "Queue import now" }).click();
  await expect(importer.getByRole("status")).toContainText("Run queued");
  for (const key of [
    testInfo.project.name === "desktop"
      ? "statfin-origins-arrivals"
      : "statfin-origins-birth-municipalities",
    testInfo.project.name === "desktop"
      ? "statfin-age-import"
      : "statfin-language-import",
    testInfo.project.name === "desktop"
      ? "ptv-finland-import"
      : "statfin-languages-import",
  ]) {
    const demographic = page.locator('details[data-job-key="' + key + '"]');
    await demographic.locator("summary").first().click();
    await chooseOption(demographic.getByLabel("Import data source"), "fixture");
    await chooseOption(demographic.getByLabel("Frequency"), "168");
    await demographic.getByRole("button", { name: "Save schedule" }).click();
    await expect(demographic.getByRole("status")).toContainText(
      "Schedule saved",
    );
    await demographic.getByRole("button", { name: "Queue import now" }).click();
    await expect(demographic.getByRole("status")).toContainText("Run queued");
  }
  await page
    .getByRole("link", { name: "Provider addresses", exact: true })
    .click();
  await expect(page.locator("#addresses")).toHaveAttribute("open", "");
  await expect(page.getByText("No address changes need review.")).toBeVisible();
  while (await page.locator("details.admin-job[open]").count())
    await page
      .locator("details.admin-job[open]")
      .first()
      .locator("summary")
      .first()
      .click();
  for (const theme of ["light", "dark"] as const) {
    await chooseTheme(page, theme);
    await expect(page.locator("body")).not.toHaveCSS("overflow-x", "scroll");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: testInfo.outputPath("admin-" + theme + ".png"),
      fullPage: true,
    });
  }
  const forbiddenAddress = await page.request.post("/api/admin/addresses", {
    headers: { Origin: "https://untrusted.example" },
    data: { key: "provider-address:0", action: "approve", revision: "invalid" },
  });
  expect(forbiddenAddress.status()).toBe(400);
  const forbiddenJob = await page.request.post("/api/admin/jobs", {
    headers: { Origin: origin },
    data: { action: "run", jobKey: "arbitrary-url" },
  });
  expect(forbiddenJob.status()).toBe(400);
  const crossOrigin = await page.request.post("/api/admin/jobs", {
    headers: { Origin: "https://untrusted.example" },
    data: { action: "run" },
  });
  expect(crossOrigin.status()).toBe(400);
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
});

test("non-admin cannot request a magic link", async ({ page }) => {
  const email = `blocked-${randomUUID()}@example.test`;
  await page.goto("/en/signin");
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(page.getByRole("status")).toContainText("not approved for administrator sign-in");
  expect(
    (
      await page.request.post("/api/admin/addresses", {
        headers: { Origin: new URL(page.url()).origin },
        data: {
          key: "provider-address:0",
          action: "approve",
          revision: "invalid",
        },
      })
    ).status(),
  ).toBe(403);
  const response = await page.request.get("/api/dev/mail");
  const data = await response.json();
  expect(
    data.messages.some((m: { recipient: string }) => m.recipient === email),
  ).toBe(false);
  expect(
    (
      await page.request.post("/api/admin/jobs", {
        headers: { Origin: new URL(page.url()).origin },
        data: { action: "run" },
      })
    ).status(),
  ).toBe(403);
});


test("local sign-in help and denied-address feedback in four languages", async ({page}) => {
  test.skip(!process.env.E2E_BASE_URL?.startsWith("http://127.0.0.1:"), "Explicit local captured-mail review");
  for (const locale of ["en", "fi", "sv", "ru"] as const) {
    const tr = translator(locale);
    await page.goto(`/${locale}/signin`);
    await expect(page.getByTestId("local-signin-help")).toBeVisible();
    await expect(page.getByRole("link", {name: tr("Open local inbox")})).toHaveAttribute("href", `/${locale}/dev/mail`);
    await expect(page.getByLabel(tr("Email address"))).toHaveValue(/\.test$/);
    await page.getByLabel(tr("Email address")).fill(`blocked-${randomUUID()}@example.test`);
    await page.getByRole("button", {name: tr("Email me a sign-in link")}).click();
    await expect(page.getByRole("status")).toHaveText(tr("This address is not approved for administrator sign-in. Use your approved admin email."));
  }
});
