/** Export only one checked preparation namespace; never export general AppMetadata. */
import {Client} from "pg";
import {mkdir,readFile,writeFile} from "node:fs/promises";
import {resolve,join} from "node:path";
import {pathToFileURL} from "node:url";
import {hiddenInput,checkTarget} from "./brain-corpus-promote";
import {preparedRead,type PreparationRef} from "./brain-prepared-session";
import {preparedRecord,checkedPreparedRecord,preparedCatalogueContext} from "../src/lib/brain/prepared-catalogue";
import {semanticCatalogue} from "../src/lib/brain/semantic-catalogue";
import {canonical,hash,diskGuard} from "./corpus-portable";
async function immutable(path:string,text:string){try{await writeFile(path,text,{flag:"wx"});}catch(e){if((e as NodeJS.ErrnoException).code!=="EEXIST")throw e;if(await readFile(path,"utf8")!==text)throw Error("PREPARATION_EXPORT_CONFLICT");}}
export async function verifyPreparationExport(output:string){
 const manifest=JSON.parse(await readFile(join(output,"manifest.json"),"utf8"));
 if(manifest.version!==1||!Array.isArray(manifest.files)||manifest.files.length>40||new Set(manifest.files.map((f:{key:string})=>f.key)).size!==manifest.files.length)throw Error("PREPARATION_EXPORT_MANIFEST");
 for(const file of manifest.files){if(!/^\d{3}\.json$/.test(file.name))throw Error("PREPARATION_EXPORT_PATH");const text=await readFile(join(output,file.name),"utf8");if(hash(text)!==file.sha256)throw Error("PREPARATION_EXPORT_HASH");checkedPreparedRecord(text);}
 return {records:manifest.files.length,manifestHash:hash(canonical(manifest))};
}
export async function exportPreparation(connection:string,ref:PreparationRef,output:string){
 checkTarget(connection);await diskGuard("artifacts",64*1024**2);await mkdir(output,{recursive:true});
 const db=new Client({connectionString:connection,connectionTimeoutMillis:15000,query_timeout:12000});await db.connect();
 try{
  const checked=await preparedRead(db,ref,async c=>c),keys=[checked.prefix+":binding",checked.prefix+":ready",...Object.values(checked.ready.profileKeys) as string[]];
  if(keys.length>40||keys.some(k=>!k.startsWith(checked.prefix+":")))throw Error("PREPARATION_EXPORT_NAMESPACE");
  const files=[];
  for(const [index,key] of keys.entries()){
   await diskGuard("artifacts");const payload=await preparedRead(db,ref,()=>preparedRecord(db,key));
   const text=JSON.stringify({hash:hash(canonical(payload)),payload}),name=String(index).padStart(3,"0")+".json";
   await immutable(join(output,name),text);files.push({key,name,sha256:hash(text),bytes:Buffer.byteLength(text)});
  }
  const context=await preparedRead(db,ref,()=>preparedCatalogueContext(db,ref.generation,ref.id,semanticCatalogue.map(c=>c.id)));
  const manifest={version:1,reference:ref,archiveHash:checked.binding.archiveHash,space:checked.binding.space,preparedAt:checked.ready.preparedAt,files};await immutable(join(output,"manifest.json"),JSON.stringify(manifest,null,2));
  const verified=await verifyPreparationExport(output),result={...verified,contextBytes:Buffer.byteLength(JSON.stringify(context)),reference:ref,corpusIndexReady:checked.corpus.indexReady,publicChatEnabled:false,modelsCalled:0};await writeFile(join(output,"verified.json"),JSON.stringify(result,null,2));console.log(JSON.stringify(result));return result;
 }finally{await db.end();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){let connection="";try{connection=await hiddenInput();await exportPreparation(connection,{generation:process.argv[2],id:process.argv[3]},resolve(process.argv[4]));}catch(e){console.error(e instanceof Error&&/^[A-Z0-9_ -]+$/.test(e.message)?e.message:"PREPARATION_EXPORT_FAILED_DETAILS_WITHHELD");process.exitCode=1;}finally{connection="";}}
