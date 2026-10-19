# Larger local model comparison — 18 October 2026

Local/admin-only, unmerged. User explicitly approved downloading and testing a larger model. No paid inference, external search, or production changes.

## Configuration

RTX 5060 Laptop GPU (8,151 MiB VRAM), 15.2 GiB RAM, 31.4 GiB disk free before download. Official Ollama qwen3.5:9b-q4_K_M (6.6 GB) downloaded into the existing ignored portable runtime model directory. Source: https://ollama.com/library/qwen3.5:9b-q4_K_M

Added server-only BRAIN_OLLAMA_MODEL allowlist for the existing 4B model and this 9B model. Default remains qwen3.5:4b. No .env configuration changed. Test harness can set BRAIN_REVIEW_MODEL; no remote model or cloud fallback is permitted by this switch.

Initial warm-up took 10.23 seconds, of which 9.94 seconds was loading. Ollama reported resident size 6,402,196,107 bytes and VRAM size 5,467,222,833 bytes: partially offloaded, not wholly GPU resident. These are snapshots, not peak-memory guarantees.

## Results

Same 12 saved Kela-source questions and follow-ups across English, Finnish, Swedish and Russian:

| Model | Narrated | Validation fallback |
| --- | --- | --- |
| Qwen 4B, latest compact-answer run | 11/12 | 1/12 |
| Qwen 9B Q4_K_M | 10/12 | 2/12 |

9B: English 3/3, Finnish 2/3, Swedish 2/3, Russian 3/3 narrated. Elapsed time 8.96–14.90 seconds, median 12.80 seconds. These are narration counts, NOT factual accuracy. The larger model resolved the Russian pharmacy fallback but failed Finnish pharmacy and Swedish offline follow-ups.

Manual review found Finnish supporting-documents mistranslation and a Swedish postal address changed from the source. Its own validator accepted these. The generated Finnish retrieval query was sometimes still Swedish. Therefore the larger model is not selected as the app default and the overall feature is not merge-ready.

## Code improvements already validated

Multiple immutable passage references support claims spanning paragraphs; forged references and unsupported numbers rejected. Section hierarchy retains newcomer-specific conditions. Finnish 'Miten voin' no longer accidentally matches 'en voi'. Staged factual drafting/translation preserves server-owned evidence. Translation entity repair is bounded; focused answers have at most two claims.

317 unit tests passed. TypeScript and scoped lint passed. Twenty adversarial narration checks plus quote-only gate passed; language-entity repair stays within four calls. Four unrelated multilingual queries retrieved no saved sources; Swedish FPA alias retrieval and passage bounds passed.

Evidence: artifacts/brain-narration-9b.log, brain-narration-compact.log, brain-larger-unit.log, brain-larger-types.log, brain-larger-lint.log, brain-larger-contract.log, brain-larger-negative.log.

## Remaining

Do not merge or label production-ready. Preserve addresses/form codes and other immutable details through translation; improve independent meaning/language checks; verify Finnish query language; broaden held-out scenarios beyond this single saved source and exercise the full browser flow. No successful end-to-end four-language qualification is claimed. Existing app remains local draft with its previous model.
