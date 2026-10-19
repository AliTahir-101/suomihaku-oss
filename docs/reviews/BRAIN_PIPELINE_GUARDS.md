# Local pipeline guards — 18 October 2026

Admin-only draft; no merge, deployment, paid models or external search/fetch calls in this test batch.

## Changes

- Translation masks postal-box addresses, form identifiers, URLs and email addresses with server-owned references. Restoration rejects missing, duplicated or invented references. References are distinct per claim to prevent cross-claim identifier transfer. This protects recognized spans, not all possible address formats or every semantic claim.
- Full approved terminology reaches the verifier; supporting-document terminology added for Finnish and Swedish.
- Previous agency mentions no longer override a newly planned topic. An unsupported model agency label cannot narrow an unrelated query; explicit current agency/service context remains authoritative.
- A Finnish retrieval query naming a conflicting recognized service is rejected into the existing bounded repair path.

## Validation

323 unit tests passed; TypeScript and scoped ESLint passed. Contract checks include 20 adversarial rejection cases, quote-only gating and bounded translation repair. Four unrelated multilingual queries retrieved no saved sources; Swedish alias retrieval and passage bounds passed.

Real local 4B model: 12/12 varied routing/retrieval checks passed after correction. Each language covers a fresh Kela request, sending-application follow-up and switch to Finnish courses in Tampere. Eight Kela turns retrieve the saved page; course questions have no saved matching source and do not retain Kela filtering. Before the fix, Swedish topic change incorrectly retained Kela. This set does not establish broad retrieval accuracy.

A separate 12-turn local narration run produced 9 narrated answers and 3 validation fallbacks. Manual review still finds awkward wording and occasional overstatement accepted by the model verifier. This is not a factual accuracy score or production-readiness claim. One model's Finnish/English query language can still be inconsistent, though multilingual embeddings can retrieve it; semantic translation validation remains unfinished.

Local homepage HTTP 200. Review at http://127.0.0.1:18790/en#ask. Module tests used the actual local model and saved-source database; a new authenticated browser end-to-end run is not claimed.

Evidence: artifacts/brain-pipeline-followups-final.log, brain-pipeline-real.log, brain-pipeline-unit.log, brain-pipeline-types.log, brain-pipeline-lint.log, brain-pipeline-contract.log, brain-pipeline-negative.log.

## Review boundary

Ready for local inspection of these pipeline fixes, not public launch. Keep draft/admin-only. Qualify the eventual production model with the same tests and broader source coverage before release. Current default model remains 4B; downloaded 9B remains optional. No production configuration changed.
