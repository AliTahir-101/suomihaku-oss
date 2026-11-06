import {
  checkedCriteriaPlan,
  type CriteriaPlan,
  type Criterion,
} from "./criteria-plan";
import { compileCriterion, type BlockReason } from "./criteria-compiler";
import { capability } from "./semantic-catalogue";
import { validateEvidence } from "./orchestrator";
import type { ChatResult } from "./chat-result";
import type { BrainLanguage } from "./answer";
import type { WebEvidence } from "./web-search";
export type CriterionStatus =
  | BlockReason
  | "evidence"
  | "no-evidence"
  | "failed"
  | "budget"
  | "needs-refresh";
export type CriterionOutcome = {
  need: string;
  concept: string;
  status: CriterionStatus;
  periods: string[];
  caveat: string;
  failure?: "timeout" | "validation" | "read";
};
/** Server-owned array positions, never model-assigned URLs or source IDs. */
export type CriterionEvidenceBinding = {
  needIndex: number;
  need: string;
  status: CriterionStatus;
  data: number[];
  web: number[];
  guidanceContract?: "prepared-guidance-v1";
};
const guidanceAliases=new WeakMap<object,string>();
function guidanceContract(row:WebEvidence){const ds=Object.getOwnPropertyDescriptors(row),tag=ds.guidanceContract,mint=ds.guidance;return tag&&mint&&Object.hasOwn(tag,"value")&&Object.hasOwn(mint,"value")&&tag.value==="prepared-guidance-v1"&&mint.value?"prepared-guidance-v1":undefined;}
/** Only the executor's exact cache-key reuse can extend a checked task's owner. */
export function criterionOwnsGuidance(binding:CriterionEvidenceBinding,taskId:string){return taskId===`c${binding.needIndex}`||guidanceAliases.get(binding)===taskId;}
export async function executeCriteria(
  plan: CriteriaPlan,
  language: BrainLanguage,
  signal: AbortSignal,
  deps: {
    read: (
      call: NonNullable<ReturnType<typeof compileCriterion>["call"]>,
      c: Criterion,
    ) => Promise<ChatResult>;
    corpus: (c: Criterion, signal: AbortSignal) => Promise<WebEvidence[]>;
    // Prepared original-scope callers declare the contract before reading;
    // losing both row fields must not silently downgrade to legacy evidence.
    corpusContract?: (c: Criterion) => "prepared-guidance-v1" | undefined;
  },
) {
  const checked = checkedCriteriaPlan(plan);
  const data: ChatResult[] = [],
    web: WebEvidence[] = [],
    outcomes: CriterionOutcome[] = [];
  const cache = new Map<string, ChatResult | WebEvidence[]>();
  const ownership = new Map<string, { data: number[]; web: number[]; guidanceTask?:string }>();
  const bindings: CriterionEvidenceBinding[] = [];
  let sourceCount = 0;
  for (const c of checked.criteria) {
    signal.throwIfAborted();
    const card = capability(c.concept);
    const outcome: CriterionOutcome = {
      need: c.need,
      concept: c.concept,
      status: "no-evidence",
      periods: [],
      caveat:
        card?.caveat ?? "No reviewed capability matches this requirement.",
    };
    outcomes.push(outcome);
    const binding: CriterionEvidenceBinding = {
      needIndex: c.needIndex, need: c.need, status: outcome.status, data: [], web: [],
    };
    bindings.push(binding);
    if (card?.scope !== "text") {
      const compiled = compileCriterion(c);
      if (compiled.reason) {
        outcome.status = compiled.reason;
        continue;
      }
      const key = JSON.stringify(compiled.call);
      try {
        const prior = cache.get(key) as ChatResult | undefined;
        if (!prior && sourceCount >= 4) {
          outcome.status = "budget";
          continue;
        }
        const answer = prior ?? (await deps.read(compiled.call, c));
        if (answer.sources.length) validateEvidence(answer);
        if (!prior && sourceCount + answer.sources.length > 4) {
          outcome.status = "budget";
          continue;
        }
        cache.set(key, answer);
        if (!answer.sources.length) {
          outcome.status = "no-evidence";
          continue;
        }
        if (!prior) {
          ownership.set(key, { data: [data.length], web: [] });
          data.push(answer);
          sourceCount += answer.sources.length;
        }
        outcome.status = "evidence";
        binding.data = [...ownership.get(key)!.data];
        outcome.periods = answer.sources.map((s) => s.period);
      } catch (error) {
        signal.throwIfAborted();
        if(error instanceof Error && error.message === "TURN_CALL_LIMIT") {
          outcome.status="budget";
          continue;
        }
        outcome.status = "failed";
        outcome.failure =
          error instanceof Error && /timeout/i.test(error.message)
            ? "timeout"
            : error instanceof Error &&
                /INVALID|PLAN|EVIDENCE/.test(error.message)
              ? "validation"
              : "read";
      }
    } else {
      if (c.operation !== "explain") {
        outcome.status = "unsupported-operation";
        continue;
      }
      const key = JSON.stringify({
        query: c.query,
        fi: c.finnishQuery,
        need: c.need,
      });
      try {
        const expectedGuidance=deps.corpusContract?.(c);
        if(expectedGuidance)binding.guidanceContract=expectedGuidance;
        const prior = cache.get(key) as WebEvidence[] | undefined;
        if (!prior && sourceCount >= 4) {
          outcome.status = "budget";
          continue;
        }
        const found = prior ?? (await deps.corpus(c, signal));
        if(expectedGuidance&&found.some(row=>guidanceContract(row)!==expectedGuidance))throw Error("ANSWER_HANDOFF_INVALID");
        if (!prior && sourceCount + found.length > 4) {
          outcome.status = "budget";
          continue;
        }
        cache.set(key, found);
        if (!found.length) continue;
        if (!prior) {
          ownership.set(key, { data: [], web: found.map((_, index) => web.length + index),...(found.some(w=>guidanceContract(w))?{guidanceTask:`c${c.needIndex}`}:{}) });
          web.push(...found);
          sourceCount += found.length;
        }
        outcome.status = "evidence";
        binding.web = [...ownership.get(key)!.web];
        if(ownership.get(key)!.guidanceTask){binding.guidanceContract="prepared-guidance-v1";guidanceAliases.set(binding,ownership.get(key)!.guidanceTask!);}
        outcome.periods = found.map((s) => s.retrievedAt.slice(0, 10));
      } catch (error) {
        signal.throwIfAborted();
        if(error instanceof Error && error.message === "TURN_CALL_LIMIT") {
          outcome.status="budget";
          continue;
        }
        if (
          error instanceof Error &&
          error.message === "CORPUS_REFRESH_REQUIRED"
        ) {
          outcome.status = "needs-refresh";
          continue;
        }
        outcome.status = "failed";
        outcome.failure =
          error instanceof Error && /timeout/i.test(error.message)
            ? "timeout"
            : error instanceof Error &&
                /INVALID|PLAN|EVIDENCE/.test(error.message)
              ? "validation"
              : "read";
      }
    }
  }
  bindings.forEach((binding, index) => { binding.status = outcomes[index].status; });
  return { data, web, outcomes, bindings };
}
const labels = {
  en: {
    title: "What this comparison covers",
    refresh:
      "Saved sources need refreshing before they can support current guidance",
    columns: ["Requested information", "Evidence status", "Data period"],
    evidence: "Evidence found; coverage limits apply",
    missing: "No matching evidence found in the saved data",
    guidanceUnverified: "This part could not be verified from the selected saved passages",
    guidanceValidation: "The selected source passages could not be validated for this part",
    failed: "Read failed; availability is unknown",
    budget: "Not checked within this request's evidence budget",
    unmapped: "No reviewed capability matches this requirement",
    modelled: "Not modelled in this prototype",
    place: "A named municipality is needed for this comparison",
    detail: "A required comparison detail is missing",
    operation: "Requested calculation or scope is not supported yet",
  },
  fi: {
    title: "Vertailun kattavuus",
    refresh:
      "Tallennetut lähteet on päivitettävä ennen ajantasaisten ohjeiden antamista",
    columns: ["Toiveesi", "Tietojen saatavuus", "Ajanjakso"],
    evidence: "Tietoja löytyi; kattavuudessa on rajoituksia",
    missing:
      "Tallennetuista tiedoista ei löytynyt vastaavaa aineistoa",
    guidanceUnverified: "Tätä kohtaa ei voitu varmistaa valituista tallennetuista katkelmista",
    guidanceValidation: "Valittuja lähdekatkelmia ei voitu vahvistaa tämän kohdan tueksi",
    failed: "Tietojen haku epäonnistui; saatavuutta ei voitu varmistaa",
    budget: "Ei tarkistettu tämän pyynnön lähderajan vuoksi",
    unmapped: "Vaatimukselle ei ole tarkistettua tietotoimintoa",
    modelled: "Ei mallinnettu tässä kokeiluversiossa",
    place: "Vertailuun tarvitaan nimetyt kunnat",
    detail: "Vertailusta puuttuu tarvittava tarkennus",
    operation: "Pyydettyä laskentaa tai rajausta ei vielä tueta",
  },
  sv: {
    title: "Jämförelsens omfattning",
    refresh:
      "Sparade källor behöver uppdateras innan aktuella anvisningar kan ges",
    columns: ["Ditt önskemål", "Tillgängligt underlag", "Period"],
    evidence: "Underlag hittades; täckningen är begränsad",
    missing: "Inget motsvarande underlag hittades i sparade data",
    guidanceUnverified: "Den här delen kunde inte verifieras utifrån de valda sparade utdragen",
    guidanceValidation: "De valda källutdragen kunde inte valideras som stöd för den här delen",
    failed: "Hämtningen misslyckades; tillgängligheten är okänd",
    budget: "Kontrollerades inte inom frågans källbudget",
    unmapped: "Ingen granskad funktion motsvarar önskemålet",
    modelled: "Inte modellerat i denna prototyp",
    place: "Namngivna kommuner behövs för jämförelsen",
    detail: "En nödvändig uppgift för jämförelsen saknas",
    operation: "Den begärda beräkningen eller avgränsningen stöds ännu inte",
  },
  ru: {
    title: "Что охватывает сравнение",
    refresh:
      "Сохранённые источники нужно обновить, прежде чем давать актуальные инструкции",
    columns: ["Ваш критерий", "Доступность данных", "Период"],
    evidence: "Данные найдены; охват ограничен",
    missing: "В сохранённых данных не найдено подходящих сведений",
    guidanceUnverified: "Эту часть не удалось подтвердить по выбранным сохранённым фрагментам",
    guidanceValidation: "Выбранные фрагменты источников не удалось проверить для этой части",
    failed: "Ошибка чтения; доступность данных не установлена",
    budget: "Не проверено в пределах лимита источников этого запроса",
    unmapped: "Нет проверенного инструмента для этого критерия",
    modelled: "Не предусмотрено в этой версии прототипа",
    place: "Для сравнения нужны названия муниципалитетов",
    detail: "Не хватает необходимого уточнения",
    operation: "Запрошенный расчёт или охват пока не поддерживается",
  },
};
export function renderCriteriaCoverage(
  outcomes: CriterionOutcome[],
  language: BrainLanguage,
) {
  const c = labels[language],
    esc = (s: string) =>
      s.replace(/[\\\u0060*_<>{}\[\]#|]/g, "\\$&").replace(/[\r\n]+/g, " ");
  const status: Record<CriterionStatus, string> = {
    evidence: c.evidence,
    "no-evidence": c.missing,
    "needs-refresh": c.refresh,
    failed: c.failed,
    budget: c.budget,
    unmapped: c.unmapped,
    "not-modelled": c.modelled,
    "needs-place": c.place,
    "needs-detail": c.detail,
    "unsupported-operation": c.operation,
  };
  const displayStatus = (o: CriterionOutcome) => o.concept === "guidance.saved" && o.status === "no-evidence" ? c.guidanceUnverified
    : o.concept === "guidance.saved" && o.status === "failed" && o.failure === "validation" ? c.guidanceValidation : status[o.status];
  // Guidance is prose, not a statistical comparison. Keep genuine gaps visible
  // without appending an implementation-oriented evidence table to every answer.
  if (outcomes.length && outcomes.every(o => o.concept === "guidance.saved")) {
    const task = (need: string) => esc(need).replace(/[+~.!()-]/g, "\\$&");
    return [...new Set(outcomes.filter(o => o.status !== "evidence").map(o => task(o.need) + ": " + displayStatus(o)))].join("\n\n");
  }
  return (
    "**" +
    c.title +
    "**\n\n| " +
    c.columns.join(" | ") +
    " |\n| --- | --- | --- |\n" +
    outcomes
      .map(
        (o) =>
          "| " +
          [
            capability(o.concept)?.labels[
              ["en", "fi", "sv", "ru"].indexOf(language)
            ] ?? o.need,
            displayStatus(o),
            o.periods.join(", ") || "—",
          ]
            .map(esc)
            .join(" | ") +
          " |",
      )
      .join("\n")
  );
}
