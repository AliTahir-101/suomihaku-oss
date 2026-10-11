import { test, expect } from "@playwright/test";
test("per-request script nonces protect interactive pages without breaking them", async ({
  page,
  request,
}) => {
  const violations: string[] = [];
  await page.exposeFunction("recordPolicyViolation", (directive: string) =>
    violations.push(directive),
  );
  await page.addInitScript(() =>
    document.addEventListener("securitypolicyviolation", (event) => {
      void (
        window as unknown as {
          recordPolicyViolation: (s: string) => Promise<void>;
        }
      ).recordPolicyViolation(event.violatedDirective);
    }),
  );
  const first = await page.goto("/fi/statistics");
  const csp = first!.headers()["content-security-policy"];
  const nonce = csp.match(/'nonce-([^']+)'/)?.[1];
  expect(nonce).toBeTruthy();
  expect(
    csp
      .split(";")
      .find((directive) => directive.trim().startsWith("script-src")),
  ).not.toContain("unsafe-inline");
  expect(
    await page
      .locator("script[nonce]")
      .first()
      .evaluate((el) => (el as HTMLScriptElement).nonce),
  ).toBe(nonce);
  expect(first!.headers()["cache-control"]).toContain("no-store");
  await expect(page.getByRole("combobox").first()).toBeVisible();
  await page.waitForTimeout(300);
  expect(violations).toEqual([]);
  const second = await request.get("/fi/statistics");
  expect(second.headers()["content-security-policy"]).not.toContain(
    `'nonce-${nonce}'`,
  );
  const denied = await request.post("/api/admin/jobs", {
    headers: { origin: "https://attacker.invalid" },
    data: { action: "run" },
  });
  expect(denied.status()).toBe(400);
});
