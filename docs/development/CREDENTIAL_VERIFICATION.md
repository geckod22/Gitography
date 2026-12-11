# Action credentials and private aggregates

Implemented in `src/action/credentials.ts` and `src/action/data.ts`.

## Supported credential paths

Each Action invocation receives **one** `token`. It never combines credentials or loads `.env`. `include_private` defaults to `'false'`; token presence alone does not enable private data.

| Requested data | Credential handling and checks |
|---|---|
| Public selected repositories, or public profile stars/languages only | Unauthenticated public reads; unused credentials are not forwarded |
| Public profile contribution counters/calendar | Authenticated classic PAT or OAuth family; successful `/user` identity response, a present `X-OAuth-Scopes` header, and no scopes except optional `public_repo` |
| Own private profile contribution counters/calendar | Explicit private opt-in; authenticated classic/OAuth credential belonging to `username`, with `read:user` or its encompassing `user` scope; complete GraphQL response |
| Own private profile stars/languages | Explicit private opt-in; same-user classic/OAuth credential with `repo`; complete owned-repository listing and successful requested metadata/language reads |
| Private profile combining activity and owned metadata | The same credential must satisfy both requirements: profile-reading scope and `repo` |
| Own private profile Merged PRs | Explicit opt-in; same-user classic/OAuth credential with profile-reading scope and `repo`; all visible authored merged-PR pages must validate |
| Selected private repositories | Explicit private opt-in and an authorized credential, including a selected-repository fine-grained token or installation token where sufficient; every effective repository and requested endpoint must succeed |

Prefer a classic token with **no scopes** for public profile activity. `public_repo` is accepted as public-only capability but is broader than necessary. Do not broaden a read-only profile token to `repo` merely to display default stars: use activity-only profile cards or explicitly selected repository scope when that meets the requirement. Gitography makes read-only API calls regardless of broader capabilities on a supplied credential.

## What the verifier proves

`reviews` in profile scope uses the existing contribution aggregate path: public-only verification for public mode, or same-user profile-reading access with explicit private opt-in. It does not require the separate private merged-PR capability or `repo` solely for this aggregate. In repository scope, Metadata plus Pull requests read must succeed for PR and review endpoints; reviews-only requests do not require Contents or Issues permissions. Output remains aggregate-only. Private review paths retain fixture-based verification until separately exercised with live authorized credentials.

`merged_prs` requires actual PR-record access. Public profile use follows the existing no-private-scope verifier. Private profile use additionally requires `repo` alongside `read:user` (or `user`), and the access-policy evidence carries a separate `privateMergedPullRequests` capability. A read:user-only token is rejected before GraphQL collection. Selected private merged-only cards require Metadata and Pull requests read, verified by endpoint success, without requiring commits or issues access. Counts cover only records visible to the credential, not inaccessible repositories or anonymous private contributions. Existing activity-only credentials and paths remain unchanged when this metric is not requested.

`streak_period=all-time` uses the existing profile authorization path and the same credential for all historical GraphQL requests. It does not broaden permissions, enable private collection, or accept fine-grained profile credentials. Public verification occurs before history collection; private history still requires same-user profile-reading access. No all-time selected-repository path is implemented.

Token format identifies the supported credential family; it does not authorize access by itself. Identity and scopes are obtained from GitHub using the actual credential. Missing scope headers are not treated as empty scope lists. Fine-grained and installation tokens are deliberately not accepted for automatic **profile aggregate** verification because this verifier cannot establish their complete public/private profile capability from classic OAuth scope headers. This is a limit of the verifier, not a claim that GitHub cannot serve profile queries with those tokens. The local public CLI retains its separate trusted operator declaration.

A token containing `read:user`, `user`, `repo`, or any unrecognized scope is rejected for public profile activity. In private profile mode the authenticated login must match the target user. `read:user` does not prove private repository enumeration/code access; `repo` does not substitute for `read:user` when private activity is requested. Unsupported combinations fail before their data is collected, without anonymous fallback or fabricated zero values.

Repository mode is verified against the explicit effective selection, not a token name or metadata access alone. Metadata identity/visibility must match. Commits, PRs, issues, and language requests must complete when required; denied requests, malformed data, and pagination caps reject generation. Excluded repositories receive no requests. A commit-only private card reads commits without requiring PR/issue permissions; calendars require all three activity kinds.

For a selected-repository fine-grained token, use Metadata read for identity/stars/languages, Contents read when collecting commits, Pull requests read when collecting PRs, and Issues read when collecting issues. A full repository calendar needs the activity permissions together. Actual endpoint responses remain authoritative; token scope labels alone do not establish full data coverage. Organization policies, SSO, expiry, and revocation can still prevent reads.

Private owned-repository listing is limited to ten pages of 100, filtered to the authenticated owner's repositories. Page filters are preserved; unsafe/skipped links and duplicate identities fail. Fine-grained partial repository selections do not establish full private profile stars/language coverage and are rejected for that path. Language reads remain limited to 100 non-fork repositories. Repository activity retains its ten-page limit per requested endpoint. Public unauthenticated paths retain GitHub's anonymous rate limits; the automatic workflow token does not increase their quota in this implementation.

## Aggregate-only output and presentation

Private snapshots are marked `private-authorized` / `isolated-personal`, never public-cache data. This is a policy tag; no cache storage is implemented. All three renderers display **Private data enabled**, including standalone language/calendar cards. The note expresses authorized inclusion, not a promise that every selected repository has nonzero private activity.

The generated data contains counts, language byte aggregates, and daily buckets. API-provided repository identities, commit SHAs/messages, author emails, PR/issue titles, and credentials are not emitted. Known private full repository identities are rejected in custom titles. Caller-supplied headings and output paths remain user-controlled text: keep them generic when publishing private aggregates. The project brand or a public account name can coincidentally match a repository name; such text is not derived from private metadata.

The profile calendar comes directly from GitHub. Already shared anonymous private counts may already be included, so repository events and extra private aggregate counts are never added to it. Selected-repository calendars remain direct commits + opened PRs + opened issues, not profile contribution calendars. Existing scope labels and UTC boundaries are preserved.

Collection/permission failure preserves the previous SVG and emits no success outputs. Masking, workspace containment, and guarded atomic publication remain as described in [ACTION.md](ACTION_INTERNALS.md).

## Validation coverage and limits

Offline tests cover public/private scope verification, identity/scope rejection, selected-repository activity, owned metadata pagination, nonempty PR/issue histories, secret-safe output, and preservation on failure. The manual workflow can exercise authorized live public/private cases; see [workflow verification](VALIDATION.md).

Full private owned-repository metadata access and nonempty private PR/issue histories retain fixture-only verification coverage. A successful test does not establish access to every organization, SSO policy, repository history, or permission combination. Actual endpoint errors and incomplete coverage must still stop generation.

References: [OAuth scope headers and capabilities](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/scopes-for-oauth-apps), [token families](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/about-authentication-to-github), [profile contributions](https://docs.github.com/en/graphql/reference/users#contributionscollection), [repository metadata/languages](https://docs.github.com/en/rest/repos/repos#list-repository-languages), [commits](https://docs.github.com/en/rest/commits/commits#list-commits).
