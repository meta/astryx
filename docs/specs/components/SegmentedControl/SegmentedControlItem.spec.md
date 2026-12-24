---
schema_version: 3
template_version: 7
kind: component
id: component:SegmentedControlItem
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-10-28
owners: [cixzhang]
review_triggers:
  [
    public-api,
    behavior,
    layout,
    interaction,
    motion,
    theming,
    styling,
    accessibility,
    visual,
    react-runtime,
    compatibility,
  ]
verified_by:
  [
    packages/core/src/SegmentedControl/SegmentedControl.test.tsx,
    packages/core/src/SegmentedControl/__tests__/SegmentedControl.interaction.browser.spec.ts,
    packages/core/src/SegmentedControl/__tests__/SegmentedControlTextSize.interaction.browser.spec.ts,
    packages/core/src/RadioList/__tests__/RadioGroup.a11y.test.tsx,
    packages/core/src/RadioList/__tests__/RadioGroup.a11y.chromium.spec.ts,
    packages/core/src/RadioList/__tests__/RadioGroup.inventory.a11y.chromium.spec.ts,
    packages/core/src/__tests__/PressedState.a11y.chromium.spec.ts,
    apps/storybook/rtl-audit/targets.json,
  ]
modules: []
families: []
design_specs: [design:user-states]
architecture:
  [
    architecture:component-theming-surface,
    architecture:interaction-modality,
    architecture:public-component-api,
  ]
contributing: []
system_specs: [spec:AST-020, spec:AST-085, spec:AST-102, spec:AST-085/FR2]
---

# SegmentedControlItem component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                   |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Public contract         | None changes. SegmentedControlItem takes `value`, `label`, `isLabelHidden`, `icon`, `isDisabled`, and base props, and must sit inside a SegmentedControl.                                                                                                                                                                                  |
| Behavior                | One segment: a `<button role="radio">` with `aria-checked`. A click, or Space or Enter on the focused segment, selects it unless it is selected, disabled, or the caller's `onClick` prevents default; in a control with `isClearable`, a click or Space on the selected segment clears it, and Enter or a drag that lifts on it does not. |
| End-user impact         | People see the selected segment raised and bold, and pick another with one click. Icon-only segments are still named. A disabled selected segment keeps the Tab stop.                                                                                                                                                                      |
| Builder impact          | None.                                                                                                                                                                                                                                                                                                                                      |
| Compatibility/readiness | Records shipped behavior except FR2's clear under SegmentedControl's `isClearable` (`spec:AST-144`); no API, default, or DOM change. A truncated `sm` segment can be under 24 px wide; this is listed under Current-state impact.                                                                                                          |
| Review checks           | Reject a segment without a name, a click that selects a disabled segment, press paint on the selected or a disabled segment, or a lost forced-colors selected state.                                                                                                                                                                       |
| Governing rules         | `component:SegmentedControl`; `spec:AST-144` FR1, FR2; WAI-ARIA radio pattern; `spec:AST-020` FR9, FR15, DEC-5; `spec:AST-085` FR1, FR2; `spec:AST-102` FR4; `design:user-states` DR1–DR3 (pressed overlay, disabled non-response, and selected-segment exception); `architecture:public-component-api` INV5, INV6; WCAG 1.4.11.           |

This table is a review projection; the body below is authoritative.

## Intent

SegmentedControlItem is one choice in a SegmentedControl. It owns the
segment's radio semantics, click selection, naming, label and icon rendering,
item disabled state, and the segment's paint. Consumer usage lives in
`SegmentedControlItem.doc.mjs`.

## Compatibility and migration

- Released default preserved: `yes`; label visible, enabled
- Compatibility class: records shipped behavior except FR2's clear under
  SegmentedControl's `isClearable` (`spec:AST-144`); no public prop, default,
  export, or DOM change
- Controlled/uncontrolled behavior: controlled by the parent's `value`
- Migration decision: none

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The segment button, its radio role, checked and disabled state, and name.
- Click selection and `onClick` composition.
- Label and icon rendering, truncation, and segment paint per size and state.

**Does not own / non-goals**

