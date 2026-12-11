# Changelog

Notable changes to Gitography are documented here. Entries focus on user-facing features, fixes, and workflow compatibility.

## 1.1.0 — 2026-12-11

### Added

- Optional `show: reviews` counter labeled **PRs reviewed**, counting each PR once in the last 365 UTC dates. Profile mode uses GitHub review contributions; selected repositories use submitted review dates, with explicit credential requirements and fail-closed coverage limits.

- Optional `show: merged_prs` counter for authored PRs merged in the last 365 UTC dates, with public/authorized-private record collection, merge-date labels, and fail-closed coverage checks. Calendar and streak semantics remain unchanged.

- `planetary` and `ribbons` language layouts, with static scenes or optional `language_motion: animated`, proportional planet areas/ribbon thicknesses, and reduced-motion fallbacks.

- Optional `language_motion: flow` for a decorative reflection across Bars and Compact, preserving the complete chart and supporting reduced-motion/static fallbacks.

- `language_motion: fill` for Bars, Compact and Pie, retaining fixed percentage labels and complete static/reduced-motion fallbacks.

- Optional Donut animations through `language_motion: orbit` or `fill`, with a synchronized 0–100% Fill counter, static defaults, and reduced-motion fallbacks.

- Optional `language_layout: pie` for a language pie chart and side legend, using the same byte shares and filters as the other layouts.

- Optional `language_layout: donut` for an annular language chart and side legend, with the same byte shares and filters as the other layouts.

- Optional `language_layout: compact` for a segmented language bar with a two-column legend, using the same byte shares as the default bars.

- Independent `show: streaks` cards for active days and current/longest streaks, with an explicit date range, available alone or composed with the annual Activity panel.
- Optional `streak_period: all-time` for profile summaries across accessible contribution history, with validated yearly collection and an unchanged annual visualization.

### Compatibility

- Existing workflow inputs and defaults remain unchanged. New counters, layouts, animations, and historical streak summaries are opt-in.

## 1.0.0 — 2026-12-09

Initial release.

### Added

- GitHub Action that generates self-contained SVG cards for profile and project READMEs, with no dependency installation required in the caller workflow.
- Composable statistics, language distributions, and activity panels, available together or as separate images with configurable section ordering.
- Stars, commits, pull requests, and issues, with explicit GitHub profile and selected-repository scopes.
- Activity covering 365 UTC dates, including partial today, with scope-specific labels and totals.
- The default static activity calendar and five alternative styles: Pulse, Firefly, Garden, City, and Constellation. Garden and City summarize weekly activity; the other styles retain daily activity representations.
- Animated and static presentation modes, with reduced-motion fallbacks for supporting viewers.
- Light and dark themes, custom titles, and background, text, accent, and border color overrides.
- Repository exclusions that remove selected repositories from every metric, and language exclusions applied before calculating byte shares.
- Explicit private-data opt-in with credential verification for supported profile and selected-repository access. Private-enabled cards display aggregate values and a visibility notice.
- Workspace-contained SVG output, preservation of the previous image on collection or publication failure, and `output_path` and `changed` Action outputs for caller workflows.
- Local CLI for fictional demo cards and public-data generation.
- Setup, credential, workflow, and appearance guides, plus a gallery of fictional examples in both themes.

### Compatibility

- The Action uses GitHub's Node.js 24 runtime. Local CLI use requires Node.js 24 or newer.
- Profile and selected-repository activity have different metric definitions and credential requirements; see the [card guide](docs/usage/CARDS.md) and [credential guide](docs/usage/CREDENTIALS.md).
- The caller workflow is responsible for scheduling generation and committing or pushing generated images.
