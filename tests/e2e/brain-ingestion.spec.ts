import { sourcePageLimit } from "../../src/lib/brain/source-storage-policy";
import { test, expect } from "@playwright/test";
import { loadEnvFile } from "node:process";
import { ingestionCopy } from "../../src/lib/brain/ingestion/copy";
import { chooseTheme } from "./theme-helper";
if (process.env.E2E_INGESTION === "true") loadEnvFile(".env.local");
test.skip(
  process.env.E2E_INGESTION !== "true",
  "Explicit local ingestion review only",
);
test.setTimeout(120000);
test("local ingestion admin access, four languages, pause controls and responsive themes", async ({
  page,
}) => {
  expect(new URL(process.env.E2E_BASE_URL!).hostname).toBe("127.0.0.1");
  expect(process.env.MAIL_MODE).toBe("capture");
  const email = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim())
    .find((s) => s.endsWith(".test"));
  expect(email, "configured local test admin").toBeTruthy();
  await page.goto("/en/admin/brain/ingestion");
  await expect(page).toHaveURL(/signin/);
  await page.getByLabel("Email address").fill(email!);
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(page).toHaveURL(/check-email/);
  const mail = await (await page.request.get("/api/dev/mail")).json();
  const link = mail.messages.find(
    (m: { recipient: string }) => m.recipient === email,
  )?.link;
  expect(link).toBeTruthy();
  await page.goto(link);
  await page.getByRole("button", { name: "Confirm sign-in" }).click();
  await expect(page).toHaveURL(/dashboard$/);
  for (const lang of ["en", "fi", "sv", "ru"] as const) {
    await page.goto(`/${lang}/admin/brain/ingestion`);
    await expect(
      page.getByRole("heading", { name: ingestionCopy[lang].title }),
    ).toBeVisible();
    await expect(
      page.getByText(
        sourcePageLimit() === null ? ingestionCopy[lang].unboundedNote : ingestionCopy[lang].note.replace(
          "{limit}",
          new Intl.NumberFormat(lang).format(sourcePageLimit()!),
        ),
      ),
    ).toBeVisible();
    await expect(page.locator("tbody tr")).toHaveCount(4);
  }
  await page.goto("/en/admin/brain/ingestion");
  const row = page.getByRole("row").filter({
    has: page.getByRole("rowheader", { name: "InfoFinland", exact: true }),
  });
  await row.getByRole("button", { name: "Resume", exact: true }).click();
  await expect(
    row.getByRole("cell", { name: "Enabled", exact: true }),
  ).toBeVisible();
  await row.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(
    row.getByRole("cell", { name: "Paused", exact: true }),
  ).toBeVisible();
  for (const theme of ["light", "dark"] as const) {
    await chooseTheme(page, theme);
    await page.screenshot({
      path: `artifacts/ingestion-${theme}.png`,
      fullPage: true,
    });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.getByRole("heading", { name: ingestionCopy.en.title }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "artifacts/ingestion-mobile.png",
    fullPage: true,
  });
});
