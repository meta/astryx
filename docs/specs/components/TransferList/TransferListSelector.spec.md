---
schema_version: 3
template_version: 7
kind: component
id: component:TransferListSelector
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
owners: [cixzhang, imdreamrunner]
review_triggers: [public-api, behavior, layout, accessibility, interaction]
verified_by:
  [
    packages/core/src/TransferList/TransferListSelector.test.tsx,
    packages/core/src/TransferList/TransferListSelector.fr10.test.tsx,
    packages/core/src/TransferList/TransferList.composition.test.tsx,
    packages/core/src/__tests__/hostDataAttributes.test.tsx,
    scripts/check-knowledge.mjs,
  ]
modules: []
families: [family:input-fields, family:overlay-dismissal]
design_specs: []
architecture: [architecture:public-component-api]
contributing: []
system_specs: [spec:AST-017, spec:AST-085, spec:AST-103]
---

# TransferListSelector component contract

<!-- path-applicability:v1 -->

```json
{
  "paths": ["packages/core/src/TransferList/TransferListSelector.tsx"]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Public contract         | `TransferListSelector`, `TransferListSelectorProps`, and `TransferListSelectorCommitBehavior` from `@astryxdesign/core`. Props: the field props `label`, `triggerLabel`, `isLabelHidden`, `description`, `isOptional`, `isRequired`, `isDisabled`, `isLoading`, `status`, `statusVariant`, `labelTooltip`, `size`, `width`, and `placement`; a controlled `value` and `onChange`; `changeAction`; `commitBehavior`, `applyLabel`, and `cancelLabel`; `reorderable`; TransferList's content props; and `ref`, base props, `container*`, and `control*`. |
| Behavior                | A selector field whose popover holds a TransferList. By default each edit commits at once; `commitBehavior="staged"` edits a draft that Apply commits and Cancel or a dismiss discards.                                                                                                                                                                                                                                                                                                                                                                |
| End-user impact         | People choose and order the shown columns or fields from one field; while a change saves, the list stays in the tab order and refuses the next change.                                                                                                                                                                                                                                                                                                                                                                                                 |
| Builder impact          | Keep `value` in state; choose a commit behavior; pass `changeAction` to save. Lab does not export it (DEC-2).                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Compatibility/readiness | Additive Core export; `@astryxdesign/lab` does not export it (DEC-2). `commitBehavior` and `applyLabel` ship as named (DEC-1).                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Review checks           | Reject a commit while a change is pending, a staged edit that reaches `onChange` before Apply, a draft that outlives a dismiss or a new `value`, root styling props, or a native `disabled` that drops the focus.                                                                                                                                                                                                                                                                                                                                      |
| Governing rules         | `component:ComplexSelector` (the field and popover); `component:TransferList` (the list); `family:input-fields` FR10; `family:overlay-dismissal`; `spec:AST-085` FR1; `spec:AST-103` FR2, FR8.                                                                                                                                                                                                                                                                                                                                                         |

This table is a review projection; the body below is authoritative.

## Intent

TransferListSelector puts a TransferList in a selector field, for a choice
such as which table columns show and in which order. It owns when the list's
edits commit, the staged draft and its footer, and how a pending save reaches
the list. ComplexSelector owns the field, the trigger, and the popover;
TransferList owns the panels and their actions. Consumer usage lives in
`TransferListSelector.doc.mjs`.

## Compatibility and migration

- Released default preserved: `yes`; the Lab component's props keep their
  meaning and defaults
- Compatibility class: additive Core export; Lab does not export it (DEC-2)
- Controlled/uncontrolled behavior: the value is controlled; the open state and
  the staged draft are the selector's own
- Migration decision: import from `@astryxdesign/core` (DEC-2)

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- When an edit commits: at once, or through the staged draft (FR2, FR3).
- The staged draft, its reset, and the Cancel and Apply footer (FR3).
- What a pending change does to the list and the footer (FR4).
- The trigger's default summary and the popover's width (FR1).

**Does not own / non-goals**

- The field chrome, the trigger, the popover, and its dismissal — owned by
  `component:ComplexSelector` and `family:overlay-dismissal`.
- The panels, the row and bulk actions, search, and reorder — owned by
  `component:TransferList`.
- Saving, retrying, and reporting a failed save — product callsite, through
  `changeAction`.
- Saved views and presets — a custom ComplexSelector around a TransferList.

## Public concepts

| Concept         | Closed values or states | Meaning                                                             | Availability by variant/orientation/state | Default     | Owner                            | Stability              | Invalid-value behavior           |
| --------------- | ----------------------- | ------------------------------------------------------------------- | ----------------------------------------- | ----------- | -------------------------------- | ---------------------- | -------------------------------- |
| Commit behavior | `immediate`, `staged`   | Each edit commits at once, or a draft waits for Apply.              | Always.                                   | `immediate` | `component:TransferListSelector` | Owner decision (DEC-1) | TypeScript rejects other values. |
| Pending change  | idle, busy              | A `changeAction` is pending or `isLoading` is set; no edit commits. | Always.                                   | idle        | `component:TransferListSelector` | Stable                 | Not applicable.                  |
| Value           | `ReadonlyArray<T>`      | The applied values, in their order.                                 | Always; required.                         | required    | `component:TransferListSelector` | Stable                 | As `component:TransferList`.     |

### Contract block

This record's contract, in the vocabulary of `architecture:component-contracts`. `pnpm check:contracts` validates it.

```astryx
component: TransferListSelector
cites: [FR1, FR6, FR2, FR3, FR4, FR5, ORD1, ORD2]
outcome:
  role: list-box
  name: visible-label
  reachable: when-enabled
  sequential: choices
  states: [expanded, disabled]
