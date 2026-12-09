# Metrics and appearance

Use show to select sections and their order:

```yaml
with:
  username: YOUR_USERNAME
  token: ${{ secrets.GITOGRAPHY_PUBLIC_CLASSIC_TOKEN }}
  show: stars,commits,prs,issues,languages,activity
  theme: github-dark
  title: My GitHub activity
  output: assets/gitography.svg
```

For a standalone language or calendar card, use show: languages or show: activity. Consecutive counters share a panel; placing languages or activity between them creates separate panels. Cards stack vertically. At narrow widths the image scales, so separate cards can be easier to read.

## Metric scopes

| Scope | What the activity measures |
|---|---|
| profile (default) | GitHub profile contributions and contribution calendar |
| repositories | Default-branch commits and PRs/issues opened by username in the selected repositories |

Activity covers 365 UTC dates including partial today. Stars and language bytes are current snapshots. Profile calendars can include anonymous private counts the owner already shares publicly, and can include contribution categories beyond the displayed counters. Do not add repository totals to a profile calendar.

To select public repositories without a PAT:

```yaml
with:
  username: YOUR_USERNAME
  scope: repositories
  repositories: YOUR_USERNAME/project-one,YOUR_USERNAME/project-two
  token: ''
  show: stars,commits,prs,issues,languages,activity
```

Use exclude_repos to remove a selected repository from every metric. Profile scope does not allow repository selection or exclusions. Different scopes can produce different counts, even for the same username.

## Languages and calendar

Languages measure repository code bytes, not personal authorship, proficiency, or time spent coding. Forks are excluded from language aggregation. Use exclude_languages: HTML,CSS to remove languages before calculating percentages. Cards display up to six rows, combining smaller languages into Other when needed. Empty data is labeled explicitly.

The calendar uses Sunday-start weeks, marks today as partial with an outlined cell, and colors activity relative to the largest day count. A genuine zero-activity period is different from unavailable data. Selected-repository calendars count commits plus opened PRs/issues; they do not reproduce the GitHub profile calendar.

## Active days and streaks

Streaks are a separate panel with their own heading and date range. Add `streaks` to `show` to display active days, current streak, and longest streak:

```yaml
with:
  username: YOUR_USERNAME
  token: ${{ secrets.GITOGRAPHY_PUBLIC_CLASSIC_TOKEN }}
  show: activity,streaks
  activity_style: constellation
  streak_period: last-year
  output: assets/activity.svg
```

Use `show: streaks` for a standalone streak card, or place `streaks` anywhere in a composition. The Activity panel remains annual and never contains the streak counters. Choosing an animation style affects Activity only.

- **Active days:** dates with a positive count, regardless of contribution/event magnitude.
- **Current streak:** consecutive active UTC dates ending today, or yesterday if partial today is still empty. Empty yesterday and today mean no current streak.
- **Longest streak:** the longest uninterrupted run of active dates within the selected streak period.

The default `streak_period: last-year` uses 365 UTC dates and is explicitly labeled **Last 365 days**. Runs beginning before the window are clipped; these are not lifetime records. Profile scope uses profile contributions, including anonymous counts already shared by the owner. Repository scope uses its selected-repository event calendar.

Annual Activity and Streaks panels share one calendar collection. Displaying both does not duplicate API requests. Each panel keeps its own scope, period, observation and private-data notices. Incomplete data shows unavailable values rather than fabricated zeros.

### Profile history

For streaks beyond the annual window:

```yaml
scope: profile
show: activity,streaks
activity_style: constellation
streak_period: all-time
```

The separate Streaks panel is titled **Profile history** with the covered years and exact date range. Its three values cover accessible GitHub profile contribution history. The Activity panel, its total and other statistics retain their original periods. A historical active-day count can exceed 365 without being presented as an annual calendar statistic.

Use `show: streaks` with `streak_period: all-time` for a historical card without a visible calendar. Both panels can also be generated in separate steps with different output paths.

History uses the same verified profile token and visibility rules, adding one lookup and one calendar query per year, including zero years. No broader scope is required just for history. Private history still requires explicit private opt-in and an authorized same-user profile credential.

All-time requires profile scope and `streaks` in `show`; selected-repository streaks remain annual. Missing dates, failed yearly queries, unexplained earlier activity or disagreement with the annual source reject generation and preserve the previous image. There is no annual fallback. A later rerun may resolve a consistency failure caused by GitHub activity changing during collection.

## Animated activity

Choose `activity_style: pulse` to send a wave of light across the activity calendar. It uses the same dates, totals, scope, and credential as the regular calendar. Include `activity` in `show`; choosing a style does not add that section automatically.

```yaml
with:
  username: YOUR_USERNAME
  token: ${{ secrets.GITOGRAPHY_PUBLIC_CLASSIC_TOKEN }}
  show: activity
  activity_style: pulse
  activity_motion: animated
  output: assets/activity-pulse.svg
```

