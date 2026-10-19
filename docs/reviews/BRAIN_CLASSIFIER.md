# Jeffy local classifier evaluation — 16 October 2026

## Decision

Installed Jeffy 0.1.0a15 in an isolated ignored Python 3.12 environment with CPU-only PyTorch. It is a local feasibility tool, **not enabled in the search request path**. No cloud inference, database request, GPU allocation, paid service, merge or deployment was added.

The user-supplied [Jeffy project](https://github.com/nicobrenner/jeffy) is genuine. Its code is MIT-licensed; it is currently an alpha package. Its classifiers are task-specific, not zero-shot, and do not automatically route tools. The package metadata currently mentions 70 heads, while the README says 68; that inventory is not an accuracy claim for Suomihaku.

For Finnish, Swedish, English and Russian we selected only `massive_intent_{fi,sv,en,ru}`: Amazon MASSIVE voice-assistant labels, documented as CC BY 4.0 in the [upstream attribution](https://github.com/nicobrenner/jeffy/blob/main/ATTRIBUTION.md). No sentiment/news classifiers with uncertain/restricted source terms are used. The shared [multilingual MiniLM encoder](https://huggingface.co/sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2) is Apache 2.0 and pinned to revision e8f8c211226b894fcb81acc59f3b34ba3efd5f42. It supports all four languages. The English BGE-large encoder was not downloaded.

## Measured here

Twenty synthetic examples (five per language), two CPU threads, warm encoder:

- Median inference: **19.04 ms**; maximum: **24.60 ms**.
- First load including download: 50.15 seconds. This is not warm-start latency.
- Download cache approximately 500 MB including tokenizer/configuration. Python dependencies add disk/RAM overhead; the supplied 2 GB memory estimate was not validated here.
- Straight weather questions classified as `weather_query` in all four languages.
- Population questions received broad `qa_factoid`, not a population tool selection.
- Combined questions were reduced to one label; a Finnish previous-year follow-up became `news_query` with confidence 0.7973. Confidence is not calibrated evidence of correctness on our domain.
- Injection questions became unrelated labels such as `lists_remove`; this is **not an injection detector**.

These are descriptive feasibility results, not an accuracy benchmark or a held-out evaluation of a Suomihaku-trained head. The existing Brain still handles follow-up interpretation and validates bounded tool results.

## Safe local loading

The inspected wheel's multilingual NPZ files contain classifier coefficients but omit scaler arrays, despite portable-format wording. Their scaler data remains in `model.pkl`. We do not allow Jeffy's general pickle fallback on arbitrary paths.

The runner reads only four fixed bundled paths; verifies exact SHA-256 values; uses a restricted unpickler allowing only the inspected StandardScaler/numpy reconstruction types; validates 384-element finite arrays; then writes complete numeric NPZ artifacts to ignored storage. Unknown hashes/globals or incomplete artifacts fail closed. This is a compatibility conversion for reviewed vendor files, **not permission to deserialize user uploads**. Test coverage rejects an unknown executable pickle before loading it. Future package updates require reinspection, not automatic hash replacement.

Inference loads only the complete numeric pack and pinned safetensors encoder with `trust_remote_code=False`. Only `--download` permits first-time model fetching; subsequent runs use cached files. No listener, public endpoint or automatic background process is started. The process exits after evaluation. No user chat history is collected for training.

## Reproduce

From the repository root:

```powershell
uv venv --python 3.12 artifacts/jeffy-runtime
uv pip install --python artifacts/jeffy-runtime/Scripts/python.exe torch==2.14.1+cpu --index-url https://download.pytorch.org/whl/cpu
uv pip install --python artifacts/jeffy-runtime/Scripts/python.exe -r scripts/jeffy/requirements.txt
artifacts/jeffy-runtime/Scripts/python.exe scripts/brain-jeffy-review.py --download
artifacts/jeffy-runtime/Scripts/python.exe scripts/brain-jeffy-review.py --language en --text "What is the population of Helsinki?"
artifacts/jeffy-runtime/Scripts/python.exe scripts/jeffy/test_review.py
```

All dependencies are isolated from the product's npm dependency graph. Version pins are in `scripts/jeffy/requirements.txt`; package/model provenance is in `scripts/jeffy/model-provenance.json`. The detailed local results are in `artifacts/brain-jeffy-review.json`. The supplied heads and model retain their upstream licences/attribution; this is not a commercial-licensing certification.

## Before using it for routing

Create a reviewed, labelled corpus for our actual intents (population, historical weather, definitions, mixed topics, contextual follow-ups and unsupported requests) across all four languages. Split by conversation/paraphrase family to avoid leakage. Include unseen municipalities, misspellings, missing-data requests and adversarial wording. Do not reuse training examples as held-out accuracy evidence.

Train our own head, benchmark against the current Brain, calibrate abstention thresholds per language, and evaluate out-of-domain recall and false refusals. Start in shadow mode: disagreement must not change answers or grant tools. A low-confidence or context-dependent question should retain the existing bounded model path. Only enable a shortcut after it measurably saves calls without worsening answers. Prompt-injection detection, even if added as an auxiliary head, cannot replace server permissions, quotas or tool validation.
