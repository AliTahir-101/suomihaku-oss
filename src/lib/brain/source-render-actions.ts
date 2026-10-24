export function sourceRenderTranslation(url: string, html: string): string | null {
  if (new URL(url).origin !== "https://www.suomi.fi") return null;
  const language = html.match(/<html[^>]+lang=["'](fi|sv|en|ru)["']/i)?.[1]?.toLowerCase();
  if (!language) throw Error("WEB_RENDER_LANGUAGE");
  return `https://www.suomi.fi/api/translations/${language}`;
}

