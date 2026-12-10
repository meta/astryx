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
  to understand its content. DR9 names the one treatment exempt from that
  threshold.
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
  Several cues below their thresholds MUST NOT exempt one another. The
  selected state of a row that DR9 covers is the one exception.
- **DR6 — Resting controls are reviewed in their complete context.** Visible
  labels, placeholder or entered text, icons, placement, and surrounding
  context can identify a control without a contrasting boundary. A field is
  reviewed by the same rule as a borderless button. A boundary or background
  need not meet 3:1 when the remaining presentation identifies the control
  and DR3's qualifying cue meets its own threshold. A low-contrast fill alone
  does not establish that a border is necessary. A label's presence alone is
  not an exemption: the review confirms that it identifies the control, not
  merely describes the surrounding content. A hidden accessible name supplies
  no visible cue. Focus, selection, and checked state are reviewed separately;
  text that names a control does not necessarily identify its state.
- **DR7 — State cues are not limited to text.** A visible checkmark, filled
  radio dot, changed icon, indicator shape, or explicit state text can convey
  checked or selected state. A review MUST inspect the complete component and
  its associated visible markers before requiring a stronger background or
  changing text weight. With the background suppressed, the marker MUST still
  identify the state and meet DR3's applicable threshold. An icon that does not
  change with the state, an unchanged item label, or an ARIA attribute alone is
  not an independent visible state cue. A marker on one component does not
  exempt another component that has no such marker.
- **DR8 — Cue choice belongs to the interface author.** Within the component's
  contract, the person building the interface chooses how it conveys a control
  or state. This record sets the outcome and evidence requirements, not a
  default treatment. Review MUST assess the chosen complete presentation and
  existing cues; it MUST NOT prescribe a stronger fill, text weight, or a
  particular marker solely because another treatment is subtle. If the chosen
  presentation lacks a qualifying cue, review reports the specific unmet
  requirement for the author to resolve. Author choice does not waive DR3,
  DR4, or the applicable contrast thresholds.
- **DR9 — Exception: the selected-row highlight.** The selected-row highlight
  (List, TreeList, CommandPalette and similar) is exempt from the 3:1 non-text
  contrast bar, by the owner's decision (DEC-1); a selected row must still be
  identifiable. The exception covers the selection highlight only. It does not
  cover a field edge, labeled or not, a checkbox or radio box, a focus
  indicator, or any other treatment; DR1 to DR8 apply to them unchanged. The
  exception lasts until a follow-up record states what marks a selected row.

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
| selected row     | The selected row is identifiable (DR9)                               | A selected-row highlight below 3:1                           |
| graphic part     | Each part needed to understand the graphic meets 3:1, or DR3 applies | Decorative parts have no threshold                           |
| inactive control | WCAG's inactive-component exception applies                          | Any contrast                                                 |

## Responsive and input behavior

- **DR5 — Evidence names what it measured.** Non-text contrast evidence MUST
  name the exact component, state, or graphic part; its adjacent colors; the
  treatment under review; the independent cue and its measured contrast, when
  DR3 is used; and the visual or manual evidence layer. Where the treatment
  and its adjacent colors are theme tokens, the evidence MUST include a scripted
  test that computes their contrast in each mode and state it names. For a
  treatment exempted under DR3, the scripted check verifies the independent
  cue's applicable threshold; it does not impose 3:1 on the exempted treatment.
  A scripted check does not impose 3:1 on a selected-row highlight under DR9,
  and it cites DR9 where it skips that highlight. The skip covers that
  highlight only; a field edge keeps its check.
  A visual or manual review covers only what such a test cannot compute,
  such as the DR2 suppression judgment.

## Accessibility intent

This record decides when a treatment carries necessary information. The
WCAG 2.2 completeness review in `spec:AST-020` and the theme evidence in
`spec:AST-008` FR12 apply it; neither restates it.

## Representative examples

| Presentation                                                                                                     | Assessment                                                                                                                                                                 |
| ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A borderless button whose visible action text and placement identify it                                          | The text meets WCAG 1.4.3; no additional 3:1 border or background is required.                                                                                             |
| A labeled field with a subtle border, whose label and layout still identify the field with the border suppressed | The identifying text meets WCAG 1.4.3; the resting border need not meet 3:1.                                                                                               |
| A field whose placeholder or entered text identifies the editable control without its boundary                   | The text meets WCAG 1.4.3. The empty state is checked separately when that text is absent.                                                                                 |
| An empty field with no visible label, text, icon, or other identifying cue                                       | Its identifying boundary or background meets 3:1 against adjacent colors. An accessible name alone does not exempt it.                                                     |
| A selected row with a qualifying visible checkmark, filled radio dot, changed state icon, or explicit state text | The selection fill may be subtle; the independent state cue meets its own threshold. No text-weight change is required merely because the fill is subtle.                  |
| A checked task row whose checkmark remains visible with its row background suppressed                            | The checkmark conveys checked state. Review the mark and its adjacent colors, not an unchanged row label or decorative fill.                                               |
| A selected row with an icon that is identical in selected and unselected states                                  | The unchanged icon does not convey selection. Another visible state cue must qualify, except for a selected-row highlight under DR9.                                       |
| A row whose unchanged label names the item but whose fill is the only visible indication of selection            | The label does not exempt the selection indicator. Selection is assessed separately from the row's resting identification. A selected-row highlight is assessed under DR9. |
| A selected List, TreeList, or CommandPalette row whose highlight is below 3:1 against the surface                | DR9 exempts the highlight from 3:1. The selected row must still be identifiable.                                                                                           |
| A labeled field whose edge is below 3:1 against the surface                                                      | DR9 does not apply. DR6 decides whether the edge is necessary.                                                                                                             |

## Visual references

[WCAG 2.2, Understanding SC 1.4.11: Boundaries](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html#boundaries)
explains that a control's visible content and context can identify it without
an outline of its hit area. Its text-input failure example has no label or
other indication; its border is therefore required to identify the input.

## Component contract links

None.

## Decision log

### DEC-1 — The selected-row highlight is exempt from the 3:1 bar

**Reference:** `design:non-text-contrast/DEC-1`
**Decider:** `cixzhang`, 2026-12-09

> "Yeah let's mark an exception for the accessibility contrast" … "for the
> selection highlight" — Owner decision, 2026-12-09 (Cindy)

The owner's intent: "mark an exception for it so it can go through and not get
munged". A subtle selected-row highlight stays as designed; review and checks
do not darken it to reach 3:1. DR9 states the exception, its scope (the
selection highlight only, not field edges), and its end: a follow-up record
that states what marks a selected row.

## Open questions

None.

## Content boundary

This file decides which visual information carries the non-text contrast
threshold. It does not define token values, theme pairings, component props,
audit scores, or the checklist runner.
