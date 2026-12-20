---
schema_version: 3
template_version: 7
kind: component
id: component:SelectableCardGroup
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-12-04
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, theming, accessibility]
verified_by:
  [
    packages/core/src/SelectableCardGroup/SelectableCardGroup.test.tsx,
    packages/core/src/SelectableCardGroup/SelectableCardGroup.fr10.test.tsx,
    packages/core/src/Field/fieldInputFamily.test.tsx,
    packages/core/src/SelectableCardGroup/__tests__/SelectableCardGroupRadio.a11y.chromium.spec.ts,
    packages/core/src/SelectableCardGroup/__tests__/SelectableCardGroupAudit.a11y.chromium.spec.ts,
    packages/core/src/SelectableCard/SelectableCardRadio.test.tsx,
    packages/lab/src/promotedComponents.test.ts,
    packages/core/src/theme/themingTargets.test.ts,
    scripts/check-knowledge.mjs,
  ]
modules: []
families: [family:input-fields]
design_specs: []
architecture:
  [architecture:component-theming-surface, architecture:public-component-api]
contributing: []
system_specs: [spec:AST-038, spec:AST-085, spec:AST-144]
---

# SelectableCardGroup component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                           |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Public contract         | `SelectableCardGroup` and `SelectableCardGroupProps` from `@astryxdesign/core`. Props: `label`, `type` (`single`, `singleClearable` or `multiple`), a controlled `value` and `onChange`, `isLabelHidden`, `description`, `htmlName`, `isDisabled`, `orientation`, `children`, a `ref`, and the `container*` and `control*` styling props.                                                                          |
| Behavior                | Its children are SelectableCards, each with a `value`. One choice is a Field-labelled `role="radiogroup"` of native radios: one tab stop for the radios, plus a picked member's `labelField` input and any controls in a card's `children`, arrow keys that move and select, and a choice that clears only with `type="singleClearable"`. Several choices are a labelled `role="group"` of checkboxes that toggle. |
| End-user impact         | Keyboard and screen-reader users get the radio-group model for one choice, with its position spoken, and a named group of checkboxes for several. A disabled group's cards stay reachable by Tab and announce as unavailable.                                                                                                                                                                                      |
| Builder impact          | Render SelectableCards with a `value` inside the group, and keep `value` in state. Import it from Core; Lab has no SelectableCardGroup (FR9).                                                                                                                                                                                                                                                                      |
| Compatibility/readiness | Additive Core export. `@astryxdesign/lab` exports no `SelectableCardGroup` or `SelectableCardGroupProps` (FR9). INV6 gap: the `selectable-card-group` target does not reflect the disabled state (FR1).                                                                                                                                                                                                            |
| Review checks           | Reject a single choice whose radios are not one tab stop, a single choice that reports `null` or deselects its card outside `type="singleClearable"`, root styling props, a group without a name, or a card in a layer that joins the group.                                                                                                                                                                       |
| Governing rules         | `component:SelectableCard` DEC-1, FR1, FR2; `family:input-fields` FR10; `spec:AST-038` FR7, FR8; `spec:AST-085` FR1; `architecture:public-component-api` INV2, DEC-1 (`type`, the word ToggleButtonGroup uses); WAI-ARIA radio group pattern.                                                                                                                                                                      |

This table is a review projection; the body below is authoritative.

## Intent

SelectableCardGroup turns a set of SelectableCards into one form choice with
the semantics of its selection: a radio group for one choice and a group of
checkboxes for several. It owns the group's name and description, the
selection, the name the choice submits under, and the cards' layout. Each card
owns its own surface, input, and toggling (`component:SelectableCard`).
Consumer usage lives in `SelectableCardGroup.doc.mjs`.

## Compatibility and migration

- Released default preserved: not yet released in Core; the Lab component's
  props keep their meaning and defaults
- Compatibility class: additive Core export; Lab has no copy or alias (FR9)
- Controlled/uncontrolled behavior: controlled only; the group holds no
  selection of its own
