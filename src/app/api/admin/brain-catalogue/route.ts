import { currentIdentity } from "@/lib/auth";
import { boundedBody, requireSameOrigin } from "@/lib/auth-policy";
import { catalogueState } from "@/lib/brain/catalogue-store";
const headers = { "Cache-Control": "no-store" };
export async function GET() {
  if (process.env.APP_ENV !== "local")
    return new Response(null, { status: 404 });
  if (!(await currentIdentity())?.admin)
    return new Response(null, { status: 403 });
  return Response.json(await catalogueState(), { headers });
}
export async function POST(request: Request) {
  if (process.env.APP_ENV !== "local")
    return new Response(null, { status: 404 });
  try {
    requireSameOrigin(request);
    if (!(await currentIdentity())?.admin)
      return new Response(null, { status: 403 });
    const body = JSON.parse(
      await boundedBody(request, 100, AbortSignal.timeout(5000)),
    );
    if (
      Object.keys(body).join() !== "mode" ||
      !["refresh", "rebuild"].includes(body.mode)
    )
      throw Error("INVALID");
    return Response.json(await catalogueState(body.mode), { headers });
  } catch {
    return Response.json(
      { error: "catalogue_unavailable" },
      { status: 400, headers },
    );
  }
}
