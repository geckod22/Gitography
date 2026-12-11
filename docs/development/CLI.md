# Local SVG generation

Use Node.js 24 or newer; development uses Node 26. Run commands from the repository root. Replace example with the intended GitHub username for live collection.

## Demo cards

```sh
node src/node/cli.ts --demo --username=example --output=.cache/overview-dark.svg
node src/node/cli.ts --demo --username=example --theme=github-light --output=.cache/overview-light.svg
node src/node/cli.ts --demo --username=example --show=stars,commits,prs,issues,languages,activity --output=.cache/composed.svg
```

Demo cards use fictional values and visibly display Sample data. Statistics, languages, and calendars support standalone or composed output, light/dark palettes, color overrides, plain-text titles, and ordered sections. See [composition](RENDERING.md), [languages](RENDERING.md), and [calendar](RENDERING.md).

## Merged pull requests

```sh
node src/node/cli.ts --demo --username=example --show=stars,commits,prs,merged_prs,issues --output=.cache/merged-prs.svg
node src/node/cli.ts --demo --username=example --show=stars,commits,prs,merged_prs,reviews,issues --output=.cache/reviews.svg
node src/node/cli.ts --username=example --scope=repositories --repositories=example/app --show=merged_prs --output=.cache/merged-repository.svg
node --env-file=.env src/node/cli.ts --username=example --show=merged_prs --public-token-only --output=.cache/merged-profile.svg
```

