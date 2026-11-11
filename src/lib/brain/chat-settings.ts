import "server-only";
import { questionDeliveryMs } from "./search-timeouts";
import type { Prisma } from "@prisma/client";
import { chatModels, modelProvider } from "./model-provider";
import { modelCallBudget, type ModelCallPurpose } from "./model-call-budget";
import { withDatabase } from "../db";
import { localChatBudgetEnabled, localNeuronReservation, localBudgetReset, LOCAL_NEURON_LIMIT, LEGACY_CALL_NEURONS } from "./local-chat-budget";
import { allowance, defaultSettings, searchSettings, resetTimes, SearchLimit, searchCost, type PaidSearchKind } from "./chat-limits";
const settingKey = "brain-search-settings";
const keys = { daily: "brain-search-questions-daily-v2", monthly: "brain-search-questions-monthly-v2", money: "brain-search-usd-daily-v1" };
type Db = Pick<Prisma.TransactionClient, "appMetadata" | "rateBucket">;
async function settingsFrom(db: Db) {
 const row = await db.appMetadata.findUnique({where:{key:settingKey}});
 return row ? searchSettings(JSON.parse(row.value)) : {...defaultSettings};
}
async function usageFrom(db: Db, now: Date) {
 const rows = await db.rateBucket.findMany({where:{key:{in:Object.values(keys)}}});
 const count = (key:string) => rows.find(r=>r.key===key && r.expires>now)?.count ?? 0;
 return {daily:count(keys.daily),monthly:count(keys.monthly),reservedMicroUsd:count(keys.money)};
}
async function moneyStopped(db:Db,settings:ReturnType<typeof searchSettings>,now:Date) {
 const stop=await db.rateBucket.findUnique({where:{key:"brain-search-money-stop-v1"}});
 return !!stop && stop.expires>now && stop.count>=Math.min(settings.dailyBudgetCents,settings.dailyStopCents)*10000;
}
export async function readSearchSettings() { return withDatabase(settingsFrom); }
export async function searchAdminState() {
 return withDatabase(async db=>{
  const settings=await settingsFrom(db), now=new Date(), usage=await usageFrom(db,now), resets=resetTimes(now);
  const legacy=await db.rateBucket.findUnique({where:{key:"brain-search-local-neurons"}});
  const localBudget=localChatBudgetEnabled(process.env,true)?{limit:LOCAL_NEURON_LIMIT,used:legacy && legacy.expires>now?legacy.count:0,reset:localBudgetReset(now).toISOString()}:null;
  return {settings,usage,localBudget,resets:{daily:resets.daily.toISOString(),monthly:resets.monthly.toISOString()},
   availability:await moneyStopped(db,settings,now)?{available:false,kind:"daily" as const,reset:resets.daily.toISOString()}:allowance(settings,usage,now), provider:modelProvider(process.env),model:chatModels[modelProvider(process.env)],
   security:"block", publicEnabled:process.env.BRAIN_PUBLIC_CHAT_ENABLED==="true"};
 });
}
export async function searchAvailability(admin:boolean) {
 return withDatabase(async db=>{
  const settings=await settingsFrom(db);
  if (!admin && (!settings.live || process.env.BRAIN_PUBLIC_CHAT_ENABLED!=="true")) return {available:false,kind:"draft" as const};
  const now=new Date();
  if(await moneyStopped(db,settings,now))return {available:false,kind:"daily" as const,reset:resetTimes(now).daily.toISOString()};
  return {...allowance(settings,await usageFrom(db,now)), requestTimeoutMs:questionDeliveryMs(settings.maxQuestionSeconds)};
 });
}
export async function saveSearchSettings(value: unknown) {
 const settings=searchSettings(value);
 if(settings.live && process.env.BRAIN_PUBLIC_CHAT_ENABLED!=="true") throw Error("PUBLIC_CHAT_DISABLED");
 await withDatabase(db=>db.$transaction(async tx=>{
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(747281)`;
  // The runtime can modify this checked, single-record view, not arbitrary metadata.
  const value=JSON.stringify(settings);
  const changed=await tx.$executeRaw`UPDATE brain.chat_settings SET value=${value}, "updatedAt"=CURRENT_TIMESTAMP WHERE key=${settingKey}`;
  if(!changed) await tx.$executeRaw`INSERT INTO brain.chat_settings (key,value) VALUES (${settingKey},${value})`;
 }));
 return settings;
}
async function increment(tx:Db,key:string,amount:number,expires:Date,now:Date) {
 const old=await tx.rateBucket.findUnique({where:{key}}),active=!!old && old.expires>now, count=(active?old.count:0)+amount;
 await tx.rateBucket.upsert({where:{key},create:{key,count,expires},update:{count,expires:active?old.expires:expires}});
}
/** Once per accepted HTTP question, never per model call. Admins share the limit.
 * Blocked, failed and cancelled attempts remain counted: they consume resources. */
export async function reserveQuestion(admin:boolean) {
 return withDatabase(db=>db.$transaction(async tx=>{
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(747281)`;
  const settings=await settingsFrom(tx),now=new Date(),resets=resetTimes(now);
  if(!admin && (!settings.live || process.env.BRAIN_PUBLIC_CHAT_ENABLED!=="true")) throw new SearchLimit("draft");
  if(await moneyStopped(tx,settings,now))throw new SearchLimit("daily",resets.daily.toISOString());
  const state=allowance(settings,await usageFrom(tx,now),now);
  if(!state.available) throw new SearchLimit(state.kind!,state.reset);
  const burst=await tx.rateBucket.findUnique({where:{key:"brain-search-request-burst-v2"}});
  if(burst && burst.expires>now && burst.count>=4) throw new SearchLimit("busy",burst.expires.toISOString());
  await increment(tx,"brain-search-request-burst-v2",1,new Date(now.getTime()+10000),now);
  await increment(tx,keys.daily,1,resets.daily,now);
  await increment(tx,keys.monthly,1,resets.monthly,now);
  return settings;
 }));
}
/** Before each paid dispatch. Serializes across workers; the last admitted
 * question may finish under its money allowance even when the count is full. */
