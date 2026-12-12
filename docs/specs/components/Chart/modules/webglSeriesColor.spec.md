---
schema_version: 3
template_version: 4
kind: module
id: module:Chart/webglSeriesColor
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
owners: [marie-lucas]
review_triggers: [behavior, theming, accessibility]
verified_by: [packages/charts/src/marks/webglSeriesColor.test.tsx]
parent_component: component:Chart
references: [module:Chart/utilityMarks, module:ChartTooltip/pointMode]
---

# WebGL series color module contract (dotGL, dotGLInteractive, streamGL)

This record contracts the series color of three WebGL marks only: `dotGL`,
`dotGLInteractive` and `streamGL`. It does not contract the color of any other
mark.

<!-- path-applicability:v1 -->

```json
{
  "paths": [
    "packages/charts/src/marks/dotGL.tsx",
    "packages/charts/src/marks/dotGLInteractive.tsx",
    "packages/charts/src/marks/streamGL.tsx"
  ]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Public contract         | No new signature or option. The required `color` option of `dotGL`, `dotGLInteractive` and `streamGL` is also the series' static color (`SeriesDef.color`). The accepted `color` values do not change.                                                                                                                                                                                                                   |
| Behavior                | A series as these factories return it carries its `color` option as its static color. Under their existing precedence, the built-in derived legend item, the built-in tooltip row color, and the stroke of the built-in hover ring and point highlight when they render take that color. These series take no palette slot. The visible match with the drawn color holds for an opaque CSS hex color with a leading `#`. |
| End-user impact         | When a chart gives one of these WebGL marks an opaque CSS hex color with a leading `#`, such as `#RGB` or `#RRGGBB`, people see the built-in legend swatch, tooltip swatch and ring stroke in the color the mark draws, not a different palette color.                                                                                                                                                                   |
| Builder impact          | **Later palette colors change.** Each later auto-colored or accessor-colored primary series moves back by the number of these series before it, so it can take a different palette color, which may equal a WebGL series' color. Caller-supplied legend items and custom tooltip rendering are unchanged.                                                                                                                |
| Compatibility/readiness | Intentional behavior change, including the palette shift (DEC-1); see Compatibility and migration.                                                                                                                                                                                                                                                                                                                       |
| Review checks           | Reject one of these factories whose series has no static color, a static color other than its `color` option, or a palette slot; a change to the palette algorithm, to caller-supplied legend items or custom tooltip rendering, to how the marks draw, to the accepted `color` values, or to `heatmapGL`.                                                                                                               |
| Governing rules         | DEC-1.                                                                                                                                                                                                                                                                                                                                                                                                                   |

This table is a review projection; the body below is authoritative.

## Intent

A WebGL mark draws its series in the caller's `color`. The built-in legend,
tooltip and hover ring describe a series with its representative color. When
the two differ, a reader matches a swatch to the wrong points. This record
gives these WebGL series the `color` option the mark draws with as their
representative color. For an opaque CSS hex color with a leading `#`, the two
name the same color.

This record contracts the series color of `dotGL`, `dotGLInteractive` and
`streamGL` only. `component:Chart` is the aggregate owner of the chart, its
marks and palette assignment; this record contracts this slice on its own,
apart from the rest of that record.

## Compatibility and migration

- Released default preserved: `no`, by intent (DEC-1), in two ways.
- **Representative color.** In earlier releases these series had no static
  color. The built-in legend item, tooltip row color, hover ring stroke and
  point highlight stroke showed a palette color while the canvas drew
  `color`. They show `color`.
- **Later palette colors.** The palette algorithm does not change, but these
  series no longer take a slot, so later assigned colors change. Each later
  primary series without a static color, auto-colored or accessor-colored,
  moves back by the number of these series before it in `series`. The shift
  can be more than one slot, the palette wraps, and the new palette color can
  equal a WebGL series' `color`. For example, in a chart with a `dotGL` series
  colored `#3b82f6` and then an auto-colored `line`, the line took the second
  categorical color and takes the first.
- A series whose `color` equals the palette color it had shows no change.
- How the marks draw, and which `color` values they accept, do not change.
- Compatibility class: a runtime behavior change (DEC-1); no new signature or
  option.
- Migration decision: DEC-1. A caller who wants another series to keep a
  specific color gives it an explicit `color`.

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The static color of a `dotGL`, `dotGLInteractive` or `streamGL` series as
  its factory returns it, and whether that series takes a palette slot (FR1).

**Does not own / non-goals**

- The palette algorithm and the order of palette colors — owned by
  `component:Chart`. Its assigned colors for later series change as a
  consequence of FR1.
- The precedence by which a surface picks a series color, and whether the
  legend, a tooltip row, a hover ring or a point highlight renders — owned by
  `component:Chart`, `component:ChartLegend`, `component:ChartTooltip` and
  `module:ChartTooltip/pointMode`. The highlight's appearance stays unsettled
  there.