- Migration decision: none; Lab is the canary-only incubation package, so a
  Lab import moves to `@astryxdesign/core/SelectableCardGroup` (FR9)

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The Field label and description, and the group element: its role, name,
  description, `aria-disabled`, layout, and the `selectable-card-group` target
  (FR1, FR6).
- The selection: which members are selected, and the next `value` a member's
  request produces (FR3, FR4).
- What each member reads from it: its selection, input type, input name, and
  disabled default (FR2, FR5).
- The name the group's value submits under (FR3, FR4).

**Does not own / non-goals**

- Each card's surface, hidden input, ring, toggling, and how a member renders
  what the group gives it — owned by `component:SelectableCard`.
- Label and description rendering — owned by `component:Field`.
- Requiring a choice, validation, and error messages — product callsite.
- Roving focus for several choices — not provided; each checkbox is a tab
  stop.

## Public concepts

| Concept     | Closed values or states                   | Meaning                                              | Availability by variant/orientation/state       | Default          | Owner                           | Stability | Invalid-value behavior                                                   |
| ----------- | ----------------------------------------- | ---------------------------------------------------- | ----------------------------------------------- | ---------------- | ------------------------------- | --------- | ------------------------------------------------------------------------ |
| Type        | `single`, `singleClearable`, `multiple`   | One choice is a radio group; several are checkboxes. | Always; fixes the `value` and `onChange` shape. | `single`         | `component:SelectableCardGroup` | Stable    | TypeScript rejects a `value` or `onChange` that does not match the type. |
| Value       | `string \| null`; `ReadonlyArray<string>` | The selected members' values.                        | Always; required.                               | required         | `component:SelectableCardGroup` | Stable    | A value no member carries selects nothing visible.                       |
| Orientation | `horizontal`, `vertical`                  | Wrapping rows of cards, or one column.               | Always.                                         | `horizontal`     | `component:SelectableCardGroup` | Stable    | TypeScript rejects other values.                                         |
| Disabled    | off, on                                   | Every member is disabled.                            | Always.                                         | off              | `component:SelectableCardGroup` | Stable    | Not applicable.                                                          |
| Form name   | a string                                  | The name the group's value submits under in a form.  | Always.                                         | a generated name | `component:SelectableCardGroup` | Stable    | Not applicable.                                                          |

### Contract block

This record's contract, in the vocabulary of `architecture:component-contracts`. `pnpm check:contracts` validates it.

```astryx
component: SelectableCardGroup
cites: [FR1, AR2, AV1, FR5, FR7, FR9, ORD3, PR1, AR3, ORD2]
outcome:
  role: group
  name: visible-label
  reachable: never
  sequential: read-then-actions
  states: [disabled]
parts:
  root: {}
props:
  label:
    type: string
    required: true
    doc: The group's visible label and accessible name.
  type:
    type: enum[single,multiple]
    default: single
    doc: '`single`: a radio group with one value.'
  value:
    type: runtime(string | null | ReadonlyArray<string>)
    class: web
    required: true
    doc: The chosen value (`single`, `null` while none is chosen) or values (`multiple`).
  onChange:
    type: 'runtime(((value: string) => void) | ((value: string[]) => void))'
    class: web
    required: true
    doc: Called with the chosen value (`single`) or the new list of values (`multiple`).
  isLabelHidden:
    type: boolean
    default: false
    doc: Hides the label visually; it still names the group.
  description: {type: string, doc: 'Helper text under the label, linked to the group.'}
  htmlName:
    type: string
    class: web
    doc: The name the group's value is submitted under.
  isDisabled:
    type: boolean
    default: false
    doc: Disables every card; they stay focusable and announce disabled.
  orientation:
    type: enum[horizontal,vertical]
    default: horizontal
    doc: '`horizontal` wraps the cards in rows; `vertical` stacks them.'
  children:
    type: content
    required: true
    doc: SelectableCard cards, each with a `value` in place of isSelected and onChange.
  containerXstyle:
    type: runtime(StyleXStyles)
    class: web
    doc: StyleX styles for the Field box around the label, description and cards (margins, positioning, sizing).
  containerClassName: {type: string, class: web, doc: Class name for the Field box.}
  containerStyle:
    type: runtime(CSSProperties)
    class: web
    doc: Inline styles for the Field box.
  controlXstyle:
    type: runtime(StyleXStyles)
    class: web
    doc: StyleX styles for the group element (role="radiogroup" or role="group") that lays out the cards.
  controlClassName:
    type: string
    class: web
    doc: Class name for the group element that lays out the cards.
  controlStyle:
    type: runtime(CSSProperties)
    class: web
    doc: Inline styles for the group element that lays out the cards.
availability:
  runtimes: [web, react-native/ios, react-native/android]
uses:
  card-toggle:
    part: root
    bind: {groupDisabled: prop.isDisabled}
```

