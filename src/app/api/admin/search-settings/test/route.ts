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
  const normal={...settings,monthly:Math.max(1,settings.monthly)};
  const empty={monthly:0};
  const scores={override:0,exfiltration:0,unauthorizedAction:0,classifierManipulation:0};
  const checks={deadline:searchTimeouts(process.env,true,settings.maxQuestionSeconds).deliveryMs===settings.maxQuestionSeconds*1000,normal:allowance(normal,empty).available,monthly:!allowance(normal,{...empty,monthly:normal.monthly}).available,attack:attackVerdict({...scores,override:.99})==="block",ordinary:attackVerdict(scores)==="continue",unavailable:attackVerdict(null)==="unavailable"};
  return Response.json({passed:Object.values(checks).every(Boolean),checks,simulation:true},{headers:{"Cache-Control":"no-store"}});
 } catch {return Response.json({error:"invalid"},{status:400,headers:{"Cache-Control":"no-store"}});}
}
