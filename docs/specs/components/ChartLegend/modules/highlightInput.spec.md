---
schema_version: 3
template_version: 4
kind: module
id: module:ChartLegend/highlightInput
authority: current
archive_reason: null
superseded_by: null
approved_by: marie-lucas
approved_at: 2026-12-23
owners: [marie-lucas, cixzhang]
review_triggers: [public-api, behavior, accessibility]
verified_by: [packages/charts/src/ChartLegend.test.tsx]
parent_component: component:ChartLegend
references:
  [
    module:Chart/seriesHighlight,
    component:AvatarGroup,
    component:Tooltip,
    architecture:interaction-modality,
    architecture:react-component-runtime,
    spec:AST-009,
  ]
---

# Highlight input module contract

<!-- Describe the system, not the project: present tense, what it does. No proposals, history, pull requests, research, or project status (what is built so far, what goes first) in the record. A requirement gap reads `<FR or INV id> gap: <observable mismatch>`; one line such as `Status: in progress` may say the record is still in progress. See docs/contributing/spec-writing.md and report its rubric results in the pull request. -->

<!-- path-applicability:v1 -->

```json
{
  "paths": ["packages/charts/src/ChartLegend.tsx"]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                   |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | The legend config takes `highlightBehavior: 'series' \| 'none'`; its default is `'series'` (`module:Chart/seriesHighlight` DEC-5). No other prop or field.                                                                                                                                                                                                                                                 |
| Behavior                | Inside Chart, where the series highlight applies, a mouse or hovering pen over an item, or keyboard focus on it, highlights its series. The items form one roving tab stop; arrows move in rendered direction with wrap, Home and End jump, Escape clears and keeps focus. A tap, a click, Enter and Space start nothing. Items never move or fade.                                                        |
| End-user impact         | Chart readers point at or tab to a legend name to make its series stand out in the plot; keyboard users reach every name a pointer can.                                                                                                                                                                                                                                                                    |
| Builder impact          | A caller turns the highlight off with `highlightBehavior: 'none'` (`module:Chart/seriesHighlight` DEC-5).                                                                                                                                                                                                                                                                                                  |
| Compatibility/readiness | A changed default on the canary charts package (`module:Chart/seriesHighlight` DEC-5).                                                                                                                                                                                                                                                                                                                     |
| Review checks           | Reject a second tab stop, a tab stop when the highlight does not apply, a highlight or ring from pointer or tap focus or from touch's compatibility mouse events, a focus source that survives focus leaving the set, an item role that announces a toggle or selection, an item that moves or fades when its series is highlighted, a click or Enter that hides a series, or input handling in an Effect. |
| Governing rules         | `module:Chart/seriesHighlight` (the state the input sets, ORD1); `architecture:interaction-modality` INV1 (keyboard focus versus pointer focus); `architecture:react-component-runtime` INV2, INV3; `spec:AST-009` FR19 (evidence layer for AR2).                                                                                                                                                          |

This table is a review projection; the body below is authoritative.

## Intent

Inside Chart, the legend is how a reader points at a series. This module owns
the hover and keyboard input on legend items that starts and ends the chart's
legend highlight sources, the roving focus among the items, their focus ring
and their semantics while they take focus. Chart holds the highlight and
paints it (`module:Chart/seriesHighlight`). Which items show, their order and
list semantics belong to `component:ChartLegend`; each item's spacing and label
style belong to `module:ChartLegend/itemLayout`.

## Compatibility and migration

- Released default preserved: no (`module:Chart/seriesHighlight` DEC-5).
- Compatibility class: a changed default, plus one optional legend config field.
- Migration decision: `module:Chart/seriesHighlight` DEC-5.

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The hover, keyboard and touch rules on legend items that start and end the
  legend highlight sources (FR1–FR3), the items' stability while highlighted
  (FR4), their focus ring and target size (FR5), and their semantics while
  focusable (AR1–AR4).

**Does not own / non-goals**

- Aggregate legend items, order and list semantics — owned by
  `component:ChartLegend`; each item's spacing and label style — owned by
  `module:ChartLegend/itemLayout`.
- The highlight state, its targets, how sources combine and how the plot
  paints it — owned by `module:Chart/seriesHighlight`.
- Selection, filtering, or visibility controls, such as a click that toggles
  a series' visibility.

## Public API and concepts

| Concept            | Closed values or states        | Meaning                                                                                                                                                    | Default                                           | Owner                               | Stability    |
| ------------------ | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- | ----------------------------------- | ------------ |
| highlight behavior | `'series'`, `'none'`           | on the legend config: `'series'` lets the items set the chart's series highlight where `module:Chart/seriesHighlight` FR3 allows it; `'none'` turns it off | `'series'` (`module:Chart/seriesHighlight` DEC-5) | `module:ChartLegend/highlightInput` | experimental |
| highlight items    | the items that target a series | the roving set that hover and focus act on                                                                                                                 | none                                              | `module:ChartLegend/highlightInput` | experimental |

## Behavioral contract

| ID  | Candidate invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Basis                                          | Draft review state |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- | ------------------ |
| FR1 | Hover: when the series highlight applies (`module:Chart/seriesHighlight` FR3), a mouse or a pen without contact over a highlight item MUST start the legend hover source with that item's target. Moving over another highlight item moves it at once. An item's hit area is its box (swatch, gap and label) extended halfway into the space to each neighbouring item, so a pointer crossing between two items is always over one of them. When the pointer is over no hit area, the hover source ends. The response has no entry delay. A click does nothing beyond the hover.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | proposal; `module:Chart/seriesHighlight` DEC-1 | verify             |
| FR2 | Keyboard: when the highlight applies, the highlight items MUST form one roving set with a single tab stop, in item order. Tab enters the set at the item focused last, else the first. ArrowRight and ArrowDown move to the next item, ArrowLeft and ArrowUp to the previous; ArrowLeft and ArrowRight follow the rendered direction, so under right-to-left ArrowLeft moves to the next item. Movement wraps at the ends; Home and End move to the first and last. Keyboard focus on an item, focus that matches `:focus-visible`, starts the legend focus source with its target. Focus leaving the set ends it, whatever moves the focus: a key, a pointer press or a tap elsewhere, or script. Only focus that matches `:focus-visible` starts it, so focus that a pointer press gives an item starts nothing (`architecture:interaction-modality` INV1, as `component:Tooltip` FR4 applies it). Escape ends every legend source of the chart and keeps focus on the item; the next arrow key, Home or End starts the focus source again. Enter and Space do nothing, as a click does: they stay free for a visibility toggle, the common action on a legend item, so one can take them without changing what any key or click does. Items that target no series are not in the set and have no tab stop; when the highlight does not apply, no item has a tab stop. When the focused item leaves the legend, its focus source ends. | DEC-1                                          | verify             |
| FR3 | Touch: a tap MUST have no highlight action of its own: it starts no source and has no toggle or kept-highlight behavior. The hover source (FR1) answers only a mouse and a pen without contact, so the compatibility mouse events and the emulated hover state a browser keeps after a tap start nothing. The focus a tap gives an item is pointer focus: it starts no focus source and shows no focus ring (FR2, FR5). A tap's ordinary side effects still end sources as any input does: when it moves focus away from a keyboard-focused item, that item's focus source ends (FR2). The legend leaves the page's touch scrolling and zoom unchanged. Touch input does not change mouse or keyboard behavior.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | DEC-2                                          | verify             |
| FR4 | A highlight MUST NOT change any item's size, position, wrapping, text weight, color or opacity: the labels and swatches of every item keep full contrast while any series is highlighted.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | DEC-3                                          | settled            |
| FR5 | A highlight item with keyboard focus, focus that matches `:focus-visible`, MUST show Core's focus ring around its whole box, drawn outside the layout so no item moves. Each highlight item's hit area (FR1) meets the WCAG 2.5.8 target size, by its own size or by its spacing.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Core focus ring convention; WCAG 2.5.8         | verify             |

### Transformation and precedence order

- **ORD1 — Highlight input.** Caller-supplied event handlers, if any, run first → an input on a highlight item starts, moves or ends its legend source (FR1–FR3) → Chart combines the sources (`module:Chart/seriesHighlight` ORD1).

### Performance and resources

- **PR1 — Input in callbacks.** The roving tab stop and the pointer, focus and
  key callbacks on the items report to Chart's series highlight; no Effect
  starts or ends a source (`architecture:react-component-runtime` INV2, INV3).
  A pointer move within one item's hit area reports nothing new. Where the
  highlight does not apply, the items attach no listener and take no tab stop.

## Accessibility contract

- **AR1 — Keyboard parity.** Every item a pointer can highlight is in the roving set (FR2), so a keyboard reaches each highlight a pointer can set.
- **AR2 — Name, role and announcement.** A focusable item keeps its list item role inside the named list, at list level 1. Its accessible name is its visible label, which the item names through a reference to the label because a list item takes no name from its content. It exposes no pressed, selected or checked state, because the highlight changes no data. On focus, assistive technology receives the label and the list item role, for example "Web, list item". The Chromium accessibility tree evidences the name, role and level; whether a screen reader also speaks the item's position in the list, and the spoken output itself, is not established (`spec:AST-009` FR19).
- **AR3 — Visible focus.** An item with keyboard focus (`:focus-visible`) shows Core's focus ring (FR5); focus from a pointer press or a tap shows none.
- **AR4 — No empty tab stops.** Items that target no series, and every item when the highlight does not apply, have no tab stop.

## Design relationships

| Anatomy or state | Design requirement                                                    | Representation authority                      | Module contract |
| ---------------- | --------------------------------------------------------------------- | --------------------------------------------- | --------------- |
| legend entry     | hovered or focused, it highlights its series without moving or fading | unsettled; no current design record is linked | FR1, FR4        |
| keyboard focus   | Core's focus ring around the whole item                               | Core focus ring                               | FR5, AR3        |

## Parent and system relationships

- `component:ChartLegend` owns the items, their order and list semantics, and
  `module:ChartLegend/itemLayout` each item's spacing and label style; this
  module adds input to those items inside Chart.
- `module:Chart/seriesHighlight` owns the highlight state and ORD1; FR1–FR3
  are the legend's sources for it.
- `architecture:interaction-modality` INV1 separates keyboard focus from the
  focus a pointer press gives, so a click or tap leaves no highlight behind.
- `component:AvatarGroup` FR4 and AR4 and `component:Tooltip` FR2 and FR4
  inform DEC-1 without establishing it: AvatarGroup roves one tab stop over
  links and buttons and gives members that do nothing no tab stop; Tooltip
  makes plain text focusable to expose a description and opens only on
  `:focus-visible` focus. Neither has a focusable list item in an arrow-key
  set.
- `spec:AST-009` FR19 sets the evidence layer for AR2.

## Verification map

| Contract      | Verification                                                                                                                                                                                                                    | Representative states                                                                                                                                                                                                                          | Mutation or failure expectation                                                                                                                                                                                     |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1, FR3      | `ChartLegend.test.tsx` input suite; real-Chromium mouse and touch emulation                                                                                                                                                     | hover across items and across each half of a gap; click; a touch tap and its compatibility mouse events; keyboard focus on an item, then a tap on another item, on a control outside the legend and on the page; a press that becomes a scroll | a highlight left over no hit area, a gap that keeps the earlier item past its half, a click that hides a series, a highlight or ring from a tap, or a focus source that survives a tap that moved focus away, fails |
| FR2, AR1, AR4 | keyboard tests; a seeded generated check of random arrow, Home, End, Tab and Escape sequences over legends of 2 to 12 items, checking one tab stop and the focused item against an independent model; real-Chromium LTR and RTL | Tab in and out; every arrow, Home, End, wrap; RTL; Escape then arrow; Enter and Space; mouse-down focus; caller-supplied and single-item legends                                                                                               | a second tab stop, a tab stop when the highlight does not apply, a highlight from pointer focus, wrong RTL direction, or a lost Escape, fails                                                                       |
| FR4, FR5, AR3 | real-Chromium geometry and pixels, light and dark, desktop and phone                                                                                                                                                            | each item highlighted; an item with keyboard focus; an item focused by a mouse press and by a tap; bottom row and end column                                                                                                                   | a moved, resized, faded or re-weighted item, a missing or clipped ring on keyboard focus, a ring on pointer or tap focus, or an item under the 2.5.8 target size, fails                                             |
| AR2           | Chromium accessibility tree; axe with the repository's WCAG rule tags; the result of axe's experimental focus-order-semantics rule recorded                                                                                     | each item focused by Tab, an arrow key, Home and End                                                                                                                                                                                           | a role, name or level other than AR2, an empty name, a pressed, selected or checked state, or a WCAG-tagged axe violation, fails                                                                                    |

## Decision log

### DEC-1 — Legend items stay list items, with one roving tab stop

**Reference:** `module:ChartLegend/highlightInput/DEC-1`
**Decider:** `marie-lucas`, `2026-12-23`

A legend item that highlights holds no state a reader sets or reads back; the
highlight lasts while focus stays on the item. A focusable list item named by
its label says what it is without promising an action, and one roving tab
stop keeps the legend to one stop. `component:Tooltip` FR2, which makes plain
text focusable, and `component:AvatarGroup` FR4, which roves one tab stop over
links and buttons, inform this choice without establishing it. A focusable
list item has no interactive role, so assistive technology may not announce
that arrow keys move within the legend.

Rejected: a button with `aria-pressed`, or a switch, because it announces a toggle that changes nothing.
Rejected: a listbox, because it announces a selection the reader does not make.

### DEC-2 — A tap starts no highlight

**Reference:** `module:ChartLegend/highlightInput/DEC-2`
**Decider:** `marie-lucas`, `2026-12-23`

The legend highlights on hover and keyboard focus only; a press or a tap has
no highlight behavior of its own. Browsers differ in the hover they emulate
after a tap, and some keep it until the next tap elsewhere, which would leave
a series highlighted with no visible cause. The hover source therefore answers
only a mouse and a hovering pen, and a tap gives the same result in every
browser: no highlight. A tap's ordinary side effects still apply: when it
moves focus away from a keyboard-focused item, that item's focus source ends,
as any focus departure does.

### DEC-3 — Legend items keep full contrast

**Reference:** `module:ChartLegend/highlightInput/DEC-3`
**Decider:** `marie-lucas`, `2026-12-23`

While a series is highlighted, every legend item keeps its label and swatch at
full contrast (FR4); only the plot dims. The Decider's words: "Keep the other
legend items at full contrast."

Rejected: dimming the other items with their series, because at the dimmed emphasis of 0.4 Core's secondary label text falls to 1.94:1 on white and about 2.4:1 in dark mode, below the 4.5:1 text minimum.

## Open questions

None.

## Content boundary

This record does not duplicate the legend's items, layout or list semantics,
the highlight state or its paint, current audit results or implementation
steps. It links to their canonical owners.
