import type { BrainLanguage } from "./answer";

/** Server-owned provenance. Never construct this registry from model output. */
export type BundleSource = {
  id: string;
  url: string;
  publisher: string;
  authority: "official" | "other";
  reuse: "adapt" | "quote" | "link";
  retrievedAt: string;
  updatedAt: string | null;
  fresh: boolean;
};
export type BundleFact = {
  id: string;
  questionId: string;
  sourceId: string;
  view: string;
  metric: string;
  value: string | null;
  state: "published" | "missing" | "suppressed";
  unit: string;
  period: string;
  geography: string;
  filters: Record<string, string>;
};
export type BundlePassage = {
  id: string;
  questionId: string;
  sourceId: string;
  text: string;
};
export type BundleGap = {
  questionId: string;
  reason: "missing" | "stale" | "coverage" | "policy" | "unavailable";
  detail: string;
};
export type EvidenceBundle = {
  version: 1;
  language: BrainLanguage;
  questions: { id: string; text: string }[];
  facts: BundleFact[];
  passages: BundlePassage[];
  gaps: BundleGap[];
};
export type BundlePolicy = {
  sources: ReadonlyMap<string, BundleSource>;
  views: ReadonlySet<string>;
  /** Existing server-side source registry must approve the exact URL. */
  allowsUrl: (url: string) => boolean;
};
const languages = ["en", "fi", "sv", "ru"];
const fail = (code: string): never => {
  throw Error("BUNDLE_" + code);
};
const object = (value: unknown, keys: string[]) => {
  if (!value || typeof value !== "object" || Array.isArray(value))
    fail("SHAPE");
  const row = value as Record<string, unknown>;
  if (
    Object.keys(row).length !== keys.length ||
    keys.some((k) => !Object.hasOwn(row, k))
  )
    fail("FIELDS");
  return row;
};
const text = (value: unknown, max: number) => {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.length > max ||
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value)
  )
    fail("TEXT");
  return value as string;
};
const id = (value: unknown) => {
  const s = text(value, 80);
  if (!/^[a-zA-Z0-9_-]+$/.test(s)) fail("ID");
  return s;
};
const list = (value: unknown, max: number): unknown[] => {
  if (!Array.isArray(value) || value.length > max) fail("LIMIT");
  return value as unknown[];
};
const member = <T extends string>(value: unknown, allowed: readonly T[]): T => {
  if (typeof value !== "string" || !allowed.includes(value as T)) fail("ENUM");
  return value as T;
};
const timestamp = (value: string) =>
  /^\d{4}-\d{2}-\d{2}T/.test(value) && Number.isFinite(Date.parse(value));

/**
 * Structural and policy validation only. Presence of evidence is NOT proof
 * that it answers the question. Semantic sufficiency is a separate review.
 * No SQL, network call, authority inference, or model invocation occurs here.
 */
export function validateEvidenceBundle(
  raw: unknown,
  policy: BundlePolicy,
): EvidenceBundle {
  let bytes: number;
  try {
    bytes = new TextEncoder().encode(JSON.stringify(raw)).length;
  } catch {
    return fail("SHAPE");
  }
  if (bytes > 48000) fail("LIMIT");
  const b = object(raw, [
    "version",
    "language",
    "questions",
    "facts",
    "passages",
    "gaps",
  ]);
  if (b.version !== 1) fail("VERSION");
  const language = member(b.language, languages) as BrainLanguage;
  const questionIds = new Set<string>();
  const questions = list(b.questions, 3).map((value) => {
    const q = object(value, ["id", "text"]);
    const key = id(q.id);
    if (questionIds.has(key)) fail("DUPLICATE");
    questionIds.add(key);
    return { id: key, text: text(q.text, 2000) };
  });
  if (!questions.length) fail("QUESTIONS");
  const question = (value: unknown) => {
    const key = id(value);
    if (!questionIds.has(key)) fail("QUESTION_REFERENCE");
    return key;
  };
  const evidenceIds = new Set<string>();
  const evidenceId = (value: unknown) => {
    const key = id(value);
    if (evidenceIds.has(key)) fail("DUPLICATE");
    evidenceIds.add(key);
    return key;
  };
  const sourceId = (value: unknown) => {
    const key = id(value);
    const source = policy.sources.get(key);
    if (!source || source.id !== key || source.authority !== "official")
      fail("SOURCE");
    const s = source!;
    let validUrl = false;
    try {
      const url = new URL(s.url);
      validUrl =
        url.protocol === "https:" &&
        !url.username &&
        !url.password &&
        !url.port &&
        policy.allowsUrl(s.url);
    } catch {
      /* Reject malformed or unapproved source URLs. */
    }
    if (
      !validUrl ||
      !s.publisher.trim() ||
      !timestamp(s.retrievedAt) ||
      (s.updatedAt !== null && !timestamp(s.updatedAt))
    )
      fail("SOURCE");
    if (!s.fresh) fail("STALE");
    if (s.reuse !== "adapt") fail("REUSE");
    return key;
  };
  const facts = list(b.facts, 40).map((value) => {
    const f = object(value, [
      "id",
      "questionId",
      "sourceId",
      "view",
      "metric",
      "value",
      "state",
      "unit",
      "period",
      "geography",
      "filters",
    ]);
    const view = text(f.view, 100);
    if (!policy.views.has(view) || !/^brain\.[a-z][a-z0-9_]*$/.test(view))
      fail("VIEW");
    const state = member(f.state, [
      "published",
      "missing",
      "suppressed",
    ] as const);
    if (state === "published") {
      if (
        typeof f.value !== "string" ||
        !/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(f.value) ||
        f.value.length > 60
      )
        fail("VALUE");
    } else if (f.value !== null) fail("VALUE");
    if (!f.filters || typeof f.filters !== "object" || Array.isArray(f.filters))
      fail("FILTERS");
    const pairs = Object.entries(f.filters as Record<string, unknown>);
    if (
      pairs.length > 12 ||
      pairs.some(([k]) => !/^[a-zA-Z][a-zA-Z0-9_]{0,63}$/.test(k))
    )
      fail("FILTERS");
    return {
      id: evidenceId(f.id),
      questionId: question(f.questionId),
      sourceId: sourceId(f.sourceId),
      view,
      metric: text(f.metric, 200),
      value: f.value as string | null,
      state,
      unit: text(f.unit, 100),
      period: text(f.period, 100),
      geography: text(f.geography, 200),
      filters: Object.fromEntries(pairs.map(([k, v]) => [k, text(v, 200)])),
    };
  });
  const passages = list(b.passages, 12).map((value) => {
    const p = object(value, ["id", "questionId", "sourceId", "text"]);
    return {
      id: evidenceId(p.id),
      questionId: question(p.questionId),
      sourceId: sourceId(p.sourceId),
      text: text(p.text, 4000),
    };
  });
  const gaps = list(b.gaps, 12).map((value) => {
    const g = object(value, ["questionId", "reason", "detail"]);
    return {
      questionId: question(g.questionId),
      reason: member(g.reason, [
        "missing",
        "stale",
        "coverage",
        "policy",
        "unavailable",
      ] as const),
      detail: text(g.detail, 500),
    };
  });
  for (const key of questionIds) {
    if (![...facts, ...passages, ...gaps].some((e) => e.questionId === key))
      fail("UNACCOUNTED_QUESTION");
    if (
      facts.some((f) => f.questionId === key && f.state !== "published") &&
      !gaps.some((g) => g.questionId === key)
    )
      fail("MISSING_GAP");
  }
  return { version: 1, language, questions, facts, passages, gaps };
}
