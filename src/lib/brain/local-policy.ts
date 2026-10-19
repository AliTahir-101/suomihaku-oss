import { localDatabaseTarget } from "../config";
export function brainPreviewEnabled(env: Record<string, string | undefined>) {
  return env.APP_ENV === "local" && env.BRAIN_PREVIEW_ENABLED === "true";
}
export function brainLocalConnection(env: Record<string, string | undefined>) {
  if (!brainPreviewEnabled(env)) throw Error("BRAIN_DISABLED");
  const target = localDatabaseTarget(env.BRAIN_DATABASE_URL);
  if (target.url.username !== "suomihaku_brain_local")
    throw Error("BRAIN_ROLE_REQUIRED");
  return target.url.href;
}
