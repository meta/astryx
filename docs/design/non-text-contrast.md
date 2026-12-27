---
schema_version: 1
template_version: 2
kind: design
id: design:non-text-contrast
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-11-21
owners: [rubyycheung, cixzhang]
review_triggers: [visual, theming, accessibility]
verified_by: [scripts/check-knowledge.mjs]
architecture: [architecture:theme-authoring-contract, architecture:theme-tokens]
components: []
families: []
deciding_specs: []
---

# Non-text contrast design specification

## User intent

People with low vision find each control, see which state it is in, and read
the parts of a graphic that carry its meaning. A treatment that only decorates,
or that repeats information another visible cue already carries, does not
block that, so it does not have to reach the non-text threshold itself.

## Design principles

- **DR1 — Contrast follows the necessary visual information.** For WCAG 2.2
  1.4.11, the 3:1 threshold applies to the visual information a person needs to
  identify a component or a state, and to the parts of a graphic a person needs
  to understand its content. Measure the necessary cue against its adjacent
  colors in the rendered state. WCAG 2.2 1.4.11 does not require 3:1 between
  separate renderings of the same control in different states, such as
  selected and unselected.
- **DR2 — Suppression decides what is necessary.** A review MUST suppress the
  treatment under review, or inspect an equivalent rendering without it. The
  treatment carries necessary information only when the remaining presentation
  does not identify the component or state, or does not convey the graphic's
  necessary meaning. Making a control easier to notice or outlining its hit
  area does not, by itself, make that treatment necessary.
- **DR3 — An independent cue can carry the information.** A treatment need not
  itself meet 3:1 only when, with that treatment suppressed, another
  independent cue carries the same necessary information and meets its own
  threshold: 3:1 for a user-interface or graphic cue, or WCAG 2.2 1.4.3 for
  text.
- **DR4 — One qualifying cue is always present.** At least one cue that
  identifies each component or state MUST meet its applicable threshold.
  Several cues below their thresholds MUST NOT exempt one another.
- **DR6 — Resting controls are reviewed in their complete context.** Visible
  labels, placeholder or entered text, icons, placement, and surrounding
  context can identify a control without a contrasting boundary. A field is
  reviewed by the same rule as a borderless button. A boundary or background
  need not meet 3:1 when the remaining presentation identifies the control
  and DR3's qualifying cue meets its own threshold. A low-contrast fill alone
  does not establish that a border is necessary. A label's presence alone is
  not an exemption: the review confirms that it identifies the control, not
  merely describes the surrounding content. A hidden accessible name supplies
  no visible cue. Check the outline actually displayed in the current state,
  including default, error, warning, and success. A status border can identify
  a field without a second outline. Review focus, status, selection, and
  checked state separately: a cue that identifies a control does not
  necessarily identify its state.
- **DR7 — The chosen visible cue can carry selection.** Selection may be
  conveyed by a checkmark, radio dot, changed state icon, font-weight change,
  explicit state text, or another clear visual cue. A font-weight change
  qualifies only when it visibly distinguishes selected from unselected items
  and communicates selection; heavier text that is unchanged across states
  does not. The text still meets WCAG 2.2 1.4.3.

  The selected-row background need not meet 3:1 when, with that background
  suppressed, another chosen visible cue independently identifies selection
  and meets DR3's applicable threshold. Review MUST inspect the complete
  presentation and existing cues, not the background alone. This exempts the
  background, not the requirement to convey selection. An unchanged decorative
  icon, unchanged item label, or ARIA attribute alone is not such a cue. A cue
  on one component does not exempt another component that has no qualifying
  cue. Cue choice remains with the interface author under DR8.

- **DR8 — Cue choice belongs to the interface author.** Within the component's
  contract, the person building the interface chooses how it conveys a control
  or state. This record sets the outcome and evidence requirements, not a
  default treatment. Review MUST assess the chosen complete presentation and
  existing cues; it MUST NOT prescribe a stronger fill, text weight, or a
  particular marker solely because another treatment is subtle. If the chosen
  presentation lacks a qualifying cue, review reports the specific unmet
  requirement for the author to resolve. Author choice does not waive DR3,
  DR4, or the applicable contrast thresholds.

## Anatomy and hierarchy

