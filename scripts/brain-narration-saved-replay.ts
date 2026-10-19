import {readFileSync,writeFileSync} from 'node:fs';
import {parseEnv} from 'node:util';
Object.assign(process.env,parseEnv(readFileSync('.env.local','utf8')));
if(process.env.APP_ENV!=='local'||process.env.BRAIN_CHAT_PROVIDER!=='ollama')throw Error('LOCAL_ONLY');
if(process.env.OSM_REVIEW_MODEL==='9b')process.env.BRAIN_OLLAMA_MODEL='qwen3.5:9b-q4_K_M';
const {writeEvidenceAnswer}=await import('../src/lib/brain/evidence-writer');
const {structuredChat}=await import('../src/lib/brain/chat-provider');
const inputs=JSON.parse(readFileSync('artifacts/brain-osm-narration-review-9b.json','utf8'));
const questions={en:['How many public and private hospitals are mapped in Jyväskylä?','And libraries in Tampere? Can you give the public and private breakdown?'],fi:['Kuinka monta julkista ja yksityistä sairaalaa Jyväskylässä on kartoitettu?','Entä Tampereen kirjastot? Saatko julkisten ja yksityisten jaon?'],sv:['Hur många offentliga och privata sjukhus är kartlagda i Jyväskylä?','Och bibliotek i Tammerfors? Kan du ge fördelningen mellan offentliga och privata?'],ru:['Сколько государственных и частных больниц отмечено на карте Ювяскюля?','А библиотеки в Тампере? Сколько государственных и частных?']};
const results=[];
for(const row of inputs){
const language=row.language as keyof typeof questions;
const trace:unknown[]=[]; const start=Date.now();
try{
const answer=await writeEvidenceAnswer([row.evidence],[],[{role:'user',content:questions[language][row.turn]}],language,AbortSignal.timeout(45000),true,async(...args)=>{const result=await structuredChat(...args);trace.push({stage:args[0].startsWith('Validate')?'validate':'draft',result});return result;});
results.push({language,turn:row.turn,answer,trace,ms:Date.now()-start});
}catch(error){results.push({language,turn:row.turn,error:String(error),trace});}
console.log(JSON.stringify(results.at(-1)));
writeFileSync('artifacts/brain-narration-saved-replay.json',JSON.stringify(results,null,2));
}
