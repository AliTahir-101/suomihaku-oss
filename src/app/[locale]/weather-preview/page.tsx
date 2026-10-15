import { notFound } from "next/navigation";
import { WeatherPreview } from "@/components/weather-preview";
export const metadata = {
  title: "Weather preview | Suomihaku",
  robots: { index: false, follow: false },
};
export default function Page() {
  if (process.env.APP_ENV !== "local") notFound();
  return (
    <div className="container weather-preview">
      <WeatherPreview />
    </div>
  );
}
