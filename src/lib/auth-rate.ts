import { createHmac } from "node:crypto";
import type { PrismaClient } from "@prisma/client";

export async function reserveEmailSend(
  db: PrismaClient,
  email: string,
  client: string,
) {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32)
    throw new Error("Authentication not configured");
  const digest = (value: string) =>
    createHmac("sha256", secret).update(value).digest("hex");
  const limits = [
    { key: "email:" + digest(email), limit: 5, seconds: 3600 },
    { key: "client:" + digest(client), limit: 20, seconds: 3600 },
    { key: "email-global", limit: 100, seconds: 86400 },
  ].sort((a, b) => a.key.localeCompare(b.key));
  return db.$transaction(async (tx) => {
    for (const bucket of limits) {
      const rows = await tx.$queryRaw<Array<{ count: number }>>`
        INSERT INTO "RateBucket" ("key", "count", "expires")
        VALUES (${bucket.key}, 1, NOW() + ${bucket.seconds} * INTERVAL '1 second')
        ON CONFLICT ("key") DO UPDATE SET
          "count" = CASE WHEN "RateBucket"."expires" <= NOW() THEN 1 ELSE "RateBucket"."count" + 1 END,
          "expires" = CASE WHEN "RateBucket"."expires" <= NOW() THEN NOW() + ${bucket.seconds} * INTERVAL '1 second' ELSE "RateBucket"."expires" END
        RETURNING "count"`;
      if (!rows[0] || rows[0].count > bucket.limit)
        throw new Error("Rate limited");
    }
    return true;
  });
}
