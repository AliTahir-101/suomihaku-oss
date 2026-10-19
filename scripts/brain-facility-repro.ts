import {readFileSync} from "node:fs";import {parseEnv} from "node:util";
Object.assign(process.env,parseEnv(readFileSync(".env.local","utf8")));
if(process.env.APP_ENV!=="local"||process.env.BRAIN_CHAT_PROVIDER!=="ollama")throw Error("LOCAL_ONLY");
if(process.env.FACILITY_REPRO_MODEL==="9b")process.env.BRAIN_OLLAMA_MODEL="qwen3.5:9b-q4_K_M";
const {maybeOfficialWeb}=await import("../src/lib/brain/web-pilot");
const start=Date.now();
try{const result=await maybeOfficialWeb([{role:"user",content:process.env.FACILITY_REPRO_QUESTION ?? "how many hospitals in jyvaskyla"}],"en",AbortSignal.timeout(60000),true);console.log(JSON.stringify({ms:Date.now()-start,result}));}catch(e){console.log(JSON.stringify({ms:Date.now()-start,error:e instanceof Error?e.message:"unknown",name:e instanceof Error?e.name:"unknown"}));}
