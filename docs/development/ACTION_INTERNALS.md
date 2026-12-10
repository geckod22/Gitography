# GitHub Action interface

`action.yml` defines the Action interface. Input reading, public generation, automatic profile credential checks, and explicitly authorized private aggregates are implemented in `src/action/`. The self-contained entry point `action/index.cjs` is now generated and versioned; callers do not need to install dependencies or build it. See [ACTION_DISTRIBUTION.md](DISTRIBUTION.md) for packaging and [credential verification](CREDENTIAL_VERIFICATION.md) for supported credentials and coverage limits.

## Common inputs

The Action uses the same names, values, and defaults as the shared schema in `src/core/config.ts`. See [configuration](CONFIGURATION.md) for allowed values and [metric contract](METRIC_CONTRACT.md) for metric meanings.

| Input | Default when omitted | Contract |
|---|---|---|
| `username` | Required | Explicit GitHub login; not inferred from the triggering actor or repository owner |
| `scope` | `profile` | Explicit profile/repository semantics; never inferred from filters or credentials |
| `repositories` | Unset | Required comma-separated selection in repository scope; rejected in profile scope |
| `exclude_repos` | Unset | Repository scope only; removes selected repositories from all metrics and must leave a nonempty selection |
| `exclude_languages` | Empty | Exclude supported language names before calculating shares |
| `period` | `last-year` | Exactly 365 UTC dates, including partial today |
| `theme` | `github-dark` | Shared dark/light palette |
| `language_layout` | `bars` | Bars, Compact, Donut, Pie, Planetary or Ribbons; only affects a requested Languages panel |
| `language_motion` | `static` | Static for all; fill for Bars/Compact/Donut/Pie; orbit for Donut; flow for Bars/Compact; animated for Planetary/Ribbons; does not add languages to show |
| `activity_style` | `calendar` | Calendar, pulse, firefly, garden, city, or constellation appearance; only affects a requested Activity panel |
| `activity_motion` | `animated` | Animated or static activity; calendar remains static |
| `streak_period` | `last-year` | Streaks panel period; all-time profile cards collect yearly calendars with the same verified credential |
| `bg`, `text`, `accent`, `border` | From theme | Six hexadecimal digits without `#` |
| `show` | `stars,commits,prs,issues` | Ordered counters and optional languages/activity/streaks panels |
| `title` | Scope-specific | Plain text, up to 80 Unicode code points |

No additional refresh, timezone, demo, private-token list, or CLI `public-token-only` input is introduced.

## Empty values and normalization

GitHub exposes JavaScript Action inputs through `INPUT_*` environment variables. The implemented reader validates them; metadata `required: true` does not perform runtime enforcement by itself.

- Trim input values at the adapter boundary. Reject blank `username`.
- Blank optional values mean unset at this Action boundary. Omit blank `repositories`, `exclude_repos`, color overrides, and `title` before calling the shared validator. Otherwise empty runner values would incorrectly conflict with profile scope or defeat the theme/title defaults.
- Apply declared defaults to blank `scope`, `period`, `theme`, `language_layout`, `language_motion`, `activity_style`, `activity_motion`, `streak_period`, `show`, `include_private`, and `output`; blank language exclusions mean an empty list.
- This boundary cannot reliably distinguish omitted values from explicit empty strings after runner defaults/environment injection. It does not change the stricter direct common parser: a nonblank repository selection/exclusion in profile scope must still fail, and nonblank invalid values must never be silently ignored.
- For credentials, a missing workflow input receives the metadata default `${{ github.token }}`. A blank token reaching the adapter means no usable credential; do not read the CLI `.env` or invent another token fallback. Reject collection that requires a credential when none is usable.

Booleans are strings at this boundary. After trimming, `include_private` accepts exactly `true` or `false`; other spellings or numeric values are invalid.

## Personal inputs and trust boundaries

| Input | Default | Contract |
|---|---|---|
| `token` | `${{ github.token }}` | Use a workflow Secret when another credential is needed; sufficient access depends on the scope and requested data |
| `include_private` | `'false'` | Explicit authorization to include accessible private aggregates, subject to capability/coverage verification |
| `output` | `assets/gitography.svg` | Relative SVG path confined to the checked-out `GITHUB_WORKSPACE` |