| Role            | Purpose                                                                                                                                                                                                                                                                       | Required relationship                                               |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Treatment       | The boundary, fill, indicator, or graphic part reviewed                                                                                                                                                                                                                       | Meets 3:1 against adjacent colors, or DR3 names its independent cue |
| Independent cue | A different visible cue that carries the same meaning                                                                                                                                                                                                                         | Meets its own applicable threshold against its adjacent colors      |
| Adjacent colors | The colors the treatment or cue touches. A boundary is measured against the surface outside the component; its own fill counts as adjacent only when that fill is the interactive area or the cue that identifies the component, and an adornment's decorative fill does not. | Named in the evidence, per mode and state                           |

## State representation

| State            | Required representation                                              | Allowed variation                                            |
| ---------------- | -------------------------------------------------------------------- | ------------------------------------------------------------ |
| resting boundary | The control is findable from at least one cue at its threshold       | A sub-threshold boundary when DR3 names the qualifying cue   |
| selected or on   | The state is identifiable from at least one cue at its threshold     | A sub-threshold fill when an indicator or text carries state |
| graphic part     | Each part needed to understand the graphic meets 3:1, or DR3 applies | Decorative parts have no threshold                           |
| inactive control | WCAG's inactive-component exception applies                          | Any contrast                                                 |

## Responsive and input behavior

- **DR5 — Evidence names what it measured.** Non-text contrast evidence MUST
  name the exact component, state, or graphic part; its adjacent colors; the
  treatment under review; the independent cue and its measured contrast, when
  DR3 is used; and the visual or manual evidence layer. An exception covers
  only the control, state, mode, and surface named in that evidence. Where
  the treatment and its adjacent colors are theme tokens, the evidence MUST
  include a scripted test that computes their contrast in each mode and state
  it names. For a treatment exempted under DR3, the scripted check verifies the
  independent cue's applicable threshold; it does not impose 3:1 on the
  exempted treatment. Visual or manual review covers what the test cannot
  compute, such as the DR2 suppression judgment.

## Accessibility intent

This record decides when a treatment carries necessary information. The
WCAG 2.2 completeness review in `spec:AST-020` and the theme evidence in
`spec:AST-008` FR12 apply it; neither restates it.

## Representative examples

| Presentation                                                                                                                         | Assessment                                                                                                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A borderless button whose visible action text and placement identify it                                                              | The text meets WCAG 1.4.3; no additional 3:1 border or background is required.                                                                                                        |
| A labeled field with a subtle border, whose label and layout still identify the field with the border suppressed                     | The identifying text meets WCAG 1.4.3; the resting border need not meet 3:1.                                                                                                          |
| A field whose placeholder or entered text identifies the editable control without its boundary                                       | The text meets WCAG 1.4.3. The empty state is checked separately when that text is absent.                                                                                            |
| An empty field with no visible label, text, icon, or other identifying cue                                                           | Its identifying boundary or background meets 3:1 against adjacent colors. An accessible name alone does not exempt it.                                                                |
| A selected row with a qualifying visible checkmark, filled radio dot, changed state icon, font-weight change, or explicit state text | The selection fill may be subtle; the independent state cue meets its own threshold. The author chooses the cue; no text-weight change is required merely because the fill is subtle. |
| A row whose chosen font-weight change visibly identifies selection with its background suppressed                                    | The background need not meet 3:1. The text meets WCAG 1.4.3, and the weight change is assessed against the unselected presentation; unchanged heavier text is not a selection cue.    |
| A checked task row whose checkmark remains visible with its row background suppressed                                                | The checkmark conveys checked state. Review the mark and its adjacent colors, not an unchanged row label or decorative fill.                                                          |
| A selected row with an icon that is identical in selected and unselected states                                                      | The unchanged icon does not convey selection. Another visible state cue must qualify.                                                                                                 |
| A row whose unchanged label names the item but whose fill is the only visible indication of selection                                | The label does not exempt the selection indicator. Selection is assessed separately from the row's resting identification.                                                            |

## Visual references

[WCAG 2.2, Understanding SC 1.4.11: Boundaries](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html#boundaries)
explains that a control's visible content and context can identify it without
an outline of its hit area. Its text-input failure example has no label or
other indication; its border is therefore required to identify the input.

## Component contract links

None.

## Decision log

None.

## Open questions

None.

## Content boundary

This file decides which visual information carries the non-text contrast
threshold. It does not define token values, theme pairings, component props,
audit scores, or the checklist runner.
