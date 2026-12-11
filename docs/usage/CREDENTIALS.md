# Tokens and private activity

Each Action run takes one token. Store it as a repository Secret under Settings → Secrets and variables → Actions. Pass the Secret through the token input; never paste its value into workflow YAML.

Read the [data and privacy notice](../../PRIVACY.md) for where processing happens, what the Action accesses, and what becomes visible when you publish an SVG.

The separate `show: streaks` panel uses the same activity credentials as `show: activity`, even without a visible calendar. Adding `streak_period: all-time` in profile scope changes the collected history, not the required token permissions. Private streaks still require explicit private opt-in and verified access.

## Choose the information first

The token determines which information the Action can read. The scope selects how that information is measured; include_private explicitly allows private information to be included. A token alone never turns private inclusion on.

| Information you want in the image | scope | token | include_private |
|---|---|---|---|
| Public profile statistics | profile | Classic PAT with no scopes | false |
| Public and authorized private profile activity counts | profile | Classic PAT with read:user | true |
| Statistics from selected public repositories | repositories | No PAT required; token: '' is allowed | false |
| Statistics from selected public/private repositories | repositories | Fine-grained or other supported token authorized for those repositories | true |
| Private profile stars/languages as well as activity | profile | Classic PAT with repo and read:user | true |
| Authored merged PRs including accessible private records | profile | Same-user classic PAT with read:user and repo | true |

**Private profile activity** means contribution counters and the profile calendar, not a breakdown by private repository. Use show: commits,prs,issues,activity with read:user. That token does not cover private stars/languages. For those additional sections, the broader repo permission on a classic token is required; repo alone is sufficient only when no profile activity is requested.

**Selected private repositories** means statistics over the repositories you explicitly list. Their activity follows repository events rather than GitHub profile contributions. Images show aggregates, not private repository names, commit messages, or issue/PR details.

**Public calendar exception:** GitHub can already show anonymous private contribution counts on a public profile when the owner enables that setting. The public calendar can include those already-public counts even with a no-scope token and include_private: false. Private profile mode uses GitHub's calendar as returned; it does not add separate private counters or repository events to it.

Fine-grained and automatic workflow tokens are not supported for profile aggregates by this Action. Fine-grained tokens can be used for selected private repositories. The token for private profile activity must belong to username. A private-capable token is rejected for public profile activity; use a separate no-scope credential for that mode.

For selected private repositories, a fine-grained token needs Metadata read, plus Contents read for commits, Pull requests read for PRs, and Issues read for issues. The calendar needs all three activity permissions. The automatic workflow token can be sufficient for the workflow's own repository, subject to its permissions; it does not grant access to other private repositories.

## Public profile setup

Create a classic PAT with no scopes, store it as GITOGRAPHY_PUBLIC_CLASSIC_TOKEN, and use:

```yaml
with:
  username: YOUR_USERNAME
  token: ${{ secrets.GITOGRAPHY_PUBLIC_CLASSIC_TOKEN }}
  show: stars,commits,prs,issues,languages,activity
```

Secret names are your choice; the name in YAML must match the one you created.

## Private profile activity

Create a classic PAT with read:user, store it as GITOGRAPHY_PROFILE_TOKEN, and use:

```yaml
with:
  username: YOUR_USERNAME
  token: ${{ secrets.GITOGRAPHY_PROFILE_TOKEN }}
  include_private: 'true'
  show: commits,prs,issues,activity
```

That token alone does not authorize private stars, language data or Merged PRs. Use the activity-only selection above unless you intentionally grant the additional repository permission. See [Merged PR credentials](#merged-pr-credentials) before adding that counter.

Private-enabled images display Private data enabled. Publishing an SVG exposes its aggregate values to everyone who can view the file. Keep custom titles and filenames generic; do not put private repository names in them.

Expired or revoked tokens, missing repository permissions, organization restrictions, and incomplete API responses cause generation to fail while preserving the previous image. See [troubleshooting](WORKFLOWS.md#troubleshooting).

## Review credentials

`show: reviews` uses the existing profile contribution credential: a classic PAT with **no scopes** for public profile data, or a same-user classic PAT with **read:user** (or `user`) and `include_private: 'true'` for authorized private profile aggregates. Adding this counter alone does not require `repo`. Private stars, languages and Merged PRs retain their separate permission requirements.

For selected public repositories no PAT is needed. Selected private repositories require Metadata and **Pull requests: Read** for both PR listings and review endpoints; Contents and Issues permissions are unnecessary for a reviews-only card. Every required endpoint must succeed. Fine-grained tokens work for authorized repository selections, not automatic profile aggregate verification.

The SVG contains only the aggregate count and visibility notice. It does not reveal review text, private PR identities or repository names. See [PRs reviewed](CARDS.md#prs-reviewed) for eligibility and coverage limits.

## Merged PR credentials

`show: merged_prs` reads actual PR records, not anonymous profile contribution counts. Public profile mode uses the same classic no-scope token as public contribution cards. Public repository scope needs no PAT.

For private profile Merged PRs, use a same-user classic token with **read:user and repo** and explicit `include_private: 'true'`. A read:user-only token is rejected when this counter is requested; the Action never silently substitutes public-only results. Coverage is limited to PR records the credential can access, including repositories owned by others, and does not imply access to every private contribution in the account's history. Organization policies and SSO can restrict visibility. Do not broaden an existing token unless you want this access; selected-repository scope is an alternative.

For selected private repositories, use Metadata read and **Pull requests read**, with access to every effective selected repository. This metric alone does not require Contents or Issues read. No private names or PR details are written to the SVG. See [metric meaning](CARDS.md#merged-pull-requests).

## Selected private repositories

Store the authorized token as GITOGRAPHY_REPOSITORY_TOKEN, then select repositories explicitly:

```yaml
with:
  username: YOUR_USERNAME
  scope: repositories
  repositories: YOUR_USERNAME/private-project
  token: ${{ secrets.GITOGRAPHY_REPOSITORY_TOKEN }}
  include_private: 'true'
  show: stars,commits,prs,issues,languages,activity
```

The listed repositories and requested metrics must all be accessible to that token. Publishing the image makes their aggregate statistics visible to readers of the image.
