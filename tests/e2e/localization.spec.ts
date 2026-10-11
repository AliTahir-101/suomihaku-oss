import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { translator } from "../../src/lib/translate";
import { locales } from "../../src/lib/i18n";
for (const locale of locales) {
  test(`${locale}: public pages, translated controls and accessible mobile themes`, async ({
    page,
  }, info) => {
    test.setTimeout(150000);
    const tr = translator(locale);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    for (const route of [
      "",
      "/statistics",
      "/statistics/origins",
      "/services?municipality=091&q=library",
      "/about",
      "/signin",
    ]) {
      const response = await page.goto(`/${locale}${route}`);
      expect(response?.status()).toBe(200);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(
        page.getByRole("navigation", { name: tr("Main navigation") }),
      ).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        route,
      ).toBe(true);
      if (route === "/statistics") {
        const history = page.getByRole("combobox", {
          name: tr("Language history"),
        });
        await expect(history).toHaveValue(tr("Finnish"));
        await history.fill(tr("Urdu"));
        await history.press("ArrowDown");
        await history.press("Enter");
        await expect(history).toHaveValue(tr("Urdu"));
        const map = page.getByRole("combobox", { name: tr("Map measure") });
        await map.fill(tr("Population count"));
        await page
          .getByRole("option", { name: tr("Population count"), exact: true })
          .click();
        await expect(map).toHaveValue(tr("Population count"));
        await expect(page.locator(".map-selection-summary")).toContainText(
          tr("Population count"),
        );
        const groups = page.locator(".demographic-profile").first();
        await groups
          .getByRole("button", { name: tr("Compare groups with a line chart") })
          .click();
        await expect(
          groups.getByRole("group", {
            name: tr("Compare group shares over time"),
          }),
        ).toBeVisible();
        for (const theme of ["light", "dark"]) {
          await page.evaluate(
            (t) => (document.documentElement.dataset.theme = t),
            theme,
          );
          expect(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth + 1,
            ),
          ).toBe(true);
          await page.screenshot({
            path: `test-results/${info.project.name}-${locale}-${theme}.png`,
            fullPage: true,
          });
        }
        const audit = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
          .analyze();
        expect(audit.violations).toEqual([]);
      }
    }
    expect(errors).toEqual([]);
  });
}
test("explicit language is remembered across reload and root visits; filters and fragment survive", async ({
  page,
  context,
}) => {
  await page.goto("/en/services?municipality=091&q=library#service-results");
  await page.getByRole("link", { name: "Suomi", exact: true }).click();
  await expect(page).toHaveURL(
    /\/fi\/services\?municipality=091&q=library#service-results/,
  );
  await expect(page.locator("html")).toHaveAttribute("lang", "fi");
  expect(
    (await context.cookies()).find((c) => c.name === "suomihaku-language")
      ?.value,
  ).toBe("fi");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "fi");
  await page.goto("/");
  await expect(page).toHaveURL(/\/fi$/);
  await page.goto("/ru");
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await page.goto("/");
  await expect(page).toHaveURL(/\/fi$/);
});
test("first visit follows supported browser language; sitemap has only public localized routes", async ({
  request,
}) => {
  const response = await request.get("/", {
    headers: { "Accept-Language": "sv-FI,fi;q=0.8" },
    maxRedirects: 0,
  });
  expect(response.status()).toBe(307);
  expect(response.headers().location).toMatch(/\/sv$/);
  expect(response.headers()["cache-control"]).toContain("no-store");
  const xml = await (await request.get("/sitemap.xml")).text();
  expect(xml.match(/<loc>/g)?.length).toBe(20);
  expect(xml).not.toMatch(/\/(admin|businesses|dashboard|signin|explore)</);
  for (const locale of locales) {
    const response = await request.get(`/${locale}/admin`, { maxRedirects: 0 });
    expect(response.headers().location).toBe(`/${locale}/signin`);
  }
});
test("service graph keeps published titles while translating its controls", async ({
  page,
}) => {
  const tr = translator("ru");
  await page.goto("/ru/services?municipality=091&q=library");
  const title = await page.locator(".service-card h2").first().innerText();
  expect(title).toBeTruthy();
  await page
    .getByRole("link", { name: tr("View connections →") })
    .first()
    .click();
  await expect(page.locator(".network-canvas")).toHaveAttribute(
    "data-ready",
    "true",
    { timeout: 20000 },
  );
  await expect(
    page.getByRole("button", { name: tr("Zoom in"), exact: true }),
  ).toBeVisible();
  await expect(page.locator(".connected-detail")).toContainText(title);
  await page.getByRole("button", { name: tr("Zoom in"), exact: true }).click();
  await page
    .getByRole("button", { name: tr("Fit network"), exact: true })
    .click();
});
test("captured admin sign-in stays in the chosen language without sending email or running jobs", async ({
  page,
  request,
}) => {
  test.setTimeout(90000);
  // This endpoint exists only in explicitly local capture mode. Never send a real email for this test.
  const gate = await request.get("/api/dev/mail");
  test.skip(!gate.ok(), "Requires local capture mail mode");
  const email = process.env.LOCALIZATION_ADMIN_EMAIL;
  test.skip(
    !email,
    "Set a dedicated capture-only LOCALIZATION_ADMIN_EMAIL, included in the local admin allowlist",
  );
  for (const locale of ["fi", "sv", "ru"] as const) {
    const tr = translator(locale);
    await page.goto(`/${locale}/signin`);
    await page.getByLabel(tr("Email address")).fill(email!);
    await page
      .getByRole("button", { name: tr("Email me a sign-in link") })
      .click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/signin/check-email$`));
    const messages = (await (await request.get("/api/dev/mail")).json()) as {
      messages: Array<{ recipient: string; link: string }>;
    };
    const link = messages.messages.find(
      (m) => m.recipient === email!.toLowerCase(),
    )?.link;
    expect(link).toBeTruthy();
    expect(new URL(link!).pathname).toBe(`/${locale}/signin/confirm`);
    await page.goto(link!);
    await page.getByRole("button", { name: tr("Confirm sign-in") }).click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/dashboard$`));
    await page.goto(`/${locale}/admin`);
    await expect(
      page.getByRole("heading", { name: tr("Keep Suomihaku healthy.") }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: tr("Save schedule") }).first(),
    ).toBeVisible();
    await page.goto(`/${locale}/dashboard`);
    await page
      .getByRole("button", { name: tr("Sign out"), exact: true })
      .click();
    await expect(page).toHaveURL(new RegExp(`/${locale}$`));
  }
});
test("localized HTML, native controls and missing-page recovery work without JavaScript", async ({
  browser,
  request,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  try {
    for (const locale of locales) {
      const tr = translator(locale);
      await page.goto(
        `${process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000"}/${locale}/statistics`,
      );
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await expect(
        page.locator(
          'select[aria-label="' + tr("Language history") + '"] option:checked',
        ),
      ).toHaveText(tr("Finnish"));
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        `https://suomihaku.fi/${locale}/statistics`,
      );
    }
  } finally {
    await context.close();
  }
  const response = await request.get("/ru/does-not-exist");
  expect(response.status()).toBe(404);
  const html = await response.text();
  expect(html).toContain(translator("ru")("This page isn't here."));
  expect(html).toContain('href="/ru"');
  const forged = await request.get("/fi", {
    headers: { "x-suomihaku-locale": "ru" },
  });
  expect(await forged.text()).toContain('lang="fi"');
});