- Tab stop, arrow navigation, selection-follows-focus, group disabled state,
  and the theming anatomy map — owned by `component:SegmentedControl`. The
  `segmented-control-item` target is declared in SegmentedControl's consumer
  docs and mapped in its record.
- Icon artwork — owned by the caller.
- Use outside SegmentedControl — not supported.

## Public concepts

| Concept  | Closed values or states   | Meaning                                            | Availability by variant/orientation/state | Default  | Owner                            | Stability | Invalid-value behavior              |
| -------- | ------------------------- | -------------------------------------------------- | ----------------------------------------- | -------- | -------------------------------- | --------- | ----------------------------------- |
| Value    | string                    | The value this segment selects.                    | Always.                                   | required | `component:SegmentedControlItem` | Stable    | TypeScript rejects a missing value. |
| Label    | string; visible or hidden | Visible text, or the name of an icon-only segment. | Always.                                   | visible  | `component:SegmentedControlItem` | Stable    | TypeScript rejects a missing label. |
| Disabled | off, item, group          | Blocks selection.                                  | Always.                                   | off      | `component:SegmentedControlItem` | Stable    | Not applicable.                     |

### Contract block

This record's contract, in the vocabulary of `architecture:component-contracts`. `pnpm check:contracts` validates it.

```astryx
component: SegmentedControlItem
cites: [FR1, FR3, FR4, AR1, AV1, FR7, PR1]
outcome:
  role: radio
  name: visible-label
  reachable: when-enabled
  sequential: confirm
  states: [disabled]
parts:
  root:
    reflects:
      checked: {set: prop.is_selected}
  icon: {filled_by: icon}
  label text:
    filled_by: label
    marks: [labels]
props:
  value: {type: string, required: true, doc: This segment's value.}
  label:
    type: text
    required: true
    doc: Names the segment; visible unless hidden.
  isLabelHidden:
    type: boolean
    default: false
    doc: 'Icon only: the label only names (FR3).'
  icon: {type: icon, doc: An icon before the label.}
  isDisabled:
    type: boolean
    default: false
    doc: Focusable, exposed disabled, inert, dimmed.
reads:
  choice:
    selected: is_selected
    tabStop: is_tab_stop
    focused: is_focused
    index: index
    select: on_select
    size: size
offers:
  activation: [direct-press, focus-activate, spoken-name]
  press-feedback:
    - hover-overlay+press-overlay
    - press-overlay
    - press-invert
    - activate-flash
    - earcon
  focus-indication: [focus-ring-on-keys, focus-invert, no-focus-indication]
axes:
  - label: activation
    role: activation
    allow:
      confirmation: [no-confirm]
      select-on: [follows-focus, on-activate]
  - {label: press feedback, role: press-feedback}
  - {label: focus, role: focus-indication}
```

