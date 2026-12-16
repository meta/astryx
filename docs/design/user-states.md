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
  ]
families: []
deciding_specs: []
---

# User states design specification

## User intent

A pointer user holding or dragging an enabled control should receive immediate,
consistent feedback on the surface being manipulated, and a pointer user moving
over or pressing any surface should see it change, whatever paint it rests in. The feedback must not imply
that a disabled control responded, and it must not erase a persistent selected
surface.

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
- **DR10 — Hover and press stay visible over every rest paint.** On every Core
  surface that paints hover or a press (`architecture:press-feedback` INV2's
  recipes), the state is a layer drawn over the surface's rest paint: its
  fill, a stripe, a checked or selected fill, or an accent fill. It never
  replaces that paint. The layer takes the rest paint's content colour: the
  accent's content colour, `--color-on-accent`, over an accent fill, and the
  surface's text colour over a surface. So a hover or a press lightens a dark
  fill and darkens a light one. The layer changes the rest paint at least as
  much as `--color-overlay-hover` and `--color-overlay-pressed` change the
  default surface: about 1.1:1 for hover and 1.2:1 for press, rest against
  state, in Core and the first-party themes. The TabList's menu trigger paints
  the press layer, as a Tab does (DEC-4).

  DR10 gap: on an enabled, editable, checked CheckboxList row, the checked
  fill replaces the hover layer, so hover changes the row by 1.00:1.
  DR10 gap: on a striped Table, a row's hover replaces the stripe, so in
  Butter's light mode a striped row changes by 1.03:1 under the pointer.
  DR10 gap: a primary Button's press layer uses the page's overlay colour
  over the accent, so where the accent is near-black or near-white (Neutral,
  Butter's dark mode) a press changes the button by 1.00:1 to 1.03:1, and
  under a coarse pointer or Reduce Motion no press scale shows it either.
  DR10 gap: a Slider thumb's press layer uses the page's overlay colour over
  the accent, so a held thumb changes by 1.02:1 to 1.06:1 in Neutral and in
  Butter's dark mode.
  DR10 gap: the TabList's menu trigger has a hover layer and no press layer,
  so a press shows its hover look.

- **DR11 — Hover and press show under forced colours.** When the system forces
  colours, a surface that paints hover or a press draws a `Highlight` outline
  while the pointer is over it or holds it, so a Windows High Contrast user
  sees which surface responds. The outline differs from the focus ring in its
  width or offset, so pointer and keyboard positions stay apart, and a
  selected surface keeps its own forced-colours cue (DEC-5).

  DR11 gap: under forced colours, hover and press change no pixel of a row, a
  tab, the TabList's menu trigger, or a Slider thumb.

## Anatomy and hierarchy

| Role                        | Purpose                                  | Required relationship                                                            |
| --------------------------- | ---------------------------------------- | -------------------------------------------------------------------------------- |
| interaction target          | Receives the pointer hold or drag        | Owns or controls the paint surface named in the matrix                           |
| pressed overlay             | Confirms the active manipulation         | Composes over the existing fill without replacing content or persistent state    |
| hover layer                 | Shows what the pointer is over           | Composes over the rest paint in its content colour, never replacing it (DR10)    |
| persistent selected surface | Communicates an already-selected segment | Takes no pressed overlay during pointer hold; lifts under the touch presentation |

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

This table is the complete current claim for which part of these components
paints a press. Every other surface that paints hover or a press follows DR10.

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
label, focus indication, or disabled behavior. A control that is exposed as
disabled must remain inoperable even when its implementation keeps it focusable
to explain why it is unavailable.

## Representative examples

- Holding an enabled CheckboxInput row darkens its indicator; releasing outside
  without activation restores the original indicator pixels.
- Dragging a range Slider paints only the thumb currently being moved.
- Holding the selected SegmentedControl item paints no pressed overlay on its
  raised surface, which lifts under the touch presentation; holding an
  unselected item paints the pressed overlay.

## Visual references

The real-Chromium evidence generated by
`packages/core/src/__tests__/PressedState.a11y.chromium.spec.ts` captures matched
rest, held-pointer, released, disabled, and selected-exception surfaces for the
eight components. CI publishes those PNGs, pixel diffs, Chromium version,
viewport, story IDs, hashes, and exact PR-head SHA in the
`pressed-state-evidence` artifact. Generated evidence validates this record but
is not a normative design asset.

DR10 evidence: a Chromium check of each surface in the DR10 gap lines, a
secondary Button, and an unchecked row, in Core and the first-party themes, in
light and dark mode, sampling one pixel inside the surface away from text at
rest, under the pointer, and held, and comparing each state with rest. A state
below the default surface's change, or a hover or press that replaces the rest
paint, fails.

DR11 evidence: the same surfaces under emulated forced colours in light and
dark mode, counting the pixels that change between rest and hover and between
rest and press. A hover or a press that changes no pixel, or that matches the
focus ring, fails.

## Component contract links

The `components` frontmatter list is the machine-readable adoption matrix for
DR1–DR5. Component records do not duplicate this cross-component decision.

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

### DEC-4 — Hover and press are a layer in the rest paint's content colour

**Reference:** `design:user-states/DEC-4`
**Decider:** `<owner>`, `<date>`

A person moving over or pressing a surface sees it respond whatever paint it
rests in: a checked row, a striped row, a primary Button, or a Slider thumb.
One rule covers every surface, so a new rest paint gets visible hover and press
without its own decision. The layer takes the rest paint's content colour, so
it moves a near-black or near-white fill away from where it rests, and it is
at least as visible as on the default surface (DR10). The TabList's menu
trigger paints the press layer as a Tab does, a new pressed state on its
public `tab-menu` theme target.

Rejected: a public state token for each rest paint, such as an accent hover
and pressed colour, because every theme would then tune each pair, and a pair
a theme leaves unset or mistunes loses the state again. Rejected: a fix in each
component with no shared rule, because it leaves the primary Button and the
Slider thumb without one, and each new rest paint repeats the gap.

### DEC-5 — Under forced colours, hover and press draw a Highlight outline

**Reference:** `design:user-states/DEC-5`
**Decider:** `<owner>`, `<date>`

Forced colours replace every fill with the system's, so the layer DR10 draws
disappears and a pointer user sees nothing respond. An outline in the system's
`Highlight` colour stays, and it leaves text and fills to the system (DR11).

Rejected: a `Highlight` fill with `HighlightText` content, because a selected
navigation item already uses that pair, so a hovered surface would look
selected. Rejected: no forced-colours cue, because WCAG does not require one
but a pointer user then has no feedback at all.

## Open questions

None for the bounded pressed-state decision, DEC-2, DEC-4 or DEC-5. Focus beyond
DEC-2, selection treatments outside the selected-segment exception, and adoption
of the pressed matrix by other components remain outside this record's current
claim.

## Content boundary

This file defines the approved cross-component pressed-state intent and its
bounded adoption matrix, a tapped text field's focus timing (DEC-2), and how
hover and press show over every rest paint (DR10, DEC-4) and under forced
colours (DR11, DEC-5).
Component implementations own selectors and event mechanics; architecture
records own interaction modality and token behavior; tests and CI artifacts own
current conformance evidence.
