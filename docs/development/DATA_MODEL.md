# Shared collection result model

Implemented in `src/core/results.ts`. This model connects collectors and SVG rendering; it does not make API calls or implement persistence.

## Snapshot envelope

When explicitly requested for a profile Streaks panel, `metrics.activityHistory` is an optional measured result containing historical active-day/streak aggregates and its own from/to range. Default annual fields remain unchanged. Snapshot completeness maps the `streaks` section to its annual `activity` source or to this historical result. No separate `metrics.streaks` value is stored. Historical raw daily responses are not retained in the snapshot; source/visibility policy and observation timestamps follow the same profile authorization path as the annual calendar.

`DataSnapshot` records schema version 1, the public account login, explicit scope, activity definition, visibility/cache policy, collection timestamp, activity period, selected repository count, overall status, and individual metrics. It excludes credentials, repository identities, raw API responses, and configuration input. Private repository names must not be introduced through additional diagnostic fields.

Activity definitions are `github-profile-contributions` and `selected-repository-activity`, tied to the normalized configuration scope. Stars and language bytes are current snapshots; commits, PRs, issues, and daily activity describe the activity period. Do not treat stars or language bytes as annual activity.

The envelope checks scope/policy consistency and preserves isolated personal caching for authorized private data. It does not produce cache keys, re-verify credential evidence, or implement cache storage.

`metrics.merged_prs` is an optional `MetricResult<number>` for backward compatibility with existing schema-version-1 snapshots. Collectors set it only when requested; a missing value renders as unavailable and prevents a requested metric from being marked complete. It stores only an aggregate and provenance, not PR IDs, repository names or raw timestamps. Its observation source is GraphQL for profile scope or REST for repository scope. The shared interval is applied to merge dates, independently of the PR opening counter and calendar.

`metrics.reviews` is also an optional `MetricResult<number>` in schema version 1. It is present only when requested, uses the common annual interval, and stores the number of unique PRs reviewed under the declared scope, with GraphQL (profile) or REST (repositories) provenance. Missing values are unavailable, never zero. No review text, PR/repository IDs, authors or raw dates enter snapshots. Review events are not inserted into the activity calendar.

## Period and observation timestamps

`createActivityPeriod` uses an injected Date rather than reading the clock internally. The period contains 365 UTC dates: today and the previous 364 dates. `from` is midnight UTC on the first date, `to` is the collection instant, and `todayPartial` is true. Leap days and year transitions do not change the number of dates.

`collectedAt` describes snapshot assembly. Every available metric also has `provenance.source` (REST or GraphQL) and `observedAt`. A snapshot cannot contain observations later than its collection time. Old observations are retained, not silently relabeled as fresh. Cache adapters must preserve the original snapshot period and timestamps when serving a previous result; do not rebuild old activity under today's period. Collectors must establish that period metrics actually cover the declared boundaries before constructing the snapshot. A timestamp alone cannot prove coverage.

## Metric states

| State | Value | Issues | Meaning |
|---|---|---|---|
| `complete` | Valid measured value, including zero | Empty | Collector established required coverage |
| `partial` | Valid observed sample | One or more controlled issue codes | Coverage incomplete; do not present as an exact total |
| `unavailable` | null | One or more controlled issue codes | No usable result; do not substitute zero |

Unrequested metrics use `unavailable` with `not-requested`. The snapshot status considers only sections in normalized `show`: complete when all requested metrics are complete, unavailable when none have usable values, otherwise partial. Unrequested sections do not downgrade a complete requested result. This is result completeness, not HTTP status or overall Action exit behavior; those policies belong to the adapters.

Counts are nonnegative safe integers validated by `countValue`. Language data stores canonical fetched names and byte counts, not percentages; arbitrary valid fetched language names are supported independently of the exclusion registry. `languageBytesValue` rejects duplicate names and invalid bytes. Normalization, exclusions, sorting, and percentage denominators remain collector/calculation responsibilities.

`calendarValue` requires one count for every period date, including zero days; it rejects missing/extra dates and derives the total from validated daily counts. It does not assume that profile calendar totals equal commits + PRs + issues, because GitHub includes other contribution types. Repository calendars follow their separately documented activity definition.

## Controlled errors

`COLLECTION_ISSUES` defines safe codes and English messages: not-requested, permission-denied, rate-limited, timeout, upstream-error, invalid-response, pagination-limit, coverage-unknown, and unsupported-metric. Do not embed upstream error strings, tokens, private names, URLs, or request headers. A partial result must have a reason and cannot use not-requested as that reason.

Rendering must distinguish an observed partial sample from a complete total. Preserving the last valid Action file is an adapter responsibility; this model does not convert upstream failures into successful zero-valued metrics.

## Trust boundary

These are internal TypeScript types and constructors, not a complete runtime decoder for untrusted GitHub/cache JSON. `measuredMetric` is a generic wrapper; use the appropriate value validator first. Collectors must map API records into known value shapes and verify coverage, period, identity, visibility, and semantics. `createDataSnapshot` expects trusted typed metric inputs and does not sanitize arbitrary extra properties supplied by untrusted objects. Do not pass raw upstream/cache JSON directly into it.

Production collectors validate API responses separately from these constructors. Changes to scope, visibility, or result schema must preserve explicit validation before rendering or reusing a result.
