# Action inputs and outputs

Add the Action to a workflow using the [complete setup example](../../README.md#use-the-github-action). You do not need to install Node.js or npm dependencies in that workflow.

## Inputs

| Input | Default | How to use it |
|---|---|---|
| username | Required | GitHub login without @ or an email address |
| scope | profile | Use profile for GitHub profile contributions, or repositories for an explicit repository selection |
| repositories | Unset | Comma-separated owner/name entries; required only with scope: repositories |
| exclude_repos | Empty | Remove selected repositories from every metric; repository scope only |
| exclude_languages | Empty | Comma-separated supported language names to remove before calculating percentages |
| period | last-year | Activity covers 365 UTC dates including partial today; no other period is supported |
| show | stars,commits,prs,issues | Choose and order stars, commits, prs, merged_prs, reviews, issues, languages, activity, streaks |
| theme | github-dark | github-dark or github-light |
| language_layout | bars | bars, compact, donut, pie, planetary, or ribbons; include languages in show |
| language_motion | static | static for all; fill for bars/compact/donut/pie; orbit for donut; flow for bars/compact; animated for planetary/ribbons |
| activity_style | calendar | Activity appearance: calendar, pulse, firefly, garden, city, or constellation; include activity in show |
| activity_motion | animated | animated or static; the default calendar always stays static |
| streak_period | last-year | last-year or all-time for the separate Streaks panel; all-time requires profile scope and streaks in show |
| bg, text, accent, border | From theme | Optional six-digit hexadecimal colors without # |
| title | GitHub profile or Selected repositories | Optional plain-text heading of up to 80 Unicode characters |
| token | Automatic workflow token | Supply the appropriate repository Secret when needed; see [credentials](CREDENTIALS.md) |
| include_private | false | Set to 'true' only when you want authorized private data included |
| output | assets/gitography.svg | SVG path relative to the checked-out repository |

Blank optional inputs use defaults. Unknown values fail generation. Select at most 20 distinct repositories, 20 repository exclusions, and 20 language exclusions. Repository exclusions must belong to the selection and must leave at least one repository. Profile scope does not accept repositories or exclude_repos.

Supported language exclusions: C, C++, C#, CSS, Go, HTML, Java, JavaScript, Jupyter Notebook, Kotlin, Lua, PHP, Python, Ruby, Rust, Scala, Shell, Swift, TypeScript, Vue. Matching is case-insensitive. Other fetched languages can still appear in the card.

## Example generation step

```yaml
- name: Generate card
  id: card
  uses: geckod22/Gitography@main # Pin a reviewed full commit SHA for a fixed version.
  with:
    username: YOUR_USERNAME
    token: ${{ secrets.GITOGRAPHY_PUBLIC_CLASSIC_TOKEN }}
    show: stars,commits,prs,issues,languages,activity
    theme: github-light
    output: assets/gitography.svg
```

Use a normal relative output path. Absolute paths, parent traversal, and symbolic links beneath the checkout are rejected. The workflow must check out the repository before generating its card.

## Outputs

| Output | Meaning |
|---|---|
| output_path | Generated SVG path relative to your repository |
| changed | 'true' if SVG bytes changed, otherwise 'false' |

The Action generates the image; [your workflow](WORKFLOWS.md) commits and pushes it. Observation timestamps can change the file even when metric counts stay the same. Collection failure preserves the previous image and fails the step.
