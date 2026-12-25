---
schema_version: 3
template_version: 4
kind: module
id: module:Chart/barShape
authority: current
archive_reason: null
superseded_by: null
approved_by: marie-lucas
approved_at: 2026-12-22
owners: [marie-lucas, cixzhang]
review_triggers: [visual, theming, tokens]
verified_by: [packages/charts/src/marks/marks.test.tsx]
parent_component: component:Chart
references: [architecture:theme-tokens, module:ChartTooltip/hoverTint]
---

# barShape module contract

<!-- path-applicability:v1 -->

```json
{
  "paths": ["packages/charts/src/marks/bar.tsx"]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                      |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | No new prop. A finite `bar()` `radius` option keeps precedence over the theme's radius.                                                                                                                                                                                                                                                                                       |
| Behavior                | A bar rounds only its end away from the baseline, with circular corners of the theme's `--radius-inner`, capped at half the bar's rendered width and half its rendered height and rounded down to a whole CSS pixel. In a stack whose values at an x share one sign, only the outer end rounds; where signs mix, no segment rounds.                                           |
| End-user impact         | Bar corners follow the theme's radius scale, so a theme with larger or square corners gets matching bars.                                                                                                                                                                                                                                                                     |
| Builder impact          | None unless the builder relied on the 4 px default; an explicit `radius` is unchanged.                                                                                                                                                                                                                                                                                        |
| Compatibility/readiness | Changes the default corner on the canary charts package: 4 px becomes the theme's inner radius (4 px in Core's base theme, 6 px in Neutral), and a capped corner rounds down to a whole pixel. Corners become circular arcs instead of quadratic curves; in a stack, the outermost non-zero segment rounds instead of the last series, and no segment rounds where signs mix. |
| Review checks           | Reject a fixed default radius; a corner on the baseline end; a rounded inner stack segment or a rounded segment where signs mix; a theme-derived radius above the cap or not a whole pixel; a first frame with a fallback radius; a per-bar style read, a token-resolution cost that grows with the bars, or a new Effect to resolve the token.                               |
| Governing rules         | `architecture:theme-tokens` (radius tokens and the theme's radius multiplier); `module:ChartTooltip/hoverTint` FR1 (the band uses FR2's radius).                                                                                                                                                                                                                              |

This table is a review projection; the body below is authoritative.

## Intent

Bars are the chart's most common filled shape, and their corners should match
the rest of the product. This module owns the corner shape of the `bar()`
mark: which corners round, by how much, and how the theme decides it.

## Compatibility and migration

- Released default preserved: no; the default corner follows the theme.
- Compatibility class: visual default change.
- Migration decision: none needed; pass `radius` to keep a fixed corner.

## Ownership boundary

**Owns**

- The corner shape of `bar()` marks, single, grouped and stacked, and when the
  theme's radius first applies (FR1–FR5).

**Does not own / non-goals**

- The hover band's bounds and tint — owned by `module:ChartTooltip/hoverTint`
  FR1, which uses FR2's radius.
- Bar width, gaps, stacking order and stack layout.
- Corners of other marks.

## Public API and concepts

| Concept           | Closed values or states | Meaning                                                                                                                                                          | Default                      | Owner                   | Stability    |
| ----------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- | ----------------------- | ------------ |
| bar corner radius | —                       | `round down(min(--radius-inner, rendered width ÷ 2, rendered height ÷ 2))` in CSS px, or a finite explicit `radius` capped at half the rendered width and height | the theme's `--radius-inner` | `module:Chart/barShape` | experimental |

## Behavioral contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Basis | Review state |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ------------ |
| FR1 | A bar MUST round only the two corners at its end away from the baseline: the top for a positive value, the bottom for a negative value. Each rounded corner is a circular arc (a quarter circle) of the corner radius. The corners on the baseline end are square.                                                                                                                                                                                                                                                                                        | DEC-1 | settled      |
| FR2 | Without a finite explicit `radius`, the corner radius MUST be the theme's `--radius-inner`, as the theme resolves it for the chart (its radius multiplier applies), capped at half the bar's rendered width and half its rendered height, and rounded down to a whole CSS pixel. For a stack, that height is the height of the segment that carries the rounded end, not the whole stack's. A theme whose inner radius is 0 gets square bars.                                                                                                             | DEC-1 | settled      |
| FR3 | In a stack, at each x where every value of the stack shares one sign, only the outermost segment with a non-zero height MUST round, at its end away from the baseline; the others are square. When the series drawn last has no value or a zero value at that x, the outermost segment with a non-zero height rounds. At an x where the stack's values mix signs, no segment rounds, because the stacked segments overlap and no single outer end exists. The stack's layout does not change. Grouped stacks at one x each follow this rule on their own. | DEC-1 | settled      |
| FR4 | A finite explicit `radius` MUST take precedence over the theme's radius: it is clamped to zero or more and capped at half the rendered width and height, without rounding down. An absent or non-finite `radius` uses FR2. An explicit `radius` changes how much a corner rounds, not which corners round (FR1, FR3). Grouped bars each follow FR1–FR3 as single bars.                                                                                                                                                                                    | DEC-1 | settled      |
| FR5 | The first frame that shows a bar MUST use the radius FR2 or FR4 decides; no frame shows a temporary fallback radius.                                                                                                                                                                                                                                                                                                                                                                                                                                      | DEC-1 | settled      |

### Performance and resources

- **PR1 — Resolution independent of the bars.** The cost of resolving the
  theme's radius does not grow with the number of bars. Each bar series
  resolves the theme's inner radius from its own hidden probe when the probe
  attaches and once more when the probe first reports a size, then again only
  when the probe reports a resize, such as after a token change. A chart
  without bars resolves nothing. There is no per-bar computed-style read and
  no Effect added for it. Redrawing the bars after a token change costs what
  any bar redraw costs.

## Accessibility contract

- AR1: corner shape carries no meaning; no accessibility change.

## Design relationships

| Anatomy or state | Design requirement                                         | Representation authority | Module contract |
| ---------------- | ---------------------------------------------------------- | ------------------------ | --------------- |
| bar end          | rounded with the theme's inner radius, baseline end square | `--radius-inner`; DEC-1  | FR1–FR3         |

## Parent and system relationships

- `module:ChartTooltip/hoverTint` FR1 gives the bar band FR2's radius.

## Verification map

| Contract | Verification                                                                                                                              | Representative states                                                                                                                                                                                                                                                                                                                      | Mutation or failure expectation                                                                                                                |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1      | mark tests; real-Chromium renders                                                                                                         | a positive, a negative and a zero bar; the corner curve measured against a circle of the radius                                                                                                                                                                                                                                            | a rounded baseline corner, a negative bar rounded at the top, or a corner that is not a circular arc of the radius, fails                      |
| FR2      | mark tests with expected radii written by hand; real-Chromium renders in Core's base theme and Neutral, light and dark, desktop and phone | a wide and tall bar; a bar narrower than twice the token; a 7 px-high bar in the base theme (3 px); a token with a fraction of a pixel; a theme with a radius multiplier; a theme with radius 0                                                                                                                                            | a fixed 4 px, a radius above the cap, a fractional radius, or a theme change that does not reach the corners, fails                            |
| FR3      | mark tests with expected shapes written by hand                                                                                           | stacks of +10, +5 (the top of the second rounds); the same with the last series missing at one x and zero at another (the first rounds); +10, −3, +2 and +10, −15 and −10, +3, −2 (none round); −10, −5 (the bottom of the second rounds); two grouped stacks at one x; a tall stack whose top segment is 7 px high (the radius caps at 3) | a rounded inner segment, a rounded segment at a mixed-sign x, a changed stack layout, or no rounded segment at a one-sign x with values, fails |
| FR4      | mark tests                                                                                                                                | `radius: 0`; `radius: 2.5` on a wide bar (2.5); `radius: 10` on a 9 px bar (4.5); `radius: -2` (0); `radius: NaN` (theme); an explicit radius in a stack                                                                                                                                                                                   | an explicit radius overridden by the theme, rounded down, or rounding an inner segment fails                                                   |
| FR5      | real-Chromium tests that record every frame from mount                                                                                    | an ordinary chart; a chart with a side legend; a chart that mounts hidden or at zero width and then shows; a theme with radius 0; a theme with a radius multiplier                                                                                                                                                                         | any frame that shows a bar with another radius fails                                                                                           |
| PR1      | source review; a test that changes the token and counts style reads                                                                       | a theme change; a resize with no token change; 10 and 1,000 bars                                                                                                                                                                                                                                                                           | a per-bar computed-style read, a resolution count that grows with the bars, a new Effect, or corners that miss a theme change, fails           |

## Decision log

### DEC-1 — Bars take the theme's inner radius

**Reference:** `module:Chart/barShape/DEC-1`
**Decider:** `marie-lucas`, `2026-12-22`

Bar corners and the hover band use `--radius-inner`, so charts follow each
theme's radius scale. Only the end away from the baseline rounds, so the bar's
length still reads from a square edge on the axis.

Rejected: `--radius-element`, because bars are small marks inside the plot, not standalone elements.

## Open questions

None.

## Content boundary

This record does not duplicate the hover band's bounds or the token
definitions.
