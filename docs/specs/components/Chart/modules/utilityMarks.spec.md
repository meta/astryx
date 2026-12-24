---
schema_version: 3
template_version: 4
kind: module
id: module:Chart/utilityMarks
authority: current
archive_reason: null
superseded_by: null
approved_by: marie-lucas
approved_at: 2026-12-22
owners: [cixzhang, marie-lucas]
review_triggers: [public-api, behavior, theming]
verified_by:
  [
    packages/charts/src/marks/band.test.tsx,
    packages/charts/src/marks/errorBar.test.tsx,
    packages/charts/src/marks/follow.test.ts,
    packages/charts/src/marks/follow.bundle.test.ts,
    packages/charts/src/featureAbsence.bundle.test.ts,
    packages/charts/src/marks/marks.test.tsx,
  ]
parent_component: component:Chart
references:
  [spec:AST-002, spec:AST-110, spec:AST-115, architecture:public-component-api]
---

# Utility marks module contract

<!-- path-applicability:v1 -->

```json
{
  "paths": [
    "packages/charts/src/marks/band.tsx",
    "packages/charts/src/marks/errorBar.tsx",
    "packages/charts/src/marks/follow.ts",
    "packages/charts/src/marks/seriesLink.ts",
    "packages/charts/src/marks/linkHook.ts",
    "packages/charts/src/sharedSlot.ts"
  ]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Public contract         | `band()` takes an optional `series`: `follow(line)`, where `line` is the current `SeriesDef` whose `type` is `line` that the band belongs to (typically one that `line()` produced), matched by identity. `BandOptions` makes `series` and `color` mutually exclusive. `errorBar()` takes an optional `series`: `follow(bar)`, where `bar` is the current `SeriesDef` whose `type` is `bar` that the error bars belong to (typically one that `bar()` produced), matched by identity. `follow()` is a separate export and the only module that imports the resolver implementation; the package barrels re-export it; the measured production bundles that do not use it leave the link code out; `series` takes only the handle that `follow()` creates.                                                                      |
| Behavior                | Each render, after palette assignment, the chart finds a linked band's line by identity in that render's `series`. The band paints with the line's base color, by the line's own precedence. After layout, the chart finds a linked error bar's bar the same way, and each whisker paints at the x of that bar's point for its row; the pointer stream and the chart context keep the error bar's own points. A followed definition that is absent, or whose type is not the owner type (`line` for a band, `bar` for an error bar), gives today's result (the fallback series color, or the error bar's own x) and, in development, one warning per Chart mount for each kind. The band link wins over `color`. Production builds carry no warning text.                                                                      |
| End-user impact         | People reading a line with an interval around it see the interval in the line's color, also when the line takes a palette color, the theme or mode changes, or the palette order changes. People reading grouped or grouped-stacked bars see each error bar on its own bar or stack. Palette slots, legend, tooltip, data table, y-domain, opacity, bounds and paint order do not change.                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Builder impact          | Optional. A caller passes `follow(line)` to `band({series})` instead of copying the line's color, and `follow(bar)` to `errorBar({series})` so whiskers sit on grouped bars. A band or error bar without `series` is unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Compatibility/readiness | Source-compatibility break for canary callers that extend `BandOptions` as an interface or merge declarations into it: `BandOptions` is a type alias of a union. An intersection type still composes it. `ErrorBarOptions` gains an optional field (additive). `follow()` and `FollowedSeries` are new exports. Runtime behavior without `series` is unchanged. The record contracts the band color link and the error-bar position link only.                                                                                                                                                                                                                                                                                                                                                                                 |
| Review checks           | Reject a linked band or error bar that takes a palette slot, legend item, tooltip row or table column; a link that reads a color or position from a definition outside the current render's `series`; an owner whose type is not `line` (a band) or `bar` (an error bar); a band that accepts `series` and `color` together; a series definition as `series`; a linked band painted without its own render; an error bar that copies the bar's group math, links by data key, or offsets its bounds by the stack; an error-bar link that changes the pointer stream or the chart context; a change to paint order through a link; `Chart`, `band()` or `errorBar()` depending eagerly on the resolver implementation; a mark that treats a falsy `series` as absent; warning text or warning hook calls in a production build. |
| Governing rules         | DEC-1 and DEC-2; `spec:AST-115` FR2 (utility marks take no format); `spec:AST-002`. Context, not basis: `component:Chart` FR4 (draft).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

This table is a review projection; the body below is authoritative.

## Intent

A band often shows the uncertainty or range of one line, and an error bar
shows the interval of one bar. This module lets each of them follow that
series, so the chart gives the band the line's color and draws the whisker on
its bar. The band link carries color only; the error-bar link carries the x
position only. Only `follow()` carries the resolver code.

This record contracts those two links. `module:Chart/referenceLine` owns the
reference line: its vertical and horizontal lines, its x and y ranges, and how
it takes part in the axis ranges. Other utility-mark behavior (the band's
geometry, and the error bar's bounds, color and caps) stays with
`component:Chart` and is uncontracted here.

## Compatibility and migration

- Released default preserved: `yes`; a band or error bar without `series`
  draws as before
- New exports: `follow()` and `FollowedSeries`
- Compatibility class: additive at runtime; `ErrorBarOptions` gains an
  optional field; a source-compatibility break for callers that extend or
  merge into `BandOptions` as an interface
- Bundle cost: the `band()` and `errorBar()` entries carry the link slot and
  the handle check whether or not they link; `line()` and `bar()` carry no
  link code, and a production build carries no warning text. A size
  comparison against the 0.3 KB that
  `architecture:component-import-boundaries` INV10 allows an option is
  advisory here: INV10 covers Core and Lab, not Charts.
- Migration decision: such a caller uses an intersection type with
  `BandOptions`; declaration merging into it is not supported

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The `series` option of `band()`, `follow()` and the value it returns, and
  the exclusion of `series` with `color`.
- Which definitions can own a band, and how the chart resolves a band's line
  and the color it paints (FR-B1).
- What the link leaves unchanged (FR-B2).
- The fallback and the development warning for a broken link (FR-B3).
- The `series` option of `errorBar()`, which definitions can own error bars,
  and the x of a linked whisker (FR-E1, FR-E2).
- The fallback and the development warning for a broken error-bar link
  (FR-E3).
- That the error-bar link reaches paint only (FR-E2).

**Does not own / non-goals**

- Palette assignment and series order — owned by `component:Chart`.
- The line's own paint precedence — owned by `line()`.
- Bound values in the tooltip and the data table — a separate accessibility
  decision with `spec:AST-115` FR2 and FR5–FR8.
- Owner visibility: filtering out a line does not remove its band.
- Reference lines and ranges — owned by `module:Chart/referenceLine`; the
  error bar's bounds, color and caps — uncontracted.
- A color link for error bars — uncontracted; an error bar keeps its own color.
- A stack top as an error bar's bound — not inferred; the bounds stay `high`
  and `low`.
- An `area()` owner — uncontracted (OQ1); a band that follows an area has a
  broken link (FR-B3).
- A string identity for serialized configurations — uncontracted.

## Public API and concepts

| Concept                      | Closed values or states                                                      | Meaning                                                                                                                                                                         | Default               | Owner                       | Stability    |
| ---------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- | --------------------------- | ------------ |
| `series`                     | `follow(line)`, where `line` is a current `SeriesDef` whose `type` is `line` | the band's line; the band paints with the line's base color                                                                                                                     | none (standalone)     | `module:Chart/utilityMarks` | experimental |
| `color`                      | a CSS color                                                                  | the color of a standalone band; the type rejects it beside `series`, and it never paints beside `series`                                                                        | `var(--color-accent)` | `module:Chart/utilityMarks` | experimental |
| `follow()`, `FollowedSeries` | `follow(definition)` creates an opaque handle; creating it records nothing   | the only value a utility mark's `series` takes; its type carries a brand that no other value has, and at run time the handle carries its attach function under a registered key | —                     | `module:Chart/utilityMarks` | experimental |
| attach on consumption        | a mark that receives a handle attaches to it                                 | the mark records its link and installs the link resolver while it is built, before the chart renders                                                                            | —                     | `module:Chart/utilityMarks` | internal     |
| line base color              | explicit color, palette color, fallback                                      | the line's non-blank explicit color, else its palette color for this render, else the fallback series color                                                                     | —                     | `line()`                    | experimental |
| errorBar `series`            | `follow(bar)`, where `bar` is a current `SeriesDef` whose `type` is `bar`    | the error bar's bar; each whisker paints at the x of that bar's point for its row                                                                                               | none (its own x)      | `module:Chart/utilityMarks` | experimental |
| link resolver, shared slots  | installed by `follow()` when a band or error bar records a link              | resolves links in the current `series` for one render; only `follow()` depends on the resolver implementation; package-internal, not exported (see Implementation notes)        | —                     | `module:Chart/utilityMarks` | internal     |

## Behavioral contract

| ID    | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Basis                               | Review state |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- | ------------ |
| FR-B1 | A band with `series: follow(line)` MUST paint with its line's base color when `line` has the type `line` and is in the same render's `series`. A definition with that type counts whether `line()`, a copied `line()` or the caller built it. The chart finds the line by object identity, after it assigns palette colors and before any mark paints. The color follows the line's own precedence: a non-blank explicit color, else its palette color for this render, else the fallback series color. The band paints through its own render, and its place in `series`, before or after its line, does not change the result. A shallow copy or spread of the band's definition that keeps the band type and render contract, such as one with a wrapped render, preserves the link; serialization and arbitrary transforms do not.                                                                                                                                                                                                                                    | DEC-1                               | settled      |
| FR-B2 | The link MUST change color only. A linked band takes no palette slot. It adds no legend item, tooltip row or table column. It keeps its geometry, its y-domain contribution, its opacity (default 0.15) and its paint position in `series`. Several bands can name one line.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | DEC-1; `spec:AST-115` FR2           | settled      |
| FR-B3 | When the followed definition is not in the current render's `series`, or its type is not `line`, the band MUST paint with the fallback series color at its opacity. It reads no color from that definition. In development the chart warns once per Chart mount, however many of its bands are unlinked. That warning does not depend on the warnings of other kinds of marks. A production build (`NODE_ENV` is `production`) paints the same, emits no warning and carries no warning text. The chart renders in every case.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | DEC-1                               | settled      |
| FR-B4 | A band without `series` MUST paint with its `color`, else the fallback series color.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | current behavior                    | settled      |
| FR-B5 | `BandOptions` MUST reject `series` with `color`, and any `series` that is not a handle from `follow()` (a definition, a look-alike or a plain object), at type-check time. `series` is absent only when it is `undefined`. When a caller bypasses the type, a supplied `series` wins over `color`: a handle paints by FR-B1 or FR-B3, and any other value paints the fallback series color, ignores `color`, on every call, and `band()` warns in development once for this misuse while the Core warning module stays loaded (normally once per page; separate copies of Core do not share that state). That build-time warning is separate from the chart's once-per-mount warning for a handle whose line is missing (FR-B3). A production build paints the same, emits no warning and carries no warning text.                                                                                                                                                                                                                                                        | `spec:AST-002`; DEC-1               | settled      |
| FR-B6 | A copied Chart and the package's `band()` and `follow()` MUST resolve the same links in both directions, through registered keys that carry a protocol version (`@astryxdesign/charts/<name>/v<version>`). A link records the kind of mark that made it and resolves only for a definition of that type: a band's link never resolves for another kind of mark, a copy retyped as another mark has no link, and a definition does not inherit a link from its prototype. The link resolver is shared the same way: `follow()` installs it when a mark records a link, before the chart renders, and a chart whose series holds no link runs no mark's resolver.                                                                                                                                                                                                                                                                                                                                                                                                           | `spec:AST-110` FR3 (pattern); DEC-1 | settled      |
| FR-B7 | `Chart` and `band()` MUST NOT depend eagerly on the resolver implementation, and `line()` carries no link code. A production bundle that imports `band()` by name and does not use `follow()` leaves the link code out.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | DEC-1                               | settled      |
| FR-E1 | An error bar with `series: follow(bar)` MUST paint each whisker at the x of its bar's resolved point for the same row, when `bar` has the type `bar` and is in the same render's `series`. A definition with that type counts whether `bar()`, a copied `bar()` or the caller built it. For grouped bars the x includes the bar's place in its group. A stacked bar definition resolves to its own segment's x, which is its stack's x, so an error bar that follows any segment of a stack draws on that stack. The error bar's place in `series` does not change the result. On a time axis the whisker follows the individual offset bar or stack, not the group center (`module:Chart/timeScale` FR6); FR-E2 still keeps its own pointer and resolved x. When the bar resolves no points (an ordinary non-time linear x axis), the whiskers keep their own x and the chart does not warn. A shallow copy or spread of the error bar's definition that keeps the error-bar type and render contract preserves the link; serialization and arbitrary transforms do not. | DEC-2                               | settled      |
| FR-E2 | The error-bar link MUST change the painted x only. Each whisker keeps its `high` and `low` bounds with no stack offset, its color, stroke width and caps, and its paint position in `series`. The pointer stream's nearest point and the chart context's resolved points keep the error bar's own x. A linked error bar takes no palette slot and adds no legend item, tooltip row or table column. Only an error bar's own link moves a mark: a band that follows a bar keeps its own x and gets the band fallback, and a linked band never sets off the error-bar warning.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | DEC-2; `spec:AST-115` FR2           | settled      |
| FR-E3 | When the followed definition is not in the current render's `series`, or its type is not `bar`, the error bar MUST draw as one without `series`, at its own x: the category center on a band x axis, the data x on a linear x axis. It reads no position from that definition. In development the chart warns once per Chart mount, however many of its error bars are unlinked. That warning does not depend on the band warning. A production build (`NODE_ENV` is `production`) draws the same, emits no warning and carries no warning text. The chart renders in every case.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | DEC-2                               | settled      |
| FR-E4 | An error bar without `series` MUST draw each whisker at the center of its category (a band x axis) or at its x value (a linear x axis).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | current behavior                    | settled      |
| FR-E5 | `ErrorBarOptions` MUST accept only a handle from `follow()` as `series`; a data key, a definition, a look-alike or a plain object fails the type check. `series` is absent only when it is `undefined`. Any other value that is not a handle draws the error bar at its own x on every call, and `errorBar()` warns in development once for this misuse while the Core warning module stays loaded (normally once per page), independently of the band's build-time warning and apart from the chart's once-per-mount warning for a handle whose bar is missing (FR-E3). A production build draws the same, emits no warning and carries no warning text.                                                                                                                                                                                                                                                                                                                                                                                                                 | DEC-2                               | settled      |
| FR-E6 | `errorBar()` MUST NOT depend eagerly on the resolver implementation, as FR-B7 requires of `Chart` and `band()`, and `bar()` carries no link code. A production bundle that imports `errorBar()` by name and does not use `follow()` leaves the link code out.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | DEC-2                               | settled      |

A link is valid within one render. A band or error bar and its owner that a
caller builds again on each render link. A memoized band or error bar whose
owner is built again follows a definition that is not in the current
`series`, so FR-B3 or FR-E3 applies. One definition in two charts is outside
the `SeriesDef` contract, which makes each definition single-use per chart;
the chart cannot detect it and promises no warning.

A blank-string line color counts as unset by the line's precedence. Such a
line takes no palette slot, so the line and its band paint the fallback series
color.

### Transformation and precedence order

- **ORD1 — Palette, then links, then paint.** The chart assigns palette colors
  to the current `series` and lays it out. It then resolves the links of both
  kinds that `follow()` installed, band colors and error-bar points for paint,
  after layout and before any mark paints. Then it calls each mark's own
  render in array order. The pointer stream and the chart context read the
  laid-out points.

## Accessibility contract

The link adds no accessibility behavior. Built-in access to bound values is a
separate decision (see Ownership boundary).

## Design relationships

| Anatomy or state | Design requirement                   | Representation authority | Module contract |
| ---------------- | ------------------------------------ | ------------------------ | --------------- |
| band fill        | a band takes the color of its series | unsettled                | FR-B1           |

## Parent and system relationships

- `component:Chart` owns palette assignment, series order and the render pass;
  it calls this module after palette assignment.
- `line()` owns its base-color precedence; this module reuses it.
- `bar()` owns its group and stack x; the error-bar link reuses the points it
  resolves.

## Implementation notes

Non-normative. The contract above does not depend on these choices; they name
the internal seams that this record's approval covers.

- A link is an own enumerable property of the mark's definition under a
  registered key, so object spread copies it. The reader accepts only an own
  property whose recorded kind is the definition's type.
- The v1 slots are `link-hook` and `link-kinds`, and the keys are `link`,
  `link-color` and `follow`, each under `@astryxdesign/charts/<name>/v1`.
- `marks/linkHook.ts` holds the link slot, the linked-color key, the handle
  reader and the handle consumption that the marks share: the only link code
  that `Chart` and the marks import, so they do not import the resolver in
  `marks/seriesLink.ts` and `marks/follow.ts`.
- `sharedSlot.ts` makes the registered keys and realm slots. Core's helpers for
  them are not on a public Core entry, and exporting them would change Core's
  API.

## Verification map

| Contract | Verification                                                            | Representative states                                                                                                                                                                                                                                                                                              | Mutation or failure expectation                                                                                                                                                                                                             |
| -------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-B1    | `band.test.tsx`; real-browser capture                                   | palette line; explicit line; blank-string line; a cloned `SeriesDef` with the `line` type; light and dark; a theme change; a palette-slot change; band before its line; two lines on one data key; a wrapped band render; a copied band; a spread-wrapped band render                                              | a band that ignores `series`, resolves before palette assignment, or is painted without its own render, or a link that a copy or a spread drops, fails                                                                                      |
| FR-B2    | `band.test.tsx`                                                         | nested bands on one line; other series' slots with and without linked bands; legend items, derived tooltip rows, table columns, y-domain, geometry and paint order                                                                                                                                                 | a linked band that takes a slot, or moves in paint order, fails                                                                                                                                                                             |
| FR-B3    | `band.test.tsx`; `follow.bundle.test.ts`                                | memoized band with a rebuilt line; line removed from `series`; a copied band whose line is absent; `bar` with an accessor; `dotGL`; `area`; development and production builds                                                                                                                                      | a band that reads the stale line's palette color, accepts another type, does not warn in development, or warns or keeps warning text in production, fails                                                                                   |
| FR-B4    | `band.test.tsx`; `marks.test.tsx`                                       | band without `series`, with and without `color`                                                                                                                                                                                                                                                                    | a changed standalone color fails                                                                                                                                                                                                            |
| FR-B5    | `band.test.tsx` compiler type assertions; runtime tests                 | `series` with `color`; a line definition, a look-alike and a plain object as `series`; `null`, `false`, `0` and `''` as `series`; `series: undefined`; repeated misuse; development and production builds                                                                                                          | accepting any of these types fails the type check; a `color` that paints beside a supplied `series`, a falsy `series` treated as absent, a non-handle that links, a warning on each call instead of once, or a warning in production, fails |
| FR-B6    | `band.test.tsx` copied-module tests; `scripts/shared-identity.test.mjs` | a package band and line in a copied Chart; a copied band and line in the package Chart; a band copy retyped as another mark; a definition that inherits a band's link                                                                                                                                              | a module-local registry or color key paints the fallback in a copied Chart and fails; a link read from a prototype, or resolved by its recorded kind alone, fails; the source check flags it                                                |
| FR-B7    | `follow.test.ts`; production bundle measurement                         | static runtime imports from `Chart.tsx`, `band.tsx` and `line.tsx`, and from `follow.ts`; named-import bundles with and without `follow()`                                                                                                                                                                         | a static runtime import of the link code from `Chart` or `band()`, or of any link module from `line()`, fails; the bundle metafiles list no link module where `follow()` is unused                                                          |
| FR-E1    | `errorBar.test.tsx`; real-browser capture                               | three grouped bars; a time axis with grouped stacks, checking paint and pointer independently; two grouped stacks with error bars on different segments; an error bar before its bar; a cloned `SeriesDef` with the `bar` type; a spread copy of a linked error bar with a wrapped render                          | a whisker that is not at the center of its rendered bar path fails; the oracle reads the bar's own path                                                                                                                                     |
| FR-E2    | `errorBar.test.tsx`; real-browser capture                               | bounds of a stacked bar's error bar against the same error bar without `series`; default color; a pointer event and the context with and without the link, the error bar listed before its bar; Annotations Error bars story unchanged                                                                             | a whisker that moves vertically or changes color fails; a pointer event or context point that follows the link fails                                                                                                                        |
| FR-E3    | `errorBar.test.tsx`; `follow.bundle.test.ts`                            | memoized error bar with a rebuilt bar; a bar from another chart; a line on band and linear x axes; a bar on an ordinary non-time linear x axis (resolves no points, no warning); a linked band and a linked error bar in one chart (no warning at all); a band that names a bar; development and production builds | a whisker that reads the stale bar's x, accepts another type, loses its own x, warns wrongly, or warns or keeps warning text in production, fails                                                                                           |
| FR-E4    | `errorBar.test.tsx`; `marks.test.tsx`                                   | grouped bars without `series`; a single bar with and without `series`                                                                                                                                                                                                                                              | a moved unlinked whisker fails                                                                                                                                                                                                              |
| FR-E5    | `errorBar.test.tsx` compiler type assertions; runtime tests             | a data key, a bar definition and a look-alike as `series`; `null`, `false`, `0` and `''` as `series`; a misused band and error bar together; development and production builds                                                                                                                                     | accepting any of these types fails the type check; a non-handle that moves the whisker, a falsy `series` treated as absent, a band and an error bar that share one build-time warning, or a warning in production, fails                    |
| FR-E6    | `follow.test.ts`; production bundle measurement                         | static runtime imports from `errorBar.tsx` and `bar.tsx`; named-import bundles with and without `follow()`                                                                                                                                                                                                         | a static runtime import of the link code from `errorBar()`, or of any link module from `bar()`, fails; the bundle metafiles list no link module where `follow()` is unused                                                                  |

## Decision log

### DEC-1 — A band follows its line; the line does not own the band

**Reference:** `module:Chart/utilityMarks/DEC-1`
**Decider:** marie-lucas, 2026-12-01

A band takes an optional `series`, `follow(line)`, where `line` is a current
`SeriesDef` whose `type` is `line` (typically one that `line()` produced), and
the chart finds that same instance in the chart's `series` and paints the band
with its color. `follow()` is a separate export that carries the link code, so
a caller who never links does not depend on that code. One mark draws an
interval, and the caller keeps the paint order. The owner is a definition with
the `line` type, whoever built it. The link copies that definition's base color
by the line precedence (its declared color, else its palette color, else the
fallback); it cannot inspect what a custom render paints. Diagnostics are
development-only, so production builds carry neither the warnings nor their
text.

Rejected: a `band` option on `line()`, because it duplicates `band()` and cannot keep the band's own paint position.
Rejected: `key`, `label` or `group` as the link, because none is a unique identity.
Rejected: an owner registry that `line()` fills, because it would add code to every page that draws a line, linked or not.
Rejected: any primary series as owner, because accessor, multicolor and custom marks paint colors that their definition does not describe.
Rejected: the line definition itself as `series`, because `band()` then resolves links itself, and every caller of a standalone band pays for that code.

### DEC-2 — An error bar follows its bar and takes that bar's x

**Reference:** `module:Chart/utilityMarks/DEC-2`
**Decider:** marie-lucas, 2026-12-01

An error bar takes an optional `series`, `follow(bar)`, where `bar` is a
current `SeriesDef` whose `type` is `bar` (typically one that `bar()`
produced), and the chart finds that same instance in the chart's `series`.
Each whisker then draws at the x of that bar's point for its row, which the
bar already resolves with its group and stack. As in DEC-1, the owner is a
definition with the `bar` type, whoever built it. When an eligible owner has
no point for a row (a built-in bar on a non-time linear x axis resolves none), that
whisker keeps its own x, and the chart does not warn. So a reader sees each
interval on the bar it belongs to. The bounds stay the caller's `high` and
`low`, and the error bar keeps its own color.

Rejected: `group` and `stack` options on `errorBar()`, because they repeat the bar's slot math and can drift from the bar.
Rejected: a data key as the link, because two bars can read one key.
Rejected: the stack top as the bound, because an interval is the caller's data, not the stack's total.
Rejected: the bar definition itself as `series`, for the reason DEC-1 gives: every caller of an unlinked error bar would pay for the link code.

## Open questions

- **OQ1 — Area owners.** Can an `area()` definition own a band, and does the
  band take its fill color? (`human-api`)

## Content boundary

This record does not duplicate consumer signatures or examples, palette
assignment, the render pass, current audit results or implementation steps. It
links to their canonical owners.
