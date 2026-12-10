---
schema_version: 1
template_version: 1
kind: design
id: design:user-states
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-09-19
owners: [ernestt, cixzhang]
review_triggers: [visual, interaction, accessibility]
verified_by:
  [
    packages/core/src/__tests__/PressedState.a11y.chromium.spec.ts,
    packages/core/src/CheckboxInput/CheckboxInput.test.tsx,
    packages/core/src/Collapsible/Collapsible.test.tsx,
    packages/core/src/Field/__tests__/TextFieldFocusTiming.interaction.browser.spec.ts,
    packages/core/src/Field/__tests__/textFieldFocusTiming.test.tsx,
    packages/core/src/Link/Link.test.tsx,
    packages/core/src/RadioList/RadioList.test.tsx,
    packages/core/src/SegmentedControl/SegmentedControl.test.tsx,
    packages/core/src/Slider/Slider.test.tsx,
    packages/core/src/Switch/Switch.test.tsx,
    packages/core/src/TabList/TabList.test.tsx,
    packages/richtext/src/RichTextEditor.focusTiming.test.tsx,
  ]
architecture: [architecture:interaction-modality, architecture:theme-tokens]
components:
  [
    component:CheckboxInput,
    component:Collapsible,
    component:Link,
    component:Slider,
    component:Switch,
    component:TabList,
    component:RadioList,
    component:SegmentedControl,
    component:Item,
    component:ListItem,
    component:TreeList,
    component:CommandPaletteItem,
  ]
families: []
deciding_specs: []
---

# User states design specification

## User intent

A pointer user holding or dragging an enabled control should receive immediate,
consistent feedback on the surface being manipulated. The feedback must not imply
that a disabled control responded, and it must not erase a persistent selected
surface.

A person sees which row in a list, tree, or result list is selected without
relying on its fill. A selected row carries a mark that reaches the non-text
threshold on its own, so the row's fill is free to stay subtle, and the mark
stays visible under forced colors and when the row is also highlighted.

## Design principles

- **DR1 — Press the manipulated surface.** During pointer hold or drag, each
  enabled surface in the matrix below MUST paint `--color-overlay-pressed` on
  the named visual part. The overlay is transient and MUST clear when the press
  or drag ends. The overlay's timing follows `spec:AST-094` FR11's press profiles under every pointer.
- **DR2 — Disabled means no response.** A disabled control in the matrix MUST
  remain inoperable and MUST NOT gain a pressed visual treatment.
- **DR3 — Persistent selection wins.** A selected SegmentedControl item MUST
  keep its raised selected surface during pointer hold; only an unselected item
  receives the pressed overlay. Under the touch presentation that surface lifts,
  as UISegmentedControl's does (`component:SegmentedControl` FR14); under a fine
  primary pointer it stays unchanged. Its press timing follows `spec:AST-094`
  FR11.
- **DR6 — A selected row carries a mark.** A selected row in List, TreeList,
  or CommandPalette draws a selection mark. The mark is the cue that identifies
  the state (`design:non-text-contrast` DR3, DR4), so the row's selected fill
  is decorative and has no non-text threshold.
- **DR7 — The mark follows what selection means.** A row that marks a chosen
  value (an option whose `aria-selected` reports the value picked, as in a
  CommandPalette picker) draws a check at its inline end, the theme's `check`
  indicator, as Selector's options do. A row that marks a current location (a
  List row with `aria-current`, or TreeList's single `aria-selected` row) draws
  a bar along its inline-start edge, inside the row's paint, taking no layout
  space. A row draws one mark: a component that draws its own selection
  indicator in the row draws no second one. Both marks style through the
  `data-selected` state the row's theme target already reflects (`item`,
  `tree-list-item`, `command-palette-item`); the mark adds no attribute and no
  indicator part.
