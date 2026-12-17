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
    component:Button,
    component:TableRow,
    component:TabMenu,
    component:CheckboxListItem,
  ]
families: []
deciding_specs: []
---

# User states design specification

## User intent

A pointer user holding or dragging an enabled control should receive immediate,
consistent feedback on the surface being manipulated, and a pointer user moving
over or pressing any enabled surface that paints hover or a press should see it
change, whatever paint it rests in. The feedback must not imply
that a disabled control responded, and it must not erase a persistent selected
surface.

## Design principles

- **DR1 — Press the manipulated surface.** During pointer hold or drag, each
  enabled surface in the matrix below paints DR10's press layer on the named
  visual part. The layer is transient and clears when the press or drag ends.
  Its timing follows `spec:AST-094` FR11's press profiles under every pointer.
- **DR2 — Disabled means no response.** A disabled control in the matrix MUST
  remain inoperable and MUST NOT gain a pressed visual treatment.
- **DR3 — Persistent selection wins.** A selected SegmentedControl item MUST
  keep its raised selected surface during pointer hold; only an unselected item
  receives the press layer. Under the touch presentation that surface lifts,
  as UISegmentedControl's does (`component:SegmentedControl` FR14); under a fine
  primary pointer it stays unchanged. Its press timing follows `spec:AST-094`
  FR11.
- **DR10 — Hover and press stay visible over every rest paint.** On every Core
  surface that paints hover or a press (`architecture:press-feedback` INV2's
  recipes), the state is a layer drawn over the surface's rest paint: its
  fill, a stripe, a checked or selected fill, or an accent fill. It never
  replaces that paint. The layer takes the rest paint's content colour: the
  accent's content colour, `--color-on-accent`, over an accent fill, and the
  surface's text colour over a surface, not the overlay tokens' own colour. So
  a hover or a press lightens a dark fill and darkens a light one. The layer changes the rest paint at least as
  much as `--color-overlay-hover` and `--color-overlay-pressed` change the
  default surface: about 1.1:1 for hover and 1.2:1 for press, rest against
  state, in Core and the first-party themes. The TabList's menu trigger paints
  the press layer through `architecture:press-feedback` recipe 1, the momentary
  control (DEC-4).

  DR10 gap: on an enabled, editable, checked CheckboxList row, the checked
  fill replaces the hover layer, so hover changes the row by 1.00:1.
  DR10 gap: on a striped Table, a row's hover replaces the stripe. In Core's
  light mode the hover and the stripe are the same colour, so a striped row
  changes by 1.00:1 under the pointer; in Butter's light mode it changes by
  1.03:1.
  DR10 gap: a primary Button's hover and press use the page's overlay colour
  over the accent. Hover changes the button by 1.01:1 in Neutral and in
  Butter's dark mode. A press changes it by about 1.09:1 in Core's light mode
  and 1.17:1 in its dark mode, 1.15:1 in Butter's light mode, and 1.00:1 to
  1.03:1 in Neutral and Butter's dark mode; under Reduce Motion no press scale
  shows it either.
  DR10 gap: a Slider thumb's hover mixes the accent with the page's tint
  colour, and its press uses the page's overlay colour, so in Neutral and
  Butter's dark mode a hovered thumb changes by 1.02:1 to 1.04:1 and a held
  one by 1.02:1 to 1.06:1.
  DR10 gap: on a checked or mixed CheckboxInput or a selected RadioList indicator and on
  an on Switch track, hover mixes the accent with the page's tint colour and a
  press paints the page's overlay colour, not the accent's content colour, so
  on a near-black or near-white accent each state barely changes the fill.
  DR10 gap: Core's default hover and press paint `--color-overlay-hover` and
  `--color-overlay-pressed` in those tokens' own colour, `#053659` on a light
  page and `#FFFFFF` on a dark one, not the surface's text colour (`#0A1317`
  and `#DFE2E5`).
  DR10 gap: the TabList's menu trigger has a hover layer and no press layer,
  so a press shows its hover look.

