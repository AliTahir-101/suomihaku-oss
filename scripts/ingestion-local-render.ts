// Local ingestion only. The application bundle continues using the REST reader.
import { chromium, type Page } from '@playwright/test';
import { ingestionDependencies } from '../src/lib/brain/ingestion/runner';
import { localIngestion } from '../src/lib/brain/ingestion/policy';
import { cloudflareBrowserRead } from '../src/lib/brain/web-browser';
import { meterBrowser } from '../src/lib/brain/ingestion/budget';
import type { WebPage } from '../src/lib/brain/web-search';

export async function expandPublicDescriptions(page: Page) {
  const descriptions = page.locator('main .description');
  if (await descriptions.count() > 8) throw Error('SOURCE_DESCRIPTION_LIMIT');
  for (let i = 0; i < await descriptions.count(); i++) {
    const section = descriptions.nth(i);
    const button = section.locator('button.link-button').filter({hasText: /^(Lue lisää|Read more|Läs mer|Читать далее|Подробнее)$/iu});
    if (await button.count() > 1) throw Error('SOURCE_DESCRIPTION_LAYOUT');
    if (!await button.count()) continue;
    if (await button.evaluate(b => !!b.closest('form'))) throw Error('SOURCE_DESCRIPTION_FORM');
    // A real click uses the page's public control; no script-tag injection or CSP bypass.
    await button.click({timeout: 3000});
    await button.waitFor({state:'hidden',timeout:3000});
  }
}
export async function renderSuomiCloud(url: string, translation: string, signal: AbortSignal): Promise<WebPage> {
  localIngestion();
  if (new URL(url).origin !== 'https://www.suomi.fi' || !/^https:\/\/www\.suomi\.fi\/api\/translations\/(fi|sv|en|ru)$/.test(translation)) throw Error('WEB_POLICY');
  const account = process.env.CLOUDFLARE_BROWSER_ACCOUNT_ID ?? '';
  const token = process.env.CLOUDFLARE_BROWSER_API_TOKEN ?? '';
  // No keep_alive: close the remote browser, not merely the client connection.
  const browser = await chromium.connectOverCDP(`wss://api.cloudflare.com/client/v4/accounts/${account}/browser-rendering/devtools/browser`, {headers:{Authorization:`Bearer ${token}`},timeout:10000}).catch(()=>{throw Error('WEB_BROWSER_CONNECT');});
  const close = async () => {
    try { const session = await browser.newBrowserCDPSession(); await session.send('Browser.close'); } finally { await browser.close().catch(()=>{}); }
  };
  const abort = () => { void close().catch(()=>{}); };
  signal.addEventListener('abort',abort,{once:true});
  try {
    signal.throwIfAborted();
    const context = await browser.newContext({serviceWorkers:'block',acceptDownloads:false});
    await context.route('**/*', async route => {
      const request=route.request(), u=new URL(request.url());
      const allowed=request.method()==='GET' && (u.href===url || u.href===translation || (u.origin===new URL(url).origin && /^\/[^?#]*\.(js|css)$/.test(u.pathname)));
      if(!allowed || !['document','script','stylesheet','fetch'].includes(request.resourceType())) return route.abort();
      return route.continue();
    });
    const page=await context.newPage();
    page.setDefaultTimeout(5000);
    const response=await page.goto(url,{waitUntil:'networkidle',timeout:15000});
    if(response?.status()!==200 || page.url()!==url) throw Error('WEB_BROWSER_DESTINATION');
    const headers=await response.allHeaders();
    if(headers['cf-mitigated']==='challenge') throw Error('WEB_BROWSER_ACCESS_DENIED');
    if(/noai|nosnippet/i.test(JSON.stringify(headers))) throw Error('WEB_POLICY');
    await expandPublicDescriptions(page);
    const html=await page.content();
    if(Buffer.byteLength(html)>500000) throw Error('WEB_BYTES');
    if(/<meta[^>]*(?:noai|nosnippet)/i.test(html)) throw Error('WEB_POLICY');
    signal.throwIfAborted();
    return {url,html,retrievedAt:new Date().toISOString()};
  } catch (e) {
    // Never expose provider connection headers in browser-client errors.
    throw Error(e instanceof Error && /^[A-Z_0-9]{3,70}$/.test(e.message) ? e.message : 'WEB_BROWSER_INTERACTION');
  } finally {signal.removeEventListener('abort',abort);await close();}
}
export async function localIngestionDependencies() {
  localIngestion();
  const deps=await ingestionDependencies();
  const account=process.env.CLOUDFLARE_BROWSER_ACCOUNT_ID??'';
  deps.render=(url,signal)=>cloudflareBrowserRead(url,account,process.env.CLOUDFLARE_BROWSER_API_TOKEN??'',signal,()=>meterBrowser(account,'ingestion'),fetch,renderSuomiCloud);
  return deps;
}