export async function reserveSearchSpend(admin:boolean,kind:PaidSearchKind,bytes:number,provider="cloudflare",purpose:ModelCallPurpose="structured") {
 const cost=searchCost(kind,bytes,provider,purpose);
 const result=await withDatabase(db=>db.$transaction(async tx=>{
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(747281)`;
  const settings=await settingsFrom(tx),now=new Date(),expires=resetTimes(now).daily;
  if(!admin && (!settings.live || process.env.BRAIN_PUBLIC_CHAT_ENABLED!=="true")) throw new SearchLimit("draft");
  const usage=await usageFrom(tx,now),ceiling=Math.min(settings.dailyBudgetCents,settings.dailyStopCents)*10000;
  if(await moneyStopped(tx,settings,now) || usage.reservedMicroUsd+cost>ceiling) {
   // Persist a daily pause even when remaining cents cannot cover the next call.
   // Return the denial so this marker commits; no provider dispatch or money charge.
   const key="brain-search-money-stop-v1";
   await tx.rateBucket.upsert({where:{key},create:{key,count:ceiling,expires},update:{count:ceiling,expires}});
   return {denied:expires.toISOString()};
  }
  // Preserve the older, stricter local Cloudflare neuron cap as an additional guard.
  if(provider==="cloudflare" && kind==="chat" && localChatBudgetEnabled(process.env,admin)) {
   const key="brain-search-local-neurons",old=await tx.rateBucket.findUnique({where:{key}});
   const legacy=!old?await tx.rateBucket.findUnique({where:{key:"brain-search-daily"}}):null;
   const used=old && old.expires>now?old.count:!old && legacy && legacy.expires>now?legacy.count*LEGACY_CALL_NEURONS:0;
   const count=used+localNeuronReservation(bytes),reset=localBudgetReset(now);
   if(count>LOCAL_NEURON_LIMIT) throw new SearchLimit("daily",reset.toISOString());
   await tx.rateBucket.upsert({where:{key},create:{key,count,expires:reset},update:{count,expires:reset}});
  }
  await increment(tx,keys.money,cost,expires,now);
  return {cost};
 }));
 if(result.denied)throw new SearchLimit("daily",result.denied);
 return result.cost;
}
export async function reserveChatCall(admin:boolean,inputBytes:number|undefined=undefined,provider:"cloudflare"|"openai"="cloudflare",purpose:ModelCallPurpose="structured") {
 return reserveSearchSpend(admin,"chat",inputBytes??modelCallBudget(provider,purpose).maxRequestBytes,provider,purpose);
}
