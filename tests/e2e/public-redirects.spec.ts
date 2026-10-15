import { test, expect } from "@playwright/test";
test("public aliases use stable Finnish redirects without restrictive robots headers", async ({
  request,
}) => {
  for (const path of [
    "",
    "/about",
    "/statistics",
    "/statistics/origins",
    "/statistics/compare",
    "/services",
  ]) {
    const response = await request.get(
      (path || "/") + "?year=2025&municipality=KU091",
      {
        maxRedirects: 0,
        headers: {
          "Accept-Language": "en-US",
          Cookie: "suomihaku-language=sv",
        },
      },
    );
    expect(response.status()).toBe(308);
    const target = new URL(response.headers().location, response.url());
    expect(target.pathname).toBe("/fi" + path);
    expect(target.searchParams.get("year")).toBe("2025");
    expect(target.searchParams.get("municipality")).toBe("KU091");
    expect(response.headers()["x-robots-tag"] ?? "").not.toMatch(
      /noindex|nofollow/,
    );
  }
  for (const locale of ["fi", "en", "sv", "ru"]) {
    const response = await request.get("/" + locale + "/about", {
      maxRedirects: 0,
    });
    expect(response.status()).toBe(200);
    expect(response.headers().location).toBeUndefined();
  }
  const missing = await request.get("/this-page-does-not-exist", {
    maxRedirects: 0,
  });
  expect(missing.status()).toBe(404);
  for (const path of ["/robots.txt", "/sitemap.xml"]) {
    expect((await request.get(path, { maxRedirects: 0 })).status()).toBe(200);
  }
});

test("header lists Finnish first while keeping other languages available", async ({
  page,
}) => {
  await page.goto("/en/about");
  await expect(page.locator("nav.languages a")).toHaveText([
    "FI",
    "EN",
    "SV",
    "RU",
  ]);
});
