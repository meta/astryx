---
schema_version: 3
template_version: 4
kind: module
id: module:ChartTooltip/pointMode
authority: current
archive_reason: null
superseded_by: null
approved_by: marie-lucas
approved_at: 2026-12-03
owners: [marie-lucas, cixzhang]
review_triggers: [public-api, behavior, interaction, layout, react-runtime]
verified_by:
  [
    packages/charts/src/ChartTooltip.test.tsx,
    packages/charts/src/ChartTooltip.pointMode.test.tsx,
    packages/charts/src/pointPick.test.ts,
    apps/storybook/stories/charts/Tooltip.stories.tsx,
    apps/storybook/stories/charts/WebGL.stories.tsx,
  ]
parent_component: component:ChartTooltip
references:
  [
    spec:AST-027,
    spec:AST-110,
    spec:AST-115,
    architecture:public-component-api,
    architecture:react-component-runtime,
    architecture:chart-point-pick,
    design:bidirectionality,
    module:Chart/seriesHighlight,
    architecture:rtl-audit-evidence,
    module:Chart/timeScale,
  ]
---

# pointMode module contract

<!-- path-applicability:v1 -->

```json
{
  "paths": [
    "packages/charts/src/ChartTooltip.tsx",
    "packages/charts/src/pointPick.ts",
    "packages/charts/src/pointMode.tsx",
    "packages/charts/src/marks/pointModeHook.ts",
    "packages/charts/src/cardPlacement.ts",
    "packages/charts/src/Chart.tsx",
    "packages/charts/src/tooltip.ts",
    "packages/charts/src/marks/dot.tsx",
    "packages/charts/src/marks/dotGL.tsx",
    "packages/charts/src/marks/dotGLInteractive.tsx"
  ]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | No new prop or field. `dotGLInteractive` takes no `renderTooltip`; custom point content uses `ChartTooltip`'s `render(xValue, rows)`. Chart's public `nearest` and `onPointer` are unchanged. No public field exposes dot geometry.                                                                                                                                                                                                                                                                                                                                                   |
| Behavior                | For mouse moves and pen moves without contact on a chart whose primary series are all dot-family marks, `ChartTooltip` describes the one eligible dot nearest the pointer in x and y, within that dot's reach (painted radius + 8 CSS px); a tie goes to the dot actually drawn on top, in the stacking with no series highlight applied (FR2), and the card closes beyond reach. Touch input, pen moves in contact and every other chart keep x-group selection, except a chart in cell mode (`module:ChartTooltip/cellMode`). For built-in marks, only `ChartTooltip` draws a card. |
| End-user impact         | People who hover a scatter see the dot under the pointer, not every row at that x, with the same card chrome and default-body treatment as other charts. A scatter with neither `tooltip` nor a composed `ChartTooltip` shows no card.                                                                                                                                                                                                                                                                                                                                                |
| Builder impact          | A `dotGLInteractive` `renderTooltip` moves to `tooltip={{render: (x, rows) => …}}`, which receives the raw x value and the picked point's row, not the whole datum or its index.                                                                                                                                                                                                                                                                                                                                                                                                      |
| Compatibility/readiness | A disclosed break of `dotGLInteractive`'s `renderTooltip` on the canary package (DEC-4); a changed default for dot-only charts with a tooltip (DEC-3).                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Review checks           | Reject a built-in mark that renders a card, halo or hit target; a public field or prop for the pick; pick work unless a `ChartTooltip` is mounted on a chart that meets FR1's series condition; a pick other than the nearest eligible dot by FR2 and FR3; a row or highlight for a series a composed tooltip omits; a placement read on a same-hit move; a mechanism requirement that belongs to `architecture:chart-point-pick`.                                                                                                                                                    |
| Governing rules         | `spec:AST-027` FR7 and FR8 (the card is a Layer in the top layer); `spec:AST-110` FR3 (copies share coordinating state); `spec:AST-115` (row value text); `architecture:react-component-runtime` INV18; `architecture:chart-point-pick` holds the mechanism.                                                                                                                                                                                                                                                                                                                          |

This table is a review projection; the body below is authoritative.

## Intent

A scatter answers "which dot is this?", so its tooltip describes one dot: the
dot nearest the pointer. This module owns that point mode of `ChartTooltip`:
when it applies, how the dot is picked, which dots may be picked, what the card
shows and where it sits, and the observable guarantees of the pick. `ChartTooltip` stays the only card renderer for built-in
marks, so the card chrome and default-body treatment match every other chart.

This record contracts the dot slice only. Cell picking on `heatmapGL` belongs
to `module:ChartTooltip/cellMode`. Value formats on WebGL marks and the
highlight's appearance stay uncontracted.

## Compatibility and migration

- Released default preserved: no for dot-only charts with a tooltip, for mouse
  moves and pen moves without contact (DEC-3); yes for every other chart with a mouse or a hovering pen. Touch and pen moves in
  contact never enter point mode; their selection follows FR1 and their activation
  follows `module:ChartTooltip/touchInput`
- Compatibility class: a disclosed break of `dotGLInteractive`'s
  `renderTooltip` on the canary package (DEC-4); no other API change
- Package copies: a dot factory from a copy whose dot factories do not install
  point mode is on an older protocol version (FR9). Its series are not
  dot-family series, so they get x-group selection. A `ChartTooltip` from such
  a copy likewise gives this version's dot series x-group selection
- Migration decision: DEC-4

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- Mode selection between point mode, cell mode and x-group mode (FR1). Cell
  mode's own rules belong to `module:ChartTooltip/cellMode`.
- The point pick, its reach, ties, identity and eligibility (FR2, FR3).
- Point-mode content, composition with a `series` subset, closure, highlight
  and placement (FR4–FR7).
- The rule that only `ChartTooltip` renders a card for built-in marks (FR8).
- The pick's guarantees across package copies, rendering resources and pick
  accelerators (FR9, FR10).

**Does not own / non-goals**

- x-group selection, rows, indicator and placement — owned by
  `component:ChartTooltip`.
- The pointer stream, its coordinates and the public `nearest` — owned by
  `component:Chart`.
- The internal seam, registry, index and accelerator that serve the pick —
  owned by `architecture:chart-point-pick`.
- Card host, top-layer promotion and portal scope — owned by
  `component:ChartTooltip` FR6, `spec:AST-027` and `architecture:layer-runtime`.
- Row value text and formats — owned by `spec:AST-115`.
- The highlight's appearance (ring, outline, color) — unsettled; Design owns
  the choice.
- Cell picking on `heatmapGL` — owned by `module:ChartTooltip/cellMode`.
- Hover on `streamGL`, custom series and
  caller-added interactions — uncontracted.
- Keyboard and assistive-technology access to individual points — uncontracted;
  `component:Chart` and `component:ChartTooltip` hold the open questions.
- Mirroring a chart's axes on a right-to-left page — uncontracted;
  `design:bidirectionality` DR5 and `architecture:rtl-audit-evidence` D5 keep
  a chart plot physical. FR7 states the side a mirrored chart's card takes, so
  a mirroring feature inherits it.

## Public API and concepts

| Concept           | Closed values or states                                                                                                                                                                                                                                                                                                                                                                                                                | Meaning                                                                                                                                                | Default            | Owner                           | Stability    |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------ | ------------------------------- | ------------ |
| mode              | `point`, `cell`, `x-group`                                                                                                                                                                                                                                                                                                                                                                                                             | how `ChartTooltip` selects what it describes; derived from the move's input and the chart's series, never set by a prop                                | derived (FR1)      | `module:ChartTooltip/pointMode` | experimental |
| dot-family series | series from the built-in `dot`, `dotGL` and `dotGLInteractive` factories                                                                                                                                                                                                                                                                                                                                                               | a series that one of those factories produced, in the package or in a copy of it on the same protocol version; the `type` string alone never qualifies | none               | `module:ChartTooltip/pointMode` | internal     |
| reach             | CSS px                                                                                                                                                                                                                                                                                                                                                                                                                                 | the distance from a dot's painted center within which the pointer can pick it                                                                          | painted radius + 8 | `module:ChartTooltip/pointMode` | experimental |
| hover-capable pen | a pen pointer move with no contact. The tip and eraser bits (`buttons & 33`; an eraser touching the surface reports 32) decide; when no button is pressed, a pressure above 0 also counts as contact. A barrel button alone is not contact, whatever pressure the hardware reports with it: hardware without pressure support reports 0.5 while any button is pressed. The classification is only as good as what the hardware reports | a pen hovering over the chart; a pen move in contact is treated as touch, whatever the device                                                          | none               | `module:ChartTooltip/pointMode` | experimental |
| picked point      | a series identity and a datum index, or none                                                                                                                                                                                                                                                                                                                                                                                           | the one dot the card and highlight describe                                                                                                            | none               | `module:ChartTooltip/pointMode` | internal     |

## Behavioral contract

| ID   | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Basis        | Draft review state |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------ | ------------------ |
| FR1  | For mouse moves and pen moves without contact (hover), `ChartTooltip` MUST use point mode when the chart has at least one primary series and every primary series is a dot-family series, cell mode when the only primary series is a built-in `heatmapGL` and the chart has the scales the mark needs, as `module:ChartTooltip/cellMode` FR1 states, and x-group mode otherwise: when any primary series is another mark, an unknown or custom series definition, or `streamGL`, when a chart that contains a heatmap does not meet cell mode's condition, or when there is no primary series. A pen move in contact, tip or eraser, as the hover-capable pen concept defines it, is treated as touch. A chart that contains a heatmap shows no crosshair or hover dot in any mode (`module:ChartTooltip/cellMode` FR3 and FR8); a heatmap that `module:Chart/timeScale` FR6 removes does not count. Touch uses the x-group mode on every chart except a chart in cell mode, which `module:ChartTooltip/cellMode` FR1 governs, with the activation `module:ChartTooltip/touchInput` states, whenever the current input path delivers a touch event, and point mode adds no tap or drag activation. Utility annotations do not change the mode and are never pick candidates; they are `referenceLine`, `errorBar`, `band` and `trendLine`, and a utility annotation added later states that it is one. The mode reads the chart's own series, not the `series` passed to a composed `ChartTooltip`. No prop selects the mode. | DEC-3        | settled            |
| FR2  | When point mode is active, the picked point MUST be the eligible dot (FR3) whose painted center is nearest the pointer by Euclidean distance in plot CSS pixels, among dots whose reach, painted radius + 8 CSS px, contains the pointer. At equal distance, the dot actually drawn on top wins: in one series, the later datum, and a dot on the chart's WebGL overlay (`dotGL`) over a dot drawn in the chart's SVG (`dot`, `dotGLInteractive`). Between series on one paint surface, the tie follows their stacking with no series highlight applied, which need not follow series order: a series highlight raises a series (`module:Chart/seriesHighlight` FR5) without changing the pick. When no eligible dot's reach contains the pointer, nothing is picked. A picked point is identified by its series identity and datum index, never by the datum index alone.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | DEC-3        | settled            |
| FR3  | A dot MUST be eligible exactly when all of these hold: Chart places its x on the plot (a number, a `Date` or a numeric string through the continuous x scale Chart draws with, or a category on a band scale) and the x is not missing (null, undefined, a boolean or a blank string); its raw y is a finite number; its projected center is finite; its painted radius is greater than 0; and its painted disc intersects the plot clip, so a partly visible dot is eligible and a wholly clipped one is not. Eligibility does not change how a mark paints and never reads a missing value as 0.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | DEC-6        | settled            |
| FR4  | In point mode, the default body MUST show the picked point's x text, then one row for the picked point, with the same value context as x-group mode: the chart's `formatXValue` for the x text and the series' value text under `spec:AST-115`, under which `dotGL` and `dotGLInteractive` rows take no format and show their values unchanged (`spec:AST-115` FR9). When the chart has one primary series the row is unlabeled; with several, it carries the picked series' label and swatch. The count reads the chart's own series, not the `series` passed to a composed `ChartTooltip`. A custom `render(xValue, rows)` MUST receive the picked point's raw x value and that one row, carrying the picked point's raw value.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | DEC-1        | settled            |
| FR5  | When a composed `ChartTooltip`'s `series` do not include the picked point's series, that pick MUST show no card and no highlight. No other dot is picked in its place, and no row from outside the composition appears.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | DEC-6        | settled            |
| FR6  | In point mode, a miss, leaving the plot, a pick that a data or layout change leaves no longer eligible (FR3) or no longer present, and a custom `render` that returns `null` MUST keep the card closed or close an open card, and a later valid pick MUST be able to open it again, as `component:ChartTooltip` FR2 requires in x-group mode. `ChartTooltip` MUST draw at most one highlight, at the picked point, and no crosshair or band highlight; `showHoverDots` turns the highlight off, and `hoverIndicator` draws nothing. The highlight follows the pick when a custom `render` returns `null`, as in x-group mode. The highlight never intercepts the pointer.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | DEC-1        | settled            |
| FR7  | In point mode, the card MUST take `ChartTooltip`'s side semantics (parent FR5) relative to the picked point instead of the plot top: `auto` starts on the right and flips to the left when the card does not fit at the right (DEC-7). This holds on every chart that is not mirrored, on a left-to-right and a right-to-left page, whatever the y axis's side (left, right or both), and with a descending `xDomain`, which orders values and does not mirror the chart. The card's content respects its containing text direction under the normal bidirectional rules. A mirrored chart, one laid out right to left with its y axis moved to the right as part of that mirroring, starts on the left and flips to the right when the card does not fit. `left` and `right` are physical sides, as in parent FR5, and `top` is above the point. Beside the point, the card is vertically centered on it. When the card fits on its side, it keeps an 8px gap beyond the point's highlight, or beyond its painted radius when the highlight is off, and stays inside the viewport. When it does not fit, it is clamped toward the viewport and may cover the point. Custom-rendered content keeps its caller-owned size.                                                                                                                                                                                                                                                                                                      | DEC-1, DEC-7 | settled            |
| FR8  | For the built-in chart marks, `ChartTooltip` MUST be the only renderer of a tooltip card or hover highlight. The built-in dot-family marks draw no card, halo or hit target of their own, and `dotGLInteractive` does not accept `renderTooltip`. A chart with neither `tooltip` nor a composed `ChartTooltip` shows no card.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | DEC-1, DEC-4 | settled            |
| FR9  | The pick MUST be the same when `ChartTooltip`, Chart and the dot factories come from different copies of the package on the same protocol version as when they come from the package alone, in either combination. A series definition that no built-in dot factory produced MUST NOT be treated as dot-family, whatever its `type` string. An optional resource that only serves the pick, such as a GPU pick buffer, MUST NOT change the pick when it is absent, stale or lost. No public field, prop or public global exposes dot geometry.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | DEC-1        | settled            |
| FR10 | For every pointer position, the picked point MUST equal FR2's nearest eligible dot computed from the dots' geometry, whatever accelerates the pick; a GPU readback alone never decides it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | DEC-2        | settled            |

### Transformation and precedence order

- **ORD1 — Point pick.** Mode (FR1), then eligibility (FR3), then the nearest
  dot within reach with the drawn-on-top tie in the stacking with no series
  highlight applied (FR2), then the composition check
  (FR5), then closure, content, highlight and placement (FR6, FR4, FR7). A step
  that yields nothing leaves the card closed.

### Performance and resources

- **PR1 — Pick work is demand-driven.** Pick data exist only while a `ChartTooltip` is mounted on a chart that meets FR1's series condition (every primary series is a dot-family series). A dot factory's capability registration (`architecture:chart-point-pick` INV1) is not pick data. Queries run only on hover moves that FR1 puts in point mode: mouse moves and pen moves without contact. A touch move or a pen move in contact neither queries nor releases them. This is about work, not bundle size. A pointer move does not repeat the preparation
  that a layout or data change requires.
- **PR2 — Hover cost.** For a pointer move that changes the picked point, the
  time from the page's `pointermove` dispatch, which Chrome aligns to the next
  animation frame, to the first paint of the updated card MUST have a p95 under
  16 ms at 10,000 dots in Chrome under a phone emulation profile: a phone
  viewport with 4× CPU throttling. The profile is a reproducible stand-in, not a
  measurement of a real phone. Every driver move to a position where the oracle
  expects a different pick from the previous move is a sample. Two kinds of
  deadline miss count above the bound, each reported as its own count and given
  no duration: a move that Chrome coalesced, so it was never dispatched, and a dispatched move whose correct card never painted. The full latency
  from the input event to that paint, which includes the wait to the frame
  boundary, is reported beside it and does not gate. Both come from one run: an external driver sends synthetic pointer moves at a fixed interval of at least one display frame of the profile (50 ms in the reference run), each to a position whose expected pick differs from the previous one. Only a move where
  the oracle expects no dot or the same dot is not a sample; a wrong pick is
  never excluded. The same measurements at 200 and 100,000 dots, on desktop and
  under the profile, are recorded; only the 10,000-dot profile bound gates. Each
  measurement names its hardware, GPU, browser version, profile, viewport,
  device pixel ratio, move interval and number of coalesced moves.
- **PR3 — No new per-move layout reads.** Point mode reuses Chart's plot
  coordinates; Chart's existing pointer coordinate transform is not a placement
  read. A move that keeps the same picked point, with unchanged content and
  geometry, neither reads layout for placement nor commits. A page scroll, a window resize or a re-layout that leaves the same pick valid only makes the card's placement stale: the next move re-places it once and the card stays open. A pick that the change makes invalid closes the card (FR6).

## Accessibility contract

- **AR1 — Supplemental pointer detail.** Point mode is pointer-only detail for
  mouse moves and pen moves without contact (FR1). Touch and pen contact never
  activate point mode: their selection mode follows FR1, and their activation
  follows `module:ChartTooltip/touchInput`. Point mode does not replace the
  chart's existing accessible surfaces.
  Keyboard and assistive-technology access to individual points stays
  uncontracted.

## Design relationships

| Anatomy or state             | Design requirement                 | Representation authority                                                                                                                                        | Module contract |
| ---------------------------- | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| Picked-point highlight       | none                               | unsettled; Design selects the ring or outline treatment                                                                                                         | FR6             |
| Card chrome and default body | none                               | prescribed by `component:ChartTooltip`; the same chrome and body treatment in both modes                                                                        | FR4, FR8        |
| Card side under `auto`       | `design:bidirectionality` DR5, DR7 | the right, then the left, on every unmirrored chart, whatever the page direction, y-axis side or x-domain order; content respects its containing text direction | FR7, DEC-7      |

## Parent and system relationships

- `component:ChartTooltip` owns the card host, x-group behavior, closure (FR2)
  and side semantics (FR5); in point mode, this record governs selection,
  content, highlight and placement relative to the picked point.
- `component:Chart` owns pointer dispatch and the public `nearest`, which point
  mode leaves unchanged.
- `spec:AST-115` owns row value text; FR14 keeps series without a value key out
  of rows, and no dot-family series lacks one.
- `architecture:chart-point-pick` owns the seam, registry, index and accelerator
  rules that serve FR9, FR10 and PR1; `spec:AST-110` FR3 governs the state that
  package copies share.

## Verification map

| Contract | Verification                                                                                                                                                                                                                                                                                                                                                                                                           | Representative states                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Mutation or failure expectation                                                                                                                                                                                                                                               |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1      | `ChartTooltip` tests over the mode table and input types                                                                                                                                                                                                                                                                                                                                                               | dot only, `dotGL` only, mixed dot and line, dot with `referenceLine`, dot with `trendLine`, custom `SeriesDef` typed `dot`, no primary series, one `heatmapGL` with both band scales (cell mode), `heatmapGL` beside a bar, one `heatmapGL` on a linear x scale that is not a time axis (x-group mode), one `heatmapGL` on a time axis (cell mode), `streamGL`; mouse, hovering pen, pen tip in contact, pen eraser in contact, touch; a switch from hover to touch on one chart | a mixed, custom or empty chart in point mode, a dot-only chart in x-group mode for a mouse or hovering pen, point mode for a pen tip or eraser in contact or for touch, or a point-mode card left open after a switch to touch, fails                                         |
| FR2, FR3 | a brute-force oracle over the original eligible dots, against the production query; a real-Chrome tie check                                                                                                                                                                                                                                                                                                            | randomized and fixed sets; exact ties within a series, between `dot` and `dotGL`, and between two `dotGL` series before and after reordering the series; duplicate points; mixed sizes; band and continuous x; `Date` and numeric-string x on an `xDomain` window; missing, blank, boolean and unplaceable x; partly and wholly clipped dots; missing and non-finite y; radius 0; an exact tie between two `dot` series while a series highlight raises the earlier one          | any pick that differs from the oracle, a pick beyond reach, a tie won by a dot drawn underneath with no series highlight applied, or a pick that changes when a series highlight is set, fails                                                                                |
| FR4      | `ChartTooltip` content tests                                                                                                                                                                                                                                                                                                                                                                                           | one and several primary series; `formatXValue` set; custom `render`; `dotGL` row text                                                                                                                                                                                                                                                                                                                                                                                            | a second row, a missing label or swatch with several series, a formatted value passed to `render`, or a format on a WebGL row, fails                                                                                                                                          |
| FR5      | composed `ChartTooltip` test                                                                                                                                                                                                                                                                                                                                                                                           | picked series omitted; picked series included                                                                                                                                                                                                                                                                                                                                                                                                                                    | a card, a highlight or another dot's row for an omitted series fails                                                                                                                                                                                                          |
| FR6      | `ChartTooltip` closure and highlight tests                                                                                                                                                                                                                                                                                                                                                                             | miss; leave; a pick made ineligible by a data or layout change; custom `null`; the same row in a different series; highlight on and off                                                                                                                                                                                                                                                                                                                                          | an open card after a miss, leave, ineligible pick or custom `null`, no reopening on a later valid pick, a missing highlight under custom `null`, or a crosshair, fails                                                                                                        |
| FR7      | real-Chrome placement checks                                                                                                                                                                                                                                                                                                                                                                                           | `auto` near both edges on a left-to-right and a right-to-left page, with a descending `xDomain`, and with a right-side y axis and with two y axes; card content direction inside a right-to-left region; `left`, `right`, `top`; highlight on and off; oversized custom content; light and dark; desktop and phone                                                                                                                                                               | a card covering the picked dot when it fits beside it, a card outside the viewport when it fits, an `auto` card on a chart that is not mirrored that starts on the left when it fits on the right, or card content that does not respect its containing text direction, fails |
| FR8      | mark tests; WebGL Storybook play                                                                                                                                                                                                                                                                                                                                                                                       | `dotGLInteractive` with `tooltip`, with a composed `ChartTooltip`, and with neither                                                                                                                                                                                                                                                                                                                                                                                              | a mark-drawn card, halo or hit target, or a card with neither, fails                                                                                                                                                                                                          |
| FR9      | copy and resource tests                                                                                                                                                                                                                                                                                                                                                                                                | package and copied components combined both ways; React StrictMode; rebuild and unmount mid-hover; two charts on one page; a def with only a `type`; a lost optional pick resource                                                                                                                                                                                                                                                                                               | a pick that differs between combinations, a `type`-only def treated as dot-family, or a pick changed by a lost or stale optional pick resource, fails                                                                                                                         |
| FR10     | oracle comparison over every tested pointer position; a real-Chrome comparison when an accelerator serves the pick                                                                                                                                                                                                                                                                                                     | obscured centers; exact ties; device pixel ratio changes                                                                                                                                                                                                                                                                                                                                                                                                                         | any pick that differs from FR2's exact result fails                                                                                                                                                                                                                           |
| PR1      | demand test                                                                                                                                                                                                                                                                                                                                                                                                            | a chart without `tooltip`; an x-group chart; a point-mode chart mounted and unmounted; repeated moves without a layout change                                                                                                                                                                                                                                                                                                                                                    | pick work or pick data unless a `ChartTooltip` is mounted on a chart that meets FR1's series condition, or preparation repeated per move, fails                                                                                                                               |
| PR2      | fixed-cadence external driver in Chrome (synthetic pointer moves at a fixed interval of at least one display frame of the profile), desktop and the phone emulation profile, with a trace that marks each move's input, its `pointermove` dispatch, the card commit and the first paint, and a receipt naming hardware, GPU, browser version, profile, viewport, device pixel ratio, move interval and coalesced moves | 200, 10,000 and 100,000 dots; moves across known changing picks                                                                                                                                                                                                                                                                                                                                                                                                                  | a dispatch-to-paint p95 of 16 ms or more at 10,000 dots under the profile, a coalesced or unpainted changing move or a wrong pick left out of the samples or given a duration, or a run that omits the input-to-paint latency, fails                                          |
| PR3      | layout-read and commit counting test; real-Chrome scroll check                                                                                                                                                                                                                                                                                                                                                         | same clean hit; point changes; scroll, resize and re-layout with the same valid pick and with a pick they make ineligible; leave; custom `null`; the same row in a different series                                                                                                                                                                                                                                                                                              | a placement read or commit on a same clean hit, a missing re-placement or a closed card after a scroll, resize or re-layout that keeps the pick valid, an open card after one that makes it ineligible, or a stale card after leave, fails                                    |
| AR1      | pointer-type tests                                                                                                                                                                                                                                                                                                                                                                                                     | mouse, hovering pen, a hovering pen holding its barrel button, pen tip in contact, pen eraser in contact, touch tap and drag                                                                                                                                                                                                                                                                                                                                                     | touch or pen contact that enters point mode fails                                                                                                                                                                                                                             |

## Decision log

### DEC-1 — ChartTooltip is the only card renderer

**Reference:** `module:ChartTooltip/pointMode/DEC-1`
**Decider:** `marie-lucas`, `2026-12-01`

One component draws every tooltip card and highlight for the built-in marks, so
card chrome, default-body treatment and hover behavior match across charts.
Marks draw no card; `ChartTooltip` reads their geometry.

Rejected: a mark-local card that a mounted `ChartTooltip` suppresses.

### DEC-2 — The pick is exact

**Reference:** `module:ChartTooltip/pointMode/DEC-2`
**Decider:** `marie-lucas`, `2026-12-01`

The pick must describe the dot nearest the pointer, so it is computed exactly
from the dots' geometry. A GPU color pick returns the last disc drawn at a pixel,
not the nearest center, so a GPU readback alone never decides the pick.

### DEC-3 — Dot-only charts default to point mode

**Reference:** `module:ChartTooltip/pointMode/DEC-3`
**Decider:** `marie-lucas`, `2026-12-01`

A chart drawn only with dots describes the one dot nearest the pointer, within
the dot's painted radius + 8 CSS px. A tie goes to the dot drawn on top, which
the reader sees; while a series highlight raises a series, the tie keeps the
stacking with no highlight applied (FR2). Charts that mix marks keep comparing values at one x.

Rejected: a prop that selects the mode.

### DEC-4 — `dotGLInteractive` takes no `renderTooltip`

**Reference:** `module:ChartTooltip/pointMode/DEC-4`
**Decider:** `marie-lucas`, `2026-12-01`

Custom tooltip content has one place, `ChartTooltip`'s `render`, which receives
the raw x value and the picked point's row. `dotGLInteractive` has no
`renderTooltip`, a disclosed break on the canary package; content that needs
datum fields beyond x and the value is not expressible.

### DEC-5 — Hover work is gated at 10,000 dots under a phone profile

**Reference:** `module:ChartTooltip/pointMode/DEC-5`
**Decider:** `marie-lucas`, `2026-12-02`

The time from the frame-aligned pointer dispatch to the first paint of the
updated card stays under 16 ms at p95 at 10,000 dots under a throttled phone
emulation profile. The wait from
the input to the frame boundary is outside the chart's control, so the full
input-to-paint latency is reported, not gated. 100,000 dots are measured and
recorded, not gated.

### DEC-6 — Partly visible dots are eligible; an omitted series shows nothing

**Reference:** `module:ChartTooltip/pointMode/DEC-6`
**Decider:** `marie-lucas`, `2026-12-01`

A dot the reader can see in part can be picked; a dot clipped out of view
cannot, and neither can a dot a mark paints for a missing value. A composed tooltip that leaves out the picked dot's series shows no card
and no highlight, so the tooltip never describes a different dot than the one
under the pointer.

### DEC-7 — Point-mode `auto` starts on the right unless the chart is mirrored

**Reference:** `module:ChartTooltip/pointMode/DEC-7`
**Decider:** `marie-lucas`, `2026-12-03`

On a chart that is not mirrored, `auto` starts on the right and flips to the
left when the card does not fit, on both page directions, whatever the y axis's
side, and with a descending `xDomain`, which orders values and does not mirror
the chart. The card's content respects its containing text direction under the
normal bidirectional rules. Only a mirrored
chart, laid out right to left with its y axis moved to the right as part of
that mirroring, starts on the left and flips to the right. The decider's four
cases: "LTR, y-axis on the left, tooltip opens on the right unless there is not
enough space at the end. LTR, y-axis on the right, tooltip still opens on the
right unless there is not enough space at the end. RTL, y-axis on the left,
same tooltip opens on the right, but text inside is flipped. RTL, y-axis is
flipped to the right, tooltip opens on the left and flips to the right is there
is not enough space at the end (aka, left)." The right is the side parent
FR5's grouped `auto` starts on, so both modes agree on an unmirrored chart.

Rejected: the page's direction, which mirrors the card of a physical chart
(DR5); the x domain's order, which would flip the card for a descending domain
that does not mirror the chart; the y axis's side, which would move the card
with axis layout.

## Open questions

None.

## Content boundary

This record does not duplicate consumer signatures or examples, `ChartTooltip`'s
x-group behavior, Chart's pointer dispatch, value-format rules, implementation
steps, or audit results. It links to their canonical owners.
