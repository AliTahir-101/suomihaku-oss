import type { BrainLanguage } from "./answer";
import type { ChatResult } from "./chat-result";
import type { WebEvidence } from "./web-search";
import { publisher, sourcePolicy } from "./web-policy";
import { explicitServices } from "./web-service";
export const narrationCopy = {
  en: {
    title: "Your next steps",
    note: "Suomihaku’s explanation, based on",
    partial: "This covers only the verified part of your question.",
  },
  fi: {
    title: "Seuraavat vaiheet",
    note: "Suomihakun selitys, lähteenä",
    partial: "Tämä kattaa vain kysymyksesi varmennetun osan.",
  },
  sv: {
    title: "Nästa steg",
    note: "Suomihakus förklaring, baserad på",
    partial: "Detta täcker endast den verifierade delen av din fråga.",
  },
  ru: {
    title: "Следующие шаги",
    note: "Объяснение Suomihaku на основе",
    partial: "Здесь представлена только подтверждённая часть ответа.",
  },
} as const;
// Reviewed policies: Kela about-this-website; Suomi.fi guides CC BY 4.0;
// Vero product-owner permission supplied by the owner: attribution, no substantial change of guidance.
export function canNarrate(url: string) {
  return sourcePolicy(url).mode === "adapt";
}
export type NarratedClaim = {
  text: string;
  purpose?: "guidance" | "context";
  source: number;
  support: string;
  supports?: string[];
};
export type NarratedDraft = {
  coverage: "complete" | "partial";
  claims: NarratedClaim[];
  followUp?: NarratedClaim;
};
function evidenceNumber(value: string): string {
  let n = value.replace(/[ \u00a0]/g, "");
  if (n.includes(",") && n.includes(".")) {
    const decimal = n.lastIndexOf(",") > n.lastIndexOf(".") ? "," : ".";
    n = n.replace(decimal === "," ? /\./g : /,/g, "").replace(",", ".");
  } else if (n.includes(","))
    n = /^\d{1,3}(?:,\d{3})+$/.test(n)
      ? n.replace(/,/g, "")
      : n.replace(",", ".");
  return Number.isFinite(Number(n)) ? String(Number(n)) : value;
}
const normalizedSupport = (text: string) =>
  text
    .normalize("NFKC")
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^"([\s\S]*)"$/, "$1");
export function checkedNarration(
  raw: unknown,
  rows: WebEvidence[],
  service?: string,
): NarratedDraft {
  const p = raw as NarratedDraft;
  if (
    !p ||
    !["complete", "partial"].includes(p.coverage) ||
    !Array.isArray(p.claims) ||
    !p.claims.length ||
    p.claims.length > 4
  )
    throw Error("WEB_UNGROUNDED");
  if (
    p.followUp !== undefined &&
    (p.coverage !== "partial" ||
      typeof p.followUp !== "object" ||
      p.followUp === null)
  )
    throw Error("WEB_UNGROUNDED");
  for (const c of [...p.claims, ...(p.followUp ? [p.followUp] : [])]) {
    if (
      !c ||
      typeof c.text !== "string" ||
      !c.text.trim() ||
      c.text.length > 800 ||
      typeof c.support !== "string" ||
      c.support.length < 15 ||
      !Number.isInteger(c.source) ||
      c.source < 1 ||
      c.source > rows.length ||
      /https?:|[<>\[\]#]|ignore.{0,20}instructions/iu.test(c.text)
    )
      throw Error("WEB_UNGROUNDED");
    const row = rows[c.source - 1];
    if (
      !canNarrate(row.url) ||
      (sourcePolicy(row.url).kind !== "official" && c.purpose !== "context") ||
      !(c.supports ?? [c.support]).every(
        (part) =>
          typeof part === "string" &&
          part.length >= 15 &&
          (row.passages ?? [row.quote ?? ""]).some((p) =>
            normalizedSupport(p).includes(normalizedSupport(part)),
          ),
      ) ||
      (c.supports !== undefined &&
        (!Array.isArray(c.supports) ||
          c.supports.length < 1 ||
          c.supports.length > 3 ||
          c.support !== c.supports.join("\n\n")))
    )
      throw Error("WEB_UNGROUNDED");
    for (const number of c.text.match(/\d+(?:[., \u00a0]\d+)*/g) ?? [])
      if (
        !(c.support.match(/\d+(?:[., \u00a0]\d+)*/g) ?? []).some(
          (n) => evidenceNumber(n) === evidenceNumber(number),
        )
      )
        throw Error("WEB_UNSUPPORTED_NUMBER");
    if (
      service &&
      explicitServices(c.text).some(
        (s) =>
          s.name !== service &&
          !explicitServices(c.support).some(
            (supported) => supported.id === s.id,
          ),
      )
    )
      throw Error("WEB_UNGROUNDED");
  }
  return p;
}
export function renderNarration(
  draft: NarratedDraft,
  rows: WebEvidence[],
  language: BrainLanguage,
  base: ChatResult,
): ChatResult {
  const c = narrationCopy[language];
  const used = [
    ...new Set(
      [...draft.claims, ...(draft.followUp ? [draft.followUp] : [])].map(
        (x) => x.source,
      ),
    ),
  ];
  const cited = used.map((id) => rows[id - 1]);
  const names = [...new Set(cited.map((r) => publisher(r.url)))];
  const renderClaim = (x: NarratedClaim) => {
    const id = used.indexOf(x.source) + 1;
    const label =
      sourcePolicy(rows[x.source - 1].url).kind === "official"
        ? ""
        : secondaryCopy[language] + " ";
    return `${label}${x.text} [${id}](#source-${id})`;
  };
  const labels = {
    en: ["official sources", "other sources"],
    fi: ["viranomaislähteitä", "muita lähteitä"],
    sv: ["myndighetskällor", "andra källor"],
    ru: ["официальные источники", "другие источники"],
  }[language];
  const official = cited.filter(
    (r) => sourcePolicy(r.url).kind === "official",
  ).length;
  return {
    ...base,
    sources: cited.map((r) => ({
      url: r.url,
      version: "web-pilot",
      period: base.sources.find((s) => s.url === r.url)?.period ?? "",
      retrievedAt: r.retrievedAt,
      ...(r.sourceUpdatedAt ? { sourceUpdatedAt: r.sourceUpdatedAt } : {}),
    })),
    markdown:
      `## ${c.title}\n\n` +
      (draft.coverage === "partial" ? c.partial + "\n\n" : "") +
      draft.claims.map(renderClaim).join("\n\n") +
      (draft.followUp ? "\n\n" + renderClaim(draft.followUp) : "") +
      `\n\n*${c.note} ${names.join(", ")}.*` +
      `\n\n${labels[0]}: ${official} · ${labels[1]}: ${cited.length - official}` +
      (cited.some((r) => sourcePolicy(r.url).license)
        ? `\n\n${adaptationCopy[language]} [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).`
        : "") +
      (cited.some((r) =>
        ["www.suomi.fi", "infofinland.fi", "www.infofinland.fi"].includes(
          new URL(r.url).hostname,
        ),
      )
        ? " [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)"
        : ""),
  };
}
export const narrationSchema = {
  type: "object",
  additionalProperties: false,
  required: ["coverage", "claims"],
  properties: {
    coverage: { type: "string", enum: ["complete", "partial", "none"] },
    followUp: {
      type: "object",
      additionalProperties: false,
      required: ["text", "source", "support"],
      properties: {
        text: { type: "string", maxLength: 800 },
        source: { type: "integer", minimum: 1, maximum: 4 },
        support: { type: "string", maxLength: 650 },
      },
    },
    claims: {
      type: "array",
      maxItems: 4,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["text", "source", "support"],
        properties: {
          text: { type: "string", maxLength: 800 },
          source: { type: "integer", minimum: 1, maximum: 4 },
          support: { type: "string", maxLength: 650 },
        },
      },
    },
  },
};

