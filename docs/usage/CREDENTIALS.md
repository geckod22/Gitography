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

That token alone does not authorize private stars or language data. Use the activity-only selection above unless you intentionally grant the additional repository permission.

Private-enabled images display Private data enabled. Publishing an SVG exposes its aggregate values to everyone who can view the file. Keep custom titles and filenames generic; do not put private repository names in them.

Expired or revoked tokens, missing repository permissions, organization restrictions, and incomplete API responses cause generation to fail while preserving the previous image. See [troubleshooting](WORKFLOWS.md#troubleshooting).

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
