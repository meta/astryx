---
schema_version: 3
template_version: 7
kind: component
id: component:SelectorOption
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-11-01
owners: [cixzhang]
review_triggers: [public-api, layout, theming]
verified_by:
  [
    packages/core/src/Selector/Selector.test.tsx,
    packages/core/src/Selector/SelectorOption.test.tsx,
    packages/core/src/Selector/SelectorStaticLabelRow.test.tsx,
    packages/core/src/Selector/__tests__/SelectorOptionParity.a11y.chromium.spec.ts,
    apps/storybook/rtl-audit/targets.json,
  ]
modules: []
families: []
design_specs: []
architecture:
  [architecture:component-theming-surface, architecture:public-component-api]
contributing: []
system_specs: []
---

# SelectorOption component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `SelectorOption` is exported beside Selector and takes `label` (required), `icon`, `description`, `layout` (`stacked` by default, or `inline`), `endContent`, `xstyle`, `className`, and `style`.       |
| Behavior                | Renders one Item row of an optional icon, the label, an optional description, and optional end content, with the row's own padding and corner radius removed so its host row lays it out.               |
| End-user impact         | People see custom Selector options and the selected value in the same row shape as built-in options, and a long string label ellipsizes instead of overflowing a narrow popover.                        |
| Builder impact          | Builders return it from `renderOption` or `renderValue` to keep the `selector-option` target and the shared row layout while choosing the content.                                                      |
| Compatibility/readiness | Additive: `ref` and DOM props reach the row. `role`, `tabIndex`, `onClick`, and the selected, disabled, and current state are not accepted. No other DOM change.                                        |
| Review checks           | Reject a dropped icon, description, or end content, a layout that ignores the caller outside an InputGroup or stays stacked as a Selector trigger value inside one, or a lost `selector-option` target. |
| Governing rules         | `architecture:component-theming-surface`; `architecture:public-component-api` INV5, INV8; `component:Item` for the row it composes.                                                                     |

This table is a review projection; the body below is authoritative.

## Intent

Give custom Selector option and value rendering the same row layout and theming
target as the built-in options, without owning option semantics or selection.

## Compatibility and migration

- Released default preserved: yes
- Compatibility class: additive; `ref` and DOM props reach the row, with no
  export or other DOM change
- Controlled/uncontrolled behavior: not applicable; SelectorOption holds no
  state
- Migration decision: none

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The content row it renders through `component:Item`: the icon slot, label,
  description, layout choice, and end content.
- The `selector-option` target on that row, and the removal of the row's own
  padding, corner radius, and minimum width.
- Selector's label-only row copies Item's row styles; the equality test keeps
  the copy in step (a per-component copy pinned by a live parity test).
- Folding to `inline` when its host pins the row height.

**Does not own / non-goals**

- The option row's role, name, selected and highlighted state, and selection —
  owned by `component:Selector`.
- The trigger's sizing around a rendered value — owned by `component:Selector`.
- Item's layout, density, and targets — owned by `component:Item`.

## Public concepts

| Concept     | Closed values or states | Meaning                                                                                                                              | Availability by variant/orientation                                                  |
| ----------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| layout      | `stacked`, `inline`     | `stacked` puts the description on its own line; `inline` keeps label and description on one line.                                    | Caller's choice, except as a Selector trigger value inside an InputGroup (`inline`). |
| icon        | absent, present         | A semantic icon name or icon component renders as a small secondary Icon before the label; other ReactNode content renders as given. | Every layout.                                                                        |
| end content | absent, present         | Caller content after the label and description.                                                                                      | Every layout.                                                                        |

## Behavioral and layout contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Basis                                                          |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| FR1 | SelectorOption renders one `component:Item` row: `icon` in the start slot when present (a semantic icon name or icon component as a small secondary Icon, other ReactNode content as given), `label`, `description` when present, and `endContent` when present. Selector's default option renderer draws each option through SelectorOption too. A label-only option renders a row with the same markup, classes and target as a `component:Item` row with a label; a markup-equality test against Item fails when they differ. | Current source and tests                                       |
| FR2 | The row uses the caller's `layout` (`stacked` by default). When its host pins the row height (a Selector trigger inside an InputGroup), the row is `inline` whatever the caller passed.                                                                                                                                                                                                                                                                                                                                          | Current source and tests                                       |
| FR3 | The row carries the `selector-option` target. Its own block and inline padding and corner radius are zero and its minimum width is zero, so a long string label ellipsizes inside a narrow host (a ReactNode label wraps). Caller `xstyle` merges after these base styles; `className` and `style` reach the row.                                                                                                                                                                                                                | `architecture:component-theming-surface`; current source       |
| FR4 | SelectorOption accepts a `ref` connected to its row and passes supported DOM, data, ARIA, and event props to it. The Selector option row and listbox own `role`, `tabIndex`, `onClick`, and the selected, disabled, and current state (AR1); Item keeps the data attributes it writes (`architecture:public-component-api` INV5, INV8).                                                                                                                                                                                          | `architecture:public-component-api` INV5, INV8; current source |

### Allowed variation

- **AV1 — Content.** Label, description, icon, and end content are caller
  content.
- **AV2 — Theme paint.** Themes may restyle the `selector-option` target.

### Representative states