export const serviceGlossary = {
  en: "Availability in Finnish and Swedish describes interface languages, not who is eligible. Paper form is a form, not a reminder.",
  fi: "supporting documents = liitteet; form = lomake (not muoto); forms = lomakkeet; fill in the form = täytä lomake; by post = postitse; pharmacy = apteekki; reimbursements = korvaukset; right to reimbursements = oikeus korvauksiin; official ID card = virallinen henkilöllisyystodistus; driver’s license = ajokortti; self-employed person = yrittäjä; employee = työntekijä; pension insurance = eläkevakuutus; employment = palkkatyö; self-employment = yrittäjyys; Finnish Tax Administration = Verohallinto (never Verohallitus); MyTax = OmaVero; OmaKela = OmaKela; Kela card = Kela-kortti; paper notification form = paperinen ilmoituslomake; paper form = paperilomake; notification of a change of address = muuttoilmoitus; e-service = verkkopalvelu. Language availability describes interface languages, not eligibility.",
  sv: "supporting documents = bilagor; Finnish language = finska (not finländska); by post = per post; application form = ansökningsblankett; pharmacy = apotek; reimbursements = ersättningar; official ID card = officiellt identitetskort; driver’s license = körkort; self-employed person = företagare; employee = anställd; pension insurance = pensionsförsäkring; Finnish Tax Administration = Skatteförvaltningen; MyTax = MinSkatt; OmaKela = MittFPA; Kela = FPA; Kela card = FPA-kort; paper notification form = anmälningsblankett på papper; paper form = pappersblankett; change of address = adressändring. Language availability describes interface languages, not eligibility.",
  ru: "official ID card = удостоверение личности (not паспорт); driver’s license = водительские права; form = бланк; self-employed person = предприниматель; employee = наёмный работник; pension insurance = пенсионное страхование; Finnish Tax Administration = Налоговая администрация Финляндии; retain MyTax and OmaKela as service names; paper notification form = бумажный бланк уведомления; paper form = бумажный бланк; Kela card = карта Kela. Language availability describes interface languages, not eligibility.",
} as const;

