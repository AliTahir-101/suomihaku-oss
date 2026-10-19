import { historyCopy } from "../../src/lib/brain/device-chats";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { chatCopy } from "../../src/lib/brain/chat-copy";
import { adminChatCopy } from "../../src/lib/brain/chat-admin-copy";
test.skip(
  process.env.E2E_BRAIN_PREVIEW !== "true",
  "Explicit local preview only",
);
test.setTimeout(120000);
test.use({ actionTimeout: 10000, timezoneId: "America/New_York" });
test("Draft/Live, shared limits, conversation and four-language messages", async ({
  page,
  browser,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: {
      writeText: async (text: string) => { sessionStorage.setItem("test-copied-text", text); },
    } });
  });
  const base = process.env.E2E_BASE_URL!;
  expect(new URL(base).hostname).toBe("127.0.0.1");
  const denied = await page.request.post("/api/search", {
    headers: { Origin: base },
    data: {
      language: "en",
      messages: [{ role: "user", content: "Helsinki 2025" }],
    },
  });
  expect(denied.status()).toBe(403);
  await page.goto("/en/signin");
  await page
    .getByLabel("Email address")
    .fill(process.env.E2E_ADMIN_EMAIL ?? "admin-worker@example.test");
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(page).toHaveURL(/check-email/);
  const mail = await (await page.request.get("/api/dev/mail")).json();
  await page.goto(
    mail.messages.find(
      (m: { recipient: string }) =>
        m.recipient ===
        (process.env.E2E_ADMIN_EMAIL ?? "admin-worker@example.test"),
    ).link,
  );
  await page.getByRole("button", { name: "Confirm sign-in" }).click();
  await expect(page).toHaveURL(/dashboard$/);
  const saved = await (
    await page.request.get("/api/admin/search-settings")
  ).json();
  const set = async (s: unknown) => {
    const r = await page.request.post("/api/admin/search-settings", {
      headers: { Origin: base },
      data: s,
    });
    expect(r.ok()).toBe(true);
  };
  try {
    expect(
      (
        await page.request.post("/api/admin/search-settings", {
          headers: { Origin: "https://evil.test" },
          data: saved.settings,
        })
      ).status(),
    ).toBe(400);
    await page.goto("/en/admin/brain");
    await expect(
      page.getByRole("heading", { name: "AI search" }),
    ).toBeVisible();
    // Live gate exercised without a billable call: consumed monthly allowance wins.
    await set({ ...saved.settings, live: true, monthly: saved.usage.monthly });
    const publicContext = await browser.newContext();
    const publicPage = await publicContext.newPage();
    await publicPage.goto(base + "/en");
    await expect(publicPage.locator("#brain-question")).toBeVisible();
    const limited = await publicPage.request.post(base + "/api/search", {
      headers: { Origin: base },
      data: {
        language: "en",
        messages: [{ role: "user", content: "Helsinki population 2025" }],
      },
    });
    if (saved.provider === "ollama") expect(limited.status()).toBe(403);
    else expect(await limited.text()).toContain('"kind":"monthly"');
    await set({ ...saved.settings, live: false });
    await publicPage.reload();
    await expect(publicPage.locator("#brain-question")).toHaveCount(0);
    await publicContext.close();
    if (saved.provider === "ollama" || process.env.E2E_BRAIN_LIVE_SMOKE === "true") {
      const real = await page.request.post("/api/search", {
        headers: { Origin: base },
        data: {
          language: "en",
          messages: [
            {
              role: "user",
              content: "Compare Helsinki and Tampere population in 2025",
            },
          ],
        },
      });
      const body = await real.text();
      expect(body).toContain('"type":"result"');
      expect(body).toContain("694,392");
      expect(body).toContain("statfin.stat.fi");
    }
    for (const language of ["fi", "sv", "en", "ru"] as const) {
      await page.goto(`/${language}/admin/brain`);
      const footerGap = await page.evaluate(() => {
        const bottom = document.querySelector(".footer-credit")!.getBoundingClientRect().bottom + scrollY;
        return Math.abs(bottom - Math.max(innerHeight, document.documentElement.scrollHeight));
      });
      expect(footerGap).toBeLessThanOrEqual(2);
      await expect(page.getByRole("heading",{name:adminChatCopy[language].title})).toBeVisible();
      await expect(page.getByRole("button",{name:adminChatCopy[language].save})).toBeVisible();
      const h = historyCopy[language];
      const c = chatCopy[language],
        a = adminChatCopy[language];
      let mode = "answer";
      let history = 0;
      await page.route("**/api/search", async (route) => {
        history = route.request().postDataJSON().messages.length;
        const event =
          mode === "answer"
            ? {
                type: "result",
                markdown:
                  "## Helsinki · 2025\n\n694,392 residents [1](#source-1)",
                sources: [
                  {
                    url: "https://statfin.stat.fi/PxWeb/",
                    period: "2025",
                    version: "test",
                  },
                ],
              }
            : mode === "error"
              ? { type: "error" }
              : { type: "limit", kind: mode, reset: "2026-11-01T22:00:00Z" };
        if (mode === "answer") await new Promise((resolve) => setTimeout(resolve, 700));
        await route.fulfill({
          contentType: "application/x-ndjson",
          body:
            JSON.stringify({ type: "progress", stage: "understand" }) +
            "\n" +
            JSON.stringify(event) +
            "\n",
        });
      });
      await page.goto(`/${language}`);
      await expect(page.locator(".brain-accuracy")).toHaveText(c.accuracy);
      if (!await page.locator(".brain-workspace").count()) {
        await expect(page.locator(".home-trust-details")).not.toHaveAttribute("open", "");
        await page.locator(".home-trust-details > summary").click();
        await expect(page.locator(".home-trust-details .card-grid")).toBeVisible();
        await page.locator(".home-trust-details > summary").click();
      }
      await page.locator("#brain-question").fill("hi");
      await page.locator("#brain-question").press("Enter");
      await expect(page.locator(".brain-turn")).toHaveCount(1);
      await expect(page.locator(".site-footer")).toBeHidden();
      await expect(page.locator(".brain-sidebar")).toHaveCount(0);
      await expect.poll(async () => {
        const workspace = await page.locator(".brain-workspace").boundingBox();
        return Math.abs(workspace!.y + workspace!.height - page.viewportSize()!.height);
      }).toBeLessThanOrEqual(2);
      await page.getByRole("button", { name: h.close, exact: true }).click();
      await expect(page.locator(".site-footer")).toBeVisible();
      await expect(page.locator(".brain-conversation")).toBeHidden();
      await expect(page.getByRole("button", { name: c.clear, exact: true })).toHaveCount(0);
      await expect(page.getByRole("button", { name: h.download, exact: true })).toHaveCount(0);
      await page.getByRole("button", { name: h.open, exact: true }).click();
      if (!await page.locator(".brain-sidebar").count()) await page.getByRole("button", { name: h.showSidebar, exact: true }).click();
      await expect(page.locator(".brain-turn")).toBeVisible();
      await expect(page.locator(".brain-temporary")).toHaveText(h.temporary);
      await page.getByRole("button", { name: h.hideSidebar, exact: true }).click();
      await expect(page.locator(".brain-sidebar")).toHaveCount(0);
      await page.getByRole("button", { name: h.showSidebar, exact: true }).click();
      await expect(page.locator(".brain-sidebar")).toBeVisible();
      expect(history).toBe(0); // No API request, model call, or database wakeup.
      await page.locator("#brain-question").fill("hi");
      await page.locator("#brain-question").press("Enter");
      await expect(page.locator(".brain-turn")).toHaveCount(2);
      await expect(page.locator(".brain-turn").last()).not.toContainText(/again|taas|igen|Снова|ещё раз/);
      await page.locator("#brain-question").focus();
      await expect(page.locator(".brain-search-box")).toHaveCSS("outline-style", "none");
      expect(history).toBe(0);
      await expect(page.locator(".brain-avatar-answer")).toHaveCount(0);
      await expect(page.locator(".brain-user-message").first()).toHaveCSS("text-align", "right");
      await expect(page.locator(".brain-assistant-message").first()).toHaveCSS("text-align", "left");
      await page.getByRole("button", { name: c.clear }).click();
      await page.locator("#brain-question").fill(c.example);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.locator("#brain-question").press("Enter");
      await expect(page.locator(".brain-processing-logo")).toBeVisible();
      await expect(page.locator(".brain-lens")).toHaveCSS("animation-name", "none");
      await expect(page.getByRole("status")).toContainText(c.understand);
      await expect(page.locator(".brain-turn")).toContainText("694,392");
      await expect(page.locator(".brain-turn time")).toHaveCount(2);
      for (const time of await page.locator(".brain-turn time").all()) {
        await expect(time).toHaveText(/^\d{2}:\d{2}$/);
        const expected = await time.evaluate((element) => new Intl.DateTimeFormat(navigator.language, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(element.getAttribute("datetime")!)));
        await expect(time).toHaveText(expected);
      }
      await page.getByRole("button", { name: c.copyQuestion, exact: true }).focus();
      await page.getByRole("button", { name: c.copyQuestion, exact: true }).click();
      expect(await page.evaluate(() => sessionStorage.getItem("test-copied-text"))).toBe(c.example);
      await page.getByRole("button", { name: c.copyAnswer, exact: true }).focus();
      await page.getByRole("button", { name: c.copyAnswer, exact: true }).click();
      expect(await page.evaluate(() => sessionStorage.getItem("test-copied-text"))).toContain("https://statfin.stat.fi/PxWeb/");
      await expect(page.locator(".brain-assistant-message .brain-copy-feedback")).toHaveText(c.copied);
      await expect(page.locator(".brain-assistant-message .brain-message-actions")).toContainText(c.answeredIn.split("{seconds}")[0]);
      await expect(page.locator(".brain-turn a").first()).toHaveAttribute(
        "href",
        "https://statfin.stat.fi/PxWeb/",
      );
      // No automatic persistence before opt-in.
      expect(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith("suomihaku-chats-v2:")).length)).toBe(0);
      await page.reload();
      await expect(page.locator(".brain-turn")).toHaveCount(0);
      await page.locator("#brain-question").fill(c.example);
      await page.locator("#brain-question").press("Enter");
      await expect(page.locator(".brain-turn")).toHaveCount(1);
      if (!await page.locator(".brain-sidebar").count()) await page.getByRole("button", { name: h.showSidebar, exact: true }).click();
      await page.getByText(h.settings, { exact: true }).click();
      await page.getByLabel(h.save, { exact: true }).check();
      const downloaded = page.waitForEvent("download");
      await page.getByRole("button", { name: h.download, exact: true }).click();
      expect((await downloaded).suggestedFilename()).toBe("suomihaku-chat.json");
      const menuTrigger = page.locator(".brain-row-menu > summary");
      await menuTrigger.focus();
      const menuBefore = await menuTrigger.boundingBox();
      await menuTrigger.click();
      const menuAfter = await menuTrigger.boundingBox();
      expect(Math.abs(menuBefore!.x - menuAfter!.x)).toBeLessThanOrEqual(2);
      await expect(page.getByRole("button", { name: h.rename, exact: true })).toBeInViewport();
      await page.getByRole("button", { name: h.copyChat, exact: true }).click();
      expect(await page.evaluate(() => sessionStorage.getItem("test-copied-text"))).toContain("https://statfin.stat.fi/PxWeb/");
      await page.getByRole("button", { name: h.rename, exact: true }).click();
      await page.getByRole("textbox", { name: h.title, exact: true }).fill("My comparison");
      await page.getByRole("button", { name: h.saveTitle, exact: true }).click();
      await expect(page.locator(".brain-history-title")).toHaveText("My comparison");
      await page.reload();
      await expect(page.locator(".brain-workspace")).toHaveCount(0);
      await expect(page.locator(".brain-conversation")).toBeHidden();
      await expect(page.getByRole("button", { name: c.clear, exact: true })).toHaveCount(0);
      await expect(page.getByRole("button", { name: h.download, exact: true })).toHaveCount(0);
      await page.getByRole("button", { name: h.open, exact: true }).click();
      if (!await page.locator(".brain-sidebar").count()) await page.getByRole("button", { name: h.showSidebar, exact: true }).click();
      await expect(page.locator(".brain-turn")).toHaveCount(1);
      await page.getByRole("button", { name: h.close, exact: true }).click();
      await page.goto(`/${language}/about`);
      await page.goto(`/${language}`);
      await expect(page.locator(".brain-accuracy")).toHaveText(c.accuracy);
      await expect(page.locator(".brain-workspace")).toHaveCount(0);
      await page.getByRole("button", { name: h.open, exact: true }).click();
      if (!await page.locator(".brain-sidebar").count()) await page.getByRole("button", { name: h.showSidebar, exact: true }).click();
      await expect(page.locator(".brain-history-title")).toHaveText("My comparison");
      await expect(page.locator(".brain-history-row")).toHaveAttribute("data-selected", "true");
      await page.getByRole("button", { name: h.search, exact: true }).click();
      await expect(page.getByRole("textbox", { name: h.search, exact: true })).toBeFocused();
      await expect(page.getByRole("textbox", { name: h.search, exact: true })).toHaveCSS("outline-style", "none");
      await page.getByRole("textbox", { name: h.search, exact: true }).fill("no-match-xyz");
      await expect(page.locator(".brain-chat-list > div")).toHaveCount(0);
      await page.getByRole("textbox", { name: h.search, exact: true }).fill("");
      await expect(page.locator(".brain-chat-list > div")).toHaveCount(1);
      await page.locator("#brain-question").fill("2024?");
      await page.getByRole("button", { name: c.send, exact: true }).click();
      await expect(page.locator(".brain-turn")).toHaveCount(2);
      expect(history).toBe(3);
      for (const kind of ["daily", "monthly", "busy"]) {
        mode = kind;
        await page.locator("#brain-question").fill("2025?");
        await page.getByRole("button", { name: c.send, exact: true }).click();
        await expect(page.getByRole("status")).toContainText(
          kind === "busy"
            ? a.busy
            : kind === "daily"
              ? a.day.split("{time}")[0]
              : a.month.split("{date}")[0],
        );
        if (kind === "daily") {
          await expect(page.locator(".brain-coffee-break")).toBeVisible();
          if (language === "en") await page.screenshot({ path: `artifacts/brain-coffee-${test.info().project.name}.png` });
          await page.getByRole("button", { name: h.close, exact: true }).click();
          await expect(page.locator(".brain-coffee-break")).toBeHidden();
          await page.getByRole("button", { name: h.open, exact: true }).click();
      if (!await page.locator(".brain-sidebar").count()) await page.getByRole("button", { name: h.showSidebar, exact: true }).click();
          await page.getByRole("button", { name: h.new, exact: true }).click();
          await expect(page.locator(".brain-chat-status svg")).toHaveCount(0);
          await expect(page.getByRole("status")).toHaveText("");
        }
      }
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.screenshot({
        path: `artifacts/brain-search-${language}-${test.info().project.name}.png`,
        fullPage: true,
      });
      await page.getByRole("button", { name: h.new, exact: true }).click();
      await page.locator("#brain-question").fill("hi");
      await page.locator("#brain-question").press("Enter");
      await expect(page.locator(".brain-chat-list > div")).toHaveCount(2);
      const selectedRow = page.locator('.brain-history-row[data-selected="true"]');
      await selectedRow.locator("summary").focus();
      await selectedRow.locator("summary").click();
      await selectedRow.getByRole("button", { name: h.remove, exact: true }).click();
      await expect(page.locator(".brain-turn")).toHaveCount(0);
      await expect(page.locator(".brain-chat-list > div")).toHaveCount(1);
      if (!await page.locator(".brain-sidebar").count()) await page.getByRole("button", { name: h.showSidebar, exact: true }).click();
      await page.getByText(h.settings, { exact: true }).click();
      await page.getByRole("button", { name: h.clear, exact: true }).click();
      await expect(page.locator(".brain-chat-list > div")).toHaveCount(0);
      await page.getByLabel(h.save, { exact: true }).uncheck();
      expect(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith("suomihaku-chats-v2:")).length)).toBe(0);
      await page.unroute("**/api/search");
    }
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
          .analyze()
      ).violations,
    ).toEqual([]);
  } finally {
    await set({ ...saved.settings, live: false });
  }
});
