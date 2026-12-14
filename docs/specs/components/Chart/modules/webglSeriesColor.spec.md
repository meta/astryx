---
schema_version: 3
template_version: 4
kind: module
id: module:Chart/webglSeriesColor
authority: current
archive_reason: null
superseded_by: null
approved_by: marie-lucas
approved_at: 2026-12-14
owners: [marie-lucas]
review_triggers: [behavior, theming, accessibility]
verified_by:
  [
    packages/charts/src/marks/webglSeriesColor.test.tsx,
    packages/charts/src/ChartTooltip.test.tsx,
  ]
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

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | No new signature or option. When the required `color` option of `dotGL`, `dotGLInteractive` or `streamGL` is a CSS hex color of the form `#RGB` or `#RRGGBB`, it is also the series' static color (`SeriesDef.color`). The accepted `color` values do not change.                                                                                                                                                           |
| Behavior                | For a `#RGB` or `#RRGGBB` color, the series carries that color as its static color and takes no palette slot. Under their existing precedence, the built-in derived legend item, the built-in tooltip row color, and the stroke of the built-in hover ring and point highlight then take that color where they render. For any other `color` string, the series has no static color and takes a palette slot.               |
| End-user impact         | When a chart gives one of these WebGL marks a `#RGB` or `#RRGGBB` color, people see the built-in legend swatch, and where they render the tooltip swatch and the ring stroke, in the color the mark draws, not a different palette color. With any other `color` string they see the series' palette color.                                                                                                                 |
| Builder impact          | **Later palette colors change.** Each later primary series that takes a palette slot (auto-colored, accessor-colored, or one of these marks with another `color` string) moves back by the number of `#RGB` or `#RRGGBB` colored series of these marks before it, so it can take a different palette color, which may equal a WebGL series' color. Caller-supplied legend items and custom tooltip rendering are unchanged. |
| Compatibility/readiness | Intentional behavior change, including the palette shift (DEC-1); see Compatibility and migration.                                                                                                                                                                                                                                                                                                                          |
| Review checks           | Reject one of these factories whose series, for a `#RGB` or `#RRGGBB` color, has no static color, a static color other than its `color` option, or a palette slot; one whose series has a static color for any other `color` string; and an FR1 change that also changes the palette algorithm, caller-supplied legend items or custom tooltip rendering, how the marks draw, or the accepted `color` values.               |
| Governing rules         | DEC-1.                                                                                                                                                                                                                                                                                                                                                                                                                      |

This table is a review projection; the body below is authoritative.

## Intent

A WebGL mark draws its series in the caller's `color`. The built-in legend,
tooltip and hover ring describe a series with its representative color. When
the two differ, a reader matches a swatch to the wrong points. This record
gives these WebGL series the `color` option the mark draws with as their
representative color when that option is a CSS hex color of the form `#RGB`
or `#RRGGBB`, the form both the mark and CSS read as the same opaque color.

This record contracts the series color of `dotGL`, `dotGLInteractive` and
`streamGL` only. `component:Chart` is the aggregate owner of the chart, its
marks and palette assignment; this record contracts this slice on its own,
apart from the rest of that record.

## Compatibility and migration

- Released default preserved: `no` for a series of these marks with a `#RGB`
  or `#RRGGBB` color, by intent (DEC-1), in two ways. A series of these marks
  with any other `color` string keeps a palette slot, but its assigned palette
  color can change too, as the Later palette colors bullet describes.
- **Representative color.** In earlier releases these series had no static
  color. The built-in legend item, tooltip row color, hover ring stroke and
  point highlight stroke showed a palette color while the canvas drew
  `color`. For a `#RGB` or `#RRGGBB` color, they show `color`.
- **Later palette colors.** The palette algorithm does not change, but a
  series of these marks with a `#RGB` or `#RRGGBB` color no longer takes a
  slot, so later assigned colors change. Each later primary series without a
  static color (auto-colored, accessor-colored, or one of these marks with
  another `color` string) moves back by the number of such series before it in
  `series`. The shift can be more than one slot, the
  palette wraps, and the new palette color can equal a WebGL series' `color`.
  For example, in a chart with a `dotGL` series colored `#3b82f6` and then an
  auto-colored `line`, the line took the second categorical color and takes
  the first. In a chart with a `dotGL` series colored `#3b82f6`, a `dotGL`
  series colored `2563eb` and an auto-colored `line`, the three took the
  first, second and third categorical colors; the `2563eb` series takes the
  first and the line the second.
- **Other color strings.** For a hex color without `#` (such as `2563eb`), a
  hex color with an alpha channel (`#RGBA`, `#RRGGBBAA`) and any other string
  the marks accept, the series has no static color, takes a palette slot, and
  the built-in surfaces show its palette color. That palette color can shift
  like any later series' color.
- A series whose `color` equals the palette color it had shows no change.
- How the marks draw, and which `color` values they accept, do not change.
- Compatibility class: a runtime behavior change (DEC-1); no new signature or
  option.
- Migration decision: DEC-1. A caller who wants another series to keep a
  specific color gives it an explicit `color`; a caller who wants a WebGL
  series' surfaces to show its drawn color writes that color as `#RGB` or
  `#RRGGBB`.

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
- How a WebGL mark draws, and which `color` strings it accepts.
- A series definition that a caller rewrites or copies with a different
  `color` — outside FR1.
- The legend representation of `heatmapGL`, whose cells use a color range —
  uncontracted here.