Keep these inputs outside normalized visual/metric configuration. The automatic token is not automatically sufficient for a whole profile or other private repositories. Public metadata/repository requests remain unauthenticated. Public profile activity requires authenticated, verifiable classic/OAuth scopes with no private access; private profile activity requires an authenticated same-user profile-reading credential. Selected private repository access is checked on every required endpoint. Full private owned stars/language coverage has separate requirements. The adapter fails closed when the requested capability cannot be established; `include_private=false` is never used as proof that a credential is public-only. The input wrapper is redacted and the runner masks the secret before validation; only authorized calls receive it. No capability decision relies on an environment variable name or token prefix alone. See [ACTION_CREDENTIALS.md](CREDENTIAL_VERIFICATION.md).

Private SVGs are aggregate-only under the approved scope contract. Never emit private repository names, titles, commit details, or credentials in SVGs/logs/outputs. No automatic merging, selection, or revocation of local test credentials occurs here.

Output containment is stricter than the local CLI: absolute paths, parent traversal, and links/junctions beneath the canonical workspace are rejected, including links that currently point inside it. Windows-style absolute/traversal syntax is rejected on all platforms. Workspace ancestors and destination types are checked before collection and again at temporary creation/publication/cleanup boundaries through the shared writer's optional guard. This assumes an isolated runner workspace; path checks are not a filesystem sandbox against hostile concurrent directory replacement.

The adapter preserves the previous file on collection or SVG publication failure and does not create directories for rejected/failed collection. Byte-identical output is not replaced. The existing `GITHUB_OUTPUT` runner command file must be separate, regular, writable, and not hard-linked; it is opened before API requests and receives both output lines after successful generation. No legacy stdout `set-output` commands are used. A command-file write/close failure can occur after the new valid SVG has been published; SVG publication and runner communication are not a cross-file transaction.

Logs use escaped runner commands, mask the supplied token, and never forward raw upstream/filesystem exceptions. Generated SVGs and output paths containing the supplied credential are rejected, including the SVG-escaped form. The process entry point reports a failed step with exit status 1; it rejects execution outside an explicit `GITHUB_ACTIONS=true` context. No local credential environment fallback is read.

Checkout, scheduling, commit, and push belong to the caller workflow; the Action itself only generates the SVG and does not grant itself repository write permissions.

## Caller workflows

See [workflow setup](../usage/WORKFLOWS.md) for the manual validation workflow, repository Secrets, an inactive scheduled/manual publication template, commit/push permissions, and Action source access. The validation workflow never commits or pushes generated cards.

## Outputs

Outputs are strings written only after a successful generation/publication:

| Output | Meaning |
|---|---|
| `output_path` | Workspace-relative SVG destination with forward slashes; never an absolute machine path |
| `changed` | `'true'` when the final SVG bytes differ from the prior destination or no file existed; `'false'` for identical bytes |

`changed` describes file bytes, not only metric values. Updated observation timestamps can change the SVG even if counts stay the same. Collection/rendering/publication failures publish no success outputs and do not produce a replacement partial image. Runner command-file failures have the separate boundary described above.

## Runtime and distribution

The metadata selects GitHub's `node24` JavaScript Action runtime, matching the minimum supported Node version. Local development remains Node 26. Setting up a different Node version in the caller's workflow is not the mechanism for choosing this Action runtime.

`runs.main` points to the self-contained CommonJS bundle `action/index.cjs`, relative to the Action repository. It is intentionally included in Git; development `dist/` remains ignored. Regenerate it with `npm run build:action`. `npm run check` checks its bytes against an in-memory build before any normal build can overwrite it. Callers need neither npm installation nor source files. The ignored `dist/action/index.js` remains a development ESM bundle. See [ACTION_DISTRIBUTION.md](DISTRIBUTION.md). Packaging does not create a release tag or choose a project license.

## Testing

Tests cover input/default normalization, credential separation, output containment, links and hard-link aliases, command-file validation, expected failures, output preservation, private scope requirements, redaction, and isolated execution of the bundled Action. Live validation and current coverage limits are described in [the workflow guide](VALIDATION.md) and [credential guide](CREDENTIAL_VERIFICATION.md).

References: [GitHub Action metadata syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/metadata-syntax), [workflow commands and environment files](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands).
