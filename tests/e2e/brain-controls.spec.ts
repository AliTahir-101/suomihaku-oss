import {test,expect} from "@playwright/test";
import {adminChatCopy} from "../../src/lib/brain/chat-admin-copy";
import {searchControlCopy} from "../../src/lib/brain/search-control-copy";
test.skip(process.env.E2E_BRAIN_CONTROLS!=="true","Disposable local control review only");
test.setTimeout(180000);
test("admin controls, API exhaustion and disabled composer in four languages",async({page,browser})=>{
 const base=process.env.E2E_BASE_URL!;expect(new URL(base).hostname).toBe("127.0.0.1");
 const question={language:"en",messages:[{role:"user",content:"Helsinki population"}]};
 expect((await page.request.post("/api/search",{headers:{Origin:base},data:question})).status()).toBe(403);
 expect((await page.request.get("/api/admin/search-settings")).status()).toBe(403);
 await page.goto("/en/signin");await page.getByLabel("Email address").fill("admin@example.test");
 await page.getByRole("button",{name:"Email me a sign-in link"}).click();await expect(page).toHaveURL(/check-email/);
 const mail=await(await page.request.get("/api/dev/mail")).json();
 await page.goto(mail.messages.find((m:{recipient:string})=>m.recipient==="admin@example.test").link);
 await page.getByRole("button",{name:"Confirm sign-in"}).click();await expect(page).toHaveURL(/dashboard$/);
 await page.goto("/en/admin");await expect(page.getByRole("link",{name:adminChatCopy.en.title,exact:true})).toHaveAttribute("href","/en/admin/brain");
 const saved=await(await page.request.get("/api/admin/search-settings")).json();
 const set=async(data:unknown)=>{const r=await page.request.post("/api/admin/search-settings",{headers:{Origin:base},data});expect(r.status()).toBe(200);};
 expect((await page.request.post("/api/admin/search-settings",{headers:{Origin:"https://evil.test"},data:saved.settings})).status()).toBe(400);
 expect((await page.request.post("/api/admin/search-settings",{headers:{Origin:base},data:{...saved.settings,live:true}})).status()).toBe(400);
 for(const language of ["en","fi","sv","ru"] as const){
  const c=adminChatCopy[language],controls=searchControlCopy[language];
  await page.goto(`/${language}/admin/brain`);
  await page.getByLabel(c.daily,{exact:false}).fill("0");
  await page.getByRole("button",{name:c.save,exact:true}).click();await expect(page.getByTestId("brain-search-controls").getByRole("status")).toHaveText(c.saved);
  await page.getByRole("button",{name:controls.test,exact:true}).click();await expect(page.getByTestId("brain-search-controls").getByRole("status")).toHaveText(controls.passed);
  if(language==="en")await page.screenshot({path:"artifacts/admin-controls-panel.png",fullPage:true});
  await page.goto(`/${language}#ask`);await expect(page.locator("#brain-question")).toBeDisabled();
  await expect(page.getByText(c.day.split("{time}")[0],{exact:false})).toBeVisible();
  const blocked=await page.request.post("/api/search",{headers:{Origin:base},data:{...question,language}});
  expect(blocked.status()).toBe(429);expect((await blocked.json()).kind).toBe("daily");
  await page.reload();await expect(page.locator("#brain-question")).toBeDisabled();
  await expect(page.getByText(c.day.split("{time}")[0],{exact:false})).toBeVisible();
  await page.screenshot({path:`artifacts/admin-controls-${language}.png`,fullPage:true});
  await set(saved.settings);
 }
 for(const [change,kind] of [[{monthly:0},"monthly"],[{dailyStopCents:0},"daily"]] as const){
  await set({...saved.settings,...change});
  expect((await(await page.request.get("/api/search")).json()).kind).toBe(kind);
  expect((await page.request.post("/api/search",{headers:{Origin:base},data:question})).status()).toBe(429);
 }
 await set(saved.settings);
 await page.goto("/en#ask");await expect(page.locator("#brain-question")).toBeEnabled();
 const final=await(await page.request.get("/api/admin/search-settings")).json();expect(final.usage).toEqual(saved.usage);
 const outsider=await browser.newContext();const publicPage=await outsider.newPage();await publicPage.goto(base+"/en");await expect(publicPage.locator("#brain-question")).toHaveCount(0);await outsider.close();
});
