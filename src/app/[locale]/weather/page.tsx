import { notFound } from "next/navigation";
import { WeatherPreview } from "@/components/weather-preview";
import { weatherEnabled } from "@/lib/weather/enabled";
import { pageMetadata } from "@/lib/site-metadata";
import { isLocale } from "@/lib/i18n";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  return pageMetadata(
    "/en/weather",
    isLocale((await params).locale)
      ? ((await params).locale as import("@/lib/i18n").Locale)
      : "en",
  );
}
export default function Page() {
  if (!weatherEnabled()) notFound();
  return (
    <div className="container weather-preview">
      <WeatherPreview preview={false} />
    </div>
  );
}
