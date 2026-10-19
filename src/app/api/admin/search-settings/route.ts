import { currentIdentity } from "@/lib/auth";
import { boundedBody, requireSameOrigin } from "@/lib/auth-policy";
import { chatEnabled } from "@/lib/brain/chat-contract";
import {
  saveSearchSettings,
  searchAdminState,
} from "@/lib/brain/chat-settings";
const headers = { "Cache-Control": "no-store" };
export async function GET() {
  if (!chatEnabled(process.env)) return new Response(null, { status: 404 });
  if (!(await currentIdentity())?.admin)
    return new Response(null, { status: 403 });
  return Response.json(await searchAdminState(), { headers });
}
export async function POST(request: Request) {
  if (!chatEnabled(process.env)) return new Response(null, { status: 404 });
  try {
    requireSameOrigin(request);
    if (!(await currentIdentity())?.admin)
      return new Response(null, { status: 403 });
    await saveSearchSettings(JSON.parse(await boundedBody(request, 1024)));
    return Response.json(await searchAdminState(), { headers });
  } catch {
    return Response.json({ error: "invalid" }, { status: 400, headers });
  }
}
