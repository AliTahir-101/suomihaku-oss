# Facility inventory review — local only

Implemented general facility-inventory intent in the web planner, with mandatory database plus web routing when identified. Directory results carry non-exhaustive-service-record coverage into the shared writer. Added category/physical-site/ownership/duplicate/scope rules to routing, candidate review, drafting and verification. Missing web inventory evidence now yields a precise localized coverage explanation rather than a raw contact shortlist or a guessed total. No Maps dependency or source-policy relaxation.

Validation: final local 4B planner chose combined routing for all 12 questions (hospital typos, municipality follow-ups, school/library topic changes across en/fi/sv/ru). However, some directory terms remain wrong (including hotel/dental terms), Swedish follow-up retained an extra old city, and one Russian web query changed Jyväskylä to Juva. Do not call the feature ready.

Synthetic incomplete-directory narration tests marked partial in all four languages and avoided a citywide numeric total. Actual answer review found contradictory Finnish wording, awkward Swedish translation, and Russian renaming of the example facility. These are failures despite the model verifier accepting them. An already-installed 9B comparison did not eliminate routing/category mistakes; the app model was not changed.

Real source-path smoke test: at most two search attempts, one browser fetch. It returned a Wikipedia hospital-list page without an answering passage, not a verified complete inventory. Current source allowlist does not cover arbitrary municipal/private provider sites; it was not silently expanded. This is a coverage limitation, not evidence of zero hospitals.

TypeScript/lint passed; 337 unit tests passed. Reports: artifacts/brain-facility-review.json, brain-facility-review-9b.json, brain-facility-narration.json, brain-facility-web.json. No paid AI, merge or deployment. Further work needed: faithful service-term and place preservation, reviewed provider-source coverage, and multilingual narration quality.
