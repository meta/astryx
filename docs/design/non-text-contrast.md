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

# Visible control and state cues design specification

## User intent

People find each control and see which state it is in from something they can
see. A treatment that only decorates, or that repeats what another visible cue
already shows, is not needed for that.

## Design principles

- **DR1 — A visible cue identifies each control and each state.** Each
  control, and each state a person needs to tell apart (selected, checked, on,
  expanded, invalid), has at least one visible cue that identifies it. Astryx
  sets no contrast threshold for that cue (DEC-1).
- **DR2 — Retired** (DEC-1).
- **DR3 — Retired** (DEC-1).
- **DR4 — Retired** (DEC-1).
- **DR5 — Retired** (DEC-1).
- **DR6 — Resting controls are reviewed in their complete context.** Visible
  labels, placeholder or entered text, icons, placement, and surrounding
  context can identify a control without a boundary. A field is reviewed by the
  same rule as a borderless button. A label's presence alone is not an
  exemption: the review confirms that it identifies the control, not merely
  describes the surrounding content. A hidden accessible name supplies no
  visible cue. Focus, selection, and checked state are reviewed separately;
  text that names a control does not necessarily identify its state.
- **DR7 — The chosen visible cue can carry selection.** Selection may be
  conveyed by a checkmark, radio dot, changed state icon, font-weight change,
  explicit state text, or another clear visual cue. A font-weight change
  qualifies only when it visibly distinguishes selected from unselected items;
  heavier text that is unchanged across states does not. An unchanged
  decorative icon, unchanged item label, or ARIA attribute alone is not such a
  cue. A cue on one component does not exempt another component that has none.
- **DR8 — Cue choice belongs to the interface author.** Within the component's
  contract, the person building the interface chooses how it conveys a control
  or state. Review MUST assess the chosen complete presentation; it MUST NOT
  prescribe a stronger fill, text weight, or a particular marker solely because
  another treatment is subtle. If the presentation has no visible cue for a
  control or state, review reports that for the author to resolve.

## Anatomy and hierarchy

| Role            | Purpose                                                 |
| --------------- | ------------------------------------------------------- |
| Treatment       | The boundary, fill, indicator, or graphic part reviewed |
| Independent cue | A different visible cue that carries the same meaning   |

## State representation

| State            | Required representation                     | Allowed variation                |
| ---------------- | ------------------------------------------- | -------------------------------- |
| resting boundary | Identifiable from at least one visible cue  | Any cue the author chooses (DR8) |
| selected or on   | Identifiable from at least one visible cue  | Any cue the author chooses (DR8) |
| graphic part     | Identifiable from at least one visible cue  | Any cue the author chooses (DR8) |
| inactive control | WCAG's inactive-component exception applies | Any contrast                     |

## Responsive and input behavior

None.

## Accessibility intent

This record decides what makes a control and its state identifiable. The WCAG
2.2 completeness review in `spec:AST-020` applies it. Contrast thresholds are
not an Astryx requirement (DEC-1).

## Representative examples

| Presentation                                                                                                                         | Assessment                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| A borderless button whose visible action text and placement identify it                                                              | No additional border or background is required.                                                                                                   |
| A labeled field with a subtle border, whose label and layout still identify the field with the border suppressed                     | The label and layout identify the field; the resting border can stay subtle.                                                                      |
| A field whose placeholder or entered text identifies the editable control without its boundary                                       | The empty state is checked separately when that text is absent.                                                                                   |
| An empty field with no visible label, text, icon, or other identifying cue                                                           | It needs a visible identifying cue (a label, placeholder, or a boundary); an accessible name alone does not identify it.                          |
| A selected row with a qualifying visible checkmark, filled radio dot, changed state icon, font-weight change, or explicit state text | The selection fill may be subtle. The author chooses the cue; no text-weight change is required merely because the fill is subtle.                |
| A row whose chosen font-weight change visibly identifies selection with its background suppressed                                    | The background can stay subtle. The weight change is assessed against the unselected presentation; unchanged heavier text is not a selection cue. |
| A checked task row whose checkmark remains visible with its row background suppressed                                                | The checkmark conveys checked state. Review the mark and its adjacent colors, not an unchanged row label or decorative fill.                      |
| A selected row with an icon that is identical in selected and unselected states                                                      | The unchanged icon does not convey selection. Another visible state cue must qualify.                                                             |
| A row whose unchanged label names the item but whose fill is the only visible indication of selection                                | The label does not exempt the selection indicator. Selection is assessed separately from the row's resting identification.                        |

## Visual references

[WCAG 2.2, Understanding SC 1.4.11: Boundaries](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html#boundaries)
explains that a control's visible content and context can identify it without
an outline of its hit area. Its text-input failure example has no label or
other indication; its border is therefore required to identify the input.

## Component contract links

None.

## Decision log

### DEC-1 — Astryx sets no contrast threshold

**Reference:** `design:non-text-contrast/DEC-1`
**Decider:** `cixzhang`, `2026-12-21`

> "I think we should focus on functional accessibility and leave contrast
> along from now on." — Owner direction, 2026-12-21 09:48 PT (Cindy)

> "I think we should eliminate this requirement." — Owner decision,
> 2026-12-21 09:51 PT (Cindy), on the rule that every control needs a 3:1 cue

> "The comtrast reduction is intentional." — Owner decision, 2026-12-21
> 09:47 PT (Cindy), on Neutral's unchecked checkbox and radio edge

Astryx records require a visible cue for each control and state, and set no
contrast threshold for it or for text. Review and gap intake do not block,
request changes, or file a defect on contrast. Functional accessibility still
gates them.

Rejected: keeping the 3:1 and 4.5:1 thresholds as requirements.

## Open questions

None.

## Content boundary

This file decides what makes a control and its state identifiable. It does
not define token values, theme pairings, component props, audit scores, or the
checklist runner.