## Behavioral and layout contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Basis                                                                        |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| FR1 | Each segment renders one `<button type="button" role="radio">` with `aria-checked` true when its `value` equals the group value, `data-value`, and the `segmented-control-item` target reflecting `data-size`, `data-selected`, and `data-disabled`. A forwarded prop cannot override the role.                                                                                                                                                                                                                                                                                                                                                                                                               | WAI-ARIA radio pattern; current source and tests                             |
| FR2 | A click, including one from Space or Enter on the focused segment (native button activation; `spec:AST-020` FR15), runs the caller `onClick` first; unless it prevents default, an enabled, unselected segment passes its value to the group's `onChange`. Clicking the selected segment does nothing, except in a control with `isClearable`: there a click from a pointer or from Space on the selected segment clears it through the group, and Enter on it, or a drag that lifts on it (`component:SegmentedControl` FR13), does nothing (`component:SegmentedControl` FR15, `spec:AST-144` FR1, FR2). The caller's `preventDefault()` MUST veto every press.                                             | `spec:AST-020` FR15; current tests                                           |
| FR3 | The segment renders its icon (sized to the segment size) followed by its label. With `isLabelHidden`, the label is not rendered and becomes `aria-label`, and the segment does not shrink. A visible label truncates with an ellipsis when the segment is narrower than it.                                                                                                                                                                                                                                                                                                                                                                                                                                   | Current tests                                                                |
| FR4 | A segment disabled by its own `isDisabled` or by the group sets `aria-disabled`, refuses selection, shows disabled text color, and shows no hover or press paint. A disabled selected segment MUST keep the Tab stop (`spec:AST-085` FR1); for a value that matches no segment, `component:SegmentedControl` FR2 places the stop. A disabled segment runs no caller handler other than `onFocus` and `onBlur` (`spec:AST-085` FR2).                                                                                                                                                                                                                                                                           | `spec:AST-085` FR1, FR2; current tests                                       |
| FR5 | The selected segment paints a raised surface with a low shadow and semibold primary text; under forced colors it paints `Highlight` with `HighlightText`. Unselected enabled segments paint the shared hover tint and, under `design:user-states` DR1 and DR2, the pressed overlay; the selected segment keeps its raised surface during a press and takes no pressed overlay (DR3); under the touch presentation that surface lifts (`component:SegmentedControl` FR14).                                                                                                                                                                                                                                     | WCAG 1.4.11; `design:user-states` DR1–DR3; current tests                     |
| FR6 | Segment height is the element height for the size minus 4 CSS px (24, 28, or 32) as a minimum that grows with a set text size under `spec:AST-102` FR4, with corners concentric with the control; `sm` uses supporting text and tighter padding. Keyboard focus paints the shared focus outline.                                                                                                                                                                                                                                                                                                                                                                                                              | `architecture:interaction-modality` INV1; current source; `spec:AST-102` FR4 |
| FR7 | The segment owns `role`, `aria-checked`, `aria-disabled`, `aria-label` (set from the label when hidden), `tabIndex`, `type`, `data-value`, and `data-size`, and writes `data-selected`, `data-disabled`, and the press marker `data-astryx-pressable` in their own states; a caller value for an owned attribute is replaced, while a caller `data-selected`, `data-disabled`, or `data-astryx-pressable` passes through on segments outside that state. `ref`, other `data-*`, `style`, other ARIA such as `aria-describedby`, and other base props reach the button; `xstyle` composes last. Caller `className` MUST compose with the component's classes (`architecture:public-component-api` INV5, INV6). | `architecture:public-component-api` INV5, INV6; current tests                |

### Allowed variation

- **AV1 — Content.** Label text and icon vary within their types.

### Representative states

| State      | Required invariant                                                  | Allowed variation |
| ---------- | ------------------------------------------------------------------- | ----------------- |
| Unselected | `aria-checked="false"`; hover and press overlay.                    | Icon.             |
| Selected   | `aria-checked="true"`; raised; bold; Highlight under forced colors. | —                 |
| Icon-only  | Named by `aria-label`; does not shrink.                             | —                 |
| Disabled   | `aria-disabled`; no paint feedback; no selection.                   | Item or group.    |

### Transformation and precedence order

- **ORD1 — Click.** Caller `onClick`, then selection unless prevented,
  disabled, or already selected.

### Performance and resources

- **PR1 — Bounded resources.** No state, effect, or listener of its own; press
  feedback shares the press controller's window and document listeners.

## Accessibility contract

- **AR1 — Radio semantics.** Each segment exposes the radio role, checked
  state, disabled state, and a name (FR1, FR3).
- **AR2 — Target size.** The smallest segment is 24 CSS px tall. A labelled
  `sm` segment that truncates under `component:SegmentedControl` FR5 can shrink
  below 24 CSS px wide, short of WCAG 2.5.8 (implementation gap).
- **AR3 — Non-color state.** FR5.

## Design relationships

| Anatomy or state | Design requirement                                | Representation authority | Hierarchy role | Component contract |
| ---------------- | ------------------------------------------------- | ------------------------ | -------------- | ------------------ |
| Segment          | Transparent button; raised surface when selected. | Current source           | Prominent      | FR1, FR5, FR6      |
| Label            | Regular text; semibold when selected; truncates.  | Current source           | Prominent      | FR3, FR5           |
| Icon             | Caller artwork sized to the segment.              | Current source           | Supporting     | FR3                |

The target mapping for these parts lives in `component:SegmentedControl`'s
theming anatomy.

## Family and system relationships

- `component:SegmentedControl` supplies the value, size, layout, and group
  disabled state, and owns keyboard navigation.
