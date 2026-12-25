---
schema_version: 3
template_version: 4
kind: component
id: component:Chart
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
owners: [cixzhang, marie-lucas]
review_triggers: [public-api, behavior, layout, theming, accessibility]
verified_by:
  [
    packages/charts/src/Chart.test.tsx,
    packages/charts/src/marks/marks.test.tsx,
    apps/storybook/stories/charts/Chart.stories.tsx,
  ]
modules:
  [
    module:Chart/axisTitle,
    module:Chart/dataTable,
    module:Chart/barShape,
    module:Chart/heatmapCells,
    module:Chart/referenceLine,
    module:Chart/seriesHighlight,
    module:Chart/timeScale,
    module:Chart/trendLine,
    module:Chart/utilityMarks,
    module:Chart/webglSeriesColor,
    module:Chart/xPlacement,
    module:Chart/yPlacement,
  ]
families: []
design_specs: []
architecture:
  [
    architecture:component-test-sufficiency,
    architecture:component-theming-surface,
  ]
contributing: []
system_specs: [spec:AST-002, spec:AST-029]
---

# Chart component contract

## Intent

Chart coordinates one responsive Cartesian plot. It derives shared scales,
assigns default series colors, delegates drawing to series definitions, and hosts
optional chart chrome and interaction layers.

## Compatibility and migration

- Released default preserved: `not yet stable`; `@astryxdesign/charts` is canary-only.
- Compatibility class: existing props, defaults, render order, and output remain unchanged by this observational backfill.
- Controlled/uncontrolled behavior: not applicable.
- Migration decision: none; this draft does not authorize a public API change.

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- Measuring the chart container and deriving one plot area and scale set.
- Ordering, clipping, and coordinating series, chart chrome, and interaction slots.
- The series highlight that its built-in legend sets, and its paint among the series on each paint surface (`module:Chart/seriesHighlight`).
- The chart image's accessible name and small-data table fallback.

**Does not own / non-goals**

- Mark-specific geometry or rendering beyond FR9's default curve; each series definition owns those details.
- Axis, grid, legend, or tooltip presentation beyond their placement in the root.
- Product-specific interpretation, summary, or analysis of the supplied data.

## Public concepts

| Concept          | Closed values or states                          | Meaning                                                                                    | Availability by variant/orientation/state                                          | Default                                      | Owner             | Stability    | Invalid-value behavior                                                                                |
| ---------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- | -------------------------------------------- | ----------------- | ------------ | ----------------------------------------------------------------------------------------------------- |
| Data model       | `data`, `xKey`, `series`                         | Rows, shared x field, and mark definitions for one plot.                                   | Always required.                                                                   | none                                         | `component:Chart` | experimental | Missing fields are rejected by TypeScript; malformed row values are handled by each mark.             |
| Height           | finite number                                    | Outer SVG height in CSS pixels.                                                            | All charts.                                                                        | `300`                                        | `component:Chart` | experimental | Negative or non-finite values resolve to `0`.                                                         |
| Plot margin      | partial `top`, `right`, `bottom`, `left` numbers | Insets the shared plot area.                                                               | All charts.                                                                        | `{top: 24, right: 24, bottom: 32, left: 48}` | `component:Chart` | experimental | Non-finite resulting geometry is clamped to `0`; the physical field names remain an open API finding. |
| Y baseline       | `auto`, `zero`, `data`                           | Chooses mark-aware zero/headroom, symmetric zero, or tight data extent.                    | Used when `yDomain` is absent.                                                     | `auto`                                       | `component:Chart` | experimental | Unknown values are rejected by TypeScript.                                                            |
| Explicit domains | `xDomain`, `yDomain` finite numeric pairs        | Pins numeric scale domains.                                                                | `xDomain` is ignored for categorical x; `yDomain` overrides baseline and nicening. | absent                                       | `component:Chart` | experimental | Non-finite pairs fall back to automatic derivation.                                                   |
| Chart chrome     | `grid`, `axes`, `legend`, `tooltip`              | Places caller-supplied or built-in chart context consumers around the series.              | Optional.                                                                          | off/absent                                   | `component:Chart` | experimental | False/omitted boolean-or-config values disable the built-in surface.                                  |
| Extension slots  | `interactions`, `children`                       | Adds interaction overlays and advanced SVG content in defined paint order.                 | Optional.                                                                          | absent                                       | `component:Chart` | experimental | Caller content renders as supplied.                                                                   |
| Accessible text  | `title`, `subtitle`, generated fallback          | Names and describes the chart image.                                                       | All charts; visible when supplied.                                                 | localized generated name                     | `component:Chart` | experimental | A generic localized name is used when no primary series exists.                                       |
| Root DOM surface | `BaseProps<HTMLDivElement>`, `ref`               | Forwards standard DOM, data, ARIA, class, style, StyleX, events, and the root element ref. | All charts.                                                                        | absent                                       | `component:Chart` | experimental | Component-owned SVG semantics remain on the SVG.                                                      |

