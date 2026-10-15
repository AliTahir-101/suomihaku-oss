import { currentIdentity } from "@/lib/auth";
import { withDatabase } from "@/lib/db";
import { boundedBody, requireSameOrigin } from "@/lib/auth-policy";
import { reviewAddress } from "@/lib/provider-addresses";
export async function POST(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  try {
    requireSameOrigin(request);
    const user = await currentIdentity();
    if (!user?.admin)
      return Response.json(
        { error: "Not authorized" },
        { status: 403, headers },
      );
    const body = JSON.parse(await boundedBody(request, 4096));
    if (
      !body ||
      typeof body.key !== "string" ||
      typeof body.revision !== "string" ||
      !["approve", "dismiss", "rollback"].includes(body.action)
    )
      throw Error("INPUT");
    await withDatabase((db) =>
      reviewAddress(db, user.id, body.key, body.revision, body.action),
    );
    return Response.json({ saved: true }, { headers });
  } catch {
    return Response.json(
      {
        error:
          "Address review failed. Reload and check the provider configuration.",
      },
      { status: 400, headers },
    );
  }
}
