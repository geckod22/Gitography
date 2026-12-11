# Data and privacy notice

Last updated: 2026-12-11

This notice describes how the Gitography GitHub Action handles data. Gitography is maintained by Armando Liccardo ([geckod22](https://github.com/geckod22)).

## Where processing happens

The Action runs on the GitHub-hosted or self-hosted runner selected in your workflow. It requests data directly from GitHub's REST and GraphQL APIs over HTTPS, calculates statistics, and writes an SVG into your checked-out workspace.

Gitography does not operate a hosted data-processing service for this Action. The Action does not send your token, API responses, or generated statistics to the maintainer, and contains no analytics or telemetry reporting to the maintainer. GitHub and your runner provider handle their infrastructure under their own terms and privacy policies. This notice does not describe data handling by other steps in your workflow.

## Data accessed and why

The inputs you configure determine which data is requested:

- Your chosen GitHub username, metric scope, repository selection, filters, and appearance settings.
- Repository metadata, star counts, and language byte totals for requested statistics.
- Profile contribution counts and daily calendar buckets, or selected-repository commits and opened pull requests/issues, to calculate activity for the requested username.
- Authored merged PR records and submitted PR reviews when their optional counters are selected, to attribute activity and count eligible PRs within the requested period. Review text can be returned by GitHub but is not included in the generated image or snapshot.
- Credential identity and permission information where needed to verify authorized access.

Depending on the endpoint, GitHub responses may also contain repository identifiers, author information, commit details, and issue or pull request metadata. The Action processes the information needed to attribute, validate, and aggregate activity. It does not copy private repository names, commit messages, author emails, issue/PR titles, or raw API responses into the generated image.

## Credentials and private activity

Each invocation accepts one token. Store it as a GitHub Actions Secret and grant only the access needed for your chosen metrics. When authentication is required, the token is sent to GitHub's API; unused credentials are not forwarded for unauthenticated public-data reads. The Action requests runner secret masking and rejects output containing the supplied credential. Avoid exposing credentials through custom scripts or other workflow steps.

Private collection requires both `include_private: 'true'` and adequate verified authorization. A token alone does not enable private inclusion. Public profile calendars may already contain anonymous private counts that the profile owner has chosen to share publicly.

See [tokens and private activity](docs/usage/CREDENTIALS.md) for supported credentials, permissions, and scope differences.

## Output, publication, and retention

The SVG contains your configured heading and username, aggregate statistics, and activity visualizations for the sections you request. Depending on the style, activity is shown as daily buckets or weekly summaries. It also includes scope, period, observation information, and a private-data notice when applicable. User-supplied titles and output filenames can reveal information you put in them; keep them generic when publishing private aggregates.

**Anyone who can access a published SVG can read its displayed values and embedded text, including date/count tooltips and accessible descriptions.** Aggregated private activity is not confidential once you publish it. Private inclusion does not make the resulting file private automatically.

The Action writes the SVG and runner outputs for its path and change status. It does not itself commit or push files. Your workflow controls publication, artifacts, and any additional logging. GitHub repository history, workflow logs, caches, artifacts, and runner storage have their own retention settings; self-hosted runner cleanup is your responsibility. Removing a current SVG does not necessarily remove earlier copies from history or other people's downloads.

The maintainer receives no Action-run dataset to retain or delete. You control the generated files, repository access, workflow configuration, and token revocation through your GitHub account and runner environment.

## Questions

For questions about this notice, open an issue in the [Gitography repository](https://github.com/geckod22/Gitography/issues). Issues are public: do not include tokens, private repository details, or sensitive API responses.
