# Gitography

Your GitHub activity, beautifully visualized.

Gitography generates customizable SVG cards for GitHub profile and project READMEs. Combine statistics, repository languages, an activity calendar, and streaks in a single image, or display them separately. Choose a light or dark theme, customize colors, and select the sections you want to show.

The **GitHub Action** updates cards on a schedule and saves them directly in your repository. Your README displays the generated SVG files.

## Preview

These examples use **fictional sample data**, not live statistics.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="examples/composed-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="examples/composed-light.svg">
  <img alt="Sample Gitography statistics, languages, and activity calendar" src="examples/composed-light.svg" width="580">
</picture>

**Languages and Activity can also be animated.** Here is **Constellation** for Activity, where active days become stars:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="examples/constellation-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="examples/constellation-light.svg">
  <img alt="Sample animated Gitography constellation with stars representing active days" src="examples/constellation-light.svg" width="580">
</picture>

For Languages, **Bars with Fill** gradually reveals each bar while percentage labels stay fixed at the actual byte shares:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="examples/languages-bars-fill-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="examples/languages-bars-fill-light.svg">
  <img alt="Sample animated Gitography language bars filling to their repository byte shares" src="examples/languages-bars-fill-light.svg" width="580">
</picture>

Explore all layouts, animations, individual cards, and both themes in the [examples gallery](examples/README.md). See [activity appearance](docs/usage/CARDS.md#animated-activity) and [language appearance](docs/usage/CARDS.md#language-layouts) to choose a style or use a static version.

## Use the GitHub Action

The Action generates an SVG; your workflow commits it to your repository. You do not need to install Node.js or npm dependencies in the caller workflow.

### Choose which information to show

The example below shows public profile statistics. To include private statistics, choose the corresponding mode and credential:

| Information shown in the card | Scope | Token | Private opt-in |
|---|---|---|---|
| Public profile statistics | profile | Classic PAT with no scopes | false (default) |
| Public and authorized private profile activity counts; no private repository names or details | profile | Classic PAT with read:user | true |
| Authored merged PRs including accessible private records | profile | Same-user classic PAT with read:user and repo | true |
| Statistics for selected public repositories | repositories | No PAT needed | false |
| Statistics for selected public/private repositories, aggregated without private repository details | repositories | Fine-grained or other supported token authorized for the selection | true |

Private profile activity uses show: commits,prs,issues,activity. Its read:user token does not cover private stars/languages. Fine-grained tokens are supported for selected private repositories, not profile aggregates. See [token choices and examples](docs/usage/CREDENTIALS.md).

**Calendar detail:** a public profile calendar can already include anonymous private contribution counts that its owner chose to share publicly. Those public counts can appear without private opt-in. Enabling private profile activity does not add repository events or extra counts to GitHub's calendar.

### 1. Add a public profile credential

Create a **classic personal access token with no scopes**, belonging to the account you want to display. In the repository that will store the card, add it under **Settings → Secrets and variables → Actions → New repository secret**, named `GITOGRAPHY_PUBLIC_CLASSIC_TOKEN`.

This credential is used for public profile contribution queries. Fine-grained tokens and the automatic workflow token are not supported for automatic profile-scope verification. Selected public repositories can be used without a credential; see the alternative below. Never put a token directly in YAML or the README.

### 2. Create the workflow

Save the following as `.github/workflows/gitography.yml` in the repository where you want the SVG. Replace `YOUR_USERNAME` with your GitHub login, without an email address or `@` prefix.

```yaml
name: Update Gitography card

on:
  workflow_dispatch:
  schedule:
    - cron: '17 4 * * *'

permissions:
  contents: write

concurrency:
  group: gitography-card-${{ github.ref }}
  cancel-in-progress: false

jobs:
  generate:
    if: github.ref_type == 'branch'
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v7
      - name: Generate card
        id: card
        uses: geckod22/Gitography@main # Pin a full commit SHA for a fixed version.
        with:
          username: YOUR_USERNAME
          token: ${{ secrets.GITOGRAPHY_PUBLIC_CLASSIC_TOKEN }}
          show: stars,commits,prs,issues,languages,activity
          output: assets/gitography.svg
      - name: Commit and push card
        if: steps.card.outputs.changed == 'true'
        shell: bash
        env:
          CARD_PATH: ${{ steps.card.outputs.output_path }}
          TARGET_BRANCH: ${{ github.ref_name }}
        run: |
          git config user.name 'github-actions[bot]'
          git config user.email '41898282+github-actions[bot]@users.noreply.github.com'
          git add -- "$CARD_PATH"
          if git diff --cached --quiet -- "$CARD_PATH"; then
            exit 0
          fi
          git commit -m 'chore: update Gitography card' -- "$CARD_PATH"
          git push origin "HEAD:$TARGET_BRANCH"
```

Commit the workflow to your default branch, then open **Actions → Update Gitography card → Run workflow**. It also runs daily at 04:17 UTC; scheduled runs can be delayed. Repository policies must allow the workflow token to push. For protected branches that disallow direct pushes, use a pull-request publication process instead. No force push is used.

The data-reading PAT and automatic workflow token have separate roles: the PAT reads profile data; the workflow token commits the SVG. The Action itself does not commit or push.

### 3. Embed the card

After the first successful run creates `assets/gitography.svg`, add this to the README at the repository root:

```markdown
![My GitHub activity](assets/gitography.svg)
```

For a GitHub profile README, place the workflow and image in your `YOUR_USERNAME/YOUR_USERNAME` profile repository.

### Customize the card

| Input | Example | Purpose |
|---|---|---|
| `show` | `stars,commits,prs,merged_prs,reviews,issues,languages,activity,streaks` | Select and order metrics and independent panels |
| `streak_period` | `all-time` | Use accessible profile history for the streak summary while keeping the visualization annual |
| `theme` | `github-light` | Choose `github-light` or `github-dark` |
| `title` | `My GitHub activity` | Set a plain-text heading |
| `accent` | `58a6ff` | Override a color with six hexadecimal digits, without `#` |
| `exclude_languages` | `HTML,CSS` | Remove languages before calculating percentages |
| `language_layout` | `planetary` | Choose `bars` (default), `compact`, `donut`, `pie`, `planetary`, or `ribbons` |
| `language_motion` | `animated` | `static` (default); `fill` for Bars/Compact/Donut/Pie; `orbit` for Donut; `flow` for Bars/Compact; `animated` for Planetary/Ribbons; see [language appearance](docs/usage/CARDS.md#language-layouts) |
| `output` | `assets/gitography.svg` | Choose a path inside the checked-out repository |

See the [Action input reference](docs/usage/ACTION.md), [shared configuration](docs/usage/ACTION.md), and [composition guide](docs/usage/CARDS.md) for defaults, limits, and other color options. Generate two files with different themes to use the theme-aware embedding shown in the [gallery](examples/README.md).

Streaks have their own panel and date range. Use `show: activity,streaks` for an annual calendar or animation followed by a streak card, or `show: streaks` for a standalone card. Set `streak_period: all-time` in profile scope for historical streaks with an explicit **Profile history** heading; the Activity panel stays annual. See [streak options](docs/usage/CARDS.md#active-days-and-streaks).

Add `merged_prs` to `show` for PRs authored by the user and merged during the last 365 UTC dates. The counter uses merge dates, while `prs` retains its existing opening/contribution semantics. Calendar and streak totals are unchanged. Public profile mode uses the existing no-scope token; private profile Merged PRs require explicit opt-in and a same-user classic token with `read:user` and `repo`. See [metric details](docs/usage/CARDS.md#merged-pull-requests) and [credentials](docs/usage/CREDENTIALS.md#merged-pr-credentials).

Add `reviews` to `show` for **PRs reviewed**: each PR counts once during the last 365 UTC dates, even if reviewed multiple times. Profile mode follows GitHub's review contribution rules and uses the existing profile activity token; repository mode uses submitted review dates within the selected repositories. See [metric details and limits](docs/usage/CARDS.md#prs-reviewed), [credentials](docs/usage/CREDENTIALS.md#review-credentials), and a [visual example](examples/README.md#prs-reviewed).

### Use selected repositories instead

Replace the generation step's inputs with the following to collect public repository data without a PAT:

```yaml
with:
  username: YOUR_USERNAME
  scope: repositories
  repositories: YOUR_USERNAME/project-one,YOUR_USERNAME/project-two
  token: ''
  show: stars,commits,prs,issues,languages,activity
  output: assets/gitography.svg
```

Repository scope supports `exclude_repos`, which removes a selected repository from every metric. Profile scope rejects repository selections and exclusions. Inaccessible repositories cause a failure rather than being silently treated as empty.

### Include private activity

Private data requires explicit `include_private: 'true'` and an appropriate credential. For your own private **profile activity**, use a classic token with exactly `read:user` and request `show: commits,prs,issues,activity`. That permission alone does not authorize private stars or languages. Selected private repositories require access to the endpoints used by the requested metrics.

Private-enabled cards display **Private data enabled**. Publishing an SVG makes its aggregate values visible to anyone who can view that file. Read the [credential and visibility guide](docs/usage/CREDENTIALS.md) before enabling private data, and the [workflow guide](docs/usage/WORKFLOWS.md) for permissions and publication details.

## What the metrics mean

- **Profile scope** follows GitHub profile contributions. Its calendar may include anonymous private contribution counts the owner already shares publicly.
- **Repository scope** counts default-branch commits and opened pull requests/issues directly in the selected repositories. Its calendar is not a filtered GitHub profile calendar.
- Activity covers **365 UTC dates**, including partial today. Stars and language bytes are current snapshots.
- Languages describe repository byte distributions, not personal authorship or time spent coding. Forks are excluded from language aggregation.

See [metric scopes](docs/usage/CARDS.md#metric-scopes), [language metrics](docs/usage/CARDS.md), and [calendar definitions](docs/usage/CARDS.md). On collection failure, the Action preserves the previous SVG and fails rather than replacing missing data with zeros.

## Documentation

| Guide | What it helps you do |
|---|---|
| [Action inputs](docs/usage/ACTION.md) | Configure generation and output paths |
| [Tokens and private activity](docs/usage/CREDENTIALS.md) | Choose credentials and repository Secrets |
| [Data and privacy](PRIVACY.md) | Understand data access, token handling, and SVG publication |
| [Workflows and troubleshooting](docs/usage/WORKFLOWS.md) | Schedule updates, publish images, and resolve failures |
| [Metrics and appearance](docs/usage/CARDS.md) | Choose scopes, sections, filters, colors, and themes |
| [Changelog](CHANGELOG.md) | Read release features, fixes, and compatibility notes |

For contributing, building, or inspecting the implementation, see the separate [development guide](docs/development/README.md).

## License

[MIT](LICENSE) © 2026 Armando Liccardo (geckod22). Third-party dependencies retain their own licenses.
