import {test,expect} from '@playwright/test';
import {historyCopy} from '../../src/lib/brain/device-chats';
import {chatCopy} from '../../src/lib/brain/chat-copy';
test.skip(process.env.E2E_BRAIN_PREVIEW!=='true','Local admin preview only');
test.setTimeout(240000);
test('local long requests, progressive verified answers and shimmer in four languages',async({page,isMobile})=>{
 const base=process.env.E2E_BASE_URL!;
 expect(new URL(base).hostname).toBe('127.0.0.1');
 if(process.env.E2E_BRAIN_COMPONENT_FIXTURE === 'true') {
  // Render the actual client component with fixture replies, without spending sign-in links.
  const {build}=await import('esbuild');
  const bundle=await build({stdin:{contents:`import React from 'react'; import {createRoot} from 'react-dom/client'; import {BrainChat} from './src/components/brain-chat'; createRoot(document.getElementById('root')).render(<BrainChat language={location.pathname.slice(1)} owner="fixture" requestTimeoutMs={130000}/>);`,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,platform:'browser',jsx:'automatic',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'}});
  await page.goto('/en/signin');
  const styles=await page.locator('link[rel="stylesheet"]').evaluateAll(nodes=>nodes.map(n=>(n as HTMLLinkElement).href));
  await page.route('**/brain-ui-fixture.js',route=>route.fulfill({contentType:'text/javascript',body:bundle.outputFiles[0].text}));
  await page.route(/\/(en|fi|sv|ru)$/,route=>route.fulfill({contentType:'text/html',body:`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">${styles.map(url=>`<link rel="stylesheet" href="${url}">`).join('')}</head><body><header class="site-header" style="height:80px">Local presentation fixture</header><main id="root"></main><script src="/brain-ui-fixture.js"></script></body></html>`}));
 } else {
  await page.goto('/en/signin');
  await page.getByLabel('Email address').fill(process.env.E2E_ADMIN_EMAIL ?? 'admin-worker@example.test');
  await page.getByRole('button',{name:'Email me a sign-in link'}).click();
  await expect(page).toHaveURL(/check-email/);
  const mail=await(await page.request.get('/api/dev/mail')).json();
  await page.goto(mail.messages.find((m:{recipient:string})=>m.recipient===(process.env.E2E_ADMIN_EMAIL ?? 'admin-worker@example.test')).link);
  await page.getByRole('button',{name:'Confirm sign-in'}).click();
  await expect(page).toHaveURL(/dashboard$/);
 }
 await page.addInitScript(()=>{
  const native=window.fetch.bind(window);
  window.fetch=async(...args)=>{
   if(args[0]!=='/api/search')return native(...args);
   const stream=new ReadableStream<Uint8Array>({start(controller){
    args[1]?.signal?.addEventListener('abort',()=>controller.error(args[1]?.signal?.reason),{once:true});
    (window as unknown as {sendBrainFrame:(frame:unknown)=>void}).sendBrainFrame=(frame)=>controller.enqueue(new TextEncoder().encode(JSON.stringify(frame)+'\n'));
   }});
   return new Response(stream,{headers:{'Content-Type':'application/x-ndjson'}});
  };
 });
 await page.clock.install();
 const text={en:'Check the linked guidance before applying.',fi:'Tarkista linkitetyt ohjeet ennen hakemista.',sv:'Läs anvisningarna i länken innan du ansöker.',ru:'Перед подачей заявления прочитайте инструкции по ссылке.'};
 for(const language of ['en','fi','sv','ru'] as const){
  await page.goto('/'+language);
  await page.emulateMedia({reducedMotion:language==='ru'?'reduce':'no-preference'});
  await page.evaluate((dark)=>document.documentElement.dataset.theme=dark?'dark':'light',language==='en'||language==='sv');
  await expect(page.getByRole('button',{name:chatCopy[language].example,exact:true})).toHaveCount(0);
  await expect(page.getByRole('button',{name:historyCopy[language].download,exact:true})).toHaveCount(0);
  await page.locator('#brain-question').fill('Question about studying in Finland');
  await page.locator('#brain-question').press('Enter');
  await expect(page.locator('.brain-question')).toContainText('Question about studying');
  await expect(page.getByRole('button',{name:historyCopy[language].download,exact:true})).toHaveCount(0);
  await expect(page.getByRole('button',{name:chatCopy[language].example,exact:true})).toHaveCount(0);
  const stop=page.locator('.brain-search-box').getByRole('button',{name:chatCopy[language].stop,exact:true});
  await expect(stop).toBeVisible();
  await expect(stop).toHaveText('');
  await expect(stop.locator('svg rect')).toBeVisible();
  await expect(page.locator('.brain-search-box').getByRole('button',{name:chatCopy[language].send,exact:false})).toHaveCount(0);

  const frame=async(value:unknown)=>page.evaluate(v=>(window as unknown as {sendBrainFrame:(frame:unknown)=>void}).sendBrainFrame(v),value);
  await frame({type:'progress',stage:'retrieve'});
  await expect(page.locator('.brain-steps li').last()).toContainText(chatCopy[language].retrieve);
  const step=page.locator('.brain-steps li[data-state="active"] .brain-step-text');
  await expect(step).toHaveCSS('animation-name',language==='ru'?'none':'brain-text-shimmer');
  if(language==='en'){
   await page.clock.runFor(31000);
   await expect(page.locator('.brain-processing')).toBeVisible();
   await expect(page.locator('.brain-chat-status')).not.toContainText(chatCopy.en.timeout);
   await page.screenshot({path:'artifacts/search-shimmer-dark.png'});
  }
  await frame({type:'progress',stage:'verify'});
  await expect(page.locator('.brain-steps li[data-state="done"] .brain-step-text').last()).toHaveCSS('animation-name','none');
  await expect(page.locator('.brain-steps li[data-state="done"] .brain-step-text').last()).toHaveCSS('background-image','none');
  if(language!=='ru'){
   await expect(step).toHaveCSS('animation-duration','3.6s');
   await expect(step).toHaveCSS('background-repeat','no-repeat');
  }
  await frame({type:'result',markdown:text[language]+' [1](#source-1)\n\n1. '+text[language]+'\n2. '+text[language]+'\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n\n[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)',sources:[{url:'https://infofinland.fi/en',period:'',version:'fixture'}]});
  const reveal=page.locator('.brain-answer-reveal').last();
  await expect(reveal).toContainText(text[language]);
  if(language!=='ru'){
   await expect(reveal).toHaveAttribute('data-revealing','true');
   const words=reveal.locator('.brain-answer-word');
   expect(await words.count()).toBeGreaterThan(5);
   await expect(words.last()).toBeHidden();
   await expect(reveal.locator('ol li').last()).toBeHidden();
   await expect(reveal.locator('table')).toBeHidden();
   await expect(words.first()).toBeVisible();
   await expect(page.locator('.brain-answer-extras').last()).toBeHidden();
   await expect(page.getByRole('button',{name:historyCopy[language].download,exact:true})).toHaveCount(0);
   if(language==='en')await reveal.locator('a').focus();

  }
  await expect(reveal).not.toHaveAttribute('data-revealing','true',{timeout:7000});
  await expect(page.locator('.brain-answer-extras').last()).toBeVisible();
  await expect(reveal).not.toContainText('CC BY 4.0');
  const footer=page.locator('.brain-answer-footer').last();
  const toggle=footer.locator('.brain-sources-toggle');
  const sources=footer.locator('.brain-answer-source-details');
  await expect(toggle).toHaveAttribute('aria-expanded','false');
  await expect(sources).toBeHidden();
  await page.locator('#brain-question').click();
  await expect(footer).toHaveCSS('opacity',isMobile?'1':'0');
  if(!isMobile)await reveal.hover();
  await expect(footer).toHaveCSS('opacity','1');
  const toggleBox=await toggle.boundingBox();
  const actionsBox=await footer.locator('.brain-message-actions').boundingBox();
  if(!isMobile)expect(Math.abs(toggleBox!.y+toggleBox!.height/2-actionsBox!.y-actionsBox!.height/2)).toBeLessThan(2);
  expect(actionsBox!.x+actionsBox!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded','true');
  await expect(sources.locator('a[href*="creativecommons"]')).toBeVisible();
  const style=await sources.evaluate(el=>({size:parseFloat(getComputedStyle(el).fontSize),color:getComputedStyle(el).color,linkColor:getComputedStyle(el.querySelector('a')!).color}));
  expect(style.size).toBeLessThanOrEqual(13);
  expect(style.linkColor).toBe(style.color);
  if(!isMobile){
   // Mouse focus must not pin the controls open; keyboard focus reveals them.
   await page.mouse.move(0,0);
   await expect(footer).toHaveCSS('opacity','0');
   await expect(footer).toHaveCSS('pointer-events','none');
   await page.keyboard.press('Tab');
   await expect(footer).toHaveCSS('opacity','1');
   await page.locator('#brain-question').click();
   await expect(footer).toHaveCSS('opacity','0');
   await reveal.hover();
   await expect(footer).toHaveCSS('opacity','1');
  } else {
   await page.locator('#brain-question').tap();
   await expect(footer).toHaveCSS('opacity','1');
  }
  await toggle.click();
  await expect(sources).toBeHidden();
  await expect(page.locator('.brain-turn').last()).toHaveCSS('border-bottom-width','0px');
  await expect(reveal.locator('.brain-citation').first()).toHaveCSS('border-width','0px');
  await expect(reveal.locator('table')).toBeVisible();
  await expect(reveal.locator('ol li')).toHaveCount(2);
  await expect(reveal.locator('a').first()).toHaveAttribute('href','https://infofinland.fi/en');
  if(language==='fi')await page.screenshot({path:`artifacts/search-answer-${isMobile?'mobile':'desktop'}-light.png`});
  for(const label of [historyCopy[language].close, chatCopy[language].clear, historyCopy[language].download]) {
   const control=page.getByRole('button',{name:label,exact:true});
   await expect(control).not.toHaveAttribute('title');
   if(!isMobile){
    await control.hover();
    const tooltip=page.getByRole('tooltip');
    await expect(tooltip).toHaveText(label);
    const tipBox=await tooltip.boundingBox(), buttonBox=await control.boundingBox();
    expect(tipBox!.y+tipBox!.height).toBeLessThan(buttonBox!.y);
   }
   await expect(control).toHaveText('');
   await expect(control.locator('svg')).toBeVisible();
  }
  await expect(page.locator('.brain-explanation')).toHaveCount(0);
  await expect(page.locator('#brain-chat-heading')).toHaveClass('sr-only');
  await page.getByRole('button',{name:historyCopy[language].close,exact:true}).click();
  await expect(page.getByRole('button',{name:historyCopy[language].open,exact:true})).toHaveText('');
  await expect(page.getByRole('button',{name:historyCopy[language].open,exact:true})).not.toHaveAttribute('title');
  await page.getByRole('button',{name:historyCopy[language].open,exact:true}).click();
  await expect(reveal).not.toHaveAttribute('data-revealing','true');
 }
 await page.locator('#brain-question').fill('Cancel this request');
 await page.locator('#brain-question').press('Enter');
 await page.locator('.brain-search-box').getByRole('button',{name:chatCopy.ru.stop,exact:true}).click();
 await expect(page.locator('.brain-chat-status')).toContainText(chatCopy.ru.cancelled);
 await expect(page.locator('.brain-search-box .brain-stop-button')).toHaveCount(0);
 await expect(page.locator('.brain-answer-reveal').last()).toContainText(text.ru);
 await page.locator('#brain-question').fill('Another question');
 await page.locator('#brain-question').press('Enter');
 await expect(page.locator('.brain-processing')).toBeVisible();
 await page.clock.runFor(131000);
 await expect(page.locator('.brain-chat-status')).toContainText(chatCopy.ru.timeout);
 await expect(page.locator('.brain-answer-reveal').last()).toContainText(text.ru);
 // Normal authenticated API, with local inference and saved sources (not the browser fixture).
 if(process.env.E2E_BRAIN_LIVE_SMOKE==='true'){
  const response=await page.request.post('/api/search',{headers:{Origin:base},data:{language:'en',messages:[{role:'user',content:'what things to consider before moving to finland on study visa'}]},timeout:135000});
  const body=await response.text();
  expect(body).not.toContain('"type":"error"');
  expect(body).toContain('"stage":"retrieve"');
  expect(body).toContain('"stage":"verify"');
  const result=body.trim().split('\n').map(s=>JSON.parse(s)).find(x=>x.type==='result');
  expect(result?.sources.length).toBeGreaterThan(0);
  expect(result?.markdown).not.toContain('could not reliably combine');
  await test.info().attach('local-study-answer',{body:JSON.stringify(result,null,2),contentType:'application/json'});
 }
});