parts:
  root: {}
  field label and description: {}
  selector trigger: {}
  transfer list: {}
  apply and cancel footer: {}
props:
  label:
    type: string
    required: true
    doc: Accessible field label shown outside the popover unless isLabelHidden is true.
  options:
    type: runtime(readonly TransferListOption<T>[])
    class: web
    required: true
    doc: Complete option pool.
  value:
    type: list[host-data]
    required: true
    doc: Committed selected values in display order.
  onChange:
    type: callback(list[host-data])
    required: true
    doc: Called after every permitted list edit in immediate behavior, or once when Apply commits a changed draft in staged behavior.
  commitBehavior:
    type: named(TransferListSelectorCommitBehavior:enum[immediate,staged])
    default: immediate
    doc: Controls when changes commit.
  triggerLabel:
    type: content
    default: '`${value.length} selected`'
    doc: Content shown in the closed selector trigger.
  description:
    type: string
    doc: Supporting field guidance shown with the external label.
  isLabelHidden:
    type: boolean
    default: false
    doc: Visually hides the field label while preserving its accessible name.
  selectedLabel:
    type: string
    default: Selected
    doc: Heading and accessible name for the selected list.
  availableLabel:
    type: string
    default: Available
    doc: Heading and accessible name for the available list.
  hasSearch:
    type: boolean
    default: false
    doc: Shows a shared search field that filters both lists by label, description and group.
  searchLabel:
    type: string
    default: '''Search '' followed by label'
    doc: Accessible label for the shared search field.
  searchPlaceholder:
    type: string
    default: Search...
    doc: Placeholder shown in the shared search field.
  reorderable:
    type: runtime(Reorderable<T>)
    class: web
    doc: 'Makes the selected options reorderable: pass the object createReorderable makes.'
  hasSelectAll:
    type: boolean
    default: false
    doc: Shows Add all and adds every transfer-enabled available option to the current selection.
  hasClear:
    type: boolean
    default: false
    doc: Shows Clear and removes every transfer-enabled selected option from the current selection.
  renderOption:
    type: 'runtime((option: TransferListOption<T>) => ReactNode)'
    class: web
    doc: Customizes row content while retaining built-in labels, actions, constraints, and reorder interaction.
  selectedEmptyText:
    type: string
    default: No selected options
    doc: Message shown when the selected list is empty.
  availableEmptyText:
    type: string
    default: No available options
    doc: Message shown when every option has been selected.
  emptySearchText:
    type: content
    default: No results
    doc: Shown in a list while the search matches none of its options.
  applyLabel: {type: string, default: Apply, doc: Label for the staged Apply action.}
  cancelLabel:
    type: string
    default: Cancel
    doc: Label for the staged Cancel action.
  size: {type: 'enum[sm,md,lg]', default: md, doc: Trigger and field size.}
  width:
    type: named(SizeValue:length)
    default: min(41rem, calc(100vw - 32px))
    doc: Width of the field and its popup; both track this one value.
  placement:
    type: enum[above,below,start,end]
    default: below
    doc: Popover placement relative to the trigger.
  isOptional: {type: boolean, doc: Marks the field optional.}
  isRequired: {type: boolean, doc: Marks the field required.}
  isDisabled:
    type: boolean
    doc: Disables the selector trigger and transfer interaction.
  isLoading:
    type: boolean
    doc: Shows loading state on the trigger and disables transfer interaction while busy.
  status:
    type: named(TransferListSelectorStatus:record{type:enum[warning,error,success],message?:string})
    doc: Validation status for the field.
  statusVariant:
    type: enum[attached,detached,tooltip]
    doc: Placement treatment for the status message.
  labelTooltip: {type: string, doc: Tooltip text displayed next to the field label.}
  changeAction:
    type: callback(list[host-data] awaitable)
    doc: Optional async action run after each immediate commit or a changed staged Apply; drives optimistic and busy state.
  containerXstyle:
    type: runtime(StyleXStyles)
    class: web
    doc: StyleX styles for the field container (label, control, and status together).
  containerClassName: {type: string, class: web, doc: Class name for the field container.}
  containerStyle:
    type: runtime(CSSProperties)
    class: web
    doc: Inline styles for the field container.
  controlXstyle:
    type: runtime(StyleXStyles)
    class: web
    doc: StyleX styles for the external selector's bordered control box.
  controlClassName:
    type: string
    class: web
    doc: Class name applied to the external selector's control box.
  controlStyle:
    type: runtime(CSSProperties)
    class: web
    doc: Inline styles applied to the external selector's control box.
availability:
  runtimes: [web, react-native/ios, react-native/android]
uses:
  transfer-commit:
    part: root
    bind: {disabled: prop.isDisabled, loading: prop.isLoading}
```

### Transfer commit module block

The behavior this component composes, in the vocabulary of `architecture:component-contracts`: the ports its contract binds and the host events the module takes. Only this component uses it.

```astryx
module: transfer-commit
doc: A transfer selector's edits commit at once or behind Apply, never while busy.
ports:
  value: {type: 'list[number]', doc: 'The applied value, as option indices.'}
  staged: {type: boolean, doc: '`commitBehavior` is `staged`.'}
  disabled: {type: boolean, doc: The disabled the component binds.}
  loading: {type: boolean, doc: The loading the component binds.}
```

## Behavioral and layout contract

Draft requirements identify their basis so observed code is not mistaken for an
intentional decision. A `current` contract contains no unresolved rows.

| ID  | Candidate invariant                                                                                                                                                                                                                                                                                                                                                                                                                                    | Basis                                                | Draft review state |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------- | ------------------ |
| FR1 | The selector renders `component:ComplexSelector` with the field props, whose popover holds one TransferList with the same options and a hidden label. The trigger shows `triggerLabel`, else "{count} selected" for the applied value. The field and its popover share one width: `width`, else `min(41rem, calc(100vw - 32px))`.                                                                                                                      | Documented promise; current source and tests         | settled            |
| FR2 | With `commitBehavior="immediate"`, the default, each add, remove, and bulk edit calls `onChange` with the next value and then `changeAction`; each move goes to the `reorderable` object's `onReorder`. Closing the popover keeps every committed edit, and no footer renders.                                                                                                                                                                         | DEC-1; documented promise; current source and tests  | settled            |
| FR3 | With `commitBehavior="staged"`, edits and moves change a draft copied from `value`. A footer holds Cancel (`cancelLabel`, else "Cancel") and Apply (`applyLabel`, else "Apply"). Apply commits a changed draft once, through `onChange` and then `changeAction`, and closes; an unchanged draft closes without either. Cancel, Escape, and a light dismiss discard the draft. A new `value` or `commitBehavior` discards the draft in the same render. | DEC-1; documented promise; current source and tests  | settled            |
| FR4 | While a `changeAction` is pending or `isLoading` is set, the popover's content carries `aria-busy`, the list's actions are busy (`component:TransferList` FR9), the selector commits no edit or move, and Apply shows its spinner and is `aria-disabled`. No control takes native `disabled`, so the focus stays where it is.                                                                                                                          | Documented promise; current source and tests         | settled            |
| FR5 | `isDisabled` disables the trigger, the list (`component:TransferList` FR8), and Apply, each focusable (`spec:AST-085` FR1); Cancel stays available; the list's fieldset carries `aria-disabled`.                                                                                                                                                                                                                                                       | `spec:AST-085` FR1; current source and tests         | settled            |
| FR6 | The props type takes no root `xstyle`, `className`, or `style`; an untyped one is not applied. `ref`, DOM, and ARIA props reach the trigger; `containerXstyle`, `containerClassName`, and `containerStyle` reach the Field box; `controlXstyle`, `controlClassName`, and `controlStyle` reach the control box around the trigger (`family:input-fields` FR10).                                                                                         | `family:input-fields` FR10; current source and tests | settled            |

### Representative states

| State           | Required invariant                                                               | Allowed variation |
| --------------- | -------------------------------------------------------------------------------- | ----------------- |
| Immediate       | Each edit commits once; no footer.                                               | —                 |
| Staged, dirty   | Edits stay in the draft; Apply commits once; Cancel and dismiss discard.         | —                 |
| Pending change  | The content is busy; the list's actions are busy and focusable; nothing commits. | —                 |
| Disabled        | Trigger, list, and Apply focusable and disabled; Cancel available.               | —                 |
| Narrow viewport | The popover is never wider than the viewport less 32px.                          | —                 |

### Transformation and precedence order

- **ORD1 — What the list shows.** The draft when staged, else the applied
  value.
- **ORD2 — Whether an edit commits.** `isDisabled`, then a pending change, then
  the commit behavior.

## Accessibility contract

- **AR1 — One field.** The trigger is the field's combobox and opens a dialog
  popover (`component:ComplexSelector`); the list inside keeps its own names
  (`component:TransferList` AR1).
- **AR2 — Busy is not disabled.** A pending change marks the content busy and
  the actions unavailable without native `disabled`, so the control a person
  just used keeps the focus (FR4).

## Design relationships

| Anatomy or state        | Design requirement                                           | Representation authority | Hierarchy role | Component contract |
| ----------------------- | ------------------------------------------------------------ | ------------------------ | -------------- | ------------------ |
| Field and trigger       | The field chrome and trigger of `component:ComplexSelector`. | Prescribed               | Prominent      | FR1                |
| Apply and Cancel footer | A ghost Cancel and a primary Apply at the popover's end.     | Current source and docs  | Supporting     | FR3                |

## Family and system relationships

- `component:ComplexSelector` owns the field, the trigger, the popover, and its
  dismissal; `family:input-fields` FR10 sets the prop targets the selector
  forwards to it.
- `component:TransferList` owns the panels; the selector tells it when a change
  is pending.
- `spec:AST-103` FR2 and FR8 make `reorderable` the selector's reorder prop.

## Verification map

| Contract | Verification                                                                                            | Representative states                                            | Mutation or failure expectation                                                                                     | Audit section                         |
| -------- | ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| FR1      | `TransferListSelector.test.tsx` default-label, width, and forwarding cases                              | Default; custom trigger label                                    | A wrong summary, or a field and popover of different widths, fails.                                                 | `audit:TransferListSelector/behavior` |
| FR2      | `TransferListSelector.test.tsx` immediate cases                                                         | Add; dismiss                                                     | A second commit, a missing `changeAction`, or a footer fails.                                                       | `audit:TransferListSelector/behavior` |
| FR3      | `TransferListSelector.test.tsx` staged, dismiss, and reset cases; `TransferList.composition.test.tsx`   | Apply; unchanged Apply; Cancel; Escape; light dismiss; new value | A staged edit that reaches `onChange`, a draft that survives a dismiss, or a draft painted after a new value fails. | `audit:TransferListSelector/behavior` |
| FR4, AR2 | `TransferListSelector.test.tsx` pending-change and busy cases                                           | A pending `changeAction`; `isLoading`                            | A commit while busy, an announced dropped edit, or a focus drop fails.                                              | `audit:TransferListSelector/a11y`     |
| FR5      | `TransferListSelector.test.tsx` disabled case                                                           | Disabled; disabled and staged                                    | A native `disabled`, or a commit while disabled, fails.                                                             | `audit:TransferListSelector/a11y`     |
| FR6      | `TransferListSelector.fr10.test.tsx`, the shared input-fields FR10 suite; `hostDataAttributes.test.tsx` | Base props; `container*` and `control*`; untyped root styling    | A base prop off the trigger, a part prop on the wrong element, or an applied root style fails.                      | `audit:TransferListSelector/api`      |

## Decision log

### DEC-1 — The selector ships `commitBehavior` and `applyLabel` as named

**Reference:** `component:TransferListSelector/DEC-1`
**Decider:** `cixzhang`, `2026-12-03 05:37 PT` (decision card, "Approve: both move with staged editing")

The owner chose "Approve: both move with staged editing", with names that ship
as in Lab: `commitBehavior` (`immediate` or `staged`) sets when an edit
commits, and `applyLabel` labels the staged commit action.

### DEC-2 — A promotion to Core leaves Lab

**Reference:** `component:TransferListSelector/DEC-2`
**Decider:** `cixzhang`, `2026-12-03 17:54 PT`

A component that moves from Lab to Core leaves Lab entirely: `@astryxdesign/lab`
keeps no alias and no re-export of it, so it has one import path,
`@astryxdesign/core`.

Rejected: a Lab alias that re-exports the Core component for a release.

## Open questions

None open.

## Content boundary

This file does not duplicate consumer prop tables or examples, ComplexSelector's
field and popover rules, or TransferList's panel rules. It links to their
owners.
