# Database blueprint

This is a design contract, not deployed DDL. Introduce tables only at their milestone through Prisma migrations (raw SQL for pgvector/indexes). Use UUID internal IDs, UTC timestamptz audit fields, foreign keys and explicit unique constraints. Source identifiers remain strings, never assumed globally unique integers.

## Source and import records

source: id, key (unique), publisher, authority_kind, canonical_host, allowed_hosts, use_mode (full/quote/link/disabled), licence_url, attribution, policy_checked_at, enabled.
Authority and use permission are independent. Government/public-service/independent are distinct; fixture is an environment marker.
dataset: id, source_id, external_id, title by language, endpoint, schema_version, selected_dimensions, expected_unit, refresh_policy. Unique(source_id, external_id).
sync_run: id, dataset_id, status, started/finished_at, counts, sanitized error_code, checkpoint, lease_owner/lease_until.
dataset_version: id, dataset_id, upstream_revision, content_hash, retrieved_at, source_updated_at (nullable), status staging/validated/published/rejected; unique(dataset_id, content_hash).
dataset.current_version_id points to one complete published version. Use transactional pointer swap after validation; cache keys include version.
Raw responses: optional object key/hash in private storage with retention, licence and size limits. Small fixtures in tests; do not dump unlimited JSON into Postgres.
Cursor advances only after the data it covers commits. Unique run/record keys make retries safe. A single job lease per dataset prevents conflicting publication; expired leases are recoverable.

## Statistics: exact values, not embeddings

dimension: dataset_id, provider_code, labels by language, semantic_role (period/geography/measure/etc.).
dimension_member: dimension_id, provider_code, labels, sort_order; unique(dimension_id, provider_code).
observation: dataset_version_id, canonical_dimension_key, dimension_codes JSON, numeric_value NUMERIC nullable, raw_value, status observed/missing/suppressed/not_applicable, unit, reference_period.
Unique(version_id, canonical_dimension_key); create dimension key by sorted provider-code pairs, not localized labels.
Preserve decimals without floating-point rounding in storage/transport (decimal strings acceptable); format only at UI.
Index selected geography/period/indicator queries; materialize hot dimensions as columns when justified, not a different table per year.
A status that is not observed must not silently become numeric zero. Distinguish 0 people from missing people.
Record area-boundary/classification versions and population reference date; do not sum overlapping geographies or mix annual and monthly values.
Revision policy: keep current + previous published version initially; document additional retention by cost/need. Compare corrected historical periods, not only newest year.

## Public services

organization(source_id, external_id, names); service(source_id, external_id, publication_status, source_version); service_text(service_id, language, name, summary, description, conditions, instructions); channel(source_id, external_id, kind, public_url, phone/opening_hours/address data); service_channel(service_id, channel_id, relation metadata); service_area(service_id, area_code).
Unique source/external IDs and service/language. Preserve language from payload.
Fee type Free/Charged is a flag, not a numeric euro amount. Do not populate a fee amount without explicit supported evidence.
Preserve source coordinate system; transform only with verified conversion tests before drawing maps.
Archived/deleted service records disappear from current public results; retain minimal tombstone/audit metadata as permitted.

## Documents and search

document: source_id, external_id/canonical_url, language, title, canonical_document_id.
document_version: document_id, content_hash, published_at, effective_from/to if supplied, fetched_at, validated_at, expires_at/hard_stale_at, use_policy_version, status, public_citation_url.
passage: document_version_id, stable section/sentence IDs, permitted text, lexical tsvector, embedding vector, embedding_model and dimensions.
Versions distinguish law publication, commencement and consolidation; do not infer one date from another.
One embedding index uses one compatible model/dimension contract. Migrations/re-embedding cannot mix incompatible vectors.
answer_cache: normalized query hash, language, non-personal scope, answer schema version, model/prompt version, evidence/version dependencies, expires_at. Cache invalidation follows source/policy changes.

## Accounts and commerce

Auth.js-compatible User, Account, Session and VerificationToken models at M4.
business: owner-visible name, description, Finnish business ID as string, registration verification status and evidence/checked_at; no claim of verification from Google login alone.
membership: business_id, user_id, role; unique pair. Start with one owner, model membership to support later delegation.
listing: business_id, draft/public slug, title/body, category, area, destination URL, starts/ends_at, state, approved_revision_id.
listing_revision: versioned content/media and moderation status. Edits to approved content cannot bypass review by overwriting the published revision.
asset: business_id, object_key, content type, verified size/hash, scan/validation state; no arbitrary bucket-wide access.
subscription: business_id, unique stripe_customer_id/subscription_id as appropriate, status, paid_through, slot_quantity, reconciliation time.
slot_assignment: subscription_id, slot_number, listing_id; unique(subscription_id, slot_number), unique(listing_id).
stripe_event: unique provider event ID, state pending/processing/processed/failed, lease_until, attempts, sanitized error; processed timestamp only after durable effects.
audit_event: actor, action, target, timestamp, safe diff; no secrets or full private queries.

Publication transaction locks entitlement state, verifies membership/approval/payment/end time, and allocates a free slot. Atomic constraints and retry handling protect concurrent requests. A subscription quantity reduction must deterministically retain selected listings and unpublish overflow; see marketplace policy.

## Cost and job controls

budget_period: currency/provider/window key, limit, spent, reserved.
budget_reservation: unique request ID, period ID, estimated upper bound, settled amount, state, expiry and provider request ID.
Reserve under transaction/row lock before dispatch; sum spent+reserved cannot exceed limit. Daily and monthly reservation succeeds atomically or neither succeeds. A database failure denies new paid work.
rate_limit_bucket and job_lease provide shared throttling/concurrency. Do not convert uncertain provider timeout into a free reservation release without reconciliation.
All money uses integer minor/micro units with explicit currency; never add USD and EUR without recorded conversion assumptions.

## Access

Web read role cannot alter schema. Import role writes only relevant staging/source tables. Migration owner uses direct DB connection only in controlled release/local migration. Sensitive account tables are never exposed to AI tools.
Index foreign keys, unique external keys, publication filters and actual access paths; use query plans when load justifies tuning. No speculative index for every JSON field.