// Models select immutable passage IDs; they never have to retype long evidence.
export const evidenceNarrationSchema = {
  type: "object",
  additionalProperties: false,
  required: ["coverage", "claims"],
  properties: {
    coverage: { type: "string", enum: ["complete", "partial", "none"] },
    claims: {
      type: "array",
      maxItems: 4,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["text", "source", "passages", "purpose"],
        properties: {
          purpose: { type: "string", enum: ["guidance", "context"] },
          text: { type: "string", maxLength: 800 },
          source: { type: "integer", minimum: 1, maximum: 4 },
          passages: {
            type: "array",
            minItems: 1,
            maxItems: 3,
            uniqueItems: true,
            items: { type: "integer", minimum: 1, maximum: 6 },
          },
        },
      },
    },
    followUp: {
      type: "object",
      additionalProperties: false,
      required: ["text", "source", "passages", "purpose"],
      properties: {
        purpose: { type: "string", enum: ["guidance", "context"] },
        text: { type: "string", maxLength: 400 },
        source: { type: "integer", minimum: 1, maximum: 4 },
        passages: {
          type: "array",
          minItems: 1,
          maxItems: 3,
          uniqueItems: true,
          items: { type: "integer", minimum: 1, maximum: 6 },
        },
      },
    },
  },
};
export function resolveEvidenceDraft(
  raw: unknown,
  rows: WebEvidence[],
): unknown {
  if (!raw || typeof raw !== "object") throw Error("WEB_UNGROUNDED");
  const draft = raw as Record<string, unknown>;
  const resolve = (value: unknown) => {
    if (!value || typeof value !== "object") throw Error("WEB_UNGROUNDED");
    const c = value as {
      source: number;
      passage?: number;
      passages?: number[];
      text: string;
      purpose?: "guidance" | "context";
    };
    const ids = c.passages ?? [c.passage];
    if (
      !Number.isInteger(c.source) ||
      c.source < 1 ||
      !Array.isArray(ids) ||
      !ids.length ||
      ids.length > 3 ||
      new Set(ids).size !== ids.length
    )
      throw Error("WEB_UNGROUNDED");
    const row = rows[c.source - 1];
    const supports = ids.map((id) => {
      if (!Number.isInteger(id) || id! < 1) throw Error("WEB_UNGROUNDED");
      const support = (row?.passages ?? [row?.quote])[id! - 1];
      if (typeof support !== "string") throw Error("WEB_UNGROUNDED");
      return support;
    });
    return {
      text: c.text,
      purpose: c.purpose,
      source: c.source,
      support: supports.join("\n\n"),
      supports,
    };
  };
  if (!Array.isArray(draft.claims)) throw Error("WEB_UNGROUNDED");
  return {
    coverage: draft.coverage,
    claims: draft.claims.map(resolve),
    ...(draft.followUp && draft.coverage === "partial"
      ? { followUp: resolve(draft.followUp) }
      : {}),
  };
}

