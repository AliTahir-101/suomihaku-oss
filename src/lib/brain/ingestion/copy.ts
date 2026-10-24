import type { BrainLanguage } from "../answer";
export const ingestionCopy: Record<
  BrainLanguage,
  {
    title: string;
    intro: string;
    source: string;
    state: string;
    known: string;
    indexed: string;
    pending: string;
    blocked: string;
    pause: string;
    resume: string;
    refresh: string;
    run: string;
    budget: string;
    missing: string;
    failures: string;
    back: string;
    on: string;
    off: string;
    note: string;
    unboundedNote: string;
  }
> = {
  en: {
    unboundedNote: "No fixed page-count limit. The monthly browser allowance and storage checks still apply. Only approved, successfully extracted pages are saved; failed refreshes retain the last good copy. Saved pages may still need refreshing.",
    title: "Source ingestion",
    intro:
      "Local review. Discover approved source pages, index successful copies and refresh them without duplicates.",
    source: "Source",
    state: "Status",
    known: "Known pages",
    indexed: "Indexed at least once",
    pending: "Waiting or retrying",
    blocked: "Needs review",
    pause: "Pause",
    resume: "Resume",
    refresh: "Check sitemaps again",
    run: "Queue one local batch",
    budget: "Browser allowance this billing cycle",
    missing:
      "Browser allowance has not been verified for this cycle. Rendering is paused.",
    failures: "Recent issues",
    back: "Brain settings",
    on: "Enabled",
    off: "Paused",
    note: "This local pilot stores up to {limit} pages; additional pages wait without being fetched. Coverage is for discovered pages, not every page on a website. A failed refresh keeps the last good copy; older evidence is not automatically current. A local job runner must be running to process queued batches.",
  },
  fi: {
    unboundedNote: "Ei kiinteää sivumäärärajaa. Selaimen kuukausittainen käyttöraja ja tallennustilan tarkistukset ovat edelleen voimassa. Vain hyväksytyt ja onnistuneesti poimitut sivut tallennetaan. Epäonnistunut päivitys säilyttää viimeisen onnistuneen kopion. Tallennetut sivut voivat silti tarvita päivitystä.",
    title: "Lähteiden tuonti",
    intro:
      "Paikallinen esikatselu. Etsi hyväksyttyjen lähteiden sivut, indeksoi onnistuneet kopiot ja päivitä ne ilman kaksoiskappaleita.",
    source: "Lähde",
    state: "Tila",
    known: "Löydetyt sivut",
    indexed: "Indeksoitu vähintään kerran",
    pending: "Odottaa tai yritetään uudelleen",
    blocked: "Tarkistettava",
    pause: "Keskeytä",
    resume: "Jatka",
    refresh: "Tarkista sivukartat uudelleen",
    run: "Lisää yksi paikallinen erä jonoon",
    budget: "Selaimen käyttöaika tällä laskutuskaudella",
    missing:
      "Tämän kauden käyttöaikaa ei ole vahvistettu. Selainhaku on keskeytetty.",
    failures: "Viimeisimmät ongelmat",
    back: "Brain-asetukset",
    on: "Käytössä",
    off: "Keskeytetty",
    note: "Tämä paikallinen kokeilu tallentaa enintään {limit} sivua. Lisäsivut odottavat ilman latausta. Kattavuus koskee löydettyjä sivuja, ei sivuston kaikkia sivuja. Epäonnistunut päivitys säilyttää viimeisen onnistuneen kopion. Vanha tieto ei ole automaattisesti ajantasaista. Paikallisen työntekijäprosessin on oltava käynnissä jonon käsittelemiseksi.",
  },
  sv: {
    unboundedNote: "Ingen fast gräns för antalet sidor. Den månatliga webbläsarkvoten och kontrollerna av lagringsutrymmet gäller fortfarande. Endast godkända sidor med lyckad textextraktion sparas. Misslyckade uppdateringar behåller den senaste fungerande kopian. Sparade sidor kan fortfarande behöva uppdateras.",
    title: "Import av källor",
    intro:
      "Lokal granskning. Hitta sidor från godkända källor, indexera lyckade hämtningar och uppdatera utan dubbletter.",
    source: "Källa",
    state: "Status",
    known: "Hittade sidor",
    indexed: "Indexerade minst en gång",
    pending: "Väntar eller försöker igen",
    blocked: "Behöver granskas",
    pause: "Pausa",
    resume: "Återuppta",
    refresh: "Kontrollera webbplatskartorna igen",
    run: "Köa en lokal omgång",
    budget: "Webbläsartid under denna faktureringsperiod",
    missing:
      "Periodens webbläsartid har inte verifierats. Rendering är pausad.",
    failures: "Senaste problem",
    back: "Brain-inställningar",
    on: "Aktiverad",
    off: "Pausad",
    note: "Det lokala testet lagrar högst {limit} sidor. Ytterligare sidor väntar utan att hämtas. Täckningen gäller hittade sidor, inte alla sidor på en webbplats. En misslyckad uppdatering behåller den senaste fungerande kopian; äldre uppgifter är inte automatiskt aktuella. En lokal jobbprocess måste köras för att bearbeta kön.",
  },
  ru: {
    unboundedNote: "Фиксированного ограничения числа страниц нет. Месячный лимит браузера и проверки свободного места сохраняются. Сохраняются только разрешённые страницы с успешно извлечённым текстом. При ошибке обновления остаётся последняя успешная копия. Сохранённые страницы могут требовать обновления.",
    title: "Загрузка источников",
    intro:
      "Локальная проверка. Поиск страниц одобренных источников, индексация успешно загруженных копий и обновление без дубликатов.",
    source: "Источник",
    state: "Статус",
    known: "Найдено страниц",
    indexed: "Индексировались хотя бы раз",
    pending: "Ожидают загрузки или повтора",
    blocked: "Нужна проверка",
    pause: "Приостановить",
    resume: "Возобновить",
    refresh: "Проверить карты сайтов снова",
    run: "Поставить одну локальную задачу в очередь",
    budget: "Время браузера за расчётный период",
    missing: "Лимит текущего периода не подтверждён. Рендеринг приостановлен.",
    failures: "Последние проблемы",
    back: "Настройки Brain",
    on: "Включено",
    off: "Приостановлено",
    note: "Локальный пилот хранит до {limit} страниц. Дополнительные страницы ожидают без загрузки. Покрытие относится к найденным страницам, а не ко всем страницам сайта. При ошибке обновления сохраняется последняя успешная копия; старые сведения не считаются автоматически актуальными. Для обработки очереди должен работать локальный обработчик задач.",
  },
};
