import {readFileSync} from 'node:fs';import {parseEnv} from 'node:util';Object.assign(process.env,parseEnv(readFileSync('.env.local','utf8')));
if(process.env.APP_ENV!=='local'||process.env.BRAIN_CHAT_PROVIDER!=='ollama')throw Error('LOCAL_ONLY');
const {structuredChat}=await import('../src/lib/brain/chat-provider');const {webPlanPrompt,webPlanSchema,planMessages,checkedWebPlan}=await import('../src/lib/brain/web-plan');
for(const content of ['Berätta utförligt om Åbo.','Расскажи подробно о Хельсинки.']){const m=[{role:'user' as const,content}];const raw=await structuredChat(webPlanPrompt,planMessages(m),webPlanSchema,AbortSignal.timeout(15000),true);console.log(JSON.stringify(raw));try{console.log(checkedWebPlan(raw,m));}catch(e){console.log(String(e));}}
