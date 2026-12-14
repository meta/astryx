---
schema_version: 4
template_version: 2
kind: system-spec
id: spec:AST-146
authority: current
archive_reason: null
superseded_by: null
approved_by: marie-lucas
approved_at: 2026-12-14
phase: accepted
owners: [marie-lucas]
affects_architecture: []
affects_families: []
affects_contributing: []
affects_consumer_docs: [docsite]
---

# Docsite preview sizing system spec

<!-- path-applicability:v1 -->

```json
{
  "paths": [
    "apps/docsite/src/components/component-detail/ExampleBlock.tsx",
    "apps/docsite/src/components/component-detail/ShowcasePreview.tsx",
    "apps/docsite/src/components/component-detail/zeroSizeRecovery.ts"
  ]
}
```

## Intent

A person reading a component page on the Docsite sees each example and
showcase working. Each preview renders inside a frame: the example card's
preview box, or the showcase stage at the top of the page. A preview's
unrecovered layout is the layout its frame gives it with no recovery. The
example card, and the showcase stage at the small-viewport layout, size a
preview to its content there. In the wide stage, for example, the Chart
showcase's percentage width resolves against the stage, so it takes the
stage's width. A preview that takes all of its width from its container, such
as a chart that fills the width it is given, has no content width of its own.
A frame that sizes it to its content gives it no width, and the preview
renders blank.

This spec owns one rule for those frames: zero-size recovery. When the
current preview collapses to zero inline size but keeps some height, in a
frame that has room, the frame offers the preview that room. Every other
preview keeps its unrecovered layout.

This is a separate record because `spec:AST-033` owns Docsite interaction
and product-data rules and `spec:AST-028` owns template fixtures and preview
fallbacks; neither decides how a frame sizes a preview.

## Non-goals

- How a component sizes itself, such as whether Chart has a minimum width in a
  container that sizes to its content. The component's own record owns that.
- Previews outside component pages: blog live examples (`spec:AST-033` FR22),
  the template gallery, landing-page previews and the playground.
- Every preview that takes its width from its container. A preview that keeps
  a content width of its own, such as a chart beside a button or a component
  with its own minimum width, is laid out at that width and is outside
  recovery.
- Preview height, the frame's minimum height, the showcase stage's gutters and
  aspect ratio, and how a frame centers and scrolls a preview that is not
  recovered.
- The structure of a frame's elements. This spec prescribes none.
- An authoring field. `TemplateDoc` and component docs gain no field, and the
  generated example and showcase registries carry no sizing fact.
- Equivalent internal implementations remain valid when they satisfy this
  contract.

## Requirements

- **FR1 — A collapsed preview is recovered.** A frame recovers the preview it
  shows when all of these hold, read from the rendered layout:
  - the preview is the frame's current, loaded preview, not its loading or
    error placeholder;
  - the frame is rendered with an inline size greater than zero;
  - in its unrecovered layout, the preview has zero inline size and a block
    size greater than zero.

  An observation made while the preview is loading, has failed, or while the
  frame has no size, such as on a hidden tab or in a collapsed container,
  recovers nothing. A preview whose content arrives later is recovered when it
  first meets these conditions, not before. No list of components, authoring
  field or registry fact takes part.

- **FR2 — A recovered preview gets the frame's available space.** The frame
  offers the preview the inline size of the frame's content box:
  - in an example card, the width of the preview box inside the room that box
    keeps for focus rings;
  - in the showcase stage, the width between the stage's gutters.

  The preview's block size is not set: its content reflows at the new width
  and takes the height it needs. A child of the preview with a fixed or minimum
  width larger than that space still makes the frame scroll inline. A preview
  whose own styles fix its inline size at zero stays at zero. The frame keeps
  the example root's layout reset (`component:Layout` FR8) and the stage's
  gutters. A showcase that does not collapse in the wide stage keeps the
  size and position it has there.

