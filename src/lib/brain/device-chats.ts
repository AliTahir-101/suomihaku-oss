import { readPlaceResults } from "./place-results";
import { readChatMemory } from "./chat-memory";
import type { ChatResult } from "./chat-result";
import { safeSource } from "./chat-sources";
export type ChatTurn = {
  question: string;
  result: ChatResult;
  askedAt?: string;
  answeredAt?: string;
  elapsedMs?: number;
};
export type DeviceChat = {
  id: string;
  title?: string;
  updatedAt: number;
  turns: ChatTurn[];
};
export const chatExpiry = 30 * 24 * 60 * 60 * 1000;
export function readDeviceChats(raw: string, now = Date.now()): DeviceChat[] {
  if (raw.length > 1500000) throw Error("SIZE");
  const value: unknown = JSON.parse(raw);
  if (!Array.isArray(value) || value.length > 5) throw Error("CHATS");
  const chats: DeviceChat[] = [];
  for (const item of value) {
    const c = item as DeviceChat;
    if (
      !c ||
      typeof c.id !== "string" ||
      c.id.length > 80 ||
      !Number.isFinite(c.updatedAt) ||
      c.updatedAt > now ||
      !Array.isArray(c.turns) ||
      c.turns.length > 10
    )
      throw Error("CHAT");
    if (now - c.updatedAt >= chatExpiry) continue;
    const turns = c.turns.map((t): ChatTurn => {
      if (
        !t ||
        typeof t.question !== "string" ||
        t.question.length > 1500 ||
        typeof t.result?.markdown !== "string" ||
        t.result.markdown.length > 24000 ||
        !Array.isArray(t.result.sources) ||
        t.result.sources.length > 6
      )
        throw Error("TURN");
      return {
        question: t.question,
        result: {
          ...(t.result.memory
            ? { memory: readChatMemory(t.result.memory) }
            : {}),
          ...(readPlaceResults(t.result.places) ? {places: readPlaceResults(t.result.places)} : {}),
          markdown: t.result.markdown,
          sources: t.result.sources
            .filter((s) => s && typeof s.url === "string" && safeSource(s.url))
            .map((s) => ({
              url: s.url,
              period: String(s.period ?? "").slice(0, 100),
              version: String(s.version ?? "").slice(0, 100),
              ...(typeof s.sourceUpdatedAt === "string"
                ? { sourceUpdatedAt: s.sourceUpdatedAt.slice(0, 50) }
                : {}),
              ...(typeof s.publishedAt === "string"
                ? { publishedAt: s.publishedAt.slice(0, 50) }
                : {}),
              ...(typeof s.retrievedAt === "string"
                ? { retrievedAt: s.retrievedAt.slice(0, 50) }
                : {}),
            })),
        },
        ...(typeof t.askedAt === "string" &&
        Number.isFinite(Date.parse(t.askedAt))
          ? { askedAt: t.askedAt }
          : {}),
        ...(typeof t.answeredAt === "string" &&
        Number.isFinite(Date.parse(t.answeredAt))
          ? { answeredAt: t.answeredAt }
          : {}),
        ...(typeof t.elapsedMs === "number" &&
        Number.isFinite(t.elapsedMs) &&
        t.elapsedMs >= 0
          ? { elapsedMs: t.elapsedMs }
          : {}),
      };
    });
    if (chats.some((v) => v.id === c.id)) throw Error("DUPLICATE");
    chats.push({
      id: c.id,
      ...(typeof c.title === "string" && c.title.trim()
        ? { title: c.title.trim().slice(0, 100) }
        : {}),
      updatedAt: c.updatedAt,
      turns,
    });
  }
  return chats;
}
export const historyCopy = {
  en: {
    actions: "Chat actions",
    copyChat: "Copy chat",
    rename: "Rename",
    title: "Chat title",
    saveTitle: "Save title",
    cancel: "Cancel",
    temporary: "Temporary chat",
    showSidebar: "Show chats",
    hideSidebar: "Hide chats",
    close: "Close chat",
    open: "Open chat",
    save: "Save chats on this device",
    deviceNote:
      "Optional. Use only on your own device. You can delete saved chats in chat settings.",
    note: "Optional. Avoid shared devices. Up to 5 chats, 20 messages each. New chats automatically replace the least recently used chat. Saved chats expire after 30 days without use and are removed when you return. Questions and context are sent to the configured AI model.",
    new: "New chat",
    search: "Search chats",
    history: "Chats",
    remove: "Delete chat",
    clear: "Delete all chats",
    download: "Download chat",
    off: "Temporary chats — refreshing clears them.",
    recent:
      "Only the latest 20 messages are kept; the AI receives recent exchanges and a compact discussion summary.",
    settings: "Chat settings",
    home: "Back to homepage",
    empty: "No matching chats",
  },
  fi: {
    actions: "Keskustelun toiminnot",
    copyChat: "Kopioi keskustelu",
    rename: "Nimeä uudelleen",
    title: "Keskustelun nimi",
    saveTitle: "Tallenna nimi",
    cancel: "Peruuta",
    temporary: "Tilapäinen keskustelu",
    showSidebar: "Näytä keskustelut",
    hideSidebar: "Piilota keskustelut",
    close: "Sulje keskustelu",
    open: "Avaa keskustelu",
    save: "Tallenna keskustelut tälle laitteelle",
    deviceNote:
      "Valinnainen. Käytä vain omalla laitteellasi. Voit poistaa tallennetut keskustelut keskusteluasetuksista.",
    note: "Valinnainen. Vältä yhteiskäyttölaitteita. Enintään 5 keskustelua, 20 viestiä kussakin. Uusi keskustelu korvaa automaattisesti pisimpään käyttämättä olleen keskustelun. Tallennetut keskustelut vanhenevat 30 päivän käyttämättömyyden jälkeen ja poistetaan palatessasi. Kysymykset ja konteksti lähetetään käytössä olevalle tekoälymallille.",
    new: "Uusi keskustelu",
    search: "Hae keskusteluja",
    history: "Keskustelut",
    remove: "Poista keskustelu",
    clear: "Poista kaikki keskustelut",
    download: "Lataa keskustelu",
    off: "Tilapäiset keskustelut — sivun päivitys tyhjentää ne.",
    recent:
      "Vain viimeiset 20 viestiä säilytetään; tekoäly saa viimeisimmät viestiparit ja tiiviin keskusteluyhteenvedon.",
    settings: "Keskusteluasetukset",
    home: "Takaisin etusivulle",
    empty: "Ei vastaavia keskusteluja",
  },
  sv: {
    actions: "Chattåtgärder",
    copyChat: "Kopiera chatten",
    rename: "Byt namn",
    title: "Chattitel",
    saveTitle: "Spara titel",
    cancel: "Avbryt",
    temporary: "Tillfällig chatt",
    showSidebar: "Visa chattar",
    hideSidebar: "Dölj chattar",
    close: "Stäng chatten",
    open: "Öppna chatten",
    save: "Spara chattar på den här enheten",
    deviceNote:
      "Valfritt. Använd endast på din egen enhet. Du kan radera sparade chattar i chattinställningarna.",
    note: "Valfritt. Undvik delade enheter. Högst 5 chattar med 20 meddelanden vardera. Nya chattar ersätter automatiskt den som inte har använts på längst tid. Sparade chattar löper ut efter 30 dagar utan användning och tas bort när du återvänder. Frågor och sammanhang skickas till den konfigurerade AI-modellen.",
    new: "Ny chatt",
    search: "Sök chattar",
    history: "Chattar",
    remove: "Ta bort chatten",
    clear: "Ta bort alla chattar",
    download: "Ladda ner chatten",
    off: "Tillfälliga chattar — omladdning raderar dem.",
    recent:
      "Bara de senaste 20 meddelandena sparas; AI får senaste utbyten och en kort sammanfattning.",
    settings: "Chattinställningar",
    home: "Till startsidan",
    empty: "Inga matchande chattar",
  },
  ru: {
    actions: "Действия с чатом",
    copyChat: "Копировать чат",
    rename: "Переименовать",
    title: "Название чата",
    saveTitle: "Сохранить название",
    cancel: "Отмена",
    temporary: "Временный чат",
    showSidebar: "Показать чаты",
    hideSidebar: "Скрыть чаты",
    close: "Закрыть чат",
    open: "Открыть чат",
    save: "Сохранять чаты на этом устройстве",
    deviceNote:
      "По желанию. Используйте только на своём устройстве. Сохранённые чаты можно удалить в настройках чата.",
    note: "Необязательно. Избегайте общих устройств. До 5 чатов по 20 сообщений. Новый чат автоматически заменяет тот, которым дольше всего не пользовались. Сохранённые чаты истекают после 30 дней без использования и удаляются при возвращении. Вопросы и контекст передаются настроенной модели ИИ.",
    new: "Новый чат",
    search: "Поиск чатов",
    history: "Чаты",
    remove: "Удалить чат",
    clear: "Удалить все чаты",
    download: "Скачать чат",
    off: "Временные чаты — обновление страницы удаляет их.",
    recent:
      "Сохраняются последние 20 сообщений; ИИ получает недавние сообщения и краткое содержание беседы.",
    settings: "Настройки чата",
    home: "На главную",
    empty: "Чаты не найдены",
  },
} as const;

// One evolving context record per thread, carried forward even after an instant greeting.
export function compactChatTurns(turns: ChatTurn[]): ChatTurn[] {
  const memory = [...turns].reverse().find((t) => t.result.memory)
    ?.result.memory;
  const bounded = turns.slice(-10);
  return bounded.map((t, i) => {
    const result = { markdown: t.result.markdown, sources: t.result.sources, places: readPlaceResults(t.result.places) };
    return {
      ...t,
      result:
        i === bounded.length - 1 && memory
          ? { ...result, memory: readChatMemory(memory) }
          : result,
    };
  });
}
