import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {gzipSync} from "node:zlib";
import {VectorReuse,type ReferenceBatch} from "../../scripts/qwen-vector-reuse";
import {hash,canonical} from "../../scripts/corpus-portable";
import {validateBatch,type Item} from "../../scripts/brain-qwen-bulk";
void test("reuses only exact source/text/space identities, verifying compressed vector hashes",async()=>{
 const dir=await mkdtemp(join(tmpdir(),"qwen-reuse-"));
 try{
  const space="pinned-space",signed={space,fixture:true},bindingHash=hash(canonical(signed));
  const item:Item={kind:"webChunks",id:"chunk",sourceId:"https://example.test/page",text:"public text",textHash:hash("public text")};
  const {text,...identity}=item;
  const vector=Array.from({length:1024},(_,i)=>(i+1)/1024);
  const name="vectors-000000.json.gz",batch={schema:1,binding:bindingHash,space,reservation:"prior-reservation",inputHash:hash(canonical([item])),items:[{...identity,vector}]};
  const zipped=gzipSync(JSON.stringify(batch));
  await writeFile(join(dir,"binding.json"),JSON.stringify({...signed,bindingHash}));
  await writeFile(join(dir,name),zipped);
  await writeFile(join(dir,"index-manifest.json"),JSON.stringify({kind:"qwen-portable-vectors",bindingHash,space,chunks:1,files:[{name,sha256:hash(zipped),count:1}]}));
  const reuse=await VectorReuse.open(dir,space,true);
  assert.ok(reuse.ref(item));assert.equal(reuse.ref({...item,textHash:hash("changed")}),undefined);
  assert.equal(reuse.ref({...item,sourceId:"https://example.test/other"}),undefined);
  await assert.rejects(()=>VectorReuse.open(dir,"different-space"),/REUSE_BINDING/);
  const ref:ReferenceBatch={schema:2,binding:"new",space,reservation:"reviewed-reuse",inputHash:hash(canonical([item])),reuse:{directory:dir,indexHash:reuse.indexHash,bindingHash},items:[{...identity,origin:reuse.ref(item)!}]};
  const expanded=await reuse.expand(ref);validateBatch(expanded,[item],"new",space);
  assert.deepEqual(expanded.items[0].vector,vector);
  await assert.rejects(()=>reuse.expand({...ref,items:[{...identity,id:"another",origin:reuse.ref(item)!}]}),/IDENTITY/);
  await assert.rejects(()=>reuse.expand({...ref,reuse:{...ref.reuse,indexHash:"altered"}}),/BINDING/);
  const fresh=await VectorReuse.open(dir,space);
  await writeFile(join(dir,name),gzipSync("tampered"));
  await assert.rejects(()=>fresh.expand(ref),/HASH/);
  assert.equal(text,"public text");
 }finally{await rm(dir,{recursive:true,force:true});}
});
