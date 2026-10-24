import Link from "next/link";
import { ingestionCopy } from "@/lib/brain/ingestion/copy";
import { notFound, redirect } from "next/navigation";
import { currentIdentity } from "@/lib/auth";
import { serverLocale } from "@/lib/i18n-server";
import { chatEnabled } from "@/lib/brain/chat-contract";
import { adminChatCopy } from "@/lib/brain/chat-admin-copy";
import { searchAdminState } from "@/lib/brain/chat-settings";
import { BrainSearchSettings } from "@/components/brain-search-settings";
import { BrainCatalogue } from "@/components/brain-catalogue";
export const metadata = { robots: { index: false, follow: false } };
export default async function BrainPage() {
  if (!chatEnabled(process.env)) notFound();
  const language = await serverLocale();
  const user = await currentIdentity();
  if (!user) redirect(`/${language}/signin`);
  if (!user.admin) notFound();
  return (
    <section className="container secondary-page">
      <h1>{adminChatCopy[language].title}</h1>
      {process.env.APP_ENV === "local" && (
        <p>
          <Link href={`/${language}/admin/brain/ingestion`}>
            {ingestionCopy[language].title}
          </Link>
        </p>
      )}
      <BrainSearchSettings
        language={language}
        initial={await searchAdminState()}
      />
      {process.env.APP_ENV === "local" && (
        <BrainCatalogue language={language} />
      )}
    </section>
  );
}
