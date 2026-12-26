---
schema_version: 1
template_version: 3
kind: architecture
id: architecture:lab-topoicon
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
owners: [cixzhang]
applies_to:
  [
    packages/lab/src/topoicon/,
    packages/lab/src/IconNext/cssWeight.tsx,
    packages/lab/src/IconNext/glyphComponent.tsx,
  ]
verified_by:
  [packages/lab/src/topoicon/, packages/lab/src/IconNext/IconNext.test.tsx]
deciding_specs: []
---

# Topoicon architecture

<!-- Describe the system, not the project: present tense, what it does. No proposals, history, pull requests, research, or project status (what is built so far, what goes first) in the record. A requirement gap reads `<FR or INV id> gap: <observable mismatch>`; one line such as `Status: in progress` may say the record is still in progress. See docs/contributing/spec-writing.md and report its rubric results in the pull request. -->

Status: in progress.

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                               |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Governing contract      | None. Lab only; no Core, theme or CLI contract changes.                                                                                                                                                                |
| System behavior         | A glyph is a base topology plus ordered transforms and stored deltas. A generated variant replaces a drawn master only at overlap ≥ 0.97 with a matching structure (INV2); otherwise the drawing ships exactly (INV1). |
| End-user impact         | People see icons that follow the theme's weight, fill, size, colour roles and motion, never clip or lose a part, and show the designer's drawing wherever generation would differ.                                     |
| Builder impact          | A builder passes glyph data and axis values; the icon set owns the axes (INV5). No file per weight, style or modifier.                                                                                                 |
| Compatibility/readiness | Additive, Lab only (canary). Draft. `spec:AST-087` lists weight and appearance axes as non-goals for Core; INV5–INV11 apply inside Lab only.                                                                           |
| Review checks           | Reject a transform that closes a hole or gap, a generated variant shipped below the gate, an exact master re-encoded, an unnamed tuned number, per-frame script animation, or geometry that leaves the frame.          |
| Governing rules         | None current; this record is the Lab draft.                                                                                                                                                                            |

This table is a review projection; the body below is authoritative.

## Purpose

A theme changes how every icon looks — weight, fill, size, roundness, colour
roles, pixel style, motion — without a separate drawing for each
combination. A designer draws only what the transforms cannot derive. The
library also keeps the cost low: shipping every variant of an icon costs
about what one default SVG of it costs.

## System model

- **Glyph data.** `{base, variants: {<name>: {morphs: [[transform, params], …], deltas, base?}}}`.
  Set defaults live once in the icon set; a glyph stores only overrides. A
  variant without a record is generated from the set defaults.
- **Packed model.** A binary container holds a string table, a shared loop
  table of Bézier segments, and per-icon variant records. A record is a
  master (surfaces, critical values, optional exact paths, colour roles,
  morphs and a point delta) or a duotone coloring of another variant. The
  decoder reads only the loops an icon uses. This container is the only
  model format: the renderer reads icons that the decoder has turned into
  point loops.
- **Topology.** Every master is a set of exclusive surfaces with holes. Its
  critical values give the largest offset before the topology changes, what
  binds it (gap, hole or notch), and the pixel size below which each feature
  is no longer visible.
- **Stage order** (fixed): (1) style, (2) weight, (3) shape by role
  (pixel grid), (4) optical size and live area, (5) modifiers,
  (6) frame containment, (7) grid fit, (8) colour roles and animation. A
  transform is a pure function of a master and its parameters.
- **Stroke graph.** An outline of a stroke drawing is a planar map. Each
  contour is a face, and two contour runs one stroke width apart are the two
  sides of one edge. A node of degree 1 is a line end, degree 2 a bend and
  degree 3 or more a junction. A dot or a solid counts as one node. The
  stroke width is the most common distance across the ink.
- **Where transforms run.** Emitting a stored or cached path runs on every
  render. Weight, size, filled weight and badges run once per glyph and
  theme through a shared cache. The cache key holds every render option; a
  request with an option the key does not know renders without the cache.
  Where CSS sets the weight (INV7), one build per glyph, variant and size
  serves every weight.
  Slash placement, disc corners, the pixel grid, roundness and morph
  preparation run at build time and ship as paths. IconNext does not load
  the stroke graph or the roundness morph.

## Boundaries and invariants

### Generate or draw

- **INV1 — Exact masters.** A request at a drawn master's coordinate (style,
  weight, size) returns that master's path data with the same
  commands and number values. A caller transform such as a mirror wraps the
  master and does not edit it.
- **INV2 — Generate gate.** A generated variant replaces its drawn master only
  when the overlap (intersection over union of the filled outlines) is at
  least 0.97, the feature structure matches (the same bodies, holes and dots
  at the same nesting depth, none missing, extra, merged or split), and the
  ink stays inside the frame. Otherwise the drawn master ships exactly.