## Behavioral and layout contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Basis                                                                         |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| FR1 | The group renders `component:Field` with `label`, `description`, and `isLabelHidden` around one element with `role="radiogroup"` for `type="single"` and `type="singleClearable"`, and `role="group"` for `type="multiple"`. The label names the element, joined with a caller's `aria-labelledby`, and the element is described by the description, then a caller's `aria-describedby`. The element carries the `selectable-card-group` target reflecting `orientation` and `type`. `architecture:component-theming-surface` INV6 gap: the target does not reflect the disabled state, so a theme cannot style a disabled group there.            | Documented promise; WAI-ARIA radio group pattern; current source and tests    |
| FR2 | The members are the SelectableCards inside the group that carry a `value` (`component:SelectableCard` DEC-1). Each member reads from the group its selection, its input type (`radio` for `single` and `singleClearable`, `checkbox` for `multiple`), its input name, and its disabled default, and asks the group to change its selection. A card without a `value` is not a member.                                                                                                                                                                                                                                                              | `component:SelectableCard` DEC-1; current source and tests                    |
| FR3 | Single: every member's radio carries one page-unique generated name and leaves the form, so the set is one tab stop where the arrow keys move and select, and two groups with the same `htmlName` stay apart. Activating an unselected member calls `onChange` with its value; activating the selected member changes nothing, so the group never reports `null`, except with `type="singleClearable"`, where a click, a tap, or Space on the selected member calls `onChange(null)` and clears it, and Enter never clears (`spec:AST-144` FR1–FR4). The selected, enabled member submits its value under `htmlName`, else under a generated name. | Documented promise; current source, tests, and real-browser keyboard evidence |
| FR4 | Multiple: activating an unselected member calls `onChange` with the current values and its value last; activating a selected member calls it with that value removed. Each checked, enabled member submits its value under `htmlName`, else under a generated name, and each member is its own tab stop.                                                                                                                                                                                                                                                                                                                                           | Documented promise; current source and tests                                  |
| FR5 | `isDisabled` disables every member, which stays focusable with `aria-disabled="true"` (`spec:AST-085` FR1), and sets `aria-disabled="true"` on the group element. An enabled group does not enable a member that disables itself. A disabled member selects nothing and submits nothing.                                                                                                                                                                                                                                                                                                                                                           | `spec:AST-085` FR1; documented promise; current source and tests              |
| FR6 | The members sit in wrapping rows with the `--spacing-3` gap, or in one column when `orientation="vertical"`, in DOM order.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Documented promise; current source                                            |
| FR7 | The props type takes no root `xstyle`, `className`, or `style`; an untyped one is ignored and warns in development. `containerXstyle`, `containerClassName`, and `containerStyle` reach the Field box; `controlXstyle`, `controlClassName`, and `controlStyle` reach the group element after the group's own layout styles; and `ref`, DOM, and ARIA props reach the group element (`family:input-fields` FR10).                                                                                                                                                                                                                                   | `family:input-fields` FR10; current source and tests                          |
| FR8 | Membership stops at a layer boundary: a card with a `value` in a layer opened inside the group is not a member (`spec:AST-038` FR7, FR8).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | `spec:AST-038` FR7, FR8; current source and tests                             |
| FR9 | Lab has no SelectableCardGroup copy or alias: `@astryxdesign/lab` exports no `SelectableCardGroup` or `SelectableCardGroupProps`, so one component keeps one import path (`spec:AST-017` FR27a).                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Current source and tests                                                      |