export const secondaryCopy = {
  en: "Background — non-official source:",
  fi: "Taustatietoa — ei viranomaislähde:",
  sv: "Bakgrund — inte en myndighetskälla:",
  ru: "Справочная информация — не государственный источник:",
} as const;
export const adaptationCopy = {
  en: "Adapted from Wikipedia contributors; this adapted text is licensed under",
  fi: "Muokattu Wikipedian kirjoittajien tekstistä; muokatun tekstin lisenssi on",
  sv: "Bearbetat från Wikipedias skribenter; den bearbetade texten omfattas av",
  ru: "Адаптировано из текста участников Википедии; адаптированный текст доступен по лицензии",
} as const;

// Conservative rejection of obvious English leakage, not proof of translation quality.
export function obviousLanguageMismatch(
  text: string,
  language: BrainLanguage,
): boolean {
  if (language === "en") return false;
  const words = text.toLowerCase().match(/[\p{L}]+/gu) ?? [];
  const english = new Set([
    "you",
    "your",
    "the",
    "can",
    "must",
    "apply",
    "using",
    "only",
    "available",
    "if",
    "cannot",
    "required",
    "submit",
  ]);
  const native = {
    fi: /^(?:(?:voit|voi|jos|ja|tai|ei|on|ovat)$|hakem|kort|lähet|käyt|tarvit|saat)/u,
    sv: /^(du|din|ditt|kan|och|eller|inte|är|om|ansök|kort|skick|behöv)/u,
    ru: /[а-яё]/u,
  }[language];
  return (
    words.filter((w) => english.has(w)).length >= 4 &&
    !words.some((w) => native.test(w))
  );
}

// Protect named interface languages during translation; a fluent sentence can still
// substitute a different language. This is an entity check, not a quality score.
export function translationEntityIssue(
  original: string,
  translated: string,
  language: BrainLanguage,
): string | undefined {
  const names = {
    Finnish: { fi: "suom", sv: "finsk", ru: "финск", en: "finnish" },
    Swedish: { fi: "ruots", sv: "svensk", ru: "шведск", en: "swedish" },
    English: { fi: "engl", sv: "engelsk", ru: "английск", en: "english" },
  };
  for (const [name, forms] of Object.entries(names))
    if (
      new RegExp(`\\b${name}\\b`, "i").test(original) &&
      !translated.toLowerCase().includes(forms[language])
    )
      return `Preserve ${name}: use the ${language} language name (${forms[language]}), not another language.`;
  return undefined;
}