- **INV3 — Near-exact deltas.** A drawn master that misses the gate ships as a
  point delta against the generated output when the delta is smaller than
  80% of the full path, else as the full path. A point delta moves the
  outline at most `deltaTolerance` (default 0.02u) from the drawing; a delta
  with any error passes the gate in INV2. A full path stays exact.
- **INV4 — Build manifest.** A build records, per variant, its source
  (`anchor`, `generated`, `delta` or `drawn`), its score, and why a variant
  did not generate.

### Axes

- **INV5 — The icon set owns its axes.** An axis is a typed function
  `apply(value, glyph, ctx) → {transforms, deltas}`. The set declares each
  axis's name, value type (an enum or a number range), default and function.
  A glyph may add its own value axes, for example a battery `level`.
- **INV6 — Typed props.** An icon's props are the base props, the set's axes
  and the glyph's own axes. A value outside an enum axis, or an axis the
  glyph does not declare, is a type error. For a union of glyphs, only the
  axes every member declares are allowed.
- **INV7 — Themes supply values or swap axes.** A theme supplies axis values
  through tokens or CSS custom properties, and can replace one axis
  implementation, with its value type, without a change to any glyph.
  IconNext reads its weight from the CSS `font-weight` of the `<svg>`. By
  default the icon inherits the weight of the text around it. A weight that
  names a text type is that text's `--text-<type>-weight`, and a number is that
  weight. The ink's outline carries the weight: 300 has no outline, each 100
  adds 0.25u of outline width, and 700 is the heaviest. No script runs when the
  weight changes. Before the weight font loads, or where a content security
  policy blocks it, the icon draws at the weight a Times "0" gives, 500.
  INV7 limit: CSS does not set the weight in a set other than the standard one,
  on the pixel grid, or for a glyph without critical values, with exact paths,
  or with a drawing or delta per weight. There a number is a value of the
  set's weight axis, and an inherited weight or a text type draws the set's
  default.
  INV7 limit: the outline and the fill overlap, so a translucent icon colour is
  darker along the edge of the ink. The opacity of the `<svg>` has no such edge.
- **INV8 — Named parameters.** Every tuned number of a transform is a named,
  typed parameter with a default and a declared range. Set, glyph and theme
  override parameters in that order. Unknown names are refused; values are
  clamped to their range.

### Transforms

Each transform leaves dots and protected parts unchanged unless its
invariant says otherwise.

- **INV9 — Weight moves points.** A weight change moves each boundary point
  along its normal by the per-side delta, and the output keeps the source's
  commands and point count. Holes and gaps never close: the offset stops so
  every counter and gap stays at least one stroke wide, and a limited weight
  is reported. Dots keep their size. A sliver (a loop of at most 0.1 square
  units) moves rigidly with its anchor point.
  An outline that CSS sets (INV7) follows the same rules: it leaves dots and the
  duotone wash unchanged, and its largest width is the distance between the
  offsets that the critical values allow at 300 and at 700.
- **INV10 — Font-matched stroke.** The stroke at weight W, text size T and
  icon size S is `k × stem(W) × T × f(S)`, where `stem` is the reference
  font's stem width and `f` makes small icons slightly heavier. The stroke
  increases with weight at every size.
- **INV11 — Filled from outline.** The fill transform fills holes whose
  average width is at least `fillMinWidth` (1.6u); thinner holes stay open as
  knockouts. A part inside a filled hole becomes a knockout. A glyph can
  override which holes fill. In a filled variant, knockouts widen with weight
  like strokes, dot knockouts keep their size, and counters keep their
  minimum aperture.
