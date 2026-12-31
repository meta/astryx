---
schema_version: 3
template_version: 4
kind: module
id: module:ChartTooltip/touchInput
authority: current
archive_reason: null
superseded_by: null
approved_by: marie-lucas
approved_at: 2026-12-22
owners: [marie-lucas, cixzhang]
review_triggers: [behavior, interaction, accessibility, react-runtime]
verified_by:
  [
    packages/charts/src/ChartTooltip.test.tsx,
    apps/storybook/stories/charts/Tooltip.stories.tsx,
  ]
parent_component: component:ChartTooltip
references:
  [
    module:ChartTooltip/pointMode,
    module:ChartTooltip/cellMode,
    architecture:interaction-modality,
    architecture:react-component-runtime,
    architecture:layer-runtime,
    spec:AST-110,
  ]
---

# touchInput module contract

<!-- path-applicability:v1 -->

```json
{
  "paths": [
    "packages/charts/src/Chart.tsx",
    "packages/charts/src/ChartTooltip.tsx"
  ]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | None. No prop or field changes.                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Behavior                | A touch press inside the plot selects the column (x-group mode) or the cell (cell mode) under it at once. A horizontal drag moves the selection. After lift, the selection and its card stay. A press outside the plot, a second press on the same selection, Escape, a scroll, or a cancelled touch ends it. One kept selection exists per page. A vertical swipe scrolls the page, and pinch zoom works. A pen in contact acts as touch. A mouse hovers as before. |
| End-user impact         | People on phones and tablets can tap a bar, a point in time or a heatmap cell and read its card without holding their finger on the chart, and drag across the chart to compare values.                                                                                                                                                                                                                                                                              |
| Builder impact          | None.                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Compatibility/readiness | Additive for touch and pen in contact. Mouse and hovering pen are unchanged.                                                                                                                                                                                                                                                                                                                                                                                         |
| Review checks           | Reject a selection that needs a move; a card that closes on lift; a kept card that a press outside, a press on the card, a second press, Escape, a scroll or a cancel does not end; two kept cards on one page; a plot that blocks vertical page scrolling or pinch zoom; touch handling in an Effect; any change to mouse or hovering-pen behavior.                                                                                                                 |
| Governing rules         | `module:ChartTooltip/pointMode` FR1 (touch uses the x-group mode outside cell mode); `module:ChartTooltip/cellMode` FR1 (touch uses cell mode on a heatmap); `architecture:interaction-modality` (input-specific behavior).                                                                                                                                                                                                                                          |

This table is a review projection; the body below is authoritative.

## Intent

A chart tooltip answers "what is here?", and on a touch screen the reader asks
by pressing. A finger covers the card's target while it is down, so the answer
stays readable after the finger lifts. This module owns how touch and a pen in
contact start, move, keep and end a tooltip selection. Which selection the
press makes (a column or a cell) belongs to the mode records.

## Compatibility and migration

- Released default preserved: yes for mouse and hovering pen; no for touch and
  pen in contact.
- Compatibility class: additive.
- Migration decision: none needed.

## Ownership boundary

**Owns**

- Touch and pen-in-contact activation, movement, keeping, dismissal and
  scrolling for the x-group mode and the cell mode (FR1–FR6).

**Does not own / non-goals**

- Mode selection and what a selection shows — owned by
  `module:ChartTooltip/pointMode` and `module:ChartTooltip/cellMode`.
- Card chrome and placement — owned by `component:ChartTooltip` and
  `module:ChartTooltip/groupedPlacement`.
- Point mode, which takes no touch input (`module:ChartTooltip/pointMode` FR1).

## Public API and concepts

| Concept       | Closed values or states | Meaning                                                                                                                | Default | Owner                            | Stability    |
| ------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------- | -------------------------------- | ------------ |
| touch gesture | idle, active, kept      | Active: a touch or pen contact that started inside the plot is down. Kept: the contact lifted and its selection stays. | idle    | `module:ChartTooltip/touchInput` | experimental |

## Behavioral contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Basis                               | Review state |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- | ------------ |
| FR1 | A touch press, or a pen press in contact, inside the plot MUST start a selection on the press itself, with no move needed: the column under it in the x-group mode, or the cell under it in cell mode. The active mode then decides the card content, its suppression (such as a custom `render` that returns `null`) and the enabled indicators (such as `hoverIndicator={false}`). A press on a plot with nothing to select shows nothing. These rules cover every chart in the x-group mode and every chart in cell mode.                                                                                                                                    | DEC-1, DEC-2                        | settled      |
| FR2 | While a touch gesture is active, horizontal movement MUST move the selection to the column or cell under the contact. The plot allows vertical page panning and pinch zoom (`touch-action: pan-y pinch-zoom`), so a vertical swipe scrolls the page. When the browser takes the gesture for scrolling, the pointer is cancelled and the selection ends; it does not resume on a later move.                                                                                                                                                                                                                                                                     | DEC-2                               | settled      |
| FR3 | Lifting the contact MUST keep the selection, its card and its indicator: after a tap, the tapped column or cell; after a drag, the last one. A pointer leave that follows the lift does not end it.                                                                                                                                                                                                                                                                                                                                                                                                                                                             | DEC-2                               | settled      |
| FR4 | A kept selection MUST end on a press outside the plot (an axis, the card, or anywhere else on the page), on Escape, on a scroll of the page or of a scroller that contains the chart, or on a cancelled pointer. A second press on the same column or cell ends it on release over that column or cell; if the press drags to another column or cell, it scrubs there instead. A press on another column or cell inside the plot moves the selection there. While a selection is kept, its card takes pointer hits, so a press on the card is a press outside the plot, not a press on the plot under it; while a mouse hovers, the card takes none, as before. | DEC-2                               | settled      |
| FR5 | At most one kept touch selection MUST exist on a page. A press that starts a selection on one chart ends a kept selection on another. When contacts on two charts overlap, each shows its own active selection while down, and the one lifted last is the one kept: becoming kept ends any other kept selection. The browser keeps pinch zoom and cancellation. The kept selection is recorded in one store per document under a protocol-versioned key, so copies of the charts package on the same protocol share it (`spec:AST-110` FR3).                                                                                                                    | DEC-2                               | settled      |
| FR6 | Touch MUST NOT change mouse or hovering-pen behavior: a mouse still hovers and clears on leave. A mouse move over the plot replaces a kept touch selection with the hovered one.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | `module:ChartTooltip/pointMode` FR1 | settled      |

FR2 limit: inside a horizontally scrolling container, a sideways swipe on the plot scrubs the chart and does not scroll the container.

### Performance and resources

- **PR1 — No new Effect.** Touch handling lives in the plot's pointer
  callbacks. A kept selection uses Core's shared outside-press and Escape
  dismissal mechanisms (`architecture:layer-runtime`). A scroll of the page or
  of a scrolling ancestor of the chart, across shadow boundaries, ends it. The
  chart releases its dismissal resources when the selection ends, the plot is
  replaced or the chart unmounts; no page owner or listener survives disposal.
  A move within the selected column or cell changes no state.

## Accessibility contract

- **AR1 — Same content for the same selection.** A touch selection shows the
  same card content as a hover selection of the same column or cell in the same
  mode. On a dot-only chart, touch uses the x-group mode while a mouse uses point
  mode, so their cards differ (DEC-2).
- **AR2 — The reader dismisses a kept card.** A kept card ends on Escape or a
  press outside the plot, without a timeout.
- AR1 gap: a keyboard cannot reach individual columns or cells
  (`component:ChartTooltip` open question).

## Design relationships

| Anatomy or state | Design requirement                                                                                    | Representation authority                                         | Module contract |
| ---------------- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | --------------- |
| touch selection  | the same card and enabled indicators as a hover selection of the same column or cell in the same mode | `component:ChartTooltip` FR4; `module:ChartTooltip/cellMode` FR4 | FR1, FR3, AR1   |

## Parent and system relationships

- `module:ChartTooltip/pointMode` FR1 sends touch to the x-group mode outside
  cell mode, with this module's activation.
- `module:ChartTooltip/cellMode` FR1 sends touch to cell mode on a one-heatmap
  chart, with this module's activation; its lift and dismissal follow FR3–FR5.

## Verification map

| Contract | Verification                               | Representative states                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Mutation or failure expectation                                                                                                                                |
| -------- | ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1      | touch tests; real-Chromium touch emulation | a tap on a bar column; a tap on a heatmap cell; a pen tip press; `hoverIndicator={false}`; a custom `render` that returns `null`; an empty plot; a dot-only chart; a mixed bar and line chart                                                                                                                                                                                                                                                                                                                                                                                                                                 | a selection that needs a move, an indicator shown when disabled, or a card shown for a `null` render fails                                                     |
| FR2      | touch tests; real-Chromium touch emulation | a horizontal drag across columns; a vertical swipe on a tall page; a horizontal drag, a cancel, then a further move; a pinch                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | a plot that blocks the page scroll or pinch zoom, a selection that does not follow a horizontal drag, or a gesture that resumes after a cancel fails           |
| FR3      | touch tests                                | lift after a tap; lift after a drag; lift then the pointer leave that follows, for a kept column and a kept cell                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | a card or indicator that closes on lift or on the following leave, or that shows other than the last selection, fails                                          |
| FR4      | touch tests; real-Chromium touch emulation | a press on the page outside the chart; a press on an axis; a press on the visible card in real Chromium, over a plot cell; a mouse hover over the card area (no hit); a second press and release on the same cell; a second press that drags to another cell; a press on another cell; Escape; a page scroll by touch, by wheel, by keyboard and from script; a scroller that contains the chart; a scroller inside an open and a closed shadow root that contains the chart; an outer scroller that contains the chart's shadow host; an unrelated scroller scrolled by wheel or from script (the selection stays); a cancel | a kept card that survives a dismissal event, closes on an unrelated scroll, closes on a press on another cell, or closes when a second press scrubs away fails |
| FR5      | touch tests                                | two charts tapped in turn; contacts on two charts released in press order and in reverse order; two charts from two package copies; charts in two owner documents (an iframe); a chart unmounted while it keeps a selection                                                                                                                                                                                                                                                                                                                                                                                                   | two kept cards, or a disposed chart's dismissal running later, fails                                                                                           |
| FR6      | existing mouse and pen tests; switch tests | mouse hover; hovering pen; a kept touch selection, then a mouse move                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | any mouse or hovering-pen change, or a kept selection left beside a mouse hover, fails                                                                         |

## Decision log

### DEC-1 — Charts answer touch

**Reference:** `module:ChartTooltip/touchInput/DEC-1`
**Decider:** `marie-lucas`, `2026-12-21`

Tooltips for bar charts and heatmaps work on touch. Touch is a press, not a
hover, so the gesture starts on the press, inside the plot.

Rejected: requiring a move before the card opens, because a tap then shows nothing.

### DEC-2 — Follow common practice for touch

**Reference:** `module:ChartTooltip/touchInput/DEC-2`
**Decider:** `marie-lucas`, `2026-12-21`

Touch follows common practice for charts. A finger can cover the selected mark,
so keeping the card after lift lets the reader inspect it. A sideways drag
scrubs to compare values; vertical scrolling and pinch zoom stay with the page.
The rules apply to every chart in the x-group mode and in cell mode. On a
dot-only chart, touch keeps the x-group mode, because a fingertip often misses a
single dot while a column always answers.

Rejected: closing on lift, because the reader loses the card when the finger moves away.

## Open questions

None.

## Content boundary

This record does not duplicate the mode records' selection and content rules,
the parent's card chrome, or the placement rules.
