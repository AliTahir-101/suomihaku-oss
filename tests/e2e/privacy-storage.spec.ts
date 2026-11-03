import { test, expect } from "@playwright/test";
import {
  privacyAuthFixture,
  privacyAuthEnvironment,
} from "../fixtures/privacy-auth";
import { translator } from "../../src/lib/translate";
import { privacySections } from "../../src/lib/privacy-notice";
import { emailCopy } from "../../src/lib/email-copy";
import { chooseTheme } from "./theme-helper";

for (const locale of ["fi", "en", "sv", "ru"] as const) {
  test(`${locale}: privacy notice and cookie-free language selection and captured sign-in`, async ({
    page,
    context,
  }) => {
    Object.assign(process.env, privacyAuthEnvironment);
    const auth = await privacyAuthFixture();
    // Exercise the actual auth route, Auth.js and capture code with only DB IO replaced.
    // The fixture has no database connection or provider transport.
    await page.route("**/api/auth/**", async (route) => {
      const request = route.request();
      // CDP can omit Host; a real HTTP request to Next always carries it.
      const requestHeaders = {
        host: new URL(request.url()).host,
        ...(await request.allHeaders()),
      };
      const response = await auth.handleRequest(request.url(), {
        method: request.method(),
        headers: requestHeaders,
        ...(request.postData() ? { body: request.postData()! } : {}),
      });
      const headers = Object.fromEntries(response.headers);
      const cookies = response.headers.getSetCookie();
      if (cookies.length) headers["set-cookie"] = cookies.join("\n");
      const body = await response.text();
      await route.fulfill({ status: response.status, headers, body });
    });
    const response = await page.goto(`/${locale}/privacy`);
    expect(response?.status()).toBe(200);
    const tr = translator(locale);
    const notice = page.locator("article");
    await expect(notice).not.toContainText(
      /TODO|Enginemailer|Brave|Firecrawl|SearXNG|admin|\u2013|\u2014/i,
    );
    await expect(notice).toContainText(tr(privacySections[0].paragraphs[2]));
    await expect(notice).toContainText(tr(privacySections[6].paragraphs[0]));
    await page
      .getByRole("link", {
        name: locale === "fi" ? "English" : "Suomi",
        exact: true,
      })
      .click();
    expect(
      (await context.cookies()).some((c) => c.name === "suomihaku-language"),
    ).toBe(false);
    await page.goto(`/${locale}/signin`);
    await page.getByLabel(tr("Email address")).fill("privacy@example.test");
    const before = auth.captured.length;
    await page
      .getByRole("button", { name: tr("Email me a sign-in link") })
      .click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/signin/check-email$`));
    expect(auth.captured.length).toBe(before + 1);
    const mail = auth.captured.at(-1)!;
    expect(mail.subject).toBe(emailCopy[locale].subject);
    expect(new URL(mail.link).pathname).toBe(`/${locale}/signin/confirm`);
    expect(auth.magicLinkTemplate(mail.link).html).toContain(
      `lang="${locale}"`,
    );
    expect(
      (await context.cookies()).some((c) => c.name === "suomihaku-language"),
    ).toBe(false);
  });
}

test("theme makes no storage write on load or system change, persists only an explicit choice", async ({
  page,
  context,
}) => {
  await page.addInitScript(() => {
    const writes: string[] = [];
    Object.assign(window, { themeWrites: writes });
    for (const method of ["setItem", "removeItem"] as const) {
      const original = Storage.prototype[method];
      Storage.prototype[method] = function (key: string, value?: string) {
        if (key === "suomihaku-theme-v1") writes.push(method);
        return original.call(this, key, value!);
      };
    }
  });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/en/privacy");
  await expect(page.locator(".theme-toggle")).toBeEnabled();
  await page.emulateMedia({ colorScheme: "light" });
  const writes = () =>
    page.evaluate(
      () => (window as unknown as { themeWrites: string[] }).themeWrites,
    );
  expect(await writes()).toEqual([]);
  expect(
    await page.evaluate(() => localStorage.getItem("suomihaku-theme-v1")),
  ).toBeNull();
  await chooseTheme(page, "dark");
  expect(await writes()).toEqual(["setItem", "setItem"]);
  await page.reload();
  await expect(page.locator(".theme-toggle")).toHaveAttribute(
    "data-preference",
    "dark",
  );
  expect(await writes()).toEqual([]);
  const other = await context.newPage();
  await other.goto("/en/privacy");
  await expect(other.locator(".theme-toggle")).toHaveAttribute(
    "data-preference",
    "dark",
  );
  await chooseTheme(page, "system");
  expect(await writes()).toEqual(["removeItem"]);
  await expect(other.locator(".theme-toggle")).toHaveAttribute(
    "data-preference",
    "system",
  );
  await other.close();
});