- **FR3 — Recovery follows the current preview and holds while it is
  mounted.** A recovered preview stays recovered while the same preview stays
  mounted in the same frame, including across viewport resizes, theme or color
  scheme changes, and media loads. Replacing the preview, remounting the frame,
  or a change between the stage's wide and small-viewport layouts starts again
  from the unrecovered layout, and FR1 applies anew. An observation of a preview
  that is no longer current changes nothing (`spec:AST-033` FR10–FR12).

- **FR4 — Other previews keep their unrecovered layout.** A preview that is
  not recovered keeps the size and position its frame gives it. This spec does
  not change how the frame centers or scrolls it.

### Platform support

- Supported feature floor: the browsers the Docsite supports.
- Unsupported behavior: when a frame cannot read a preview's layout, it keeps
  the preview's unrecovered layout (FR4).
- Browser evidence: a production Docsite build in a real browser, at a wide
  and a small-viewport width. Layout cannot be observed in jsdom.

## Current-state impact

- Docsite component pages: a collapsed example or showcase renders at the
  frame's available width.
- Every other example and showcase keeps its current layout (FR4).
- No architecture, family, contributing or consumer-doc record changes.

## Verification

| Contract | Verification                                                                                                                                                     | Representative states                                                                                                                                                                                                                                    | Mutation or failure expectation                                                                                                                   |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1, FR2 | Docsite browser spec on a production build; for content that arrives late and the placeholders, `apps/docsite/src/__tests__/preview-zero-size-recovery.test.tsx` | The Chart example card and the Chart and Comments showcases, at a wide and a small-viewport width; a preview whose content arrives after it loads; a preview that starts as a placeholder; a frame that starts hidden and becomes visible; right-to-left | A collapsed preview stays at zero width, the chart draws no `svg` or one of zero width, or a placeholder, error or hidden frame triggers recovery |
| FR2      | The same browser spec                                                                                                                                            | A recovered preview with a child wider than the frame; a preview that fixes its own width at zero                                                                                                                                                        | The frame stops scrolling inline for the wide child, or forces a width or height on the preview                                                   |
| FR3      | The same browser spec; for a replaced preview and a remount, `apps/docsite/src/__tests__/preview-zero-size-recovery.test.tsx`                                    | A recovered preview across a resize between two widths of one layout; a change between the wide and small-viewport layouts; a replaced preview; a remount                                                                                                | Recovery is lost while the preview stays mounted, or carries over to a replaced preview or a new layout                                           |
| FR4      | The same browser spec                                                                                                                                            | An example narrower than its card; an example wider than its card                                                                                                                                                                                        | The preview's size or position changes                                                                                                            |
| FR4      | A layout census of every example and showcase frame, before and after a frame change                                                                             | Every frame on the component pages, at a wide and a small-viewport width                                                                                                                                                                                 | A preview that is not recovered changes the position or size of its content, its frame's height, or whether its frame scrolls                     |

## Decision log

### DEC-1 — Frame sizing is a Docsite rule, not authoring metadata

**Reference:** `spec:AST-146/DEC-1`
**Decider:** marie-lucas, 2026-12-11

A preview that takes all its width from its container renders blank in a
frame that sizes it to its content. Only previews meeting the recovery
conditions change, and the Docsite decides it from the previews themselves:
no author declares it and no list names it.

Rejected: every frame fills its preview — it moves previews that render well.

Rejected: a `TemplateDoc` field — authoring API that this rule does not need.

### DEC-2 — Zero-size recovery, retained while the preview is mounted

**Reference:** `spec:AST-146/DEC-2`
**Decider:** marie-lucas, 2026-12-11

The Docsite rule is zero-size recovery (FR1–FR3). It reads a state the frame
can observe, a loaded preview with no width and some height in a frame with
room, and it leaves every other preview as it is. A
recovered preview keeps the offered width while it stays mounted, because a
preview that fills its frame can no longer show whether it would collapse
without that width.

Rejected: re-testing in the unrecovered layout — a collapsed preview loses its offered width during each re-test.

## Open questions

None.
