import { expect, type Page } from "@playwright/test";
export async function chooseTheme(
  page: Page,
  theme: "system" | "light" | "dark",
) {
  const button = page.getByRole("button", { name: /^Appearance:/ });
  for (let i = 0; i < 3; i++) {
    if ((await button.getAttribute("data-preference")) === theme) break;
    await button.click();
  }
  await expect(button).toHaveAttribute("data-preference", theme);
}
