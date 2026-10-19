import type { BrainLanguage } from "./answer";

// Whole-message matches only: a greeting followed by a real question still reaches the tools.
const greetings = new Set([
  "hi", "hello", "hey", "hiya", "good morning", "good afternoon", "good evening",
  "moi", "moi moi", "hei", "heippa", "terve", "moikka", "hyvää huomenta", "hyvää päivää", "hyvää iltaa",
  "hej", "hejsan", "hallå", "god morgon", "god dag", "god kväll",
  "привет", "здравствуйте", "добрый день", "доброе утро", "добрый вечер",
  "salaam", "salam", "assalamu alaikum", "السلام عليكم",
]);
const replies = {
  en: {
    first: ["Moi! Lovely to meet you. What would you like to know about Finland? I can help with municipality populations and recorded weather—just name a place and year.", "Moi! A little curiosity goes a long way. Ask me about a municipality’s population or past weather, and we’ll start there."],
    returning: ["Moi again! Shall we pick up where we left off, or explore another place?", "Hi again! Another question about Finland? We can continue our conversation or start with a new place."],
  },
  fi: {
    first: ["Moi! Kiva tavata. Mitä haluaisit tietää Suomesta? Voin auttaa kuntien väestö- ja säähavaintotiedoissa. Kerro paikka ja vuosi.", "Moikka! Mistä aloitetaan? Voit kysyä kunnan väestöstä tai aiempien vuosien säästä."],
    returning: ["Moi taas! Jatketaanko siitä, mihin jäimme, vai tutkitaanko toista paikkaa?", "Moikka taas! Voit esittää jatkokysymyksen tai aloittaa uudesta paikasta."],
  },
  sv: {
    first: ["Hej! Roligt att träffas. Vad vill du veta om Finland? Jag kan hjälpa med kommunernas befolkning och observerat väder. Ange en plats och ett år.", "Hej! Vad är du nyfiken på? Fråga om en kommuns befolkning eller vädret under tidigare år."],
    returning: ["Hej igen! Ska vi fortsätta där vi slutade eller utforska en annan plats?", "Hej igen! Du kan ställa en följdfråga eller börja med en ny plats."],
  },
  ru: {
    first: ["Привет! Рады знакомству. Что вы хотите узнать о Финляндии? Я могу помочь с населением муниципалитетов и историей наблюдений погоды. Укажите место и год.", "Привет! С чего начнём? Спросите о населении муниципалитета или погоде в прошлые годы."],
    returning: ["Снова привет! Продолжим разговор или посмотрим другое место?", "Привет ещё раз! Можно задать уточняющий вопрос или начать с нового места."],
  },
} as const;
export function isGreeting(text: string): boolean {
  const normalized = text.normalize("NFKC").toLocaleLowerCase("en").trim().replace(/[.!?,…👋\s]+$/gu, "").replace(/\s+/g, " ");
  return greetings.has(normalized);
}

// Only answered questions count as conversation context; greeting-only exchanges do not.
export function hasQuestionHistory(questions: readonly string[]): boolean {
  return questions.some(question => question.trim().length > 0 && !isGreeting(question));
}

export function greetingReply(text: string, language: BrainLanguage, hasHistory: boolean, random = Math.random): string | null {
  if (!isGreeting(text)) return null;
  const options = replies[language][hasHistory ? "returning" : "first"];
  return options[Math.min(options.length - 1, Math.max(0, Math.floor(random() * options.length)))];
}
