# Metric scopes and configuration contract

This document defines the metric contract for configuration, collection, rendering, and documentation.

## Two explicit modes

Use the same `scope` option in CLI options and Action inputs. Allowed values are `profile` and `repositories`; the default is `profile`. The user must choose a scope explicitly when changing metric semantics. Never switch modes automatically because exclusions or credentials are present.

| Behavior | `scope=profile` | `scope=repositories` |
|---|---|---|
| Display name | GitHub profile | Selected repositories |
| Activity source | GitHub profile contribution data | Direct collection from selected, accessible repositories |
| Calendar | GitHub contribution calendar | Daily repository activity: commits + PRs opened + issues opened |
| Commit meaning | GitHub commit contributions | Commits on the default branch associated with the requested primary author |
| Commit date | GitHub contribution date | Committer timestamp, grouped by UTC date |
| PR/issue meaning | GitHub profile contribution semantics | Records opened by the requested user, grouped by creation date |
| Anonymous private profile counts | Calendar includes counts the owner already shares publicly | Never added; they cannot be attributed to selected repositories |
| `exclude_repos` | Rejected with an explanation directing the user to repository scope | Removes the repository from every metric, including all activity |
| Private records | Personal mode only with explicit opt-in and adequate profile authorization | Personal mode only with explicit opt-in and authorization for selected repositories |

The repository calendar is not a filtered copy of the GitHub contribution calendar. Do not label its totals as GitHub contributions or claim identical eligibility rules. It initially excludes reviews, repository creation, account creation, and co-author trailer interpretation. Deduplicate commit SHAs within each repository; a SHA appearing in two selected repositories counts once per repository.

The period contains exactly 365 UTC calendar dates: today plus the previous 364 dates. Today is partial and ends at collection time. All period-based metrics use the same boundaries. Stars and language bytes remain current snapshots, not activity-period counts.

## Merged PRs

`merged_prs` is an optional overview counter for PRs authored by `username` with `mergedAt`/`merged_at` in the common 365-date UTC interval, inclusive of the collection cutoff. Any target branch and merger are eligible; opening before the interval is allowed. Closed-but-unmerged PRs are excluded. `prs` keeps its existing semantics, and merged events are never added to calendars or streaks. No merge rate is inferred from counters covering different PR cohorts.

Profile scope counts authored PR records visible through the API across repository owners. Public mode is public-only; private profile mode requires same-user classic profile-reading plus repo access and counts only credential-visible records. Anonymous restricted contribution counts cannot be attributed to merged PRs and are not added. No complete-private-history claim is made. Repository scope counts only the effective selection, including forks; exclusions happen before requests. Deduplication identity is base repository plus PR number; conflicting/repeated records during pagination fail rather than inflate totals.

Both sources descend by update time, validate `created <= merged <= updated`, and filter by merge time. Reaching an update older than the interval proves later records cannot contain eligible merges. Otherwise every page must be read within the documented bound. Caps, malformed identities/timestamps, missing coverage and denied endpoints reject generation, preserving the previous output. APIs are not an atomic snapshot; changes during pagination may require a rerun.

## PRs reviewed

`reviews` is an optional overview counter labeled **PRs reviewed**, counting each PR once in the common 365-date UTC interval. Profile scope uses `totalPullRequestReviewContributions` with explicit `from`/`to`, following GitHub review contribution eligibility and visibility. Repeated reviews on the same PR do not increase that contribution total. It uses existing public-only or same-user private profile authorization, without requiring PR-record access or adding anonymous restricted counts to the scalar.

Repository scope counts each selected base repository/PR number once when any non-pending review by `username` has `submitted_at` within the inclusive interval. PR author, opening date, state and target branch do not filter eligibility. Submitted APPROVED, CHANGES_REQUESTED, COMMENTED and DISMISSED reviews qualify; standalone comments and pending reviews do not. Deleted authors cannot be attributed. Exclusions apply before collection, including forks as eligible selections.