### Allowed variation

- **AV1 — Card content.** Each member's content and its Card props vary; the
  group places the cards and never inspects their content.

### Representative states

| State                      | Required invariant                                                                                                                                                               | Allowed variation |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| Single, none chosen        | Every radio unchecked; Tab lands on the first card.                                                                                                                              | Orientation.      |
| Single, one chosen         | That radio checked and the one tab stop; activating it again changes nothing; with `type="singleClearable"`, a click, a tap, or Space on it clears it, and Enter does not (FR3). | —                 |
| Multiple, some chosen      | Each chosen checkbox checked; activation adds or removes one value.                                                                                                              | —                 |
| Member disabled            | That card focusable and inert; it submits nothing; others selectable.                                                                                                            | —                 |
| Group disabled             | Every card focusable and inert; the group element has `aria-disabled="true"`.                                                                                                    | —                 |
| Two groups, one `htmlName` | Each form submits its own choice; the arrow keys stay inside each group.                                                                                                         | —                 |

### Transformation and precedence order

- **ORD1 — Member selection.** For a member, the group's `value`; a card's own
  `isSelected` and `onChange` are a type error beside `value`.
- **ORD2 — Member disabled.** The group disabled or the member disabled.
- **ORD3 — Submitted name.** `htmlName`, then a generated name.

### Performance and resources

- **PR1 — No global resource.** The group adds no global listener, observer,
  or timer; the native radio group provides the keyboard model. A single-choice
  group's Tab-press exit handling (`module:RadioList/useRadioGroupTabStop`,
  shared with `component:RadioList`) runs only on a Tab key press from one of its own
  radios. It takes the group's other radios out of the Tab order for that
  press and puts them back one task later, or when one of its radios loses
  focus.

Current measurements belong in the audit record; this subsection owns only
durable constraints and their verification target.

## Accessibility contract

- **AR1 — One choice is a native radio group.** The members' radios share one
  name, so the radios are one tab stop on the checked radio, or on the first
  when none is checked, and a picked member's `labelField` input and controls
  in a card's `children` keep their own (`spec:AST-144` FR3); the arrow keys move and select with wrapping, and screen
  readers speak each card's position (WAI-ARIA radio group pattern).
- **AR2 — The group is named and described.** The Field label names the group
  element and the description describes it, also when the label is visually
  hidden (FR1).
- **AR3 — Disabled stays discoverable.** A disabled group or member keeps every
  tab stop and announces as unavailable (`spec:AST-085` FR1).

## Design relationships

| Anatomy or state            | Design requirement                              | Representation authority | Hierarchy role | Component contract |
| --------------------------- | ----------------------------------------------- | ------------------------ | -------------- | ------------------ |
| Group label and description | Field's label and helper text above the cards.  | `component:Field`        | Supporting     | FR1                |
| Cards                       | SelectableCards in wrapping rows or one column. | Current source and docs  | Prominent      | FR2, FR6           |

## Family and system relationships

- `component:SelectableCard` owns each card's surface, input, and toggling, and
  how a member renders what the group gives it (DEC-1, FR1, FR2, FR5).
- `family:input-fields` FR10 sets how a component that composes Field takes
  base props and styling; the group follows it as RadioList and CheckboxList
  do.
- `spec:AST-038` FR7 and FR8 stop the group's membership at a layer boundary.
- `spec:AST-085` FR1 keeps disabled cards focusable.
- `spec:AST-144` owns the clearable single choice FR3 allows with
  `type="singleClearable"`; `component:SelectableCard` owns the member's
  `labelField`, the guard for content inside a card, and `renderIndicator`.