| State                          | Required invariant                           | Allowed variation |
| ------------------------------ | -------------------------------------------- | ----------------- |
| Option, stacked                | Description below the label.                 | Content.          |
| Option, inline                 | Label and description on one line.           | Content.          |
| Trigger value in an InputGroup | `inline`, whatever the caller passed.        | Content.          |
| With end content               | End content after the label and description. | Content.          |

### Transformation and precedence order

- **ORD1 — Layout.** Host-pinned `inline` → caller `layout` → `stacked`.
- **ORD2 — Styling.** Base row reset → caller `xstyle` → `className` and
  `style`.

### Performance and resources

- **PR1 — Pure render.** SelectorOption owns no state, effect, listener,
  observer, or timer.

## Accessibility contract

- **AR1 — Content only.** SelectorOption adds no role, name, or state; the
  Selector option row it sits in owns them. A semantic name or icon component is
  decorative; other ReactNode content keeps the semantics its caller gives it.

## Design relationships

| Anatomy or state | Design requirement                                  | Representation authority | Hierarchy role | Component contract |
| ---------------- | --------------------------------------------------- | ------------------------ | -------------- | ------------------ |
| Row              | Lays out the option content like a built-in option. | Current source           | Supporting     | FR1, FR3           |
| Icon             | Identifies the option at a glance.                  | Current source           | Supporting     | FR1                |
| Label            | Names the option.                                   | Current source           | Prominent      | FR1, FR3           |
| Description      | Adds secondary detail.                              | Current source           | Supporting     | FR1, FR2           |
| End content      | Holds caller content after the text.                | Current source           | Supporting     | FR1                |

`Selector.spec.md` maps the `selector-option` target in its theming anatomy as
"SelectorOption-rendered content", so this record carries no anatomy-theming
map.

## Family and system relationships

- `component:Selector` owns the option rows, the trigger, and the
  `selector-option` mapping in its theming anatomy.
- `component:Item` owns the row layout SelectorOption composes.
- `architecture:component-theming-surface` owns target placement.
- `architecture:public-component-api` owns styling composition.

## Verification map

| Contract             | Verification                                                                                                                                                                                                                                                                                             | Representative states                                                                                                                                                                                                                                                                                                | Mutation or failure expectation                                                                                                                                                                                                                                                                         | Audit section                   |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| FR1                  | `Selector.test.tsx` "renders custom option endContent" and "renders the selected option through renderValue"; `SelectorStaticLabelRow.test.tsx` and the `SelectorOption.test.tsx` label-only case; `SelectorOptionParity.a11y.chromium.spec.ts` in Chromium (evidence gap: a time-boxed run can skip it) | Option with end content; value with icon and description; label-only option, alone and in a row that sets the edge-control and label-needed seams; label-only and Item option rows in a Selector of each size, with no theme and under the y2k and probe themes, in light and dark mode, and in both text directions | A dropped end content, label, description, or icon fails. A label-only row whose markup, atomic classes, target, or the computed styles of the row or its label differ from Item's row fails. Evidence gap: no test asserts the small secondary presentation of a semantic icon name or icon component. | `audit:SelectorOption/anatomy`  |
| FR2                  | `Selector.test.tsx` "follows the caller's SelectorOption layout, but folds inline in a group"                                                                                                                                                                                                            | Standalone trigger; trigger in an InputGroup                                                                                                                                                                                                                                                                         | A stacked row in an InputGroup, or an inline row standalone by default, fails. Evidence gap: no test passes `layout="inline"` outside an InputGroup.                                                                                                                                                    | `audit:SelectorOption/layout`   |
| FR3                  | `Selector.test.tsx` "lets a narrow list shrink an option so its label can ellipsize"                                                                                                                                                                                                                     | Default option in a narrow list                                                                                                                                                                                                                                                                                      | A missing `selector-option` row or a nonzero minimum width fails. Evidence gap: no test asserts the padding and radius reset values; the ORD row covers a caller `xstyle` here.                                                                                                                         | `audit:SelectorOption/theming`  |
| ORD1, ORD2, PR1, AR1 | ORD1: FR2 row. ORD2 `xstyle` step: `SelectorOption.test.tsx` xstyle-order case. Gap: rest of ORD2, PR1, icon                                                                                                                                                                                             | —                                                                                                                                                                                                                                                                                                                    | A caller `xstyle` that sits beside the base reset instead of replacing it fails.                                                                                                                                                                                                                        | `audit:SelectorOption/behavior` |
| FR4                  | `SelectorOption.test.tsx` ref, DOM-prop, and owned-prop cases; `Selector.test.tsx` option-id case                                                                                                                                                                                                        | Ref; DOM props; owned and Item props; caller id                                                                                                                                                                                                                                                                      | A ref off the row, a dropped DOM prop, an owned prop or Item prop (`href`, `isSelected`) on the row, or a caller id replacing the option id fails.                                                                                                                                                      | `audit:SelectorOption/api`      |
| RTL relation         | RTL audit curated D2 target (`apps/storybook/rtl-audit/targets.json`) on `Selector / With icons` (popup opened)                                                                                                                                                                                          | Icon and label in an open option; LTR and RTL                                                                                                                                                                                                                                                                        | An option icon that is not at the inline start of its label fails D2.                                                                                                                                                                                                                                   | `audit:SelectorOption/i18n-rtl` |

## Current-state impact

None.

## Decision log

No component-local decision.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables/examples, current audit
results, implementation steps, or family/system rules. It links to their owners.
