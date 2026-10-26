/** Immutable vector references reuse only matching IDs, text hashes and embedding spaces. */
import {readFile, stat} from "node:fs/promises";
import {join,resolve} from "node:path";
import {gunzipSync} from "node:zlib";
import {canonical,hash} from "./corpus-portable";
import {embeddingVectors} from "../src/lib/brain/embedding-contract";
import type {Item,VectorBatch} from "./brain-qwen-bulk";
type Origin={file:string; index:number};
type ReferenceItem=Omit<VectorBatch["items"][number],"vector">&({vector:number[]}|{origin:Origin});
export type ReferenceBatch=Omit<VectorBatch,"schema"|"items">&{
 schema:2;items:ReferenceItem[];reuse:{directory:string;indexHash:string;bindingHash:string};
};
export class VectorReuse {
 private cache=new Map<string,VectorBatch>();
 private origins=new Map<string,Origin&{sourceId:string;textHash:string}>();
 private constructor(readonly directory:string,readonly indexHash:string,readonly bindingHash:string,
 readonly space:string,private files:Map<string,string>){}
 static async open(directory:string,expectedSpace:string,inventory=false){
  directory=resolve(directory);
  const binding=JSON.parse(await readFile(join(directory,"binding.json"),"utf8"));
  const {bindingHash,...signed}=binding;
  const bytes=await readFile(join(directory,"index-manifest.json"));
  if(bytes.length>8*1024**2)throw Error("REUSE_MANIFEST_BOUND");
  const index=JSON.parse(bytes.toString());
  if(hash(canonical(signed))!==bindingHash||index.bindingHash!==bindingHash||index.space!==expectedSpace||
    binding.space!==expectedSpace||index.kind!=="qwen-portable-vectors"||!Array.isArray(index.files)||
    index.files.length>25000||index.chunks>400000)throw Error("REUSE_BINDING");
  const files=new Map<string,string>();
  for(const part of index.files){
   if(!/^vectors-\d{6}\.json\.gz$/.test(part.name)||!/^\w{64}$/.test(part.sha256)||
      files.has(part.name)||!Number.isInteger(part.count)||part.count<1||part.count>16)throw Error("REUSE_MANIFEST");
   files.set(part.name,part.sha256);
  }
  const result=new VectorReuse(directory,hash(bytes),bindingHash,expectedSpace,files);
  if(inventory){
   let count=0;
   for(const [file] of files){
    const batch=await result.read(file);
    batch.items.forEach((item,index)=>{
     const key=item.kind+"|"+item.id;
     if(result.origins.has(key))throw Error("REUSE_DUPLICATE");
     result.origins.set(key,{file,index,sourceId:item.sourceId,textHash:item.textHash});count++;
    });
   }
   if(count!==index.chunks)throw Error("REUSE_COUNT");
  }
  return result;
 }
 ref(item:Item):Origin|undefined{
  const old=this.origins.get(item.kind+"|"+item.id);
  return old&&old.sourceId===item.sourceId&&old.textHash===item.textHash?{file:old.file,index:old.index}:undefined;
 }
 async read(file:string){
  const cached=this.cache.get(file);if(cached)return cached;
  const digest=this.files.get(file);if(!digest)throw Error("REUSE_FILE_NOT_IN_MANIFEST");
  const path=join(this.directory,file);
  if((await stat(path)).size>4*1024**2)throw Error("REUSE_PART_BOUND");
  const bytes=await readFile(path);if(hash(bytes)!==digest)throw Error("REUSE_PART_HASH");
  const batch=JSON.parse(gunzipSync(bytes,{maxOutputLength:4*1024**2}).toString()) as VectorBatch;
  if(batch.schema!==1||batch.binding!==this.bindingHash||batch.space!==this.space||
    !batch.items.length||batch.items.length>16)throw Error("REUSE_BATCH");
  embeddingVectors("cloudflare",{success:true,result:{data:batch.items.map(v=>v.vector)}},batch.items.length,1024);
  this.cache.set(file,batch);if(this.cache.size>8)this.cache.delete(this.cache.keys().next().value!);
  return batch;
 }
 async expand(raw:ReferenceBatch):Promise<VectorBatch>{
  if(raw.schema!==2||raw.space!==this.space||resolve(raw.reuse.directory)!==this.directory||
    raw.reuse.indexHash!==this.indexHash||raw.reuse.bindingHash!==this.bindingHash||raw.items.length>16)throw Error("REUSE_REFERENCE_BINDING");
  const items:VectorBatch["items"]=[];
  for(const item of raw.items){
   if("origin" in item){
    const {origin,...identity}=item;
    if("vector" in item||!Number.isInteger(origin.index)||origin.index<0||origin.index>15)throw Error("REUSE_REFERENCE_INDEX");
    const old=(await this.read(origin.file)).items[origin.index];
    if(!old||old.id!==item.id||old.kind!==item.kind||old.sourceId!==item.sourceId||old.textHash!==item.textHash)throw Error("REUSE_REFERENCE_IDENTITY");
    items.push({...identity,vector:old.vector});
   }else items.push(item);
  }
  return {schema:1,binding:raw.binding,inputHash:raw.inputHash,space:raw.space,reservation:raw.reservation,items};
 }
}