Use the same options with `show: stars,commits,languages,activity` to put the animated panel in a complete card. Run separate generation steps with different output paths to keep both a regular calendar and a pulse card.

The wave is decorative; cell intensity represents the daily count. The full calendar remains visible during the animation. Set `activity_motion: static` for a still image. The animation also requests a static presentation when the viewer prefers reduced motion; image viewers can handle this preference differently. A viewer without animation support still receives the full heatmap. Both themes and custom colors apply. `activity_style: calendar` remains the default and is always static.

### Firefly

Use `activity_style: firefly` for a small light that visits active days and leaves a luminous trail:

```yaml
with:
  username: YOUR_USERNAME
  token: ${{ secrets.GITOGRAPHY_PUBLIC_CLASSIC_TOKEN }}
  show: activity
  activity_style: firefly
  output: assets/activity-firefly.svg
```

The 40-second animation moves through weeks from left to right, alternating downward and upward visits. The route is decorative, not a chronological replay. Daily intensity and the total keep the same meaning as the regular calendar. Empty periods have no firefly; a single active day has a hovering light. `activity_motion: static` keeps a complete still calendar. Reduced-motion preferences request that the moving layer be hidden, subject to the image viewer's behavior. Both themes, custom colors, standalone cards, and composed cards are supported with the same credentials.

### Garden

Use `activity_style: garden` to grow a plant for each active week:

```yaml
with:
  username: YOUR_USERNAME
  token: ${{ secrets.GITOGRAPHY_PUBLIC_CLASSIC_TOKEN }}
  show: activity
  activity_style: garden
  output: assets/activity-garden.svg
```

The garden grows in an 18-second loop. Weeks start on Sunday; the first and last weeks include only dates within the 365-date period. Taller plants and flowers reflect larger weekly totals relative to the busiest week. Weeks with no activity show bare ground. Each week's tooltip gives its date range and count. The outlined ground marker identifies the week containing partial today.

The garden is a weekly view, not a daily heatmap. Its total, scope, credentials, and private-data rules are unchanged. Use `activity_motion: static` for a fully grown still garden. Reduced-motion preferences also request a fully grown garden, subject to the image viewer's behavior. Both themes and composed cards are supported; foliage stays green while theme and accent colors affect flowers and card details.

### City

Use `activity_style: city` to build a skyline from weekly activity:

```yaml
with:
  username: YOUR_USERNAME
  token: ${{ secrets.GITOGRAPHY_PUBLIC_CLASSIC_TOKEN }}
  show: activity
  activity_style: city
  output: assets/activity-city.svg
```

Each active Sunday-start week gets one building, whose height reflects its total relative to the busiest week. Boundary weeks include only dates within the 365-date period; zero weeks have no measured building. Tooltips show weekly ranges and counts, and the outlined ground marker identifies the week containing partial today. This is a weekly view, not a daily heatmap.

Buildings rise and windows light up in a 20-second loop. Windows are decorative and inspired by daily activity; they do not count individual contributions. Background buildings, stars, the moon, and passing cars are also decorative. Use `activity_motion: static` for a complete still skyline. Reduced-motion preferences also request a complete still skyline, subject to the image viewer's behavior. Both themes, custom accent colors, and composed cards are supported, using the same scope, totals, and credentials as the regular calendar.

### Constellation

Use `activity_style: constellation` for a sky of active days:

```yaml
with:
  username: YOUR_USERNAME
  token: ${{ secrets.GITOGRAPHY_PUBLIC_CLASSIC_TOKEN }}
  show: activity
  activity_style: constellation
  output: assets/activity-constellation.svg
```

Each active UTC date has one star; larger and brighter stars mean more activity relative to the busiest day. Tooltips show the date and count. Today is outlined when active; zero days have no star. The full 365-date period and total are unchanged.

Stars appear progressively in a 22-second loop. A light follows the strongest day of each active Sunday-start week, with small branches to nearby highlights. Links and positions are decorative, not repository relationships. Background dust is not additional activity. With fewer than two active weeks there is no traveling light. Empty periods have no activity stars.

Use `activity_motion: static` for the complete still constellation. Reduced-motion preferences also request a complete still view, subject to the image viewer's behavior. Both themes, custom accent colors, and composed cards are supported, using the same scope and credentials as the regular calendar.

## Colors and embedding

Choose github-dark or github-light. Override bg, text, accent, and border with six hexadecimal digits without #:

```yaml
with:
  username: YOUR_USERNAME
  theme: github-light
  accent: a371f7
  show: stars,languages
  output: assets/gitography-light.svg
```

Generate two files to support GitHub appearance switching:

```html
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/gitography-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="assets/gitography-light.svg">
  <img alt="My GitHub activity" src="assets/gitography-light.svg" width="580">
</picture>
```

Both files must be generated and committed. See [the sample gallery](../../examples/README.md) and [all inputs](ACTION.md) for examples and supported values.
