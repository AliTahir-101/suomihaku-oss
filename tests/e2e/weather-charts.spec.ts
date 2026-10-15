import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("weather chart reuses data, preserves gaps and responds in both themes", async ({page}) => {
  let requests = 0;
  await page.route("**/api/weather-preview?*", r => r.fulfill({json: {place:"helsinki", mode:"live", forecast:{data:null,checked:null,failed:true}, warnings:{data:null,checked:null,failed:true}}}));
  await page.route("**/api/weather-preview/history*", r => { requests++; return r.fulfill({json: {available:true, end:"2026-10-14", stations:[{stationId:"100971",name:"Helsinki",region:"Uusimaa",latitude:60,longitude:25}], months:[
    {month:"2025-01",days:31,temperatureDays:31,mean:-4,minimum:-10,maximum:3,rainDays:31,rain:35,traceDays:2,snowDays:31,maxSnow:12},
    {month:"2025-02",days:28,temperatureDays:0,mean:null,minimum:null,maximum:null,rainDays:0,rain:null,traceDays:0,snowDays:0,maxSnow:null},
    {month:"2025-03",days:31,temperatureDays:14,mean:2,minimum:-3,maximum:8,rainDays:14,rain:7,traceDays:0,snowDays:14,maxSnow:5}
  ]}}); });
  await page.goto("/en/weather-preview");
  const chart = page.locator(".weather-history-chart");
  await chart.scrollIntoViewIfNeeded();
  await expect(chart.locator("svg")).toBeVisible();
  await expect(chart).toContainText("Feb *");
  await expect(page.locator(".weather-history-scroll")).toContainText("Not available");
  const before = requests;
  const timings: number[] = [];
  for (const theme of ["dark", "light"]) {
    await page.evaluate(t => document.documentElement.setAttribute("data-theme", t), theme);
    for (const label of ["Recorded rainfall", "Maximum snow depth", "Mean temperature"]) {
      const start = Date.now();
      await chart.getByRole("button",{name:label,exact:true}).click();
      await expect(chart.getByRole("button",{name:label,exact:true})).toHaveAttribute("aria-pressed","true");
      await expect(chart.locator("svg")).toBeVisible();
      timings.push(Date.now()-start);
    }
    const audit = await new AxeBuilder({page}).include(".weather-history-chart").analyze();
    expect(audit.violations).toEqual([]);
  }
  expect(requests).toBe(before);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  console.log("Weather measure interaction milliseconds:", timings);
  expect(Math.max(...timings)).toBeLessThan(2000);
});
