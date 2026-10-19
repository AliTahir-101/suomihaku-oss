import {readFileSync} from 'node:fs';import {parseEnv} from 'node:util';
Object.assign(process.env,parseEnv(readFileSync('.env.local','utf8')));if(process.env.APP_ENV!=='local'||process.env.BRAIN_CHAT_PROVIDER!=='ollama')throw Error('LOCAL_ONLY');process.env.BRAIN_OLLAMA_MODEL='qwen3.5:9b-q4_K_M';
const {structuredChat}=await import('../src/lib/brain/chat-provider');const {answerDocumentSchema}=await import('../src/lib/brain/evidence-answer');
const rows=JSON.parse(readFileSync('artifacts/brain-narration-saved-replay.json','utf8'));
for(const row of rows.filter((r:{language:string})=>r.language==='fi')){
 const draft=row.trace.filter((r:{stage:string})=>r.stage==='draft').at(-1).result;
 const result=await structuredChat('Olet suomen kielen toimittaja. Korjaa tekstin kielioppi ja sanavalinnat luontevaksi yleiskieleksi. Säilytä täsmälleen sisältö, luvut, nimet, epävarmuus ja lähdeviitteet. Älä lisää tai poista tietoja. Korjaa vain cells-kenttien suomenkielinen teksti. Kaikki muu rakenne pysyy samana. Palauta JSON.',[{role:'user',content:JSON.stringify(draft)}],answerDocumentSchema,AbortSignal.timeout(45000),true);console.log(JSON.stringify({turn:row.turn,result}));
}
