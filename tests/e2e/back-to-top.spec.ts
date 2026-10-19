import { test, expect } from "@playwright/test";

test("back to top is only available after scrolling a scrollable page", async ({ page }) => {
  await page.goto("/en");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect(page.locator(".back-to-top")).toHaveCount(0);
  await page.evaluate(() => {
    const content = document.createElement("div");
    content.id = "scroll-test-content";
    content.style.height = "2000px";
    document.querySelector("main")!.appendChild(content);
    window.scrollTo({ top: 500, behavior: "instant" });
  });
  await expect(page.locator(".back-to-top")).toBeVisible();
  await page.locator(".back-to-top").click();
  await expect(page.locator(".back-to-top")).toHaveCount(0);
  await page.evaluate(() => {
    document.getElementById("scroll-test-content")?.remove();
    document.querySelector("main")!.replaceChildren();
    document.querySelector("footer")?.remove();
    window.scrollTo({ top: 0, behavior: "instant" });
  });
  await expect(page.locator(".back-to-top")).toHaveCount(0);
});