- **INV12 — Roundness.** The roundness morph restyles corners and line ends of
  a drawing's exact paths. The default parameters return the drawing
  unchanged, and the renderer draws every glyph at its authored corners. One
  centreline radius `r` per stroke corner drives both edges. `cornerScale`
  is `k`, and the stroke width is `w`.
  - Sharper corners (`k` below 1): the outer radius is `k·r + k·w/2` and the
    inner radius is `max(0, k·r − w/2)`. At 0, a corner that turns
    `miterTurn` (100°) or less is fully sharp, and a narrower point grows at
    most `tipLimit` (1u) past its drawn tip. No tip leaves the frame.
    Generated sharp corners are the default; a drawn sharp variant overrides
    them.
  - A corner of a hole without an edge across the ink gets sharper only while
    the ink ahead of it keeps the stroke width. A drawing that would still
    gain or lose a part or a hole stops at the sharpest setting, in steps of
    0.1, that keeps them all.
  - A corner that runs under another stroke, such as the end of a calendar's
    header line, shows only a part of its arc. The part that shows and the
    other edge of the stroke prove the corner, and it then follows the same
    rules as a corner that shows whole.
  - Softer corners (`k` above 1): radii stay concentric outside the blend. The
    two edges of a stroke corner, and other corners with the same arc centre
    and direction, form one group. Every radius in a group grows by
    `r·(k − 1)`, or by less when one member has no room on its sides. A sharp
    inner edge starts from the outer radius less `w`, and is round only
    above 0.
  - Over a change of `cornerBlend` (0.1) in `k` from 1, a drawn corner becomes
    its redrawn arc evenly, on both edges of the stroke together. Outside this
    blend, a redrawn corner is a true arc. A corner that a gap in the ink cuts
    through keeps its drawn curve down to `cutCornerScale` (0.75), and its
    blend starts there.
  - Line ends have their own parameter, which does not change corners. A dot
    becomes a square only when line ends are fully square. Circles, domes,
    pill ends and scallops keep their curves.
  - A drawing whose bounding box grows shrinks to its original box and keeps
    its stroke width; a box that does not grow is not scaled. The number of
    parts and holes stays the same.
  - The morph takes the drawing's stored stroke data as an input. The data
    are plain JSON: the stroke width, the line ends of each contour and the
    sharpest safe setting. The width is measured or given, never assumed. In a
    drawing of strokes, nodes minus edges of the stroke graph equals parts
    minus holes.

  INV12 limit: line ends cut out of a solid, such as the check in a filled
  badge, keep their drawn shape.

- **INV13 — Small sizes keep every part.** Below 24px the drawing grows about
  its centre (×1.2 at 12px, ×1.143 at 16px, ×1.111 at 20px, linear between)
  and stops at the frame on its long axis. Every part is kept; a part
  narrower than `minFeaturePx` at the target size is reported.
- **INV14 — Containment is the last geometric stage.** Ink larger than the
  safe area scales uniformly to fit, then moves inside. Below 24px the outer
  edge lands on a whole pixel, and the far edge moves at most a quarter
  pixel so it does not end in a sliver. A fit below 0.92 is reported so the
  drawn master ships instead. No generated variant leaves the frame.
  A drawing whose weight CSS sets is fitted once, with its widest outline, so
  no weight passes the frame. The pixel grid aligns the edge of that outline;
  the edge of a lighter weight can end between pixels.
- **INV15 — Modifiers.** Slash, badge, plus, minus, check and x apply to any
  glyph. Level needs a cavity (a hole) and reports an error for a glyph
  without one. The level fill follows the drawn cavity, after the live
  area and containment.
  Slash is a stroke-wide bar on the 45° diagonal with a knockout
  band one base stroke wide on each side; it uses the other diagonal when
  the first cut removes at least 2.4× more ink. A badge is a disc in a corner
  with the mark knocked out of it. Marks and gaps land on whole pixels at the
  target size, and the gap follows the base stroke, not the weight. No ink
  thinner than 0.5px or smaller than 0.25px² remains next to a knockout.
  Level fills the largest hole and follows an inherited `--icon-level`; the
  level value of the render is only its fallback.
- **INV16 — Value axes.** A value at an anchor renders that anchor's master
  exactly; a value between anchors is generated; `snap: 'anchors'` rounds to
  the nearest step. A meaningful value icon has `role="img"` and a label that
  carries the value.
- **INV17 — Pixel grid.** The pixel-grid axis draws the glyph on 8, 10, 12, 16
  or 24 square cells across the frame. Every part keeps at least one
  connected cell, every counter of at least one cell stays open, and a
  mirror-symmetric glyph stays symmetric.
- **INV18 — Colour roles.** Each part is `primary` or `secondary`. An authored
  role wins; otherwise interior detail, corner modifiers and small marks are
  secondary, and an ambiguous glyph stays one colour. Secondary parts paint
  with `var(--icon-secondary, currentColor)`. A role never changes geometry.
- **INV19 — Frame animation in CSS.** An icon animates between its own states
  with the cheapest motion that keeps every part whole: rigid transforms, a
  `d` tween between point-compatible states, holes that shrink evenly for a
  fill change, or a mask reveal. Script runs when the theme changes, never
  per frame. With `prefers-reduced-motion: reduce`, a two-state animation
  becomes a cross-fade and a one-state motion becomes static.
- **INV20 — Lottie import.** A Lottie file compiles to a static SVG at its rest
  frame plus CSS keyframes, with no player. A path morph becomes
  precomputed frames that CSS steps through. The imperative controls use
  the Web Animations API and run no script per frame. Colours map to colour
  roles and stroke widths follow the weight axis. Unsupported features (expressions,
  images, precomps, text, masks, mattes, time remap, 3D and others) are
  reported, never dropped silently.

### Output and cost

- **INV21 — Accessible output.** Ink defaults to `currentColor`. A decorative
  icon is hidden from assistive technology; an icon with a title has
  `role="img"` and that accessible name. Every output path follows this
  rule: the renderer, icon sets (the pixel grid too), modifiers, theme
  entries and the Lottie import. Text in the markup is escaped.
