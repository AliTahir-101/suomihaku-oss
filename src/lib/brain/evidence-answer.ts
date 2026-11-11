import {writtenTimeQuantities} from "./quantity-numbers";
import type { DataTable, ChatResult } from "./chat-result";
import type { BrainLanguage } from "./answer";
import type { WebEvidence } from "./web-search";
import { safeSource } from "./chat-sources";
import { sourcePolicy } from "./web-policy";
import { secondaryCopy, adaptationCopy } from "./web-narration";
import type { CriterionEvidenceBinding, CriterionStatus } from "./criteria-executor";
import { criterionOwnsGuidance } from "./criteria-executor";
import { checkedGuidanceSupport, type GuidanceSupport } from "./prepared-guidance-scope";
export type AnswerGuidance = Omit<GuidanceSupport,"claims"> & { claims: (GuidanceSupport["claims"][number] & { start: number; end: number; conditionSource: "full-passage" })[] };
export type AnswerRequirement = {
  needIndex: number;
  need: string;
  status: CriterionStatus;
  evidenceIds: number[];
  unresolvedGuidance?: boolean;
};
export type AnswerEvidence = {
  needs?: number[];
  snapshot?: { retrievedAt: string };
  tables?: DataTable[];
  id: number;
  kind: "database" | "official" | "context";
  text: string;
  sources: ChatResult["sources"];
  guidance?: AnswerGuidance;
};
export type AnswerDocument = {
  coverage: "complete" | "partial";
  blocks: {
    kind: "paragraph" | "steps" | "table";
    headers: string[];
    rows: { cells: string[]; evidence: number[]; needs?: number[]; claimMode?: "case"|"public"; claimRefs?: string[] }[];
  }[];
};
function webGuidance(row:WebEvidence){const ds=Object.getOwnPropertyDescriptors(row),g=ds.guidance,m=ds.guidanceContract;if("guidance"in row||"guidanceContract"in row){if(!g||!m||!Object.hasOwn(g,"value")||!Object.hasOwn(m,"value")||m.value!=="prepared-guidance-v1")throw Error("ANSWER_HANDOFF_INVALID");return g.value as GuidanceSupport;}return undefined;}
export function evidencePackets(
  data: ChatResult[],
  web: WebEvidence[],
  bindings?: CriterionEvidenceBinding[],
): AnswerEvidence[] {
  if (bindings) {
    if (!bindings.length || bindings.length > 4 ||
      new Set(bindings.map(b => b.needIndex)).size !== bindings.length ||
      bindings.some(b => !Number.isInteger(b.needIndex) || b.needIndex < 1 || b.needIndex > bindings.length ||
        typeof b.need !== "string" || !b.need.trim() || b.need.length > 160 ||
        [b.data, b.web].some(a => !Array.isArray(a) || new Set(a).size !== a.length) ||
        b.data.some(i => !Number.isInteger(i) || i < 0 || i >= data.length) ||
        b.web.some(i => !Number.isInteger(i) || i < 0 || i >= web.length) ||
        (b.status === "evidence") !== Boolean(b.data.length + b.web.length)) ||
      data.some((_, i) => !bindings.some(b => b.data.includes(i))) ||
      web.some((_, i) => !bindings.some(b => b.web.includes(i))))
      throw Error("ANSWER_HANDOFF_INVALID");
    if(bindings.some(b=>b.guidanceContract&&b.web.some(i=>!webGuidance(web[i]))))throw Error("ANSWER_HANDOFF_INVALID");
  }
  const owners = (kind: "data" | "web", index: number) => bindings
    ? { needs: bindings.filter(b => b[kind].includes(index)).map(b => b.needIndex) } : {};
  const packets: AnswerEvidence[] = [];
  for (const [index, result] of data.slice(0, 4).entries()) {
    if (
      !result.sources.length ||
      result.sources.some((s) => !safeSource(s.url))
    )
      continue;
    packets.push({
      ...owners("data", index),
      id: packets.length + 1,
      kind: "database",
      ...(result.tables?.length ? { tables: result.tables } : {}),
      text:
        (result.directoryCoverage
          ? "Directory coverage: non-exhaustive service records, not a physical-facility inventory or complete public/private count.\n"
          : "") + result.markdown.replace(/\[\d+\]\(#source-\d+\)/g, ""),
      sources: result.sources,
    });
  }
  for (const [index, row] of web.slice(0, 4).entries()) {
    if (row.savedState === "stale" || sourcePolicy(row.url).mode !== "adapt")
      continue;
    const text = (row.passages ?? [row.quote]).filter(Boolean).join("\n\n");
    if (!text) continue;
    let guidance: AnswerGuidance|undefined;
    const rawGuidance=webGuidance(row);
    if(rawGuidance){const passages=row.passages??[],g=checkedGuidanceSupport(rawGuidance,{url:row.url,retrievedAt:row.retrievedAt,passages});let start=0;const ranges=passages.map(p=>{const range={start,end:start+p.length};start+=p.length+2;return range;});
      if(bindings&&bindings.filter(b=>b.web.includes(index)).some(b=>!criterionOwnsGuidance(b,g.taskId)))throw Error("ANSWER_HANDOFF_INVALID");
      guidance={...g,claims:g.claims.map(c=>({...c,...ranges[c.passage],conditionSource:"full-passage" as const}))};}
    packets.push({
      ...owners("web", index),
      id: packets.length + 1,
      kind: sourcePolicy(row.url).kind === "official" ? "official" : "context",
      text,
      ...(guidance?{guidance}:{}),
      ...(row.savedState ? { snapshot: { retrievedAt: row.retrievedAt } } : {}),
      sources: [
        {
          url: row.url,
          period: "",
          version: "web-pilot",
          retrievedAt: row.retrievedAt,
          ...(row.sourceUpdatedAt
            ? { sourceUpdatedAt: row.sourceUpdatedAt }
            : {}),
        },
      ],
    });
  }
  return packets;
}
export function answerRequirements(bindings: CriterionEvidenceBinding[], evidence: AnswerEvidence[]): AnswerRequirement[] {
  return bindings.map(({ needIndex, need, status }) => {
    const evidenceIds = evidence.filter(e => e.needs?.includes(needIndex)).map(e => e.id);
    // Policy-filtered packets cannot support a requirement even if retrieval succeeded.
    const guidance=evidence.filter(e=>e.needs?.includes(needIndex)).flatMap(e=>e.guidance?[e.guidance]:[]),required=guidance.reduce((m,g)=>m|g.facets,0),covered=guidance.flatMap(g=>g.claims).reduce((m,c)=>m|c.facets,0);
    const unresolvedGuidance=guidance.length>0&&((covered&required)!==required||guidance.some(g=>g.personalEligibility&&g.claims.some(c=>c.mode==="public")));
    return { needIndex, need, status: status === "evidence" && !evidenceIds.length ? "no-evidence" : status, evidenceIds,...(guidance.length?{unresolvedGuidance}:{}) };
  });
}
/** The renderer owns numbers in computed tables. The narrator needs their
 * meaning, ordering and labels, not a second copy of every numeric cell. Full
 * evidence remains unchanged for validation and the independent verifier. */
function hideTableValues(text: string, tables: DataTable[], periods: string[]) {
  // Numeric cells can recur in legacy bullets with Markdown or unit formatting.
  // Match their numeric tokens, not a particular display format. Source periods
  // remain context; full original packets still drive grounding and rendering.
  const values = new Set(tables.flatMap(t => t.rows.flat())
    .filter(c => /^[+\-−]?\d/u.test(c)).flatMap(numbers));
  const context = new Set(periods.flatMap(numbers));
  return text.replace(/[-−+]?\d+(?:[., \u00a0]\d+)*/g, token => {
    const value = numbers(token)[0];
    return values.has(value) && !context.has(value) ? "[table value]" : token;
  });
}
/** Writer-only labels; original evidence and its UTF-16 ranges remain authoritative. */
function narrationGuidance(id: number, text: string, guidance: AnswerGuidance) {
  const ranges = new Map<string, { start: number; end: number; refs: string[] }>();
  const claims = guidance.claims.map((claim, index) => {
    const { start, end, ...metadata } = claim;
    const splitsSurrogate = (at: number) => at > 0 && at < text.length &&
      /[\uD800-\uDBFF]/u.test(text[at - 1]) && /[\uDC00-\uDFFF]/u.test(text[at]);
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) ||
      start < 0 || end <= start || end > text.length ||
      splitsSurrogate(start) || splitsSurrogate(end) || claim.conditionSource !== "full-passage")
      throw Error("ANSWER_HANDOFF_INVALID");
    const claimRef = `${id}:${index}`, key = `${start}:${end}`;
    const range = ranges.get(key) ?? { start, end, refs: [] };
    range.refs.push(claimRef);
    ranges.set(key, range);
    return { ...metadata, claimRef };
  });
  let offset = 0, labelled = "";
  for (const range of [...ranges.values()].sort((a, b) => a.start - b.start)) {
    // Same-range claims are grouped above; partially overlapping spans are not repaired.
    if (range.start < offset) throw Error("ANSWER_HANDOFF_INVALID");
    labelled += text.slice(offset, range.start);
    if (labelled && !labelled.endsWith("\n")) labelled += "\n";
    labelled += `[Claim refs: ${range.refs.join(", ")}]\n` + text.slice(range.start, range.end);
    offset = range.end;
  }
  return { text: labelled + text.slice(offset), guidance: { ...guidance, claims } };
}
export function narrationEvidence(evidence: AnswerEvidence[]) {
  return evidence.map(({ id, kind, text, tables, snapshot, sources, needs, guidance }) => {
    const labelled = guidance ? narrationGuidance(id, text, guidance) : undefined;
    if (guidance && tables?.length) throw Error("ANSWER_HANDOFF_INVALID");
    return ({
    ...(needs ? { needs } : {}),
    ...(snapshot ? { snapshot } : {}),
    id,
    kind,
    ...(labelled ? { guidance: labelled.guidance } : {}),
    text: tables?.length
      ? hideTableValues(tables
          .reduce(
            (body, table) =>
              table.caption ? body.replace(table.caption, "") : body,
            text,
          )
          .split("\n")
          .filter((line) => !line.trimStart().startsWith("|"))
          .join("\n"), tables, sources.map(s => s.period))
      : labelled?.text ?? text,
    tables: tables?.map((table, index) => ({
      tableIndex: index + 1,
      headers: table.headers,
      ...(table.leadingLabels
        ? { leadingLabels: table.leadingLabels }
        : {
            orderedLabels: table.rows.map((row) =>
              row.filter((cell) => !/\d/.test(cell)),
            ),
          }),
    })),
  });
  });
}
const cellSchema = {
  type: "object",
  additionalProperties: false,
  required: ["cells", "evidence"],
  properties: {
    cells: {
      type: "array",
      minItems: 1,
      maxItems: 4,
      items: { type: "string", maxLength: 650 },
    },
    evidence: {
      type: "array",
      minItems: 1,
      maxItems: 3,
      uniqueItems: true,
      items: { type: "integer", minimum: 1, maximum: 8 },
    },
  },
};
const blockSchema = (kind: "paragraph" | "steps" | "table") => ({
  type: "object",
  additionalProperties: false,
  required: ["kind", "headers", "rows"],
  properties: {
    kind: { type: "string", enum: [kind] },
    headers: {
      type: "array",
      minItems: kind === "table" ? 2 : 0,
      maxItems: kind === "table" ? 4 : 0,
      items: { type: "string", maxLength: 60 },
    },
    rows: {
      type: "array",
      minItems: 1,
      maxItems: 6,
      items: {
        ...cellSchema,
        properties: {
          ...cellSchema.properties,
          cells: {
            type: "array",
            minItems: kind === "table" ? 2 : 1,
            maxItems: kind === "table" ? 4 : 1,
            items: { type: "string", maxLength: 650 },
          },
        },
      },
    },
  },
});
export const answerDocumentSchema = {
  type: "object",
  additionalProperties: false,
  required: ["coverage", "blocks"],
  properties: {
    coverage: { type: "string", enum: ["complete", "partial"] },
    blocks: {
      type: "array",
      minItems: 1,
      maxItems: 4,
      items: {
        anyOf: [
          blockSchema("paragraph"),
          blockSchema("steps"),
          blockSchema("table"),
          {
            type: "object",
            additionalProperties: false,
            required: ["kind", "headers", "rows"],
            properties: {
              kind: { const: "data-table" },
              headers: { type: "array", maxItems: 0 },
              rows: {
                type: "array",
                minItems: 1,
                maxItems: 1,
                items: {
                  type: "object",
                  additionalProperties: false,
                  required: ["cells", "evidence"],
                  properties: {
                    cells: {
                      type: "array",
                      minItems: 1,
                      maxItems: 1,
                      items: { type: "string", pattern: "^[1-4]$" },
                    },
                    evidence: {
                      type: "array",
                      minItems: 1,
                      maxItems: 1,
                      items: { type: "integer", minimum: 1, maximum: 8 },
                    },
                  },
                },
              },
            },
          },
        ],
      },
    },
  },
};
/** Expose only references to tables that actually exist in this request. */
export function answerSchemaForEvidence(evidence: AnswerEvidence[], requirements?: AnswerRequirement[]) {
  const schema = structuredClone(answerDocumentSchema);
  const variants = schema.properties.blocks.items.anyOf;
  const template = variants.find(
    (v) =>
      "const" in v.properties.kind && v.properties.kind.const === "data-table",
  )!;
  schema.properties.blocks.items.anyOf = [
    ...variants.filter((v) => v !== template),
    ...evidence.flatMap((e) =>
      (e.tables ?? []).map((_, index) => {
        const reference = structuredClone(template);
        Object.assign(reference.properties.rows.items.properties.cells.items, {
          const: String(index + 1),
        });
        Object.assign(
          reference.properties.rows.items.properties.evidence.items,
          { const: e.id },
        );
        return reference;
      }),
    ),
  ];
  if (requirements) {
    for (const variant of schema.properties.blocks.items.anyOf) {
      const row = variant.properties.rows.items;
      row.required = [...new Set([...row.required, "needs"])];
      Object.assign(row.properties, { needs: {
        type: "array", minItems: 1, maxItems: 4, uniqueItems: true,
        items: { type: "integer", enum: requirements.filter(r => r.evidenceIds.length).map(r => r.needIndex) },
      } });
    }
  }
  if(evidence.some(e=>e.guidance))for(const variant of schema.properties.blocks.items.anyOf){const row=variant.properties.rows.items;row.required=[...new Set([...row.required,"claimMode","claimRefs"])];Object.assign(row.properties,{claimMode:{type:"string",enum:["case","public"]},claimRefs:{type:"array",maxItems:6,uniqueItems:true,items:{type:"string",enum:evidence.flatMap(e=>e.guidance?.claims.map((_,i)=>`${e.id}:${i}`)??[])}}});}
  return schema;
}
const numbers = (s: string) => [
  ...(s.match(/[-−+]?\d+(?:[., \u00a0]\d+)*/g)?.map((n) =>
    n
      .replace(/[ \u00a0]/g, "")
      .replace(/^−/, "-")
      .replace(/^\+/, "")
      .replace(/,(?=\d{3}(?:\D|$))/g, "")
      .replace(",", "."),
  ) ?? []), ...writtenTimeQuantities(s),
];
function checkRowNeeds(row: AnswerDocument["blocks"][number]["rows"][number], evidence: AnswerEvidence[], requirements?: AnswerRequirement[]) {
  if (!requirements) return;
  if (!Array.isArray(row.evidence) || !Array.isArray(row.needs) || !row.needs.length || row.needs.length > 4 ||
    new Set(row.needs).size !== row.needs.length ||
    row.needs.some(id => {
      const need = requirements.find(n => n.needIndex === id);
      return !need || need.status !== "evidence" || !row.evidence.some(e => need.evidenceIds.includes(e));
    }) || row.evidence.some(id => !row.needs!.some(need => evidence.find(e => e.id === id)?.needs?.includes(need))))
    throw Error("ANSWER_REQUIREMENT_SUPPORT");
}
/** The same row-local source projection grounds code and the independent
 * verifier. Neighboring claims are never support merely because a packet or
 * another answer row cites them. Each referenced whole passage keeps conditions.
 */