- **DR8 — The mark meets its threshold everywhere.** By default the mark draws
  in the row label's text color, which already meets WCAG 2.2 1.4.3 on the
  row's fill and on the surface, so the mark meets 3:1 against both in every
  theme. A theme that recolors the mark through the row's `data-selected` state
  holds it at 3:1 against the selected fill and the surface in each mode
  (`design:non-text-contrast` DR5). Under forced colors the mark draws in a
  system color (`Highlight` for the bar, `CanvasText` for the check), so the
  state stays visible when forced colors replace the fill.
- **DR9 — Selection and highlight are separate cues.** A selected row that is
  also highlighted shows both: the highlight's own look, and the selection
  mark. The selected fill does not cover the highlight. What the highlight
  looks like is outside this record.

## Anatomy and hierarchy

| Role                        | Purpose                                  | Required relationship                                                            |
| --------------------------- | ---------------------------------------- | -------------------------------------------------------------------------------- |
| interaction target          | Receives the pointer hold or drag        | Owns or controls the paint surface named in the matrix                           |
| pressed overlay             | Confirms the active manipulation         | Composes over the existing fill without replacing content or persistent state    |
| persistent selected surface | Communicates an already-selected segment | Takes no pressed overlay during pointer hold; lifts under the touch presentation |
| selection mark              | Identifies a selected row                | Meets 3:1 against the selected fill and the surface (DR8); one per row (DR7)     |
| selected fill               | Decorates a selected row                 | No threshold while the mark is present (DR6)                                     |

## State representation

| Component        | Enabled pointer hold or drag                                                                                                         | Disabled pointer hold                                          |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------- |
| CheckboxInput    | Indicator paints `--color-overlay-pressed`                                                                                           | Indicator remains unchanged                                    |
| Collapsible      | Trigger row paints `--color-overlay-pressed`                                                                                         | Trigger row remains unchanged and does not expand or collapse  |
| Link             | Text surface paints `--color-overlay-pressed`                                                                                        | Text surface remains unchanged and does not activate           |
| Slider           | Only the dragged thumb paints `--color-overlay-pressed`                                                                              | Thumb remains unchanged and the value does not change          |
| Switch           | Track and thumb both paint `--color-overlay-pressed`                                                                                 | Track and thumb remain unchanged and the value does not change |
| TabList Tab      | Tab surface paints `--color-overlay-pressed`                                                                                         | Tab surface remains unchanged and selection does not change    |
| RadioList        | Indicator paints `--color-overlay-pressed`                                                                                           | Indicator remains unchanged and selection does not change      |
| SegmentedControl | An unselected item paints `--color-overlay-pressed`; the selected item keeps its raised surface, lifted under the touch presentation | Item surface remains unchanged and selection does not change   |

| Component          | Selection mark                   | Selected and highlighted                                                                 |
| ------------------ | -------------------------------- | ---------------------------------------------------------------------------------------- |
| List (ListItem)    | Inline-start bar                 | Bar and the highlight's look                                                             |
| TreeList           | Inline-start bar, at every depth | Bar and the highlight's look; the focus ring stays above both (`component:TreeList` DD3) |
| CommandPaletteItem | Check at the inline end          | Check and the highlight's look                                                           |

These tables are the complete current claim. They do not approve pressed
treatment or a selection mark for other components or settle their state
design.

## Responsive and input behavior

- **DR4 — Follow the real interaction.** Hold-driven controls keep the overlay
  only while the pointer is down. Slider follows its existing drag state so the
  overlay stays on the thumb being dragged, including when the drag began on the
  track.
- **DR5 — Preserve the resting result.** After release or cancellation, the
  component MUST return to the same visual state it would otherwise have had;
  pressed feedback does not create a persistent state.

## Accessibility intent

Pressed feedback supplements, and never replaces, the control's semantic state,
label, focus indication, or disabled behavior.

The selection mark supplements the row's semantic state (`aria-selected` or
`aria-current`); it does not replace it, and ARIA alone is not a visible cue. A control that is exposed as
disabled must remain inoperable even when its implementation keeps it focusable
to explain why it is unavailable.

