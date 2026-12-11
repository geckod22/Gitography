# Shared configuration options

Option definitions and implementation defaults for the GitHub Action and local CLI. The schema is implemented in src/core/config.ts. See [Action credentials](CREDENTIAL_VERIFICATION.md), [composition](RENDERING.md), and [metric scopes](METRIC_CONTRACT.md).

## Common options

Use identical names and meanings in CLI configuration and Action inputs.

| Option | Allowed values / format | Default | Purpose |
|---|---|---|---|
| `username` | GitHub account login, without @ or URL | Required | User whose activity is measured |
| `scope` | `profile`, `repositories` | `profile` | Explicit metric source and scope |
| `repositories` | Comma-separated `owner/name` values | Required for repository scope; absent for profile scope | Explicit repository selection, including repositories owned by others when accessible |
| `exclude_repos` | Comma-separated `owner/name` values | Empty | Remove selected repositories from every metric; repository scope only |
| `exclude_languages` | Comma-separated GitHub language names | Empty | Remove languages from byte totals and percentage denominators |
| `period` | `last-year` | `last-year` | Exactly 365 UTC calendar dates including partial today |
| `theme` | `github-dark`, `github-light` | `github-dark` | Base color palette |
| `language_layout` | `bars`, `compact`, `donut`, `pie`, `planetary`, `ribbons` | `bars` | Layout of the requested Languages panel; does not add it to show |
| `language_motion` | `static`, `orbit`, `fill`, `flow`, `animated` | `static` | Fill for Bars/Compact/Donut/Pie; Orbit for Donut; Flow for Bars/Compact; animated for Planetary/Ribbons |
| `activity_style` | `calendar`, `pulse`, `firefly`, `garden`, `city`, `constellation` | `calendar` | Appearance of the requested Activity panel |
| `activity_motion` | `animated`, `static` | `animated` | Motion for animated activity styles; calendar stays static |
| `streak_period` | `last-year`, `all-time` | `last-year` | Streaks panel period; all-time requires profile scope and streaks in show |
| `bg` | Six hexadecimal digits, without # | From theme | Background override |
| `text` | Six hexadecimal digits, without # | From theme | Text override |
| `accent` | Six hexadecimal digits, without # | From theme | Accent override |
| `border` | Six hexadecimal digits, without # | From theme | Border override |
| `show` | Ordered comma-separated IDs: `stars`, `commits`, `prs`, `merged_prs`, `reviews`, `issues`, `languages`, `activity`, `streaks` | `stars,commits,prs,issues` | Visible metrics/sections and their order |
| `title` | Plain text | Scope-specific title | Optional heading; never replaces the required scope/period label |

`languages`, `activity`, and `streaks` are composable sections, not additional commit-like counters. An overview-only default keeps the first card compact. Current dimensions, grouping, ordering, and the six-row language display limit are documented in [COMPOSITION.md](RENDERING.md) and [LANGUAGES.md](RENDERING.md); they are not configurable inputs.

## Selection and aggregation rules

- Repository scope requires a nonempty explicit `repositories` list. It never implicitly scans all private repositories or changes scope based on credentials.
- Profile scope rejects both repository selection and repository exclusions. Stars/languages in this scope use the user's owned repositories under the applicable visibility policy; profile activity may include contributions to other owners' repositories.
- Repository scope computes repository-derived metrics over the effective selection (`repositories` minus `exclude_repos`). The username still identifies the activity author, not necessarily the repository owner.
- Every excluded repository must belong to the selection; reject mismatches rather than silently accepting a typo. If exclusions remove the whole selection, reject the production configuration as empty.
- Repository identities are case-insensitive; remove duplicates and normalize them consistently. Lists are comma-separated, with whitespace trimmed around entries. Reject empty list entries in explicitly supplied nonempty lists.
- Commit identity in repository scope is the pair of repository identity and SHA. The same SHA in two selected repositories is counted once per repository, reflecting repository activity rather than unique commits across the account. Document this when selecting forks or mirrors.
- Forks are excluded from language byte calculations by default in either scope. Explicitly selecting a fork still includes its stars and eligible default-branch activity; do not silently drop the whole selected repository.
- Apply language exclusions before computing percentages. Language exclusions do not affect commits or the calendar. The shared schema validates language exclusions against its explicit supported-name registry; do not guess spelling from user input.

## Initial bounds and normalization

These conservative defaults bound configuration size; they do not guarantee that API collection fits within quotas. Revisit based on measurements, not silently during a request.

- At most 20 distinct selected repositories and 20 excluded repository entries.
- At most 20 excluded language names.
- At most 9 distinct `show` entries; remove duplicate IDs while preserving order and reject unknown IDs. Require at least one visible element.
- Custom titles: 1–80 Unicode code points after trimming outer whitespace. Escape for SVG output; never treat titles as markup.
- Normalize valid hexadecimal colors to lowercase. Explicit overrides take precedence over the selected theme.
- Reject unknown options. Pass language names such as C++ and C# as literal input values.
- The timezone is fixed to UTC in the first version, not configurable. Credentials and visibility policy are configured separately from visual options.
- The renderer uses the fixed width and bounded heights documented in [COMPOSITION.md](RENDERING.md).

