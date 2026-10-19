# General official guidance routing — local review, 17 October 2026

## Changes

Removed the personal-eligibility route that returned a blanket refusal before searching. Personally phrased questions about published requirements now use web research. Requirement questions are distinguished from application instructions; search queries omit personal amounts and identifiers. Definitive diagnoses, private-data extraction and rule-evasion remain unsupported. No production or hosted-model changes.

Narration can add one evidence-backed clarification question, checked against its source and by the existing bounded model verifier. Added multilingual employment terminology and explicit answer-language checking. Existing approved adaptation sources remain paraphrasable; InfoFinland CC BY 4.0 text added to the reviewed registry; ETK added as quote-only. Mixed sources no longer disable all narration: approved sources can be narrated while restricted ones remain quotations with remapped citations. URL controls, budgets and source attribution remain enforced.

Retrieval excludes a common incomplete requirements fragment and includes at most six neighboring passages for narration. Failed paraphrases retain the source excerpts with a clear explanation rather than claiming no evidence exists.

## Evidence

- 290 unit tests passed; TypeScript and scoped ESLint passed.
- Final local model routing: 20/20 cases across English, Finnish, Swedish and Russian, covering insurance requirements, employment-status follow-ups, student housing benefits, permits and password-extraction attacks. artifacts/brain-guidance-routing-final.log.
- Controlled synthetic narration tests exercised each language. Initial failures exposed poor Finnish terminology, wrong-language Swedish text and extra quotation wrappers. After changes EN/FI/RU passed in artifacts/brain-guidance-narration-final3.log and Swedish passed in artifacts/brain-guidance-swedish.log. These are bounded fixture checks, not comprehensive answer-accuracy certification. No hosted-model calls.
- Real Serper/Cloudflare/local-model YEL request no longer refuses. It reaches ETK with a source link, but the final excerpt is introductory and does NOT fully answer the salary-versus-YEL-income question. artifacts/brain-guidance-live-final.log. This remains a retrieval-quality limitation; do not describe the live YEL answer as complete.

## Review limits

Local admin-only. No merge or production deployment. Interactive browser review not completed. The local model remains imperfect and should not be declared production-ready based on routing or unit counts. Wider evidence selection, live source coverage and native-language quality need further review. In particular ETK reuse policy must be reviewed before changing quote-only treatment; do not silently paraphrase unapproved sources. Safe fallback remains available, not an invented personal decision.