- **INV22 — Render cost.** At 4× CPU throttle, a stored or cached path renders
  within 0.1 ms per icon, a per-glyph build fits 8 ms, and a theme switch on a
  page of 100 icons (25 distinct) never blocks the main thread longer than
  one frame.
  A weight that CSS sets builds nothing when it changes.

## Change coupling

A change under `packages/lab/src/topoicon/` reviews this record. A change to
a transform reviews its invariant and its tests; a change to the binary
layout reviews INV1 and the decoder tests. A change to
`packages/lab/src/IconNext/cssWeight.tsx` or to
`packages/lab/src/topoicon/generate/cssWeight.ts` reviews INV7, INV9 and INV14.

## Owning code

`packages/lab/src/IconNext/cssWeight.tsx` sets the font weight and turns it into
the outline, and holds the weight font, which
`packages/lab/scripts/generate-icon-weight-font.py` writes.
`packages/lab/src/IconNext/glyphComponent.tsx` chooses between that drawing and
one drawing per weight. The other paths are under
`packages/lab/src/topoicon/`.

- `format/` — `types.ts`, `core.ts`, `decoder.ts` and `svgEscape.ts`: the
  shared types, the packed model container, the `<svg>` tag and exact-path
  emit, the loop decoder and its resampler, and the one SVG escape every
  module uses. It imports nothing from the other folders.
- `generate/` — `renderer.ts`, `offset.ts`, `geometry.ts` and `emit.ts`: the
  transform pipeline as separate stages (select, draw, fit) and SVG emit; `cssWeight.ts`: the drawing whose weight CSS
  sets; `modulate.ts`, `pointDelta.ts`,
  `pointDeltaEncode.ts`, `fillMorph.ts` and `variantBuild.ts`: weight
  modulation, point deltas and the fill morph; `strokeGraph.ts`,
  `cornerFeatures.ts`, `topology.ts`, `pathBlend.ts` and `roundness.ts`: the
  stroke graph, the corners and line ends of a contour, the count of parts and
  holes, the blend of two curves, and the roundness morph; `iconSet.ts`, `axes.ts`,
  `glyphTypes.ts`, `iconCache.ts` and `themeEntries.ts`: icon sets, typed
  axes and the render cache; `colorRoles.ts`, `pixel.ts`, `modifiers.ts`,
  `modifierRaster.ts` and `masterLint.ts`: colour roles, the pixel grid,
  modifiers and the master lint. `geometry.ts` holds the one copy of the
  polygon helpers (area, centroid, point in loop) that the other folders use.
- `motion/` — `animator.ts`, `frameAnimations.ts` and `cssAxis.ts`: animation.
  The animator resamples loops with the decoder's resampler.
- `import/` — `lottieImport.ts`: Lottie import.

## Deciding specs

- None current. The owner decided the generate gate (INV2), near-exact deltas
  (INV3), set-owned axes (INV5) and weight as point movement (INV9) for this
  library; a Core record takes them over if the library leaves Lab.

## Open questions

- **OQ1 — Does the glyph format, its types, the generator and the importers
  become their own package that other icon libraries depend on, separate
  from the renderer that IconNext uses?** Not decided.

## Verification

| Invariant         | Evidence                                                                            | Failure signal                                                        |
| ----------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| INV1–INV3         | `core.test.ts`, `exactMasters.test.ts`, `modulate.test.ts`                          | A re-encoded exact path or a delta over 0.02u                         |
| INV5–INV8         | `iconSet.test.ts`, `glyphTypes.test.ts`                                             | An undeclared axis type-checks                                        |
| INV7, INV9, INV14 | `IconNext.test.tsx`; in a browser, the `ThemeFontWeight` story                      | An icon whose weight differs from the text around it, or a closed gap |
| INV9–INV14        | `renderer.test.ts`, `modulate.test.ts`, `invariants.test.ts`                        | A closed hole or a clipped variant                                    |
| INV12             | `strokeGraph.test.ts`, `topology.test.ts`, `pathBlend.test.ts`, `roundness.test.ts` | An unpaired stroke or arcs off one centre                             |
| INV15             | `modifiers.test.ts`                                                                 | A sliver next to a knockout                                           |
| INV17             | `pixel.test.ts`                                                                     | A lost part or a closed counter                                       |
| INV18             | `colorRoles.test.ts`                                                                | An authored role overridden                                           |
| INV19–20          | `animator.test.ts`, `frameAnimations.test.ts`, `lottieImport.test.ts`               | A part that fuses mid-tween                                           |
| INV21             | `rendererA11y.test.ts`, `iconSet.test.ts`, `modifiers.test.ts`                      | A titled icon without a name                                          |
