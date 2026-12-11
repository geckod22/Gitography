# Shared public collection

Public card collectors live in `src/core/` and use `github-client.ts`, `public-repositories.ts`, and `repository-activity.ts` there. They use Web APIs without Node adapter imports. Existing `src/node/` collector paths re-export the shared implementations for compatibility. The CLI and Action reuse these collectors; visibility authorization remains adapter-specific.

## Merged pull requests

`merged-prs.ts` is requested separately by `card-data.ts` only when `merged_prs` is visible, using the same collection-start cutoff as all other period metrics. Profile scope pages `User.pullRequests(states: MERGED, orderBy: UPDATED_AT DESC)` with a verified public-only or authorized private credential. It validates user/author/repository identities, visibility, PR numbers/node IDs, timestamps, totalCount, cursors and ordering. GraphQL errors and changing totals are rejected. Private profile access requires same-user classic `read:user` (or `user`) and `repo`; it counts credential-visible PR records across repository owners, not anonymous contribution counts or guaranteed complete private history.

Repository scope validates each effective repository and pages REST closed pulls, sorted by update time descending, with `merged_at` filtered to the common interval. It verifies base-repository identity/visibility and PR URLs, and skips other authors and unmerged closures. Public calls carry no credentials. Private selected-repository calls use the explicitly authorized token and must succeed on metadata and pulls endpoints. No Search endpoint or index is used.

Default limits are ten pages of up to 100 records per profile or selected repository. An update older than the interval establishes a safe stop because a merge cannot occur after its update; otherwise pagination must end completely. Page caps, duplicate identities, invalid chronology, missing fields, denied access or unsafe cursors/links reject generation rather than fabricate an exact total. No raw records enter the snapshot. The calendar remains commits + opened PRs + opened issues in repository scope, and GitHub's contribution calendar in profile scope. Existing collectors make no new calls when the optional counter is absent.

## PRs reviewed

Profile overview and authorized private profile queries request `totalPullRequestReviewContributions` only when `reviews` is selected, using the common interval and existing contribution authorization. Public queries use an include directive; private queries include the field conditionally. Missing/invalid counts, interval mismatches and GraphQL errors reject collection.

`reviewed-prs.ts` handles repository scope only. It validates metadata, pages all open/closed PRs, and pages each PR's submitted reviews. It validates base identities, visibility, PR URLs, review IDs/PR URLs, authors, states and submission timestamps. A PR contributes at most one, regardless of repeated reviews or PR author. Pending reviews are skipped; submitted dismissed reviews remain eligible. Only aggregates enter snapshots. Excluded repositories are never requested; public requests carry no credential. Private requests require successful metadata, pulls and reviews endpoints.

PR opening/update dates are not used to stop collection. Defaults are ten pages of 100 PRs per repository, ten pages of 100 reviews per PR, and 1,000 requests across this collector per invocation. All pages are read even after finding a qualifying review to validate coverage. Any cap, invalid/duplicate record, unsafe/skipped link or denied endpoint fails generation. Canonical request URLs retain their original filters; next links may use GitHub's numeric repository path but cannot redirect requests to another selection. APIs are not an atomic snapshot. Large repository selections can exceed anonymous quotas; no partial total or automatic scope switch is substituted.

## Historical profile summaries

`profile-history.ts` handles explicit `streak_period=all-time` requests. It looks up the requested user's identity, account creation date, and contribution years, then requests every calendar year from the earliest relevant year through the annual snapshot cutoff. It does not skip years missing from the list. Supported history starts in 2005 or later and is bounded to fewer than 100 years; exceeding bounds fails rather than truncating records.

Every yearly response must have matching interval boundaries, no GraphQL errors, exactly the expected dates (including leap days), valid counts, and a matching total. Earlier unexplained activity is rejected. Annual overlap must agree exactly; changes during sequential collection may require a rerun. These calls are not an atomic GitHub snapshot. Complete daily history is reduced to aggregate statistics and its own range before entering the snapshot. The calendar visualization and its total remain annual. The Action's existing public/private profile verifier runs before history requests; the CLI retains its explicit public-only declaration.

## Selection and filters

Repository scope uses the normalized effective selection for overview stars, languages, and calendar/activity. Repository exclusions are applied before requests, including metadata requests. The CLI does not use private credentials in this mode. Private or mismatched metadata fails collection.

Profile scope lists verified public owned repositories for current stars and language bytes. Owned forks count toward stars, but are excluded from language byte requests. Duplicate repository records are errors even when they are forks. Profile activity comes from GraphQL contribution data and cannot be filtered by repository. Profile contribution counters/calendar require the explicit public-only credential declaration described in [LOCAL_OVERVIEW.md](CLI.md).

Language exclusions affect only language bytes and are applied before computing the percentage denominator. Activity follows [METRIC_SCOPES.md](METRIC_CONTRACT.md): primary-author default-branch commits use committer dates; opened PRs/issues use creation dates. Commit SHAs are deduplicated per repository; PR records from the issues endpoint are not counted again. Both activity views use a common collection-start boundary and exactly 365 UTC dates, with partial today.

Stars/language-only cards use public metadata without credentials or activity requests. Contribution-only profile cards skip owned-repository pagination when stars are not requested. Repository activity counters remain a shared group that reads commits, pulls, and issues; overview plus calendar reuse that group.

## Bounds and failures

- Requests use the pinned GitHub API version `2026-03-10`, use manual redirect mode and reject non-2xx responses without following redirects, and have a 20-second timeout covering fetch and response consumption through its abort signal. There are no automatic retries.
- Profile repository listing is bounded to ten pages of up to 100 records. Languages permit at most 100 non-fork language requests. Each selected repository activity endpoint permits ten pages of up to 100 records. There is no whole-run deadline; these limits apply per request/endpoint.
- Pagination uses GitHub's `Link` header. Numeric canonical repository/user URLs are accepted, but requests retain the original endpoint and filters. External origins, embedded credentials, fragments, duplicate page parameters, repeated/skipped pages, malformed next links, and page caps stop collection.
- HTTP errors, including permission and quota responses, invalid JSON, malformed data, and GraphQL partial errors stop generation. Response bodies, credentials, and raw transport errors are not included in error messages. The CLI generates before replacing the destination, preserving the previous file on collection failure.
- A reached activity page cap returns incomplete coverage with no exact counts/calendar. Production card adapters reject that result. Inaccessible or empty repositories whose activity endpoint fails are not silently interpreted as zero activity.

These bounded reads are not an atomic GitHub snapshot. Large repositories can require more pages than supported and therefore fail safely. Personal private Action collection is implemented separately as documented in [ACTION_CREDENTIALS.md](CREDENTIAL_VERIFICATION.md), with verification guidance in [ACTION_WORKFLOWS.md](VALIDATION.md). Local CLI filesystem publication is documented in [CLI_OUTPUT.md](FILESYSTEM.md), and mixed-section composition in [COMPOSITION.md](RENDERING.md).

## Validation

Fixture tests cover identical repository exclusions across all three cards, language denominators, profile pagination and caps, duplicate records, private visibility rejection, unsafe/skipped pagination, transport timeout, HTTP errors, malformed JSON, and secret-safe failures. Existing repository activity fixtures also cover author/date filtering, commit deduplication, PR/issue separation, and incomplete coverage.

Pagination reference: [GitHub REST pagination documentation](https://docs.github.com/en/rest/using-the-rest-api/using-pagination-in-the-rest-api).
