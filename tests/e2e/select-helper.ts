import { expect, type Locator } from "@playwright/test";
export async function chooseOption(control: Locator, value: string) {
  await expect(control).toHaveAttribute("role", "combobox");
  const label = await control.evaluate(
    (el, v) =>
      Array.from(el.parentElement!.querySelector("select")!.options).find(
        (o) => o.value === v,
      )?.label,
    value,
  );
  if (label === undefined) throw Error("Option not found: " + value);
  // Scroll before opening: the picker deliberately closes on page scroll.
  await control.scrollIntoViewIfNeeded();
  await control.click();
  await control.fill(label);
  await control
    .page()
    .getByRole("option", { name: label, exact: true })
    .click();
  await expect(control).toHaveValue(label);
}
