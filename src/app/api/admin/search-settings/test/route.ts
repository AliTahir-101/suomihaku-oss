import { searchTimeouts } from "@/lib/brain/search-timeouts";
import { currentIdentity } from "@/lib/auth";
import { boundedBody, requireSameOrigin } from "@/lib/auth-policy";
import { chatEnabled } from "@/lib/brain/chat-contract";
import { allowance, searchSettings } from "@/lib/brain/chat-limits";
import { attackVerdict } from "@/lib/brain/security-gate";
export async function POST(request:Request) {
 if(!chatEnabled(process.env)) return new Response(null,{status:404});
 if(!(await currentIdentity())?.admin) return new Response(null,{status:403});
 try {
  requireSameOrigin(request);
  const settings=searchSettings(JSON.parse(await boundedBody(request,1024)));
  const normal={...settings,daily:Math.max(1,settings.daily),monthly:Math.max(1,settings.monthly),dailyBudgetCents:Math.max(1,settings.dailyBudgetCents),dailyStopCents:Math.max(1,settings.dailyStopCents)};
  const empty={daily:0,monthly:0,reservedMicroUsd:0};
  const scores={override:0,exfiltration:0,unauthorizedAction:0,classifierManipulation:0};
  const checks={deadline:searchTimeouts(process.env,true,settings.maxQuestionSeconds).deliveryMs===settings.maxQuestionSeconds*1000,normal:allowance(normal,empty).available,daily:!allowance(normal,{...empty,daily:normal.daily}).available,monthly:!allowance(normal,{...empty,monthly:normal.monthly}).available,money:!allowance(normal,{...empty,reservedMicroUsd:normal.dailyStopCents*10000}).available,attack:attackVerdict({...scores,override:.99})==="block",ordinary:attackVerdict(scores)==="continue",unavailable:attackVerdict(null)==="unavailable"};
  return Response.json({passed:Object.values(checks).every(Boolean),checks,simulation:true},{headers:{"Cache-Control":"no-store"}});
 } catch {return Response.json({error:"invalid"},{status:400,headers:{"Cache-Control":"no-store"}});}
}
