// Reviewed evidence assertions, independent of page aliases or retrieval order.
// A trusted URL alone never passes. All facts in a bundle must occur in one passage.
export type EvidenceHit = { url: string; passages: string[] };
type Assertion = { id: string; host: string; facts: string[] };
const kela = (id: string, ...facts: string[]): Assertion => ({
  id,
  host: "www.kela.fi",
  facts,
});
const info = (id: string, ...facts: string[]): Assertion => ({
  id,
  host: "infofinland.fi",
  facts,
});
export const evidenceAssertions: Record<string, Assertion[]> = {
  als: [
    kela(
      "als-intensive-group-list",
      "Group rehabilitation for various conditions and disabilities",
      "Rehabilitation courses for adults aged 18 or over",
      "rehabilitation for persons with ALS",
    ),
    kela(
      "als-adult-group-en",
      "intended for adults aged 18 or over",
      "diagnosed with amyotrophic lateral sclerosis (ALS)",
      "group rehabilitation",
    ),
    kela(
      "als-adult-group-sv",
      "avsedd för vuxna som har diagnostiserats med ALS",
      "Rehabiliteringen ordnas i grupp",
    ),
  ],
  uk: [
    kela(
      "uk-accompanying-family-condition",
      "If you come from an EU or EEA country, Switzerland or the United Kingdom",
      "your family members can get benefits from Kela if we consider that their country of residence is Finland",
    ),
    kela(
      "uk-post-brexit-permit",
      "UK citizens are no longer EU citizens",
      "must have a residence permit in Finland",
      "benefits from Kela",
    ),
  ],
  overpayment: [
    kela(
      "recovery-options-en",
      "If Kela has paid you too much",
      "how you can propose a payment plan or appeal the decision",
    ),
    kela(
      "recovery-options-fi",
      "Päätöksessä on myös ohjeet",
      "miten voit ehdottaa maksusuunnitelmaa tai valittaa päätöksestä",
    ),
  ],
  decisions: [
    kela(
      "decisions-en",
      "You can find decisions and letters Kela has issued to you in the OmaKela e-service",
      "Decisions and other documents",
    ),
    kela(
      "decisions-sv",
      "Du kan läsa dina beslut och brev i MittFPA under Beslut och övriga handlingar",
    ),
    kela("recovery-decision-en", "You will receive the decision in OmaKela"),
    kela("recovery-decision-fi", "Saat päätöksen OmaKelaan."),
    kela(
      "decisions-delivery-fi",
      "Kela lähettää päätökset ja kirjeet pääsääntöisesti vain OmaKelaan.",
    ),
  ],
  move: [
    kela(
      "move-other-reasons-condition-en",
      "You may also have come to Finland for reasons not covered here",
      "you must notify us of your move if you apply for benefits",
    ),
    info(
      "move-housing-condition-en",
      "Notification of Moving to Finland Y 77",
      "if you are applying for general housing allowance for the first time after moving to Finland",
      "Kela has not yet established whether you or a member of your household is entitled to Kela benefits",
    ),
    kela(
      "move-notify-fi",
      "Tee myös ilmoitus Suomeen muutosta OmaKelassa",
      "jos et ole tehnyt ilmoitusta aiemmin",
    ),
    kela(
      "move-notify-en",
      "Also notify us of your move to Finland in the OmaKela e-service",
    ),
    kela(
      "move-card-en",
      "Let us also know in OmaKela that you are moving to Finland",
    ),
    kela(
      "move-benefit-condition-sv",
      "Om du ansöker om FPA-stöd eller FPA-kort ska du samtidigt anmäla till FPA att du flyttar",
      "blankett Y77",
    ),
    kela(
      "move-benefit-condition-fi",
      "Ilmoita Kelaan, jos",
      "olet muuttanut Suomeen ja haet Kelasta tukea",
    ),
  ],
  spouses: [
    info(
      "spouses-property",
      "The property which a spouse has when he or she marries",
      "If the spouses have entered into a marital contract",
    ),
    info(
      "spouses-maintenance",
      "parents are obliged to take financial care of their underage children and spouses of each other",
      "does not extend to other relatives",
    ),
  ],
};
const normalize = (s: string) =>
  s.normalize("NFC").replace(/\s+/gu, " ").trim();
export function assessEvidence(id: string, hits: EvidenceHit[]) {
  const rules = evidenceAssertions[id];
  if (!rules) throw Error("UNKNOWN_EVIDENCE_CASE");
  const matches = hits.flatMap((hit) => {
    let url: URL;
    try {
      url = new URL(hit.url);
    } catch {
      return [];
    }
    if (url.protocol !== "https:" || url.username || url.password) return [];
    return rules
      .filter(
        (rule) =>
          url.hostname === rule.host &&
          hit.passages.some((p) =>
            rule.facts.every((fact) => normalize(p).includes(normalize(fact))),
          ),
      )
      .map((rule) => ({ url: hit.url, assertion: rule.id }));
  });
  // Test-only: every returned source needs reviewed supporting evidence. A good
  // primary source must not conceal an unrelated or contradictory companion.
  const unsupported = hits
    .filter((h) => !matches.some((m) => m.url === h.url))
    .map((h) => h.url);
  return {
    pass: matches.length > 0 && unsupported.length === 0,
    matches,
    unsupported,
  };
}