export function rowEvidenceSupport(row: AnswerDocument["blocks"][number]["rows"][number], evidence: AnswerEvidence[]): AnswerEvidence[] {
  const supporting=row.evidence.map(id=>evidence.find(e=>e.id===id));
  if(supporting.some(e=>!e))throw Error("ANSWER_CITATION");
  if(!evidence.some(e=>e.guidance))return supporting as AnswerEvidence[];
  if(typeof row.claimMode!=="string"||!["case","public"].includes(row.claimMode)||!Array.isArray(row.claimRefs)||row.claimRefs.length>6||new Set(row.claimRefs).size!==row.claimRefs.length)throw Error("ANSWER_CLAIM_SUPPORT");
  const claims=row.claimRefs.map(ref=>{
    if(typeof ref!=="string"||!/^\d:\d$/.test(ref))throw Error("ANSWER_CLAIM_SUPPORT");
    const[packet,index]=ref.split(":").map(Number),source=supporting.find(e=>e?.id===packet),claim=source?.guidance?.claims[index];
    if(!source||!claim||row.claimMode==="case"&&claim.mode!=="case")throw Error("ANSWER_CLAIM_SUPPORT");
    if(!Number.isSafeInteger(claim.start)||!Number.isSafeInteger(claim.end)||claim.start<0||claim.end<=claim.start||claim.end>source.text.length||claim.conditionSource!=="full-passage")throw Error("ANSWER_CLAIM_SUPPORT");
    const splitSurrogate=(at:number)=>at>0&&at<source.text.length&&/[\uD800-\uDBFF]/u.test(source.text[at-1])&&/[\uDC00-\uDFFF]/u.test(source.text[at]);
    if(splitSurrogate(claim.start)||splitSurrogate(claim.end))throw Error("ANSWER_CLAIM_SUPPORT");
    return{packet,ref,claim,text:source.text.slice(claim.start,claim.end)};
  });
  return supporting.map(raw=>{
    const source=raw!;if(!source.guidance)return source;
    const selected=claims.filter(c=>c.packet===source.id).sort((a,b)=>a.claim.start-b.claim.start);
    if(!selected.length)throw Error("ANSWER_CLAIM_SUPPORT");
    let start=0;const projected=selected.map(c=>{const range={start,end:start+c.text.length};start=range.end+2;return{...c.claim,...range,claimRef:c.ref};});
    return{...source,text:selected.map(c=>c.text).join("\n\n"),guidance:{...source.guidance,claims:projected}};
  });
}
export function checkAnswerDocument(
  raw: unknown,
  evidence: AnswerEvidence[],
  requirements?: AnswerRequirement[],
): AnswerDocument {
  const d = structuredClone(raw) as AnswerDocument;
  // A model reference selects placement only. Values and headers come from the server.
  const seenTables = new Map<string, AnswerDocument["blocks"][number]>();
  if (d && Array.isArray(d.blocks) && d.blocks.length > 4)
    throw Error("ANSWER_SHAPE");
  if (d && Array.isArray(d.blocks))
    d.blocks = d.blocks.flatMap((block) => {
      if ((block.kind as string) !== "data-table") return [block];
      const row = block.rows?.[0];
      if (
        block.headers?.length !== 0 ||
        block.rows?.length !== 1 ||
        row?.cells?.length !== 1 ||
        row?.evidence?.length !== 1 ||
        !/^[1-4]$/.test(row.cells[0])
      )
        throw Error("ANSWER_TABLE_REFERENCE");
      const table = evidence.find((e) => e.id === row.evidence[0])?.tables?.[
        Number(row.cells[0]) - 1
      ];
      if (!table) throw Error("ANSWER_TABLE_REFERENCE");
      const key = `${row.evidence[0]}:${row.cells[0]}`;
      checkRowNeeds(row, evidence, requirements);
      // Repeated references identify exactly the same immutable server data.
      // Render once; never deduplicate prose or different tables/sources.
      const previous = seenTables.get(key);
      if (previous) {
        if (requirements) previous.rows.forEach(r => { r.needs = [...new Set([...(r.needs ?? []), ...(row.needs ?? [])])]; });
        return [];
      }
      const expanded = {
          kind: "table" as const,
          headers: [...table.headers],
          rows: table.rows.map((cells) => ({
            cells: [...cells],
            evidence: [...row.evidence],
            ...(row.needs ? { needs: [...row.needs] } : {}),
            ...(row.claimMode ? {claimMode:row.claimMode,claimRefs:[...(row.claimRefs??[])]} : {}),
          })),
        };
      seenTables.set(key, expanded);
      return [expanded];
    });
  if (
    !d ||
    !["complete", "partial"].includes(d.coverage) ||
    !Array.isArray(d.blocks) ||
    !d.blocks.length ||
    d.blocks.length > 4
  )
    throw Error("ANSWER_SHAPE");
  let total = 0;
  for (const b of d.blocks) {
    if (
      !["paragraph", "steps", "table"].includes(b.kind) ||
      !Array.isArray(b.headers) ||
      !Array.isArray(b.rows) ||
      !b.rows.length ||
      b.rows.length > (b.kind === "table" ? 20 : 6)
    )
      throw Error("ANSWER_SHAPE");
    if (
      b.kind === "table"
        ? b.headers.length < 2 || b.headers.length > 6
        : b.headers.length !== 0
    )
      throw Error("ANSWER_SHAPE");
    for (const h of b.headers)
      if (typeof h !== "string" || h.length > 60 || /[<>\[\]\n]/.test(h))
        throw Error("ANSWER_HEADER");
    for (const [rowIndex, r] of b.rows.entries()) {
      // Multiple prose cells carry the same provenance; join without dropping text.
      if (
        b.kind !== "table" &&
        Array.isArray(r.cells) &&
        r.cells.length > 1 &&
        r.cells.every((c) => typeof c === "string")
      )
        r.cells = [r.cells.join(" ")];
      if (
        ++total > 48 ||
        !Array.isArray(r.cells) ||
        r.cells.length !== (b.kind === "table" ? b.headers.length : 1) ||
        !Array.isArray(r.evidence) ||
        !r.evidence.length ||
        r.evidence.length > 3 ||
        new Set(r.evidence).size !== r.evidence.length
      )
        throw Error("ANSWER_SHAPE");
      const supporting = rowEvidenceSupport(r,evidence);
      checkRowNeeds(r, evidence, requirements);
      const support = supporting
        .map(
          (e) => e!.text + " | " + e!.sources.map((s) => s.period).join(" | "),
        )
        .join(" ");
      // Step ordinals belong to the renderer, not factual source quantities.
      // Strip only the exact expected ordinal, never amounts, dates or decimals.
      if (b.kind === "steps")
        r.cells = r.cells.map(c => typeof c === "string"
          ? c.replace(new RegExp("^" + (rowIndex + 1) + "[.)]\\s+(?=[^\\d\\s])", "u"), "")
          : c);
      for (const text of r.cells) {
        if (
          typeof text !== "string" ||
          !text.trim() ||
          text.length > 650 ||
          /https?:|[<>\[\]\n]/i.test(text)
        )
          throw Error("ANSWER_TEXT");
        if (b.kind !== "table") {
          const tablePackets = supporting.filter((e) => e!.tables?.length);
          const values = new Set(
            tablePackets.flatMap((e) =>
              e!.tables!.flatMap((t) =>
                t.rows.flatMap((cells) => cells.flatMap(numbers)),
              ),
            ),
          );
          const contextNumbers = new Set([
            ...supporting.flatMap((e) =>
              e!.sources.flatMap((s) => numbers(s.period)),
            ),
            ...tablePackets.flatMap((e) =>
              e!.tables!.map((t) => String(t.rows.length)),
            ),
            ...supporting
              .filter((e) => !e!.tables?.length)
              .flatMap((e) => numbers(e!.text)),
          ]);
          if (
            numbers(text).some((n) => values.has(n) && !contextNumbers.has(n))
          )
            throw Error(
              "ANSWER_TABLE_REPEAT: Keep the complete data-table. Prose should add context, not repeat its numeric cells or enumerate its rows.",
            );
        }
        if (
          [...b.headers, text]
            .flatMap(numbers)
            .some((n) => !numbers(support).includes(n))
        )
          throw Error("ANSWER_NUMBER");
      }
    }
  }
  for (const e of evidence)
    for (const table of e.tables ?? []) {
      const matches = d.blocks.filter(
        (b) =>
          b.kind === "table" &&
          JSON.stringify(b.headers) === JSON.stringify(table.headers) &&
          JSON.stringify(b.rows.map((r) => r.cells)) ===
            JSON.stringify(table.rows) &&
          b.rows.every((r) => r.evidence.includes(e.id)),
      );
      if (matches.length !== 1) throw Error("ANSWER_TABLE_INCOMPLETE");
    }
  if (requirements) {
    if(d.coverage==="complete"&&requirements.some(r=>r.unresolvedGuidance))throw Error("ANSWER_GUIDANCE_COVERAGE");
    const used = new Set(d.blocks.flatMap(b => b.rows.flatMap(r => r.needs ?? [])));
    if (requirements.some(r => r.evidenceIds.length && !used.has(r.needIndex)))
      throw Error("ANSWER_REQUIREMENT_OMITTED");
    if (d.coverage === "complete" && requirements.some(r => r.status !== "evidence"))
      throw Error("ANSWER_COVERAGE_GAP");
  }
  return d;
}
const plain = (s: string) =>
  s.replace(/\*\*([^*]+)\*\*/g, "$1").replace(/[\\`*_{}|#~]/g, "\\$&");
export function renderAnswerDocument(
  d: AnswerDocument,
  evidence: AnswerEvidence[],
  language: BrainLanguage,
): ChatResult {
  const sources: ChatResult["sources"] = [];
  let previousAuthority = "";
  const row = (r: AnswerDocument["blocks"][number]["rows"][number]) => {
    const packets = r.evidence.map((id) => evidence.find((e) => e.id === id)!);
    const refs = [
      ...new Set(
        packets.flatMap((p) =>
          p.sources.map((s) => {
            let i = sources.findIndex(
              (x) => x.url === s.url && x.period === s.period,
            );
            if (i < 0) {
              i = sources.length;
              sources.push(s);
            }
            return i + 1;
          }),
        ),
      ),
    ];
    const text = r.cells.map((value) =>
      plain(value).replace(/\d+(?:[., \u00a0]\d+)*/g, "**$&**"),
    );
    const authority = packets.some((p) => p.kind === "context")
      ? "context"
      : "official";
    if (authority === "context" && previousAuthority !== authority)
      text[0] = secondaryCopy[language] + " " + text[0];
    previousAuthority = authority;
    text[text.length - 1] +=
      " " + refs.map((id) => `[${id}](#source-${id})`).join(" ");
    return text;
  };
  const caption = (block: AnswerDocument["blocks"][number]) => {
    if (block.kind !== "table") return "";
    for (const packet of evidence.filter((e) =>
      block.rows[0]?.evidence.includes(e.id),
    )) {
      const table = packet.tables?.find(
        (t) =>
          JSON.stringify(t.headers) === JSON.stringify(block.headers) &&
          JSON.stringify(t.rows) ===
            JSON.stringify(block.rows.map((r) => r.cells)),
      );
      if (table?.caption)
        return (
          "\n\n" + row({ cells: [table.caption], evidence: [packet.id] })[0]
        );
    }
    return "";
  };
  const markdown = d.blocks
    .map((b) =>
      b.kind === "table"
        ? "| " +
          b.headers.map(plain).join(" | ") +
          " |\n| " +
          b.headers.map(() => "---").join(" | ") +
          " |\n" +
          b.rows.map((r) => "| " + row(r).join(" | ") + " |").join("\n") +
          caption(b)
        : b.rows
            .map((r, i) => (b.kind === "steps" ? `${i + 1}. ` : "") + row(r)[0])
            .join(b.kind === "steps" ? "\n" : "\n\n"),
    )
    .join("\n\n");
  const attribution = sources.some((s) => s.url.includes("wikipedia.org"))
    ? `\n\n${adaptationCopy[language]} [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).`
    : "";
  const cc = sources.some((s) =>
    ["www.suomi.fi", "infofinland.fi", "www.infofinland.fi"].includes(
      new URL(s.url).hostname,
    ),
  )
    ? "\n\n[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)"
    : "";
  return {
    markdown: markdown + attribution + cc,
    sources,
  };
}
