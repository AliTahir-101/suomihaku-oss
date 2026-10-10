import { randomBytes, createHash } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { loadLocalDatabase } from "./local-env";
import { normalizeEmail, isAdminEmail } from "../src/lib/auth-policy";
import { reserveEmailSend } from "../src/lib/auth-rate";
import { magicLinkTemplate } from "../src/lib/email-template";
import { deliverEmail } from "../src/lib/enginemailer";
const target = loadLocalDatabase();
const args = process.argv.slice(2);
if (
  args.length !== 2 ||
  !args.includes("--send") ||
  !args.some((a) => a.startsWith("--to="))
)
  throw new Error("Explicit --send --to=admin-email required");
const email = normalizeEmail(args.find((a) => a.startsWith("--to="))!.slice(5));
if (!isAdminEmail(email, new Date()))
  throw new Error("Smoke recipient must be locally allowlisted");
const secret = process.env.AUTH_SECRET,
  key = process.env.ENGINEMAILER_API_KEY;
if (!secret || secret.length < 32 || !key)
  throw new Error("Email credentials missing");
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: target.connectionString, max: 2 }),
});
try {
  await reserveEmailSend(db, email, "authorized-email-smoke");
  const token = randomBytes(32).toString("hex"),
    hash = createHash("sha256")
      .update(token + secret)
      .digest("hex");
  const expires = new Date(Date.now() + 900000);
  await db.verificationToken.create({
    data: { identifier: email, token: hash, expires },
  });
  const link =
    "http://localhost:18788/en/signin/confirm#" +
    new URLSearchParams({ email, token });
  const template = magicLinkTemplate(link);
  await deliverEmail({
    key,
    sender: "noreply@suomihaku.fi",
    to: email,
    subject: template.subject,
    html: template.html,
  });
  console.log(
    "Provider accepted one sign-in email. Confirm inbox delivery and the local sign-in link; acceptance alone does not verify delivery.",
  );
} catch {
  console.error(
    "Email smoke failed. No automatic retry was made; inspect provider status before trying again.",
  );
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
