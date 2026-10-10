import { notFound } from "next/navigation";
import { withDatabase } from "@/lib/db";
export const dynamic = "force-dynamic";
export default async function LocalMail() {
  if (
    process.env.APP_ENV !== "local" ||
    (process.env.MAIL_MODE ?? "capture") !== "capture"
  )
    notFound();
  const messages = await withDatabase((db) =>
    db.capturedEmail.findMany({
      where: { expires: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  );
  return (
    <section className="container secondary-page">
      <h1>Local email inbox.</h1>
      <p>
        Development only. No email was sent externally. Links expire in 15
        minutes.
      </p>
      <ul>
        {messages.map((message) => (
          <li key={message.id}>
            <p>{message.recipient}</p>
            <a className="text-link" href={message.link}>
              Open sign-in email
            </a>
          </li>
        ))}
      </ul>
      {!messages.length && (
        <p>No active messages. Request a sign-in link first.</p>
      )}
    </section>
  );
}
