import "server-only";
import { questionDeliveryMs } from "./search-timeouts";
import type { Prisma } from "@prisma/client";
import { chatModels, modelProvider } from "./model-provider";
import { withDatabase } from "../db";
import { allowance, defaultSettings, searchSettings, resetTimes, SearchLimit, searchCapsEnabled } from "./chat-limits";
const settingKey = "brain-search-settings";
const keys = { monthly: "brain-search-questions-monthly-v2" };
type Db = Pick<Prisma.TransactionClient, "appMetadata" | "rateBucket">;
async function settingsFrom(db: Db) {
 const row = await db.appMetadata.findUnique({where:{key:settingKey}});
 return row ? searchSettings(JSON.parse(row.value)) : {...defaultSettings};
}
async function usageFrom(db: Db, now: Date) {
 const row = await db.rateBucket.findUnique({where:{key:keys.monthly}});
 return {monthly: row && row.expires>now ? row.count : 0};
}
export async function readSearchSettings() { return withDatabase(settingsFrom); }
export async function searchAdminState() {
 return withDatabase(async db=>{
  const settings=await settingsFrom(db), now=new Date(), usage=await usageFrom(db,now), resets=resetTimes(now), capped=searchCapsEnabled(process.env);
  return {settings,usage,capped,resets:{monthly:resets.monthly.toISOString()},
   availability:allowance(settings,usage,now,capped), provider:modelProvider(process.env),model:chatModels[modelProvider(process.env)],
   security:"block", publicEnabled:process.env.BRAIN_PUBLIC_CHAT_ENABLED==="true"};
 });
}
export async function searchAvailability(admin:boolean) {
 return withDatabase(async db=>{
  const settings=await settingsFrom(db);
  if (!admin && (!settings.live || process.env.BRAIN_PUBLIC_CHAT_ENABLED!=="true")) return {available:false,kind:"draft" as const};
  const now=new Date();
  return {...allowance(settings,await usageFrom(db,now),now,searchCapsEnabled(process.env)), requestTimeoutMs:questionDeliveryMs(settings.maxQuestionSeconds)};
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
/** Once per accepted HTTP question, never per model call. Admins share the
 * monthly cap. Blocked, failed and cancelled attempts remain counted. Local
 * development has no cap and records no usage. */
export async function reserveQuestion(admin:boolean) {
 return withDatabase(db=>db.$transaction(async tx=>{
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(747281)`;
  const settings=await settingsFrom(tx),now=new Date(),resets=resetTimes(now);
  if(!admin && (!settings.live || process.env.BRAIN_PUBLIC_CHAT_ENABLED!=="true")) throw new SearchLimit("draft");
  if(!searchCapsEnabled(process.env)) return settings;
  const state=allowance(settings,await usageFrom(tx,now),now);
  if(!state.available) throw new SearchLimit(state.kind!,state.reset);
  await increment(tx,keys.monthly,1,resets.monthly,now);
  return settings;
 }));
}
/** Before each model dispatch: only the public/draft gate. No per-call caps. */
export async function admitModelCall(admin:boolean) {
 if(admin) return;
 const settings=await withDatabase(settingsFrom);
 if(!settings.live || process.env.BRAIN_PUBLIC_CHAT_ENABLED!=="true") throw new SearchLimit("draft");
}