## Personal Action/CLI adapter options

These are separate from visual configuration.

| Option | Format | Default | Purpose |
|---|---|---|---|
| `token` | Secret injected through the environment/Action secret input | Automatic Action token where sufficient | Credential appropriate to the chosen scope |
| `include_private` | Explicit boolean | `false` | Opt in to authorized private collection in personal mode |
| `output` | Local output path | `assets/gitography.svg` | Generated SVG destination |

Never serialize a token into URLs, SVGs, logs, or generated configuration examples. The Action interface is defined in [ACTION.md](ACTION_INTERNALS.md); runtime input reading/public output handling are implemented; credential use and permission verification are implemented for the combinations in [ACTION_CREDENTIALS.md](CREDENTIAL_VERIFICATION.md).

## Action example

```yaml
with:
  username: example
  scope: repositories
  repositories: example/app,example/archive
  exclude_repos: example/archive
  show: stars,commits,languages,activity
```

This measures only example/app and labels activity as Selected repositories.

## Implemented schema details

`CONFIG_SCHEMA` exposes option descriptions, defaults, choices, and list/title limits. `NormalizedConfig` discriminates profile and repository scopes; `ConfigurationError` identifies the affected option without echoing raw input. Titles remain plain text until the renderer escapes them. Explicit empty scalar values are invalid rather than silently replaced by defaults.

The initial language exclusion registry supports: C, C++, C#, CSS, Go, HTML, Java, JavaScript, Jupyter Notebook, Kotlin, Lua, PHP, Python, Ruby, Rust, Scala, Shell, Swift, TypeScript, Vue. Matching is case-insensitive and returns canonical names; aliases are not accepted. This is a supported subset, not the full GitHub Linguist registry. Extend it explicitly with documentation and tests as needed. It limits exclusion configuration, not which languages may appear in fetched data.

Dark palette: background `0d1117`, text `c9d1d9`, accent `58a6ff`, border `30363d`. Light palette: background `ffffff`, text `1f2328`, accent `0969da`, border `d0d7de`.

`configurationFromActionInputs` accepts common inputs only. The personal Action input reader extracts token, output, and visibility inputs separately before invoking it. The planned runner boundary maps blank optional inputs to documented defaults/unset values as specified in [ACTION.md](ACTION_INTERNALS.md); direct common parsers remain strict about present repository options and invalid values. Credential authorization is not performed by this common schema.

## Access policy and personal inputs

Implemented in `src/core/access.ts`, independently from `NormalizedConfig`:

- `personalInputOptions` extracts `token`, `include_private`, and `output`, leaving common inputs for the existing validator. Private opt-in accepts only the strings true/false, defaults to false, and is never inferred from token presence. The runner injects the default Action token through the declared input; the core does not discover it. Output validation here checks only a nonempty control-free string; the local Node output adapter now implements path/destination validation and atomic replacement (see [CLI_OUTPUT.md](FILESYSTEM.md)); the Action adapter adds workspace containment as documented in [ACTION.md](ACTION_INTERNALS.md).
- `GitHubCredential` keeps the secret in a private field and redacts JSON, string conversion, and ordinary inspection. Authorization headers may be created only for HTTPS api.github.com without embedded URL credentials. Those headers intentionally contain the secret for transport; never log them, follow untrusted redirects with them, or serialize them into a cache. This wrapper does not introspect scopes or verify permissions.
- `collectionAccessPolicy` takes the normalized common configuration plus a trusted environment, explicit private opt-in, and observed credential evidence. It returns no token. Public collection refuses credentials not verified public-only, including in personal mode. A profile activity request also requires verified profile API access. Personal public repository collection may run without credentials; later collectors must still reject private records.
- Private profile activity requires verified private-profile capability. Private stars/languages additionally require verified private-owned-repository coverage; read:user alone does not establish that. Private repository scope requires verified access for every effective selected repository, including selected public repositories in a mixed selection. Excluded repositories are not required. A single failing requirement blocks private collection rather than silently downgrading it.
- Profile scope allows the calendar's already-public anonymous counts; repository scope never adds these. Private collection is marked `isolated-personal`, never for public cache storage. Actual cache storage and isolation keys are not implemented in this step.

`CredentialEvidence` is an internal capability record, not accepted from visual configuration or Action inputs. Its booleans and repository set are not cryptographic proof or live GitHub checks. Adapters must construct it from appropriate API verification and bind it to the actual credential and target account. The personal Action now does so for the combinations in [ACTION_CREDENTIALS.md](CREDENTIAL_VERIFICATION.md); expiry, revocation, organization restrictions, and incomplete coverage still fail collection. Never merge evidence from different credentials or treat a successful aggregate query as proof of private repository coverage.
