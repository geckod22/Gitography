# Card examples

These examples use **fictional sample data**. They illustrate the available cards, compositions, and themes; they are not live statistics.

## Dark theme

![Sample Gitography profile overview in the dark theme](profile-dark.svg)

## Light theme

![Sample Gitography profile overview in the light theme](profile-light.svg)

## Follow the reader's theme

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="profile-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="profile-light.svg">
  <img alt="Sample Gitography overview matching the reader's theme" src="profile-light.svg" width="580">
</picture>

## Merged pull requests

Add `merged_prs` to `show` for the optional **Merged PRs** counter. These fictional cards show PRs opened/contributed separately from authored PRs merged in the last 365 UTC dates. A PR can be merged during the period even if it was opened earlier. The **By merge date** label explains the distinction; no merge percentage is inferred.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="merged-prs-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="merged-prs-light.svg">
  <img alt="Sample Gitography overview including a Merged PRs counter measured by merge date" src="merged-prs-light.svg" width="580">
</picture>

See [metric meaning](../docs/usage/CARDS.md#merged-pull-requests) and [token requirements](../docs/usage/CREDENTIALS.md#merged-pr-credentials).

## PRs reviewed

Add `reviews` to `show` for **PRs reviewed**, labeled **Unique PRs**: multiple reviews of the same PR count once in the last 365 UTC dates. These fictional examples show all six overview counters together.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="reviews-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="reviews-light.svg">
  <img alt="Sample Gitography overview including unique PRs reviewed alongside opened and merged PRs" src="reviews-light.svg" width="580">
</picture>

Profile scope follows GitHub review contribution eligibility; repository scope uses submitted review dates in the effective selection. See [metric meaning and limits](../docs/usage/CARDS.md#prs-reviewed) and [review credentials](../docs/usage/CREDENTIALS.md#review-credentials).

## Repository languages

These cards show fictional repository byte distributions, not personal authorship or time spent. Forks are excluded.

![Sample languages card in the dark theme](languages-dark.svg)

![Sample languages card in the light theme](languages-light.svg)

## Compact languages

Use `show: languages` with `language_layout: compact` for a segmented bar and a two-column legend. The byte shares have the same meaning as the default bars; these examples use fictional data.

![Sample compact languages in the dark theme](languages-compact-dark.svg)

![Sample compact languages in the light theme](languages-compact-light.svg)

See [language layouts](../docs/usage/CARDS.md#language-layouts).

## Donut languages

Use `show: languages` with `language_layout: donut` for an annular chart and side legend. Each segment uses the same repository byte shares as the other layouts. The center's 100% represents the distribution after filters. These examples use fictional data.

![Sample donut languages in the dark theme](languages-donut-dark.svg)

![Sample donut languages in the light theme](languages-donut-light.svg)

See [language layouts](../docs/usage/CARDS.md#language-layouts).

## Animated Donut

Use `language_layout: donut` with `language_motion: orbit` or `language_motion: fill`. Static remains the default. These examples use fictional data; motion does not represent language history. Reduced-motion viewers receive the complete static chart.

### Orbit

A decorative light circles the complete ring every 14 seconds. Colors and percentages remain visible.

![Sample Donut Orbit in the dark theme](languages-orbit-dark.svg)

![Sample Donut Orbit in the light theme](languages-orbit-light.svg)

### Fill

The ring reveals clockwise while the center counts from 0% to 100%, holds the complete chart, then fades and restarts. The center represents animation progress; legend percentages always represent actual repository byte shares.

![Sample Donut Fill in the dark theme](languages-fill-dark.svg)

![Sample Donut Fill in the light theme](languages-fill-light.svg)

See [animated Donut setup](../docs/usage/CARDS.md#animated-donut).

## Pie languages

Use `show: languages` with `language_layout: pie` for a pie chart and side legend. Slices use the same repository byte shares and filters as the other layouts. These examples use fictional data.

![Sample pie languages in the dark theme](languages-pie-dark.svg)

![Sample pie languages in the light theme](languages-pie-light.svg)

See [language layouts](../docs/usage/CARDS.md#language-layouts).

## Fill for Bars, Compact and Pie

Use `language_motion: fill` with `language_layout: bars`, `compact`, or `pie`. Bars grow from the left to their final widths, Compact reveals its segmented bar from left to right, and Pie reveals clockwise. Names and percentages always show the final byte distribution. These fictional examples use a 12-second reveal/hold/fade cycle and become complete static charts for reduced-motion viewers. Only Donut has a central progress counter.

### Bars Fill

![Sample Bars Fill in the dark theme](languages-bars-fill-dark.svg)

![Sample Bars Fill in the light theme](languages-bars-fill-light.svg)

### Compact Fill

![Sample Compact Fill in the dark theme](languages-compact-fill-dark.svg)

![Sample Compact Fill in the light theme](languages-compact-fill-light.svg)

### Pie Fill

![Sample Pie Fill in the dark theme](languages-pie-fill-dark.svg)

![Sample Pie Fill in the light theme](languages-pie-fill-light.svg)

See [Fill setup](../docs/usage/CARDS.md#fill-for-bars-compact-and-pie).

## Light flow

Use `language_motion: flow` with `language_layout: bars` or `compact`. A reflection crosses the complete colored bars in an 8-second loop with a quiet pause. Widths and percentages remain fixed; the light does not encode changes in usage over time. These examples use fictional data. Reduced-motion viewers receive the static chart.

### Bars Flow

![Sample Bars Flow in the dark theme](languages-bars-flow-dark.svg)

![Sample Bars Flow in the light theme](languages-bars-flow-light.svg)

### Compact Flow

![Sample Compact Flow in the dark theme](languages-compact-flow-dark.svg)

![Sample Compact Flow in the light theme](languages-compact-flow-light.svg)

See [Flow setup](../docs/usage/CARDS.md#light-flow-on-bars-and-compact).

## Planetary system

Use `language_layout: planetary` with `language_motion: animated`. Planet **area** represents the repository byte share; orbit radius, speed, direction, the central star and background stars are decorative. The same filters, grouping and percentage legend apply. These are fictional examples.

![Sample Planetary languages in the dark theme](languages-planetary-dark.svg)

![Sample Planetary languages in the light theme](languages-planetary-light.svg)

Omit motion or use `language_motion: static` for a still scene: [dark](languages-planetary-static-dark.svg), [light](languages-planetary-static-light.svg). Reduced-motion viewers receive the static scene automatically. See [setup](../docs/usage/CARDS.md#planetary-system-and-ribbons).

## Flowing ribbons

Use `language_layout: ribbons` with `language_motion: animated`. Band **thickness** represents the byte share. A shared traveling wave preserves proportions; it does not represent language history. Names and percentage labels stay fixed. These are fictional examples.

![Sample Ribbons languages in the dark theme](languages-ribbons-dark.svg)

![Sample Ribbons languages in the light theme](languages-ribbons-light.svg)

Omit motion or use `language_motion: static` for still bands: [dark](languages-ribbons-static-dark.svg), [light](languages-ribbons-static-light.svg). Reduced-motion viewers receive the static scene automatically. See [setup](../docs/usage/CARDS.md#planetary-system-and-ribbons).

## Activity calendar

These fictional calendars use exactly 365 UTC dates and mark today as partial. Real profile contribution calendars and selected-repository activity have different definitions.

![Sample profile calendar in the dark theme](calendar-dark.svg)

![Sample profile calendar in the light theme](calendar-light.svg)

## Activity pulse

The same daily calendar can carry a decorative wave of light. Counts remain visible throughout the animation; use `activity_motion: static` for a still version. Both examples use fictional data.

![Sample activity pulse in the dark theme](pulse-dark.svg)

![Sample activity pulse in the light theme](pulse-light.svg)

See [animated activity setup](../docs/usage/CARDS.md#animated-activity).

## Activity firefly

A small light visits active days and leaves an afterglow. Weeks are visited left to right, alternating downward and upward; the flight is decorative, not a chronological replay. These examples use fictional data.

![Sample activity firefly in the dark theme](firefly-dark.svg)

![Sample activity firefly in the light theme](firefly-light.svg)

Use `activity_style: firefly` or choose a still calendar with `activity_motion: static`. See [firefly setup](../docs/usage/CARDS.md#firefly).

## Activity garden

Each active Sunday-start week grows a plant. Height and flowers reflect weekly totals relative to the busiest week; boundary weeks include only dates in the 365-date period. Empty weeks have bare ground. These are fictional weekly views, not daily heatmaps.

![Sample activity garden in the dark theme](garden-dark.svg)

![Sample activity garden in the light theme](garden-light.svg)

Use `activity_style: garden`, or add `activity_motion: static` for a fully grown still garden. See [garden setup](../docs/usage/CARDS.md#garden).

## Activity city

Each active Sunday-start week builds part of a skyline. Building height reflects the weekly total relative to the busiest week; windows, background buildings, moon, and cars are decorative. These examples use fictional data and show weekly totals, not a daily heatmap.

![Sample activity city in the dark theme](city-dark.svg)

![Sample activity city in the light theme](city-light.svg)

Use `activity_style: city`, or add `activity_motion: static` for a complete still skyline. See [city setup](../docs/usage/CARDS.md#city).

## Activity constellation

One star represents one active UTC date. Size and brightness reflect daily activity; lines link weekly highlights for decoration, not repository relationships. Background dust is not additional activity. These examples use fictional data.

![Sample activity constellation in the dark theme](constellation-dark.svg)

![Sample activity constellation in the light theme](constellation-light.svg)

Use `activity_style: constellation`, or add `activity_motion: static` for the complete still sky. See [constellation setup](../docs/usage/CARDS.md#constellation).

## Streaks

Streaks have a separate panel and date range. These annual examples use fictional data and are not lifetime records:

![Sample annual streaks in the dark theme](streaks-dark.svg)

![Sample annual streaks in the light theme](streaks-light.svg)

Use `show: streaks` for these cards. Add `streak_period: all-time` in profile scope for accessible profile history, with its own heading and range:

![Sample profile-history streaks in the dark theme](streaks-history-dark.svg)

![Sample profile-history streaks in the light theme](streaks-history-light.svg)

Use `show: activity,streaks` to compose an annual calendar/animation and a distinct streak card in one SVG. See [active days and streaks](../docs/usage/CARDS.md#active-days-and-streaks) for period rules and [profile history](../docs/usage/CARDS.md#profile-history) for historical collection.

## Combined sections

Overview, languages, and calendar can also be generated as a single SVG. This fictional example follows the reader's theme:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="composed-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="composed-light.svg">
  <img alt="Sample Gitography overview, languages, and activity calendar" src="composed-light.svg" width="580">
</picture>

See the [card guide](../docs/usage/CARDS.md) for ordering, appearance, and embedding.

## Narrow overview embedding

The same card below is scaled to 320 pixels to check legibility at reduced size. The SVG scales as a fixed layout.

<img src="profile-dark.svg" alt="Sample dark overview scaled to 320 pixels" width="320">

