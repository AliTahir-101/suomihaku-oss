import {writeFileSync} from "node:fs";
import {fetchOfficialPage} from "../src/workers/brain-fetch";
import {veroPassages} from "../src/lib/brain/vero-content";
for(const [name,url] of [["kela","https://www.kela.fi/kela-card"],["vero","https://official-search.example.test/en/individuals/tax-cards-and-tax-returns/tax_card/"]]){
 const page=await fetchOfficialPage(url,AbortSignal.timeout(12000));
 writeFileSync(`artifacts/narration-${name}.json`,JSON.stringify(page));
 console.log(JSON.stringify({name,passages:veroPassages(page.html,true)}));
}