## Representative examples

- Holding an enabled CheckboxInput row darkens its indicator; releasing outside
  without activation restores the original indicator pixels.
- Dragging a range Slider paints only the thumb currently being moved.
- Holding the selected SegmentedControl item paints no pressed overlay on its
  raised surface, which lifts under the touch presentation; holding an
  unselected item paints the pressed overlay.
- A selected TreeList row on a subtle selected fill shows a bar at its inline
  start; with the fill suppressed, the bar alone identifies the row.
- A CommandPalette picker whose chosen value is also the highlighted result
  shows the check and the highlight together.

## Visual references

The real-Chromium evidence generated by
`packages/core/src/__tests__/PressedState.a11y.chromium.spec.ts` captures matched
rest, held-pointer, released, disabled, and selected-exception surfaces for the
eight components. CI publishes those PNGs, pixel diffs, Chromium version,
viewport, story IDs, hashes, and exact PR-head SHA in the
`pressed-state-evidence` artifact. Generated evidence validates this record but
is not a normative design asset.

DR6–DR9 evidence gap: no scripted test computes the selection mark's contrast
against each theme's selected fill and surface per mode, no forced-colors
capture shows the three components' selected rows, and no CommandPalette
fixture shows a chosen value beside a different highlighted result.

## Component contract links

The `components` frontmatter list is the machine-readable adoption matrix for
DR1–DR5 and for DR6–DR9. Component records do not duplicate these
cross-component decisions; `component:Item` FR11, `component:TreeList` FR11,
and `component:CommandPaletteItem` FR6 state how each draws the selection mark.

## Decision log

### DEC-1 — Use the system pressed overlay on the bounded eight-component matrix

**Reference:** `design:user-states/DEC-1`
**Decider:** `cixzhang`, 2026-09-19

Consistent feedback helps pointer users understand which enabled surface is
actively responding. The decision is intentionally limited to the surfaces in
the matrix, preserves disabled behavior, and keeps an already-selected segment's
raised surface stable.

### DEC-2 — A tapped text field shows its focus look at once

**Reference:** `design:user-states/DEC-2`
**Decider:** `cixzhang`, 2026-11-07

A tapped text field shows its focus look at once, without a fade, matching the web's immediate focus look while preserving the performance: in Chromium, 2 repaints instead of 18; in Safari on iPhone the focus stall already hides most of the fade.

The device's primary pointer decides the timing, so Tab on a tablet with a hardware keyboard shows the focus look at once too.

### DEC-3 — A selected row is marked, and its fill decorates it

**Reference:** `design:user-states/DEC-3`
**Decider:** `cixzhang`, `<date of the owner's answer>`

A fill subtle enough to suit a theme did not identify a selected row, and
forced colors remove it. So the mark carries the state, and the fill
decorates it, the case `design:non-text-contrast` DR3 names. The owner
exempted the selection highlight from the 3:1 bar (2026-12-09 17:23 PT): "Yeah
let's mark an exception for the accessibility contrast", "for the selection
highlight". A check marks a chosen value, as Selector and the menu's radio rows
do; a bar marks a current location, as a selected tab's indicator does.

Rejected: a selected fill held at 3:1, which every theme would re-pick and which
the owner exempted; a heavier label alone, whose difference has no threshold
under `design:non-text-contrast` DR4.

## Open questions

None for the bounded pressed-state decision, DEC-2, or DEC-3. Hover, focus
beyond DEC-2, selection treatments outside the selected-segment exception and
DR6–DR9's components, and adoption by other components remain outside this
record's current claim.

## Content boundary

This file defines the approved cross-component pressed-state intent and its
bounded adoption matrix, a tapped text field's focus timing (DEC-2), and how
List, TreeList, and CommandPalette mark a selected row (DR6–DR9, DEC-3).
Component implementations own selectors and event mechanics; architecture
records own interaction modality and token behavior; tests and CI artifacts own
current conformance evidence.
