# Rendering architecture

The renderers in src/core/ produce self-contained SVGs. renderCard groups consecutive overview counters, renders languages and calendars as independent panels, and composes panels in requested show order. Each panel retains its scope, observation information, and accessible description. User strings are escaped; generated output contains no scripts, embedded HTML, remote fonts, or images.

## Layout

Panels have a fixed width of 580 pixels and vertical gaps of 12 pixels. Overview panels are 276 pixels tall; calendars are 350 pixels. Language height depends on displayed rows, up to 452 pixels. The largest seven-section composition is 580 by 2254 pixels; Streaks panels are 276 pixels tall. A single section retains standalone output. Narrow embedding scales the SVG rather than reflowing its contents.

The outer SVG combines panel descriptions. Nested title/description identifiers are rewritten to remain unique. Titles can be visually shortened while accessible metadata preserves their full text. Numeric formatting uses a shared fixed-locale formatter.

## Languages and calendar

Language aggregation excludes configured names before computing the denominator, sorts by byte count with name tie-breaking, and displays up to six rows. If necessary, five languages plus Other retain the full denominator. Largest-remainder allocation makes displayed one-decimal percentages total 100.0%. Empty or incomplete data must not fabricate a denominator. The local language palette falls back to the configured accent.

Calendar input must cover exactly the 365 period dates and have a consistent total. Weeks start on Sunday; today is outlined and partial. Four positive intensity levels are relative to the largest day count. Missing or partial data produces an unavailable state rather than a zero-valued heatmap. ISO date fields supply month labels. The period generator formats month prefixes rather than allocating a Date for every day; equivalence tests cover month, leap-year, and century boundaries.

## Activity motion

`activity_style=calendar` preserves the original static output. `activity_style=pulse` uses the same validated calendar and panel dimensions, adding a decorative CSS wave through `render-activity-motion.ts`. It neither modifies counts nor requests collection. Style selection does not implicitly include Activity in `show`.

The complete 365-date heatmap, date titles, total, today outline, scope, observation information, and private-data note remain outside the motion layer. `activity_motion=static` emits no animation markup. Empty or incomplete activity emits no moving layer. Decorative nodes are hidden from assistive technology; the panel description explains the visual mapping.

CSS keyframes use fixed renderer-owned names, no dynamic user values. Overlay opacity defaults to zero, so missing CSS animation support leaves the complete static heatmap. A reduced-motion media query hides the overlay and disables animations. There are no scripts, external resources, or filter/gradient IDs to collide with other panels. Actual GitHub image rendering and reduced-motion propagation must be checked remotely; local rendering does not establish them.

`activity_style=firefly` adds a 40-second SMIL animation through `render-activity-firefly.ts`. The route visits positive buckets once, by actual Sunday-aligned column, alternating vertical direction. Segment lengths determine both motion position and visit times, keeping the light and afterglow synchronized. A single positive bucket uses a translated hovering light without a zero-length motion path. The path is not a chronological replay; the accessible description explains this distinction.

Firefly uses local shapes without filters or definition IDs. The full heatmap remains outside the decorative layer, whose opacity/dash-offset attributes provide a still fallback if SMIL is unsupported. Reduced-motion CSS hides the entire layer; static mode omits it. Empty or incomplete data has no decorative motion. Tests cover route coverage and order, timing, partial weeks, sparse/dense histories, scopes, private notices, and composition. SVG image animation and reduced-motion behavior still need actual GitHub verification.

`activity_style=garden` renders weekly plants through `render-activity-garden.ts`, using `activity-weeks.ts` to partition the validated dates into Sunday-start columns without extending the period. Every date belongs to one week and weekly totals retain the original total. Plant height is relative to the busiest week; weeks at or above 65% of that maximum bloom, and zero weeks have bare ground. Weekly tooltips replace daily cells; the last ground marker is outlined to identify partial today. This is explicitly a weekly view.

The garden uses bounded local shapes and an 18-second CSS growth/flowering loop, with deterministic renderer-owned keyframe names. Default geometry is fully grown, so static mode, unsupported CSS, and reduced-motion overrides preserve the complete garden. Static mode omits animation styles. Green foliage adapts to the theme; flowers use accent/text and a theme-specific warm highlight. Empty or incomplete data has no animation. Dimensions and composition remain unchanged. Actual GitHub image behavior still requires remote verification.