All PR pages and their review pages must complete. Creation/update dates do not establish review coverage. Duplicate identities, denied requests, malformed responses, pagination caps and request caps reject generation. Profiles and direct repository reviews have different eligibility sources and need not agree. Reviews do not modify `prs`, calendars or streaks; profile calendars already include their eligible contributions, while repository calendars continue to exclude reviews.

## Repository selection and exclusions

Repository scope requires an explicit comma-separated `repositories` selection of at most 20 distinct `owner/name` entries. Exclusions must belong to that selection and leave at least one effective repository. The shared validator enforces these rules; see [CONFIGURATION.md](CONFIGURATION.md).

Within repository scope, apply `exclude_repos` before data collection and aggregation. Exclusion removes stars, language bytes, commits, PRs, issues, and daily activity for that repository. Do not collect an excluded repository merely to subtract it afterward. `exclude_languages` affects language calculations only and does not remove commits or other activity.

Profile scope rejects repository exclusions rather than ignoring them or applying them to stars alone. This rule is consistent for CLI and Action configuration. A future configurator should explain that selecting repositories requires the Selected repositories mode, without silently changing the selection.

## Visibility and credentials

- Public profile calendars may contain anonymous private contribution counts intentionally shared on the profile; this does not authorize private record access.
- Personal private collection requires both explicit opt-in and an appropriate credential. The presence of a token never enables private data by itself.
- Private profile aggregates and selected private repository activity require different credential capabilities; do not assume one credential covers both.
- No private repository names, issue/PR titles, commit messages, emails, hashes, or URLs in public SVG output. Personal private output defaults to aggregate numbers and calendar buckets.
- Do not add private repository counts to an existing profile calendar: anonymous counts may already be included, causing double-counting.

## Required presentation

Cards must show their scope and period even when the user customizes the title. Suggested labels:

```text
GitHub profile · Last 365 days · UTC
Selected repositories · Last 365 days · UTC
```

Indicate that today's bucket is partial. Metric help must explain default-branch commit semantics for repository scope. Avoid claiming that all private account activity is included: only authorized, accessible data can be collected.

If pagination, permissions, or API failures prevent complete collection, show an explicit incomplete/unavailable result. Do not turn inaccessible activity into zero. Scope selection resolves the anonymous-attribution problem by choosing a different declared metric source, not by hiding incomplete profile filtering.

## Invariants

`streak_period=all-time` is an explicit exception to the annual summary window for profile scope only. It changes active days and current/longest streaks to the accessible profile contribution history, while the visual calendar, its total, and overview counters keep their existing periods. The summary must show its separate historical range. The same credential and visibility policy apply. Complete continuous yearly coverage, an explained earliest year, and agreement with the overlapping annual calendar are required; failures cannot be downgraded to annual records.

With `streaks` in `show` and the default `streak_period=last-year`, a complete daily calendar also supplies active days (positive buckets), current streak (consecutive positive buckets ending today or yesterday when today is still empty), and longest streak (maximum run inside the period). Empty partial today does not break yesterday's streak; if yesterday and today are both empty, current streak is zero. All values are clipped to the 365-date period and are not lifetime records. The same rules apply to both declared activity sources and all visual styles. Partial/unavailable calendars produce unavailable summary values, never fabricated zeros. No additional collection, metric scope, or authorization is introduced.

Constellation renders each positive daily bucket once as a star, with size and brightness relative to the busiest day. Zero dates have no star; their omission does not change the period or total. Lines join weekly highlights for decoration and do not imply repository relationships. Star positions, background dust, and traveling light are not additional measurements. Today is outlined only when it has a star and is always labeled partial.

Activity appearance does not change the underlying source or totals. Calendar, pulse, and firefly show daily buckets. Garden and City sum those same buckets into Sunday-start weeks, clipping boundary weeks to the existing 365-date period. Weekly totals sum to the original calendar total; zero weeks do not grow plants or measured buildings. Plant height, flowering, and foreground building height are relative to the busiest week, not additional contribution categories. City windows and background scenery are decorative, not extra counts. Weekly views must be labeled as such and retain the partial-today notice.

Keep metric names and meanings consistent between the Action, CLI, result model, and renderers. Tests must reject profile exclusions and verify full repository exclusion, private opt-in, attribution, and no double-counting.