- Caller-supplied legend items and custom tooltip rendering — they stay
  authoritative.
- How a WebGL mark draws, and which `color` strings it accepts. The color
  parser accepts hex with or without `#` and ignores an alpha channel. A
  string other than an opaque CSS hex color with a leading `#` still becomes
  the static color as given, with no guarantee that it matches the drawn
  color.
- A series definition that a caller rewrites or copies with a different
  `color` — outside FR1.
- The legend representation of `heatmapGL`, whose cells use a color range —
  uncontracted here.

## Public API and concepts

| Concept      | Closed values or states   | Meaning                                                                                                                 | Default | Owner                           | Stability    |
| ------------ | ------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ------- | ------------------------------- | ------------ |
| static color | the mark's `color` option | the series color that built-in surfaces take under their precedence; a series with a static color takes no palette slot | —       | `module:Chart/webglSeriesColor` | experimental |

## Behavioral contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Basis | Review state |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ------------ |
| FR1 | A `dotGL`, `dotGLInteractive` or `streamGL` series, as its factory returns it, MUST carry the mark's `color` option as its static color (`SeriesDef.color`), and MUST take no palette slot. Under their existing precedence, the built-in derived legend item, the built-in tooltip row color, and the stroke of the built-in hover ring and point highlight when they render then take that color. For an opaque CSS hex color with a leading `#` (`#RGB` or `#RRGGBB`, such as `#3b82f6`), the static color and the color the mark draws name the same color. This is one color identity, not identical composited pixels: opacity and the background still apply. Any other accepted `color` string still becomes the static color as given, with no guarantee that it matches the drawn color. The rule decides color only. It does not decide whether a surface renders, and it does not change caller-supplied legend items, custom tooltip rendering or how the mark draws. `streamGL` has no value key, so it adds no tooltip row (`spec:AST-115` FR14); it gains only the derived legend color. | DEC-1 | settled      |

## Accessibility contract

- **AR1 — Matching color.** For these series with an opaque CSS hex `color`
  with a leading `#`, the built-in legend swatch and tooltip swatch name the
  color of the drawn points. Color is not the only
  cue: the legend and tooltip keep the series label where they show one.

## Design relationships

| Anatomy or state | Design requirement                                                                                   | Representation authority | Module contract |
| ---------------- | ---------------------------------------------------------------------------------------------------- | ------------------------ | --------------- |
| series swatch    | for an opaque CSS hex `color` with a leading `#`, the built-in swatch names the color the mark draws | unsettled                | FR1             |

## Parent and system relationships

- `component:Chart` owns palette assignment and the render pass. It gives a
  palette slot only to a primary series without a static color, so these
  series take none.
- `module:Chart/utilityMarks` FR-B3: `follow()` links a band only to a `line`,
  so a band that follows one of these series still paints the fallback color.
- `module:ChartTooltip/pointMode` owns the point highlight and leaves its
  appearance unsettled; this record only sets the series color its stroke
  reads.

## Verification map

| Contract | Verification                          | Representative states                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Mutation or failure expectation                                                                                                                                                                                                                                                     |
| -------- | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1      | `webglSeriesColor.test.tsx` (planned) | each factory alone, with a `color` that differs from the first palette color; each mixed with auto-colored, accessor-colored, statically colored and utility series; enough later auto-colored series to cross the palette wrap; derived legend items; tooltip row colors for `dotGL` and `dotGLInteractive`; the hover ring and point highlight strokes only; `streamGL` with a derived legend item and no tooltip row; caller-supplied legend items and a custom tooltip `render`; light and dark; a re-render; the color and opacity the marks pass to WebGL | a built-in legend item, tooltip row color or stroke in a palette color for one of these series; a later series that keeps a slot for one of these series; a changed caller legend item or custom render; a `streamGL` tooltip row; or a change to the drawn color or opacity, fails |
| AR1      | `webglSeriesColor.test.tsx` (planned) | the derived legend item for each factory                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | a swatch whose color differs from the `color` option fails                                                                                                                                                                                                                          |

## Decision log

### DEC-1 — A WebGL series' color option is its static color

**Reference:** `module:Chart/webglSeriesColor/DEC-1`
**Decider:** `marie-lucas`, `2026-12-11`

The WebGL marks require a concrete color and always draw with it. A swatch in
another color describes points that are not there. A `dot`, `line`, `area` or
`bar` given a string color shows it on the legend and tooltip and takes no
palette slot, so these marks do the same. Later auto-colored and
accessor-colored series then take different palette colors; that change is
intended and part of this decision.

Rejected: keeping the palette slot and changing only the swatch, because the slot would hold a color that nothing draws and the surfaces would need a separate color field.

## Open questions

None.

## Content boundary

This record does not duplicate consumer signatures or examples, palette
assignment, the render pass, current audit results or implementation steps. It
links to their canonical owners.