### Contract block

This record's contract, in the vocabulary of `architecture:component-contracts`. `pnpm check:contracts` validates it.

```astryx
component: Chart
cites: [FR2, FR4, FR7, ORD3, AR1, AR2, AR3, AR5]
outcome:
  role: image
  name: label-prop
  announces: [point, answer, end-of-series, no-more-series]
  reachable: never
  sequential: read-then-actions
parts:
  header: {}
  plot: {}
  grid and axes: {}
  legend: {}
  tooltip and interactions: {}
  data table: {}
props:
  data: {type: 'list[host-data]', required: true, doc: data.}
  xKey: {type: string, required: true, doc: xKey.}
  formatXValue: {type: host-data, doc: formatXValue.}
  series:
    type: list[named(ChartSeries:record{type:enum[bar,line,area,dot],dataKey:string,label?:text,stack?:string,group?:string,color?:string})]
    required: true
    doc: 'What to plot: one mark per data key; rows (`data`) come from the host.'
  height: {type: number, default: 300, doc: height.}
  margin: {type: host-data, doc: margin.}
  yBaseline: {type: 'enum[auto,zero,data]', default: auto, doc: yBaseline.}
  yDomain: {type: 'tuple[number,number]', doc: yDomain.}
  xDomain: {type: 'tuple[number,number]', doc: xDomain.}
  grid: {type: content, doc: grid.}
  axes: {type: content, doc: axes.}
  legend: {type: 'union[boolean,host-data]', default: false, doc: legend.}
  tooltip: {type: 'union[boolean,host-data]', default: false, doc: tooltip.}
  interactions: {type: content, doc: interactions.}
  children: {type: content, doc: children.}
  title:
    type: text
    doc: The chart's accessible name; else derived from the series (ORD3).
  subtitle: {type: text, doc: The chart's description (AR2).}
offers:
  chart-reading:
    - chart-scan
    - chart-point
    - chart-rotary
    - chart-spoken
    - chart-keys
    - chart-table
  chart-encoding: [chart-hue, chart-patterns, chart-named]
  chart-output: [chart-plot, chart-glance, chart-spoken-summary, chart-sonified]
axes:
  - {label: chart, role: chart}
```

## Behavioral and layout contract

Draft requirements identify their basis so observed code is not mistaken for an intentional decision.

| ID  | Candidate invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Basis                                                                                                            | Draft review state |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------ |
| FR1 | Chart MUST reserve its configured height while width is zero, then recompute plot geometry after container resizes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | current implementation and `Chart measurement gate` tests                                                        | verify             |
| FR2 | All series, axes, grid lines, tooltips, and interactions MUST consume one shared scale set derived from the current data, domains, baseline, and measured plot size.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | README, implementation, and package tests                                                                        | verify             |
| FR3 | Paint order MUST remain grid → clipped series → axes → pointer layer → interactions → built-in tooltip → children. Inside the SVG series layer, series paint in `series` order, except that a highlighted series paints above the other primary SVG series, below a utility mark that follows no series and painted above it (`module:Chart/seriesHighlight` FR5). A `dotGL`, `streamGL` or `heatmapGL` canvas sits over the whole SVG, chrome and SVG tooltip indicators included, with or without a highlight; the point-mode highlight (`module:ChartTooltip/pointMode` FR6) and the cell-mode tint (`module:ChartTooltip/cellMode` FR4) paint above those canvases. A `dotGLInteractive` canvas sits inside its SVG series group and paints with the SVG series, under the highlight exception above. | current implementation and render-delegation tests; `module:Chart/seriesHighlight` FR5 (highlight order)         | verify             |
| FR4 | Primary series without a static color MUST receive deterministic colors from the active theme palette; utility marks MUST NOT consume palette or legend slots.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | implementation, palette test, and browser evidence                                                               | verify             |
| FR5 | Pointer movement MUST be normalized into plot coordinates and dispatch the nearest x-position; leaving the plot MUST clear the pointer state.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | current implementation and tooltip browser evidence                                                              | verify             |
| FR6 | `legend=true` MUST derive items from primary series, one item for series that share a label, a representative color and a swatch shape (`module:Chart/seriesHighlight` FR10); legend and tooltip config objects MUST enable their surfaces while overriding supported options.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | current implementation and focused tests; `module:Chart/seriesHighlight` FR10 (merged items, DEC-8)              | verify             |
| FR7 | The chart MUST expose a named `role="img"`; a supplied subtitle MUST be its description; each eligible dataset MUST also have the visually hidden table or summary that `module:Chart/dataTable` FR1–FR2 defines.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | current implementation (table), `module:Chart/dataTable` (summary; AR4 gap), WCAG 1.1.1, and accessibility tests | verify             |
| FR8 | Root DOM props and `ref` MUST reach the root container while Chart's own SVG name and description remain authoritative.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | shared BaseProps convention and focused regression test                                                          | verify             |
| FR9 | `line()` and `area()` MUST join points with straight segments unless the series passes `curve`; `curve: 'monotone'` opts it into a smooth curve. `band()` MUST join its bounds with straight segments.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | owner decision (straight by default); marks tests                                                                | decided            |