- **DR11 — Hover and press show under forced colours.** When the system forces
  colours, a surface that paints hover or a press draws a `Highlight` outline
  while the pointer is over it or holds it, so a Windows High Contrast user
  sees which surface responds. The outline differs from the focus ring in its
  width or offset, so pointer and keyboard positions stay apart. A selected
  surface keeps its own forced-colours cue, such as a selected card's ring,
  and the hover outline differs from it in the same way (DEC-5).

  DR11 gap: under forced colours, hover changes no pixel of a row, a tab, the
  TabList's menu trigger, a Slider thumb or a Button, a press changes none of a
  row, a tab, the menu trigger or a thumb, and Switch removes its hover tint
  there. A highlighted Typeahead option already draws a `Highlight` outline,
  and a Link and a breadcrumb item underline on hover.

## Anatomy and hierarchy

| Role                        | Purpose                                  | Required relationship                                                         |
| --------------------------- | ---------------------------------------- | ----------------------------------------------------------------------------- |
| interaction target          | Receives the pointer hold or drag        | Owns or controls the paint surface named in the matrix                        |
| press layer                 | Confirms the active manipulation         | Composes over the existing fill without replacing content or persistent state |
| hover layer                 | Shows what the pointer is over           | Composes over the rest paint in its content colour, never replacing it (DR10) |
| persistent selected surface | Communicates an already-selected segment | Takes no press layer during pointer hold; lifts under the touch presentation  |

## State representation

| Component        | Enabled pointer hold or drag                                                                                               | Disabled pointer hold                                          |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| CheckboxInput    | Indicator paints the press layer, in `--color-on-accent` over a checked or mixed fill                                      | Indicator remains unchanged                                    |
| Collapsible      | Trigger row paints the press layer                                                                                         | Trigger row remains unchanged and does not expand or collapse  |
| Link             | Text surface paints the press layer                                                                                        | Text surface remains unchanged and does not activate           |
| Slider           | Only the dragged thumb paints the press layer, in `--color-on-accent`                                                      | Thumb remains unchanged and the value does not change          |
| Switch           | Track and thumb both paint the press layer; an on track takes `--color-on-accent`                                          | Track and thumb remain unchanged and the value does not change |
| TabList Tab      | Tab surface paints the press layer                                                                                         | Tab surface remains unchanged and selection does not change    |
| RadioList        | Indicator paints the press layer, in `--color-on-accent` over a selected fill                                              | Indicator remains unchanged and selection does not change      |
| SegmentedControl | An unselected item paints the press layer; the selected item keeps its raised surface, lifted under the touch presentation | Item surface remains unchanged and selection does not change   |

This table is the complete current claim for which part of these components
paints a press. DR10 says what that press paints, here and on every other
surface that paints hover or a press.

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

- Holding an enabled CheckboxInput row changes its indicator; releasing outside
  without activation restores the original indicator pixels.
- Dragging a range Slider paints only the thumb currently being moved.
- Holding the selected SegmentedControl item paints no press layer on its
  raised surface, which lifts under the touch presentation; holding an
  unselected item paints the press layer.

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

DR10 verification gap: no committed test runs that check, so a hover or press
that stops showing over a rest paint reaches review unseen.

DR11 evidence: the same surfaces under emulated forced colours in light and
dark mode, counting the pixels that change between rest and hover and between
rest and press. A hover or a press that changes no pixel, or that matches the
focus ring, fails.

## Component contract links

The `components` frontmatter list is the machine-readable adoption matrix for
DR1–DR5, and it also names the components whose hover or press DR10 and DR11
name. Component records do not duplicate this cross-component decision.

## Decision log

### DEC-1 — Use the system pressed overlay on the bounded eight-component matrix

**Reference:** `design:user-states/DEC-1`
**Decider:** `cixzhang`, 2026-09-19

Consistent feedback helps pointer users understand which enabled surface is
actively responding. The decision is intentionally limited to the surfaces in
the matrix, preserves disabled behavior, and keeps an already-selected segment's
raised surface stable.

DEC-4 replaces this decision's paint with DR10's press layer and keeps its matrix.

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
at least as visible as on the default surface (DR10). Over a surface the
layer takes the text colour, so the overlay tokens set its strength and no
longer its hue. This replaces DEC-1's paint, the system pressed overlay, and
keeps DEC-1's matrix of where each of the eight components paints a press. The
TabList's menu trigger paints the press layer through press-feedback's
momentary-control recipe (`component:TabMenu` FR8), with no public API change. A label on a fill loses contrast in step
with the fill under the layer; its floor stays its own component's.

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
