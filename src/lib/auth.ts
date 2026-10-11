import "server-only";
import { locales, type Locale } from "./i18n";
import NextAuth, { type NextAuthConfig } from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import type { PrismaClient } from "@prisma/client";
import { cookies } from "next/headers";
import { withDatabase } from "./db";
import {
  normalizeEmail,
  isAdminEmail,
  canRequestAdminSignIn,
} from "./auth-policy";
import { sendMagicLink } from "./email";

export function authFor(
  db: PrismaClient,
  origin: string,
  locale: Locale = "en",
) {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32)
    throw new Error("Authentication not configured");
  if (
    process.env.APP_ENV !== "local" &&
    process.env.MAIL_MODE !== "enginemailer"
  )
    throw new Error("Live mail required");
  const secure = origin.startsWith("https:");
  const config: NextAuthConfig = {
    secret,
    trustHost: true,
    basePath: "/api/auth",
    adapter: PrismaAdapter(db),
    session: { strategy: "database", maxAge: 7 * 86400 },
    useSecureCookies: secure,
    pages: {
      signIn: `/${locale}/signin`,
      verifyRequest: `/${locale}/signin/check-email`,
      error: `/${locale}/signin`,
    },
    providers: [
      {
        id: "email",
        name: "Email",
        type: "email",
        maxAge: 900,
        from: process.env.EMAIL_SENDER_EMAIL ?? "noreply@localhost",
        normalizeIdentifier: normalizeEmail,
        async sendVerificationRequest({ identifier, token, expires }) {
          const link =
            origin +
            `/${locale}/signin/confirm#` +
            new URLSearchParams({ email: identifier, token });
          await sendMagicLink(db, identifier, link, expires);
        },
      },
    ],
    callbacks: {
      signIn({ user }) {
        return !!user.email && canRequestAdminSignIn(user.email);
      },
      redirect({ url }) {
        const target = new URL(url, origin);
        return target.origin === origin &&
          locales
            .flatMap((l) => [`/${l}`, `/${l}/dashboard`])
            .includes(target.pathname) &&
          !target.search
          ? target.href
          : origin + `/${locale}/dashboard`;
      },
      session({ session, user }) {
        session.user.id = user.id;
        return session;
      },
    },
    logger: {
      error() {
        console.error(JSON.stringify({ event: "auth_failed" }));
      },
      warn(code) {
        console.warn(JSON.stringify({ event: "auth_warning", code }));
      },
      debug() {},
    },
  };
  return NextAuth(config);
}
export async function currentIdentity() {
  const store = await cookies();
  const token =
    process.env.APP_ENV === "local"
      ? store.get("authjs.session-token")?.value
      : store.get("__Secure-authjs.session-token")?.value;
  if (!token) return null;
  return withDatabase(async (db) => {
    const session = await db.session.findUnique({
      where: { sessionToken: token },
      include: { user: true },
    });
    if (
      !session ||
      session.expires <= new Date() ||
      !session.user.emailVerified ||
      !isAdminEmail(session.user.email, session.user.emailVerified)
    )
      return null;
    return {
      id: session.user.id,
      email: session.user.email,
      admin: isAdminEmail(session.user.email, session.user.emailVerified),
    };
  });
}