## Public API and concepts

| Concept      | Closed values or states                                                                                | Meaning                                                                                                                 | Default | Owner                           | Stability    |
| ------------ | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- | ------- | ------------------------------- | ------------ |
| static color | the mark's `color` option when it is `#` followed by exactly 3 or 6 hexadecimal digits; otherwise none | the series color that built-in surfaces take under their precedence; a series with a static color takes no palette slot | none    | `module:Chart/webglSeriesColor` | experimental |

## Behavioral contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Basis | Review state |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ------------ |
| FR1 | When the `color` option of a `dotGL`, `dotGLInteractive` or `streamGL` series, as its factory returns it, is `#` followed by exactly 3 or 6 hexadecimal digits (`#RGB` or `#RRGGBB`, such as `#3b82f6`), the series MUST carry that string as its static color (`SeriesDef.color`) and MUST take no palette slot. Under their existing precedence, the built-in derived legend item, the built-in tooltip row color, and the stroke of the built-in hover ring and point highlight then take that color where they render, and it names the same color the mark draws. This is one color identity, not identical composited pixels: opacity and the background still apply. For any other `color` string, the series MUST have no static color, so it takes a palette slot and the built-in surfaces show that palette color. The rule decides color only. It does not decide whether a surface renders, and it does not change caller-supplied legend items, custom tooltip rendering or how the mark draws. `streamGL` has no value key and resolves no points, so it adds no tooltip row (`spec:AST-115` FR14) and no ring; it gains only the derived legend color. | DEC-1 | settled      |

## Accessibility contract

- **AR1 — Matching color.** For these series with a `#RGB` or `#RRGGBB`
  color, the built-in legend swatch, and the tooltip swatch where it renders,
  name the color the mark draws. Color is not the only cue: the legend and
  tooltip keep the series label where they show one.

## Design relationships

| Anatomy or state | Design requirement                                                                  | Representation authority | Module contract |
| ---------------- | ----------------------------------------------------------------------------------- | ------------------------ | --------------- |
| series swatch    | for a `#RGB` or `#RRGGBB` color, the built-in swatch names the color the mark draws | unsettled                | FR1             |

## Parent and system relationships

- `component:Chart` owns palette assignment and the render pass. It gives a
  palette slot only to a primary series without a static color, so a series
  with a static color under FR1 takes none.
- `module:Chart/utilityMarks` FR-B3: `follow()` links a band only to a `line`,
  so a band that follows one of these series still paints the fallback color.
- `module:ChartTooltip/pointMode` owns the point highlight and leaves its
  appearance unsettled; this record only sets the series color its stroke
  reads.

## Verification map

| Contract | Verification                                                                                                                                         | Representative states                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                          |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1      | `webglSeriesColor.test.tsx`; `ChartTooltip.test.tsx` "passes only the bar row to a custom render beside streamGL" for `streamGL` with no tooltip row | each factory alone, with a `#RRGGBB` color that differs from the first palette color, in lower and upper case, and a `#RGB` color; `dotGL` with a `#RGB` color in upper case; a hex color without `#`, `#RGBA`, `#RRGGBBAA`, 4, 5 and 7 hex digits, a non-hex digit, surrounding whitespace and a CSS variable; a qualifying series, then a non-qualifying one, then an auto-colored `line`; `dotGL` mixed with auto-colored, accessor-colored, statically colored and utility series; enough later auto-colored series to cross the palette wrap; derived legend items; tooltip row colors for `dotGL` and `dotGLInteractive`; the hover ring and point highlight strokes only; `streamGL` with a derived legend item and no tooltip row; caller-supplied legend items and a custom tooltip `render`; light and dark; a re-render; the RGB color and opacity the marks pass to WebGL, unchanged | for a `#RGB` or `#RRGGBB` color, a built-in legend item, tooltip row color or stroke in a palette color, or a later series that keeps a slot for that series; for another color string, a static color or a lost palette slot; a changed caller legend item or custom render; a `streamGL` tooltip row; or a change to the drawn color or opacity, fails |
| AR1      | `webglSeriesColor.test.tsx`                                                                                                                          | the derived legend item for each factory with a `#RRGGBB` color                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | a swatch whose color differs from the `color` option fails                                                                                                                                                                                                                                                                                               |

## Decision log

### DEC-1 — A WebGL series' `#RGB` or `#RRGGBB` color option is its static color

**Reference:** `module:Chart/webglSeriesColor/DEC-1`
**Decider:** `marie-lucas`, `2026-12-11`

The WebGL marks require a concrete color and always draw with it. A swatch in
another color describes points that are not there. A `dot`, `line`, `area` or
`bar` given a string color shows it on the legend and tooltip and takes no
palette slot, so these marks do the same when their color is a `#RGB` or
`#RRGGBB` hex, the form both the canvas and CSS paint as one opaque color.
Any other string keeps a palette color, so no swatch receives a value CSS
cannot paint. Later auto-colored and accessor-colored series then take
different palette colors; that change is intended and part of this decision.

Rejected: keeping the palette slot and changing only the swatch, because the slot would hold a color that nothing draws and the surfaces would need a separate color field.
Rejected: passing every `color` string through as the static color, because a hex without `#` would give the swatch and ring a value CSS cannot paint.

## Open questions

None.

## Content boundary

This record does not duplicate consumer signatures or examples, palette
assignment, the render pass, current audit results or implementation steps. It
links to their canonical owners.