The profile command uses `GITOGRAPHY_TOKEN` with a trusted public-only declaration. The CLI remains public-only; it does not collect private merged PRs. The optional counter filters by merge date, not opening date, within the shared 365-date interval. Collection is bounded and fails rather than publishing truncated results. See [collection](COLLECTION.md#merged-pull-requests).

## Language layouts

Use `--show=languages --language_layout=compact` for a segmented bar and two-column legend, `--language_layout=donut` for an annular chart with a side legend, or `--language_layout=pie` for a pie chart with a side legend. Omit `--language_layout` to retain the default `bars`. This option also works with live collection and composed cards, without changing filters or API requests.

```sh
node src/node/cli.ts --demo --username=example --show=languages --language_layout=compact --output=.cache/languages-compact.svg
node src/node/cli.ts --demo --username=example --show=languages --language_layout=donut --output=.cache/languages-donut.svg
node src/node/cli.ts --demo --username=example --show=languages --language_layout=pie --output=.cache/languages-pie.svg
node src/node/cli.ts --demo --username=example --show=languages --language_layout=donut --language_motion=orbit --output=.cache/languages-orbit.svg
node src/node/cli.ts --demo --username=example --show=languages --language_layout=donut --language_motion=fill --output=.cache/languages-fill.svg
node src/node/cli.ts --demo --username=example --show=languages --language_layout=bars --language_motion=fill --output=.cache/languages-bars-fill.svg
node src/node/cli.ts --demo --username=example --show=languages --language_layout=compact --language_motion=fill --output=.cache/languages-compact-fill.svg
node src/node/cli.ts --demo --username=example --show=languages --language_layout=pie --language_motion=fill --output=.cache/languages-pie-fill.svg
node src/node/cli.ts --demo --username=example --show=languages --language_layout=bars --language_motion=flow --output=.cache/languages-bars-flow.svg
node src/node/cli.ts --demo --username=example --show=languages --language_layout=compact --language_motion=flow --output=.cache/languages-compact-flow.svg
node src/node/cli.ts --demo --username=example --show=languages --language_layout=planetary --language_motion=animated --output=.cache/languages-planetary.svg
node src/node/cli.ts --demo --username=example --show=languages --language_layout=ribbons --language_motion=animated --output=.cache/languages-ribbons.svg
```

`language_motion` defaults to `static`; `fill` supports Bars, Compact, Donut and Pie, while `orbit` requires Donut. Planetary and Ribbons support `static` or `animated`; unsupported layout/motion pairs are rejected. Motion does not add Languages to `show` or affect Activity motion. Only Donut Fill has a center counter for animation progress; percentage labels retain actual byte shares. All animations have a reduced-motion static fallback. See [rendering](RENDERING.md#languages-and-calendar).

Use `language_motion=flow` for an 8-second reflection across Bars or Compact. The complete base geometry remains visible, and the light does not encode metric changes. Other layouts reject Flow. It supports the same static/reduced-motion fallback and does not request additional data.

## Activity styles

Generate a pulse card without live credentials:

```sh
node src/node/cli.ts --demo --username=example --show=activity --activity_style=pulse --output=.cache/activity-pulse.svg
node src/node/cli.ts --demo --username=example --show=activity --activity_style=pulse --activity_motion=static --theme=github-light --output=.cache/activity-pulse-static.svg
node src/node/cli.ts --demo --username=example --show=activity --activity_style=firefly --output=.cache/activity-firefly.svg
node src/node/cli.ts --demo --username=example --show=activity --activity_style=garden --output=.cache/activity-garden.svg
node src/node/cli.ts --demo --username=example --show=activity --activity_style=city --output=.cache/activity-city.svg
node src/node/cli.ts --demo --username=example --show=activity --activity_style=constellation --output=.cache/activity-constellation.svg
```

The same options work with live collection and composed cards. `activity_style` accepts `calendar` (default), `pulse`, `firefly`, `garden`, `city`, or `constellation`; `activity_motion` accepts `animated` (default) or `static`. Selecting a style does not add Activity to `show`. See [rendering](RENDERING.md#activity-motion) for static fallbacks and browser validation limits.

### Streak cards

```sh
node src/node/cli.ts --demo --username=example --show=streaks --output=.cache/streaks.svg
node src/node/cli.ts --demo --username=example --show=activity,streaks --activity_style=constellation --streak_period=all-time --output=.cache/activity-history.svg
```

`show=streaks` selects a standalone 580 × 276 panel; `show=activity,streaks` composes distinct annual Activity and Streaks panels. `streak_period=last-year` is the default and reuses the annual calendar. `all-time` requires profile scope and collects validated yearly history; it does not change the Activity period. Live public profile collection retains the existing token confirmation; demo mode is offline. See [streak semantics](../usage/CARDS.md#active-days-and-streaks).

## Live public repositories

```sh
node src/node/cli.ts --username=example --scope=repositories --repositories=example/app --show=stars,languages,activity --output=.cache/repository.svg
```

This path reads public metadata and the selected user's default-branch commits and opened PRs/issues without a token. Repository exclusions are applied before collection. Its activity is Selected repositories, not GitHub profile contributions. Pagination caps, inaccessible repositories, and malformed/incomplete responses stop generation.

## Live public profile

If local HTTPS requests fail because a trusted Windows certificate is missing from Node's default trust store, use `node --use-system-ca` with the same CLI arguments. Keep TLS verification enabled; changing a working token does not resolve a certificate trust failure.

Copy .env.example to an ignored .env file and configure GITOGRAPHY_TOKEN with a classic public credential with no scopes. Do not paste credentials into commands or source files.

```sh
node --env-file=.env src/node/cli.ts --username=example --scope=profile --public-token-only --show=stars,commits,prs,issues,languages,activity --output=.cache/profile.svg
```

The --public-token-only flag is a trusted operator declaration, not automatic GitHub scope introspection. Never assert it for a credential with private access. A stars/languages-only public profile card does not require the credential. The CLI remains public-only; authorized private collection belongs to the [Action](CREDENTIAL_VERIFICATION.md).

Profile activity follows GitHub contribution semantics, including anonymous counts already shared on the public profile. Profile scope rejects repository selections/exclusions. All period-based sources share a collection-start cutoff across UTC midnight; collection completion and observation timestamps are recorded separately. Reads are not an atomic GitHub snapshot. See [metric scopes](METRIC_CONTRACT.md) and [collection limits](COLLECTION.md).

## Output and errors

The default destination is assets/gitography.svg. The CLI validates output before collection and publishes through an exclusively created, flushed temporary file followed by rename. Collection, input, and filesystem failures preserve the previous SVG. See [CLI output](FILESYSTEM.md) for concurrency and filesystem limits; the Action adds stricter workspace containment.

The fixed-width SVG scales when embedded at narrower widths, rather than reflowing. Titles are escaped and shortened visually while remaining complete in accessible metadata. Partial/unavailable data is labeled explicitly and never rendered as fabricated zero values.

## Static example maintenance

Generate fictional dark/light cards using --demo and the corresponding example output paths. Updated observation timestamps can change SVG bytes. Do not replace samples with private records or credentials.

After an approved commit/push, inspect [the gallery](../../examples/README.md) on GitHub in light/dark appearance and at narrow widths. Check images, accessible descriptions, scope/period notices, readable text, clipping, and theme-aware embedding. Local XML/raster checks do not prove GitHub image handling or theme selection.
