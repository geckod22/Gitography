# Synthetic GitHub API fixtures

All JSON files are manually constructed synthetic data, not recordings of real accounts, credentials, or private repositories. The account `example` and identifiers are placeholders. Dates are fixed to the 365-date UTC window ending November 27, 2026 at noon.

| Scenario | Coverage |
|---|---|
| public-pagination | Two repository pages, a fork, language byte counts, numeric pagination links, quota headers |
| private-activity | Selected private repository, default-branch commits, another author, opened PR/issue, and PR overlap in the issues response |
| private-denied | Readable metadata followed by permission denial; totals must remain unavailable |
| profile-aggregates | Complete 365-date calendar, anonymous private counts, and query cost |
| graphql-partial-error | HTTP 200 with GraphQL errors and partial/null data |
| rate-limited | HTTP 429, remaining quota zero, and Retry-After |
| timeout | Transport failure before receiving an HTTP response |

Use `fixtureTransport` from `tests/helpers/fixture-transport.mjs`. Each call creates a fresh ordered replay; it matches GitHub origin, path, method, and specified query parameters. It does not retain request headers or token values and never calls the network. Call `assertExhausted` after a probe to detect silently skipped expected requests. Requests beyond the script or unmatched routes fail explicitly. Matching does not yet validate GraphQL query text or unspecified query parameters; add such expectations when testing production adapters.

Production collectors, response decoders, and transport tests consume these fixtures. Extend their boundary checks when adding supported behavior. The fixtures do not simulate every GitHub field, permission combination, runtime, or organization rule.
