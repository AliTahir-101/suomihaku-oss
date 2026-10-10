import "server-only";
import type { PrismaClient } from "@prisma/client";
import { localDatabaseTarget } from "./config";
import { magicLinkTemplate } from "./email-template";
import { deliverEmail } from "./enginemailer";
export async function sendMagicLink(
  db: PrismaClient,
  email: string,
  link: string,
  expires: Date,
) {
  const template = magicLinkTemplate(link);
  const mode = process.env.MAIL_MODE ?? "capture";
  if (mode === "capture") {
    if (process.env.APP_ENV !== "local")
      throw new Error("Local email capture unavailable");
    localDatabaseTarget(process.env.DATABASE_URL);
    await db.capturedEmail.deleteMany({
      where: { expires: { lt: new Date() } },
    });
    await db.capturedEmail.create({
      data: { recipient: email, subject: template.subject, link, expires },
    });
    return;
  }
  if (mode !== "enginemailer") throw new Error("Invalid mail mode");
  await deliverEmail({
    key: process.env.ENGINEMAILER_API_KEY ?? "",
    sender: process.env.EMAIL_SENDER_EMAIL ?? "noreply@suomihaku.fi",
    to: email,
    subject: template.subject,
    html: template.html,
  });
}