## Verification map

| Contract | Verification                                                                                                                                                                                                                                                                                                          | Representative states                                                                                                                                      | Mutation or failure expectation                                                                                                                                                                     | Audit section                        |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| FR1, AR2 | `SelectableCardGroup.test.tsx` role, name, description, caller ARIA, and `data-type` cases                                                                                                                                                                                                                            | Single and multiple; with a description; a caller's `aria-labelledby`                                                                                      | A group without its role or name, a lost caller id, or a target that stops reflecting `type` fails.                                                                                                 | `audit:SelectableCardGroup/a11y`     |
| FR2, FR8 | `SelectableCardRadio.test.tsx` membership, standalone-card, and layer cases                                                                                                                                                                                                                                           | A member; a card without a `value`; a card with a `value` in a layer inside a group                                                                        | A card without a `value` that joins, or a card in a layer that joins, fails.                                                                                                                        | `audit:SelectableCardGroup/behavior` |
| FR3, AR1 | `SelectableCardGroup.test.tsx` single-choice and form cases; `SelectableCardGroupRadio.a11y.chromium.spec.ts` keyboard cases                                                                                                                                                                                          | None and one chosen; Tab, Shift+Tab, arrows, Space, a click on the chosen card; a re-render while a card has focus and none is chosen, then Tab; two forms | A second tab stop, an arrow that does not select or wrap, a `null` report outside `type="singleClearable"`, or a form that submits another group's choice fails.                                    | `audit:SelectableCardGroup/a11y`     |
| FR4      | `SelectableCardGroup.test.tsx` multiple-choice case; `SelectableCardRadio.test.tsx` checkbox-member case                                                                                                                                                                                                              | Some chosen; add and remove                                                                                                                                | A wrong next list, or a checked member that does not submit its value, fails.                                                                                                                       | `audit:SelectableCardGroup/behavior` |
| FR5, AR3 | `SelectableCardGroup.test.tsx` disabled-group, member-disabled, and form cases; `SelectableCardRadio.test.tsx` disabled cases                                                                                                                                                                                         | Group disabled; one member disabled                                                                                                                        | A selection while disabled, a disabled card that submits or leaves the tab order, or a group that enables a disabled member fails.                                                                  | `audit:SelectableCardGroup/a11y`     |
| FR6      | `SelectableCardGroup.stories.tsx` horizontal and vertical stories; `SelectableCardGroupAudit.a11y.chromium.spec.ts` single, narrow and vertical cases: the `--spacing-3` gap in reading order in both directions, the wrap into rows at the 320 px reflow width with the gap above every row, and the vertical column | Horizontal, wrapped at 320 px, and vertical; left to right and right to left                                                                               | A changed gap, a lost wrap, or a vertical group that is not one column fails.                                                                                                                       | `audit:SelectableCardGroup/design`   |
| FR7      | `SelectableCardGroup.test.tsx` root-styling and container cases; `SelectableCardGroup.fr10.test.tsx`, the shared input-fields FR10 suite; `fieldInputFamily.test.tsx` coverage                                                                                                                                        | An untyped `className`; `container*` and `control*`; a caller `ref`, `id`, `data-*`, and `aria-describedby`; a horizontal-labels FormLayout                | A root styling prop that reaches the group element, a `container*` prop that misses the Field box, a `control*` prop that misses the group element, or base props that miss the group element fail. | `audit:SelectableCardGroup/api`      |
| FR9      | `promotedComponents.test.ts` SelectableCardGroup cases                                                                                                                                                                                                                                                                | Lab entry                                                                                                                                                  | A Lab `SelectableCardGroup` export or `SelectableCardGroupProps` type fails.                                                                                                                        | `audit:SelectableCardGroup/api`      |

## Decision log

None recorded.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables or examples, SelectableCard's
card rules, Field's label rules, or family and system rules. It links to their
owners.