### Allowed variation

- **AV1 — Series output.** Mark definitions may render different SVG or canvas content while preserving the shared layout and render-order seams.
- **AV2 — Consumer chrome.** Grid, axes, interaction, and children slots may be absent or contain any valid chart-context consumer.

### Representative states

| State               | Required invariant                                                                                                                                                                                                                                                                                             | Allowed variation                                            |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Width not measured  | Height-reserving root only; no invalid SVG geometry.                                                                                                                                                                                                                                                           | Consumer root styling and DOM props remain applied.          |
| Normal data         | Shared finite scales and one clipped group per resolved series.                                                                                                                                                                                                                                                | Mark shape, color, and content come from series definitions. |
| Empty data          | Finite fallback scales; no invalid mark geometry.                                                                                                                                                                                                                                                              | Visible empty-state treatment remains unsettled.             |
| Small data          | Named image plus hidden data table.                                                                                                                                                                                                                                                                            | Cell text follows supplied row values.                       |
| More than 100 cells | Named image; a generated summary in place of the table (`module:Chart/dataTable`).                                                                                                                                                                                                                             | Individual values are not reachable as text.                 |
| Title and subtitle  | Visible header; SVG title/description associations.                                                                                                                                                                                                                                                            | Consumer text content.                                       |
| Legend enabled      | Derived or explicit items at top, bottom, start, or end.                                                                                                                                                                                                                                                       | Alignment and supplied items.                                |
| Tooltip enabled     | Pointer updates the indicator and the card of the active mode (`module:ChartTooltip/pointMode` FR1); a mouse leave clears it, while a kept touch selection stays (`module:ChartTooltip/touchInput` FR3).                                                                                                       | Custom renderer and placement.                               |
| Series highlighted  | Other primary series dim; the highlighted series paints above the other primary series on its surface, below annotations that painted above it; SVG chrome and the tooltip are unchanged; overlay WebGL canvases stay over the SVG, below the point-mode highlight (`module:Chart/seriesHighlight` FR5 limit). | Which input set it; the dimmed emphasis value.               |
| Narrow / RTL        | No horizontal page overflow; logical stack placement follows direction.                                                                                                                                                                                                                                        | Physical chart-domain order remains data-owned.              |

### Transformation and precedence order

- **ORD1 — Dimensions.** Merge default and supplied margins → clamp height and inner dimensions → derive scales → resolve series → render in FR3 order.
- **ORD2 — Domains.** A finite explicit domain wins; otherwise derive finite data extent → expand degenerate extent → apply the requested baseline/headroom → apply nicening only to automatic domains.
- **ORD3 — Accessible name.** Supplied title wins; otherwise format primary-series labels with the provider locale and interpolate them with `xKey`; with no primary series, use the localized generic name.

### Performance and resources

- **PR1 — Resize observation.** Each mounted chart observes its root with a dedicated `ResizeObserver` and disconnects it on unmount; migration to the shared observer remains an audit FIX.
- **PR2 — Pointer dispatch.** Pointer movement updates subscribers directly; tooltip React state changes only when the nearest data index changes.

## Accessibility contract

- **AR1 — Named image.** The SVG MUST expose `role="img"` with the resolved accessible name.
- **AR2 — Description.** A supplied subtitle MUST be linked through `aria-describedby` to an SVG `desc`.
- **AR3 — Small-data alternative.** Data within the cap of `module:Chart/dataTable` FR1 (rendered cells: data rows times value columns, each heatmap on its own grid) MUST be mirrored in a semantically headed, visually hidden table.
- **AR4 — Large-data alternative.** Above the table cutoff, `module:Chart/dataTable` gives a generated summary in place of each table; individual values are not reachable as text.
- AR4 gap: above 100 rendered cells, Chart renders neither a table nor a summary.
- **AR5 — Tooltip supplement.** Pointer tooltip content MUST NOT be the only available source for required chart information.

## Design relationships