- `spec:AST-085` owns disabled focusability; FR4 records the gap.
- `design:user-states` owns the pressed treatment.

## Verification map

| Contract     | Verification                                                                                                                                                                                                                                                                                                                  | Representative states                                                                                                                                       | Mutation or failure expectation                                                                                                                                                                                                                                                                       | Audit section                              |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| FR1          | `SegmentedControl.test.tsx` aria-checked and data-testid cases; `RadioGroup.a11y.test.tsx` and `RadioGroup.a11y.chromium.spec.ts` (in `RadioList/__tests__`) `segmented-option-*` states                                                                                                                                      | Selection change; data-testid                                                                                                                               | Stale `aria-checked` fails. Evidence gap: no test passes `role` to a segment; the role-override case covers the radiogroup.                                                                                                                                                                           | `audit:SegmentedControlItem/accessibility` |
| FR2          | `SegmentedControl.test.tsx` click and onClick-composition cases; `SegmentedControl.interaction.browser.spec.ts` click-commit and veto cases for a tap and a drag                                                                                                                                                              | Click; selected click; prevented click; with `isClearable`, a selected click, Space, Enter, and a mouse or pen drag that lifts back on the selected segment | A selected or prevented click that selects fails. With `isClearable`, a selected click or Space that does not clear, or an Enter or a drag that lifts on the selected segment that clears, fails. A press with focus already in the group that selects past a veto fails.                             | `audit:SegmentedControlItem/behavior`      |
| FR3          | `SegmentedControl.test.tsx` icon, icon-only, and truncation cases                                                                                                                                                                                                                                                             | Icon and label; icon-only; long label                                                                                                                       | A missing name, or an icon that truncates, fails.                                                                                                                                                                                                                                                     | `audit:SegmentedControlItem/anatomy`       |
| FR4          | `SegmentedControl.test.tsx` disabled cases, including caller handlers on a segment of a disabled control; `RadioGroup.a11y.test.tsx` and `RadioGroup.a11y.chromium.spec.ts` (in `RadioList/__tests__`) `segmented-option-disabled` and `segmented-option-group-disabled*` states                                              | Item and group disabled                                                                                                                                     | A disabled segment that selects, or that runs a caller handler other than `onFocus` and `onBlur`, fails. Evidence gap: no test asserts the disabled text color or absent hover paint. The `segmented-option-group-disabled` state declares a checked, group-disabled segment that keeps the Tab stop. | `audit:SegmentedControlItem/accessibility` |
| FR5          | `SegmentedControl.test.tsx` forced-colors and pressed-state cases; `PressedState.a11y.chromium.spec.ts` segmented-control cases                                                                                                                                                                                               | Selected under forced colors; press; disabled                                                                                                               | Lost forced-colors state, or press paint on a disabled segment, fails. Evidence gap: no test asserts the raised selected surface or the hover tint.                                                                                                                                                   | `audit:SegmentedControlItem/visual`        |
| FR6, FR7     | `SegmentedControlTextSize.interaction.browser.spec.ts` (each size keeps its height at the default text size on a desktop page; a label larger than the segment grows it); `SegmentedControl.test.tsx` caller `className`, `style`, and `xstyle` order cases. Evidence gaps: focus outline, `ref`, and the hit-area band order | Default and enlarged text sizes                                                                                                                             | A segment shorter than its label's line fails.                                                                                                                                                                                                                                                        | `audit:SegmentedControlItem/layout`        |
| RTL relation | RTL audit curated D2 target (`apps/storybook/rtl-audit/targets.json`) on `SegmentedControl / With icons`                                                                                                                                                                                                                      | Segment icon and label; LTR and RTL                                                                                                                         | An icon that is not at the inline start of its label fails D2.                                                                                                                                                                                                                                        | `audit:SegmentedControlItem/i18n-rtl`      |

## Current-state impact

- **Narrow target (AR2).** A labelled `sm` segment that truncates can shrink
  below 24 CSS px wide, short of WCAG 2.5.8.

## Decision log

No component-local decision.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables/examples, current audit
results, implementation steps, or family/system rules. It links to their owners.
