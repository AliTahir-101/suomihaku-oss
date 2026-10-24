/** One bounded transfer continuation. Credentials live only in this process's memory. */
import {readFile,writeFile,open,unlink} from "node:fs/promises";
import {resolve,join} from "node:path";
import {hiddenInput,checkTarget,transferCorpus} from "./brain-corpus-promote";
const directory=resolve(process.argv[2]??"");if(!process.argv[2])throw Error("PROMOTE_DIRECTORY_REQUIRED");
let connection="";const lockPath=join(directory,"transfer-coordinator.lock");let lock:Awaited<ReturnType<typeof open>>|undefined;
try {
 connection=await hiddenInput();checkTarget(connection);
 lock=await open(lockPath,"wx");await lock.writeFile(JSON.stringify({pid:process.pid,at:new Date().toISOString()}));
 const started=Date.now();let ready=false;
 for(let checks=0;checks<480;checks++){
  try{
   const progress=JSON.parse(await readFile(join(directory,"parallel-progress.json"),"utf8"));
   if(progress.state==="paused-after-error")throw Error("PROMOTE_EMBEDDING_NEEDS_REVIEW");
   const report=JSON.parse(await readFile(join(directory,"production-transfer.json"),"utf8"));
   if(report.state==="requires-owner-review-protected-state-changed")throw Error("PROMOTE_EXISTING_STATE_REVIEW");
   if(progress.state==="embedded-not-activated" && report.state==="imported-waiting-for-full-qwen-index"){
    await readFile(join(directory,"index-manifest.json"));ready=true;break;
   }
  }catch(e){if((e as NodeJS.ErrnoException).code!=="ENOENT")throw e;}
  if(Date.now()-started>8*60*60_000)throw Error("PROMOTE_WAIT_BOUND");
  await new Promise(r=>setTimeout(r,60000));
 }
 if(!ready)throw Error("PROMOTE_WAIT_BOUND");
 const result=await transferCorpus(connection,directory);await writeFile(join(directory,"transfer-coordinator-result.json"),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}catch(e){const error=e instanceof Error&&/^PROMOTE_[A-Z_]+$/.test(e.message)?e.message:"PROMOTE_COORDINATOR_FAILED_DETAILS_WITHHELD";await writeFile(join(directory,"transfer-coordinator-error.json"),JSON.stringify({error,at:new Date().toISOString()}));console.error(error);process.exitCode=1;}
finally {connection="";if(lock){await lock.close();await unlink(lockPath);}}
