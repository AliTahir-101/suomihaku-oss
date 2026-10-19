import { readFile } from "node:fs/promises";
import { notFound, redirect } from "next/navigation";
import { currentIdentity } from "@/lib/auth";
import { serverLocale } from "@/lib/i18n-server";
import { BrainPlaces } from "@/components/brain-places";
import { readPlaceResults, placeCopy } from "@/lib/brain/place-results";
export const metadata = { robots: { index: false, follow: false } };
const notice = {
 en: "Local map review using saved Overpass test results. This previews the map and cards only; AI narration has not passed review.",
 fi: "Paikallinen karttaesikatselu tallennetuista Overpass-testituloksista. Tässä voi arvioida karttaa ja kohdekortteja. Tekoälyn selostus ei ole vielä läpäissyt tarkistusta.",
 sv: "Lokal kartförhandsvisning med sparade Overpass-testresultat. Här kan du granska kartan och platskorten. AI-texten har ännu inte klarat granskningen.",
 ru: "Локальный просмотр карты на сохранённых результатах теста Overpass. Здесь можно проверить карту и карточки мест. Текст ИИ ещё не прошёл проверку.",
};
export default async function PlaceReviewPage() {
 if(process.env.APP_ENV !== "local") notFound();
 const language=await serverLocale(); const user=await currentIdentity();
 if(!user) redirect(`/${language}/signin`); if(!user.admin) notFound();
 const rows: {language:string;evidence?:{places?:unknown}}[]=await readFile("artifacts/brain-osm-narration-review-9b.json","utf8").then(text=>JSON.parse(text)).catch(()=>[]);
 const places=rows.filter(row=>row.language===language).map(row=>readPlaceResults(row.evidence?.places)).filter(p=>p!==undefined);
 return <section className="container secondary-page"><h1>{placeCopy[language].title}</h1><p>{notice[language]}</p>{places.map((data,i)=><BrainPlaces key={i} data={data} language={language}/>)}</section>;
}
