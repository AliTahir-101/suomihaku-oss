import {open,unlink,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {build} from "./brain-qwen-bulk";
const [archive,run]=process.argv.slice(2);if(!archive||!run)throw Error("BULK_ARGUMENTS");
const path="artifacts/qwen-full-controller.lock";const lock=await open(path,"wx");
await lock.writeFile(JSON.stringify({pid:process.pid,archive:resolve(archive),run,at:new Date().toISOString()}));
try {for(let pass=0;pass<100;pass++){const result=await build(resolve(archive),run,250);if(result.state==="embedded-not-activated")break;if(pass===99)throw Error("BULK_CONTROLLER_BOUND");}}
catch(e){await writeFile("artifacts/qwen-full-error.json",JSON.stringify({at:new Date().toISOString(),run,error:e instanceof Error?e.message:"FAILED"}));process.exitCode=1;}
finally{await lock.close();await unlink(path);}