`activity_style=city` reuses `activity-weeks.ts` and renders one foreground building per positive week through `render-activity-city.ts`. Height is bounded and relative to the busiest weekly total; tooltips, boundary clipping, total preservation, and the partial-today ground marker follow the weekly contract. Windows reflect a deterministic decorative pattern inspired by the week's daily activity, not one contribution per window. Background buildings, stars, moon, and cars are explicitly decorative.

Buildings and windows use a 20-second CSS loop with renderer-owned keyframe names; two decorative cars move within the plot. Default geometry is fully built with lit windows and parked cars, so unsupported CSS and reduced-motion overrides retain a complete static skyline. Static mode omits animation styles. Zero activity has no measured buildings, background buildings, cars, or animation; incomplete activity has no skyline. Theme-aware building/window colors and the custom accent apply without definition IDs, filters, external resources, or API changes.

`activity_style=constellation` renders one star per positive daily bucket through `render-activity-constellation.ts`. Radius and opacity are bounded and relative to the busiest day. Deterministic decorative positions group stars by Sunday-start week; the earliest maximum-count day is that week's highlight. Lines connect weekly highlights and up to two other strong days per week, not repositories. Star date/count tooltips, the full total, scope, and active-today outline retain daily semantics. Zero days have no star, and background dust is decorative.

Stars/branches and the trace use a 22-second CSS reveal loop; a SMIL light follows the highlight path. A single active week has no traveling light. Static mode omits animation styles and SMIL. Default geometry and reduced-motion overrides show the full constellation, with the traveling light hidden. Empty/incomplete data has no animation or fabricated stars. No filters, definition IDs, external resources, or API changes are introduced. Tests cover daily count preservation, weekly highlight selection, deterministic bounds, all starting weekday offsets, sparse/dense histories, scopes/themes, private notices, and composition. Actual GitHub behavior still needs remote verification.

## Streaks panel

`show=streaks` selects `render-streaks.ts`, a standalone 580 × 276 SVG with its own heading, date range, scope, observation information and private-data notices. It is an independent composition boundary like languages and activity. Activity remains 580 × 350 with no streak counters. Seven interleaved sections can produce a maximum 580 × 2254 composition; default overview-only and existing six-section output remain unchanged.

`activity-stats.ts` derives annual active days and current/longest streaks from a validated daily calendar. The Streaks panel reads that shared calendar or, with `streak_period=all-time`, a complete optional `metrics.activityHistory` result. Annual and historical ranges are explicit; the historical heading includes covered years. Missing history never falls back to annual records. Current streaks can end yesterday while today is empty and partial.

Collectors request the annual source once when either Activity or Streaks is selected, including streak-only output. Historical source is collected once when the Streaks panel requests it. No separate `metrics.streaks` value is stored: snapshot completeness maps the panel to its annual or historical source. Styles and motion settings affect Activity only.

## Data and output boundaries

With `streak_period=all-time`, the Streaks renderer reads a complete optional `metrics.activityHistory` result, containing aggregate values and its own from/to range. Historical source data is collected by `profile-history.ts` through the public profile collector or verified private Action path. Missing historical results display unavailable marks rather than annual values. Both streak periods use the same dedicated 276-pixel panel; the Activity visualization remains annual and its motion settings do not affect Streaks.

Collectors assemble a shared snapshot at a common activity cutoff. Rendering does not fetch GitHub data or grant permissions. Source/visibility validation belongs in the [collectors](COLLECTION.md) and [credential verifier](CREDENTIAL_VERIFICATION.md); output safety belongs in the [Action adapter](ACTION_INTERNALS.md) and [filesystem writer](FILESYSTEM.md).

Tests cover ordering, scope labels, unique IDs, dimensions, escaping, zero/partial states, totals, and standalone/composed compatibility. Maintainers can regenerate fictional examples using [the CLI](CLI.md). Inspect the [gallery](../../examples/README.md) on GitHub in light/dark appearance and at narrow widths after publishing changes.
