import { currentIdentity } from "@/lib/auth";
import { withDatabase } from "@/lib/db";
import { boundedBody, requireSameOrigin } from "@/lib/auth-policy";
import { queueJob, configureJob, populationJob } from "@/lib/jobs";
export async function POST(request: Request) {
  try {
    requireSameOrigin(request);
    const user = await currentIdentity();
    if (!user?.admin)
      return Response.json({ error: "Not authorized" }, { status: 403 });
    const body: unknown = JSON.parse(await boundedBody(request));
    if (!body || typeof body !== "object" || !("action" in body))
      throw new Error("Invalid action");
    const jobKey =
      "jobKey" in body && typeof body.jobKey === "string"
        ? body.jobKey
        : populationJob;
    const sourceMode = "sourceMode" in body ? body.sourceMode : "fixture";
    if (sourceMode !== "fixture" && sourceMode !== "live")
      throw new Error("Invalid mode");
    if (body.action === "run") {
      const id = await withDatabase((db) =>
        queueJob(db, user.id, false, jobKey, sourceMode),
      );
      return Response.json(
        { id },
        { status: 202, headers: { "Cache-Control": "no-store" } },
      );
    }
    if (
      body.action === "schedule" &&
      "enabled" in body &&
      "intervalHours" in body &&
      "revision" in body &&
      typeof body.enabled === "boolean" &&
      typeof body.intervalHours === "number" &&
      typeof body.revision === "number"
    ) {
      const input: Parameters<typeof configureJob>[2] = {
        enabled: body.enabled,
        intervalHours: body.intervalHours,
        revision: body.revision,
        sourceMode,
      };
      await withDatabase((db) => configureJob(db, user.id, input, jobKey));
      return Response.json(
        { saved: true },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    throw new Error("Invalid action");
  } catch {
    return Response.json(
      { error: "Could not update this job. Reload and try again." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }
}
