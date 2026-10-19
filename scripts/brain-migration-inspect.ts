import {readFileSync} from "node:fs"; import {parseEnv} from "node:util";
Object.assign(process.env,parseEnv(readFileSync(".env.local","utf8")));
const {withBrainDatabase}=await import("../src/lib/brain/local");
console.log(await withBrainDatabase(async db => (await db.query("SELECT dataset_key,area_code,period,count(*)::int AS rows FROM brain.statistics WHERE dataset_key LIKE 'origins-arrivals-%' AND area_code='SSS' AND age_code='SSS' GROUP BY dataset_key,area_code,period ORDER BY period DESC LIMIT 8")).rows));
