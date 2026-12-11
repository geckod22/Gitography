# Development guide

Use Node.js 26 for local development; Node 24 is the minimum supported version. `.nvmrc` and `.node-version` select Node 26. CI covers Node 24/26 on Linux and Node 26 on Windows; Node type definitions target version 24.

```sh
npm ci
npm run check
```

Direct development dependencies are pinned. Keep `package-lock.json`; there are no application dependencies. If npm reports `UNABLE_TO_VERIFY_LEAF_SIGNATURE` on Windows, use `NODE_OPTIONS=--use-system-ca` in the session environment while keeping TLS verification enabled.

## Commands

Optional `show=reviews` adds **PRs reviewed**, counting each PR once within the common 365-date interval. Profile scope requests GitHub's review contribution scalar through the existing profile authorization path. Repository scope uses `reviewed-prs.ts` to enumerate PRs/reviews under strict coverage limits; selected private reviews need Pull requests read. Only aggregate values reach snapshots. See [contract](METRIC_CONTRACT.md#prs-reviewed), [collection](COLLECTION.md#prs-reviewed) and [credentials](CREDENTIAL_VERIFICATION.md).

Optional `show=merged_prs` adds authored PRs merged within the common 365-date UTC interval. `card-data.ts` collects it separately through `merged-prs.ts`, without altering contribution counters, calendars or streaks. Profile scope uses GraphQL records and repository scope uses REST pulls; private profile use needs verified profile-reading and repo access. Only aggregates enter the snapshot. See [contract](METRIC_CONTRACT.md#merged-prs), [collection](COLLECTION.md#merged-pull-requests), and [credentials](CREDENTIAL_VERIFICATION.md).

Language cards support `bars` (default), `compact`, `donut`, `pie`, `planetary`, and `ribbons`. Motion defaults to `static`. Fill supports Bars/Compact/Donut/Pie; Orbit supports Donut; Flow supports Bars/Compact; `animated` supports Planetary/Ribbons. Only Donut Fill has a progress counter. Planet areas and ribbon thicknesses represent byte shares; orbit geometry, traveling waves and moving reflections are decorative. All layouts reuse the same collection, filters, visibility notices and composition, with complete static/reduced-motion fallbacks. See [rendering](RENDERING.md#languages-and-calendar) and [local generation](CLI.md#language-layouts).

| Command | Purpose |
|---|---|
| `npm run lint` | ESLint for source, scripts, and tests |
| `npm run typecheck` | Check runtime-neutral core and Node/Action types |
| `npm run build` | Ignored development ESM bundles and the versioned Action CJS bundle |
| `npm run build:action` | Regenerate `action/index.cjs` from source |
| `npm run check:action` | Verify bundle freshness without modifying it |
| `npm test` | Build and run the Node test suite |
| `npm run check` | Bundle freshness, lint, typechecks, builds, and tests |
| `npm run cli` | Show local SVG generator help |

See [local generation](CLI.md), [CLI output behavior](FILESYSTEM.md), and [Action distribution](DISTRIBUTION.md). Version the regenerated Action bundle with source changes; do not commit development `dist/`, `node_modules/`, secrets, `.cache/`, or personal notes.

## Structure and boundaries

- `src/core/`: runtime-neutral configuration, public card collectors, result contracts, and SVG renderers.
- `src/node/`: local CLI, collection entry points, and atomic file output.
- `src/action/`: runner inputs, capability verification, guarded publication, and outputs.
- `scripts/`: build and validation tools.
- `tests/`: contracts, fixtures, collectors, renderers, filesystem checks, and distribution smoke tests.

Keep core independent of all adapters. Node-specific APIs belong in the adapters. Typechecks, ESLint import restrictions, and neutral bundle checks enforce these boundaries. Existing Node collection entry points re-export shared core collectors.

Credentials and private-data policy are separate from visual configuration. The Action receives one token per invocation and never reads local `.env` variables. CLI public profile collection reads `GITOGRAPHY_TOKEN` and requires the explicit `--public-token-only` operator declaration; see the [CLI credential instructions](CLI.md#live-public-profile). Use the approved [scope contract](METRIC_CONTRACT.md) for all metrics.

## Implementation references

The optional Activity streak summary defaults to the existing 365-date calendar without new collection. Profile users can opt into historical summaries with `streak_period=all-time`, collecting validated yearly calendars with the same verified credential while keeping the visualization annual. See [summary rendering](RENDERING.md#streaks-panel) and [metric semantics](METRIC_CONTRACT.md).

Activity rendering supports the default static calendar plus pulse, firefly, garden, city, and constellation styles with animated/static modes. All use the same collected calendar, scope, and dimensions; garden and city aggregate dates into Sunday-start weeks. See [activity rendering](RENDERING.md#activity-motion) and [local style generation](CLI.md#activity-styles). New rendering behavior still requires actual GitHub README verification in addition to offline tests.

Use [AGENTS.md](../../AGENTS.md) for agent instructions and the English project-content policy. Shared option definitions are in [configuration](CONFIGURATION.md), metric semantics in [metric scopes](METRIC_CONTRACT.md), and completeness/timestamps/errors in [the data model](DATA_MODEL.md).

The [credential guide](CREDENTIAL_VERIFICATION.md#validation-coverage-and-limits) records current authorization and coverage limits. Distinguish offline tests from live GitHub runner verification. Run CI for every snapshot being published.

The [manual validation workflow](../../.github/workflows/action-validation.yml) runs the committed bundle without installing or rebuilding it. The [publication template](workflows/update-cards.yml) is inactive until explicitly copied into .github/workflows/.

| Reference | Scope |
|---|---|
| [Action adapter](ACTION_INTERNALS.md) | Runner inputs, outputs, redaction, and publication boundaries |
| [Credential verification](CREDENTIAL_VERIFICATION.md) | Identity/scope evidence, private access, and coverage limits |
| [Configuration](CONFIGURATION.md) | Normalization and access-policy contracts |
| [Metric contract](METRIC_CONTRACT.md) | Scope and attribution rules |
| [Collection](COLLECTION.md) | API decoding, pagination, and failure handling |
| [Data model](DATA_MODEL.md) | Snapshots, completeness, and timestamps |
| [Rendering](RENDERING.md) | Panels, composition, formatting, and accessibility |
| [Filesystem output](FILESYSTEM.md) | Atomic replacement, concurrency, and platform limits |
| [Distribution](DISTRIBUTION.md) | Reproducible Action packaging |
| [Validation](VALIDATION.md) | Offline checks and manual GitHub workflow |
| [CLI](CLI.md) | Local demo/live generation and example maintenance |