| Anatomy or state | Design requirement                                      | Representation authority                                   | Hierarchy role | Component contract |
| ---------------- | ------------------------------------------------------- | ---------------------------------------------------------- | -------------- | ------------------ |
| Header           | Core Text roles                                         | delegated to `component:Text`                              | supporting     | FR7                |
| Plot and marks   | Meaningful graphics meet rendered contrast requirements | objective WCAG threshold; mark representation is unsettled | primary        | FR2, FR4           |
| Legend           | Labels and swatches preserve series association         | delegated to `component:ChartLegend`                       | supporting     | FR6                |
| Tooltip          | Temporal overlay                                        | current Design Conventions                                 | supporting     | FR5, FR6, AR5      |
| Hidden table     | Nonvisual data alternative                              | objective accessibility semantics                          | supporting     | AR3, AR4           |

### Theming anatomy

<!-- anatomy-theming:v1 -->

```json
{
  "Header": {
    "none": {
      "reason": "intentional: Text owns the visible title and subtitle styling."
    }
  },
  "Plot": {
    "none": {
      "reason": "unsettled: Chart does not currently expose a public theme target for the SVG plot root."
    }
  },
  "Grid and axes": {
    "none": {
      "reason": "unsettled: ChartGrid and ChartAxis own their output but do not yet have current component contracts."
    }
  },
  "Legend": {
    "none": {
      "reason": "unsettled: ChartLegend owns the visible legend but does not yet have a current component contract."
    }
  },
  "Tooltip and interactions": {
    "none": {
      "reason": "unsettled: ChartTooltip and consumer interaction layers own their painting surfaces."
    }
  },
  "Data table": {
    "none": {
      "reason": "intentional: The small-data table is visually hidden accessibility content."
    }
  }
}
```

## Family and system relationships

- `module:Chart/timeScale` owns the optional `xScaleType="time"` and
  `xTimezoneID`, the shared time scale, calendar ticks and time-bar geometry.
  Its FR6 excludes categorical-y series; FR10 governs the selected time group.
  Without the time option, scale selection and bar support are unchanged.

- `module:Chart/seriesHighlight` owns the series highlight: one target set by
  the built-in legend's hover and keyboard focus input (`module:ChartLegend/highlightInput`
  FR1–FR5), the dim of the other series, and the highlighted series' place on
  top of the other primary series on its paint surface, below annotations that
  painted above it; overlay WebGL canvases stay over the whole SVG. Without a highlight, paint is unchanged.

- `architecture:component-test-sufficiency` owns evidence quality and rational state partitioning.
- `architecture:component-theming-surface` owns anatomy-to-theme reachability.
- `spec:AST-002` owns public API admission and operation shape.
- `spec:AST-029` owns observational audit backfill and the external evidence receipt.

## Verification map

| Contract           | Verification                                                        | Representative states                                                        | Mutation or failure expectation                                                                                     | Audit section                        |
| ------------------ | ------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| FR1, PR1           | `Chart.test.tsx`; Chromium narrow captures                          | zero and positive width; resize; 320 px                                      | Removing measurement or cleanup leaves a blank/stale plot or a leaked observer.                                     | `audit:Chart/responsive-code-health` |
| FR2–FR4, ORD1–ORD2 | Chart and package tests; light/dark browser matrix                  | band and linear x; automatic/explicit domains; grouped/stacked/utility marks | A scale diverges, geometry becomes non-finite, clipping/order changes, or palette ownership drifts.                 | `audit:Chart/behavior-theming`       |
| FR5–FR6, PR2       | tooltip/legend tests; Chromium hover and layout captures            | hover/leave; derived/configured legend; all placements                       | Tooltip state goes stale, pointer work causes per-move commits, or chrome renders in the wrong layer.               | `audit:Chart/behavior`               |
| FR7, AR1–AR5, ORD3 | accessible-name/table tests; package-specific axe; browser receipts | title/subtitle; generated name; small, empty, and large data                 | Name/description disappears, the small-data table is lost, localization regresses, or the large-data gap is hidden. | `audit:Chart/accessibility-i18n`     |
| FR8                | root-prop/ref regression test and package typecheck                 | placeholder and measured render                                              | DOM props or ref stop reaching the root, or consumer styling replaces component styling.                            | `audit:Chart/public-api`             |

## Decision log

None. This draft records observed behavior and open gaps only.

## Open questions

- **OQ1 — On-demand table.** Whether Chart offers a control that builds the full table on request above the cutoff. (`human-api`)
- **OQ2 — Directional margins.** Should the experimental physical `left`/`right` margin fields migrate to logical names before a stable release? (`human-api`)
- **OQ3 — Series metadata.** How should per-chart identity, stack state, and resolved colors move behind a private boundary before the canary API stabilizes? (`human-api`)
- **OQ4 — Theming root.** Should Chart expose a public target for its plot/root surface, or intentionally remain token-only? (`human-design`)

## Content boundary

This file does not duplicate consumer prop tables/examples, current audit results,
implementation steps, or shared system rules. It links to their owners.
