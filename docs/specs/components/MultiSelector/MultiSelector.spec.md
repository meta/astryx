---
schema_version: 3
template_version: 7
kind: component
id: component:MultiSelector
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-10-31
owners: [cixzhang]
review_triggers: [public-api, behavior, theming, accessibility]
verified_by:
  [
    packages/core/src/MultiSelector/__tests__/MultiSelectorTextSize.a11y.browser.spec.ts,
    packages/core/src/MultiSelector/MultiSelector.test.tsx,
    packages/core/src/MultiSelector/MultiSelector.fr10.test.tsx,
    packages/core/src/MultiSelector/MultiSelector.focusableDisabled.test.tsx,
    packages/core/src/MultiSelector/CreateRow.a11y.chromium.spec.ts,
    packages/core/src/MultiSelector/OptionActions.a11y.chromium.spec.ts,
    packages/core/src/__tests__/BusyOwnerAnnouncement.test.tsx,
    packages/core/src/theme/themingTargets.test.ts,
    scripts/check-knowledge.mjs,
  ]
modules: []
families: [family:input-fields, family:overlay-dismissal]
design_specs: []
architecture:
  [
    architecture:component-theming-surface,
    architecture:interaction-modality/INV1,
    architecture:layer-runtime,
    architecture:public-component-api,
  ]
contributing: []
system_specs:
  [
    spec:AST-001,
    spec:AST-011/DEC-1,
    spec:AST-011/FR4,
    spec:AST-055,
    spec:AST-056,
    spec:AST-056/AR1,
    spec:AST-058,
    spec:AST-058/AR2,
    spec:AST-058/DEC-5,
    spec:AST-058/FR2,
    spec:AST-058/FR4,
    spec:AST-058/FR5,
    spec:AST-079/DEC-1,
    spec:AST-085,
    spec:AST-085/FR1,
    spec:AST-085/FR2,
    spec:AST-085/FR3,
    spec:AST-086,
    spec:AST-086/FR8,
    spec:AST-086/FR9,
    spec:AST-086/FR13,
    spec:AST-102,
  ]
---

# MultiSelector component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                               |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Public contract         | None changes. MultiSelector takes `options`, controlled `value` and `onChange`, `changeAction`, display and format props, `hasSearch`, `hasSelectAll`, `hasCreate`, `isReadOnly`, `isDisabled` and `disabledMessage`, `isLoading`, `presentation`, `renderTrigger`, `handleRef`, `onOpenChange`, field props, and `container*` and `control*` styling. |
| Behavior                | A combobox trigger opens a listbox (or a grid once an option carries an action) in a pointer popup or a bottom sheet; options toggle without closing; search filters with announced counts; a create row can mint the typed query; read-only and disabled states stay focusable.                                                                       |
| End-user impact         | People pick several values by pointer or keyboard, search long lists, and hear counts and changes; disabled and read-only fields stay reachable and explain themselves. The trigger grows with a set text size.                                                                                                                                        |
| Builder impact          | Builders style the field through `container*` and `control*`, may render their own trigger, and receive creations through `onChange`.                                                                                                                                                                                                                  |
| Compatibility/readiness | Searchable coarse-pointer sheets initially focus the panel; public props, presentation defaults, and DOM structure are unchanged. Loading read as no options and the zero-option popup are listed under Current-state impact.                                                                                                                          |
| Review checks           | Reject a second panel tree per presentation, a lost target, an editable read-only field, native `disabled`, a caller handler reached while disabled, or a create row offered for an exact match.                                                                                                                                                       |
| Governing rules         | `family:input-fields`; `spec:AST-001` FR3, FR4, FR6; `spec:AST-011` DEC-1; `spec:AST-055`; `spec:AST-056`; `spec:AST-058`; `spec:AST-085`; `spec:AST-086`; `spec:AST-102` FR4; `architecture:component-theming-surface`.                                                                                                                               |

This table is a review projection; the body below is authoritative.

## Intent

MultiSelector renders a multi-selection control with an optional standalone Field
shell and one shared panel content tree in either an anchored pointer popup or a
touch-oriented BottomSheet. It also supports a read-only state that preserves and
submits the selected values without exposing that panel or an editing affordance.

## Compatibility and migration

- Released default preserved: public prop defaults are unchanged; searchable
  coarse-pointer sheets initially focus the panel instead of search
- Compatibility class: initial-focus behavior change; no public prop,
  presentation default, export, or DOM structure change
- Controlled/uncontrolled behavior: `value` is controlled; open state is the
  component's, driven by `handleRef` and reported by `onOpenChange`
- Migration decision: none; the removed `multi-selector-clear-icon` alias is
  replaced by the shared `input-clear-icon` target (FR6)

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The painted Trigger and its `multi-selector` target.
- Indicator icon, Search row, Option row, Section heading, Empty state, and
  Pointer popup presentation through the other six MultiSelector targets.
- One shared panel-content tree containing optional search, option, divider,
  section, and empty-state content regardless of which presentation hosts it.

**Does not own / non-goals**

- Standalone field-shell presentation — rendered by Field and themed through
  Field's current `field` target; omitted when MultiSelector is inside InputGroup.
- Shared clear actions — rendered by Field's InputClearButton and themed through
  Field's current `input-clear-button` target.
- Option checkbox presentation — rendered by CheckboxInput and themed through
  CheckboxInput's current `checkbox-indicator` target.
- Public option dividers — rendered by Divider and themed through Divider's
  current `divider` target.
- General Icon presentation for start, search, and status icons — rendered by
  Icon and themed through Icon's current `icon` target.
- The Touch sheet heading — rendered by Heading and themed through Text's current
  `heading` target.
- The Touch sheet panel — rendered by BottomSheet and themed through
  BottomSheet's current `bottom-sheet` target.
- Arbitrary ReactNode start content supplied by the caller.
- Shared layer lifecycle, positioning, and dismissal behavior.

## Public concepts

Complete prop syntax and examples remain in `MultiSelector.doc.mjs`.

| Concept         | Closed values or states         | Meaning                                                                                             | Availability                                                 | Default | Owner  | Stability | Invalid-value behavior                                        |
| --------------- | ------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ------- | ------ | --------- | ------------------------------------------------------------- |
| read-only state | `false`, `true`                 | Preserves and submits values without selection affordance                                           | Closed trigger                                               | `false` | Caller | stable    | Boolean normalization                                         |
| anchored mode   | `renderTrigger` absent, present | Caller-rendered control replaces Field shell and Trigger; panel anchored to it and named by `label` | Pointer popup and Touch sheet                                | absent  | Caller | stable    | Render prop must return the control carrying the given props  |
| create row      | `hasCreate` `false`, `true`     | First row minting the typed query, reported through `onChange` as `{type: 'create', query}`         | Search mode, query matching no option label, not `isLoading` | `false` | Caller | stable    | Without `hasSearch`: development warning, nothing offered     |
| option action   | `action` absent, present        | The option's secondary control as one node; the popup is a grid of rows pairing option and action   | Pointer popup and Touch sheet                                | absent  | Caller | stable    | `null` is none; a control without a name warns in development |

## Behavioral and layout contract

| ID   | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Basis                                                                     |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| FR1  | The current standalone presentation contains a Field and painted Trigger; the supported InputGroup path renders the same Trigger without a Field. Optional start content, clear action, status icon, or Indicator icon follows supplied props and state.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Current source, docs, and tests                                           |
| FR2  | The shared panel content contains the optional Search row, zero or more Option rows, optional public Option dividers and Section headings, and an Empty state when the applicable result set is empty and the value is not loading. Option-source pending MUST be supplied independently and MUST NOT be inferred from input `isLoading` (`spec:AST-001` FR4), and with zero provided options and no pending state the field MUST be read-only with no selectable option, stating so without opening a popup (`spec:AST-001` FR3, FR6). Implementation gap: no explicit pending state exists; `isLoading` is read as options not yet arrived, so it withholds the Empty state, the create row (FR9), and search announcements (FR14); and a field with zero options keeps an actionable trigger that opens a popup showing `emptyText`, as the group FR10 names.                                                                                                                                                                                                | Current source, docs, and tests; `spec:AST-001` FR3, FR4, FR6             |
| FR3  | Trigger, Indicator icon, Search row, Option row, Section heading, Empty state, and Pointer popup carry the seven current non-deprecated MultiSelector targets documented in `MultiSelector.doc.mjs`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Current source, docs, and tests                                           |
| FR4  | When present, Field, shared clear actions, option checkbox indicators, public Option dividers, general icons, Touch sheet heading, and Touch sheet retain their Field, CheckboxInput, Divider, Icon, Text, and BottomSheet theming owners.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Current composition and owners                                            |
| FR5  | Pointer popup and Touch sheet are separate surface anatomy rows, but both host the same `panelContent` tree; the Touch sheet additionally renders its Heading. Changing presentation does not create a second search, option, divider, section, or empty-state content model.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Current source and tests                                                  |
| FR6  | Clear glyphs delegate exclusively to the shared `input-clear-icon` target; removed per-component aliases do not claim anatomy.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Current public target metadata                                            |
| FR7  | While `isReadOnly` is true, selected values remain focusable and form-submittable, while the selection surface, clear action, disclosure indicator, and every value-change path are unavailable. An open selection surface closes when `isReadOnly` turns on and stays closed when it turns off; that close calls `onOpenChange(false)` once.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `spec:AST-011` DEC-1; current docs and tests                              |
| FR8  | With `renderTrigger`, the caller-rendered control receives `ref`, `id`, `onClick`, `onKeyDown`, `onFocus`, `aria-haspopup`, `aria-expanded`, `aria-controls`, and `aria-busy`; the panel is anchored to it, focus returns to it on close, the listbox is named by `label`, and initial focus follows the presentation rules in the Accessibility contract. No Field, status, clear action, spinner, or indicator renders. `handleRef` exposes `open`, `close`, `toggle`, `isOpen`; `onOpenChange` fires on every open and close.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | `spec:AST-055` FR1–FR7, AR1–AR4; DEC-1; current docs and tests            |
| FR9  | With `hasSearch` and `hasCreate`, while `isLoading` is not set, a `Create "<query>"` row leads the list when the trimmed query equals no option label under the search's own case-insensitive matching. Picking it, or Enter with nothing highlighted, calls `onChange` with the query appended to the value and a `{type: 'create', query}` descriptor, clears the search, and announces the creation; every other change passes no descriptor. The row has no checkbox, is never selected, is excluded from select-all and from `renderOption`, and is announced instead of the empty message when it is the only result. While `isLoading`, no row is offered and Enter commits nothing. `hasCreate` without `hasSearch` warns in development and offers nothing. Withholding the row while `isLoading` is the FR2 gap.                                                                                                                                                                                                                                      | Current behavior; `spec:AST-056` FR5 and DEC-3                            |
| FR10 | Once any declared option — at any depth of sections, before any query filters it — carries an `action`, the popup is a `role="grid"` and stays one while mounted, never switching back to a listbox; with no options it is a group named as its listbox is, holding the empty message (AR2); the trigger advertises `aria-haspopup="grid"` (the bottom sheet keeps `dialog`). Each option, the select-all row included, is a `role="row"` carrying the option's id, `aria-selected` and `aria-disabled`, with exactly two `gridcell` children: the option's content, then its action or an empty cell. A section is a `rowgroup` named by its title. Pressing the option cell toggles; pressing the action fires the caller's control and nothing else. Up/Down move rows onto the option cell; the inline-end arrow moves to the action cell and the inline-start arrow back, following visual direction under RTL; Enter on the action cell activates the control. `aria-activedescendant` names the row or the action cell. No action control is a tab stop. | `spec:AST-058` FR1–FR8, AR1–AR4                                           |
| FR11 | No surface renders native `disabled`. A disabled trigger keeps its tab stop with `aria-disabled`; no press opens it or reaches a caller or ancestor handler, and no key opens it or reaches a caller handler; it submits no value; a `disabledMessage` Tooltip is linked from the trigger through `aria-describedby`; and only `isDisabled` takes disabled paint. While busy (`isLoading` or a pending `changeAction`) the trigger shows a Spinner and `aria-busy`, keeps its ordinary paint, and announces each busy start once.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | `spec:AST-085` FR1–FR6; `spec:AST-086` FR8; `family:input-fields` FR4–FR6 |
| FR12 | ArrowDown on the focused trigger opens the list; ArrowDown and ArrowUp move the highlight; Home and End jump to the first and last option without search, while with search they move the caret and PageDown and PageUp jump the highlight; Enter toggles the highlighted option except during input-method composition; Escape closes; Tab closes and moves focus on, except that while a query shows the search's clear button, forward Tab moves to that button and keeps the list open; with `hasClear` and without `hasSearch`, Delete or Backspace on the focused, closed trigger clears every value when one is selected. In a searchable touch sheet whose panel has focus, the panel passes these keys to the list (Accessibility contract).                                                                                                                                                                                                                                                                                                           | Current source and tests                                                  |
| FR13 | The field has no root styling props: `control*` reaches the bordered control box around the trigger and `container*` the Field box (`family:input-fields` FR10); a press on the control box outside the trigger opens it; a caller `onClick` runs after the built-in toggle and a caller `onKeyDown` after the built-in keyboard model, and is skipped for keys that model handles and cancels; a caller `aria-describedby` joins the field description and a caller `aria-labelledby` follows the field's own name. With `renderTrigger`, `container*` and `control*` have no effect and warn. The trigger height is the shared element size for its size and MUST grow with a set text size (`spec:AST-102` FR4); an input or secondary trigger inside an InputGroup takes the group's row.                                                                                                                                                                                                                                                                   | `family:input-fields` FR10; `spec:AST-102` FR4; current tests             |
| FR14 | Each toggle, select-all, or clear announces politely: the all-selected message when every option ends selected, the cleared message when none does, and otherwise the selection count. Once a person searches, the match count (or the empty-results message, or the create row's label when it is the only result) is announced politely; no search result is announced while `isLoading` (the FR2 gap). With `htmlName` the field submits one entry per selected value.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `spec:AST-086`; current tests                                             |
| FR15 | With the built-in trigger, on close focus returns to the trigger only when focus would otherwise be lost (`family:overlay-dismissal` FR9); a close caused by moving focus elsewhere leaves focus there. A caller's control (`renderTrigger`) keeps FR8's focus return.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | `family:overlay-dismissal` FR9; current tests                             |
| FR16 | With `hasSearch`, each change to the query clears the highlight, so `aria-activedescendant` never names a row of the previous list. ArrowDown then starts at the first row (Select all or the create row when shown, otherwise the first enabled match), Enter with nothing highlighted follows FR9, and Left and Right stay the search field's caret keys until a row is highlighted (FR10).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `MultiSelector.test.tsx`; `Selector.searchHighlight.test.tsx`             |
| FR18 | Opening the closed list never highlights a disabled option: ArrowUp highlights the last enabled option, and every other way of opening (ArrowDown, a press, Enter, Space) the first enabled option, in the order the list opens in, with selected options first; with no enabled option nothing is highlighted. Typing on a closed list opens on the typed match. A search list opened by a press, Enter or typing highlights nothing.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | `component:Selector` FR8; `MultiSelector.openHighlight.test.tsx`          |

### Allowed variation

- Standalone MultiSelector renders Field; the supported InputGroup path omits it.
- `presentation="popover"` uses the Pointer popup; `presentation="bottom-sheet"`
  uses the Touch sheet and its Heading; `presentation="adaptive"` selects between
  those existing branches from current modality and viewport behavior.
- Search row, Option divider, Section heading, Empty state, select-all Option row,
  and both clear actions are optional under their documented prop and data conditions.
- Semantic names and icon component types render through Icon. Arbitrary ReactNode
  start content renders directly and stays caller-owned.
- Trigger text, labels, badges, and custom option content may vary inside the
  Trigger or Option row without creating another MultiSelector target.

### Representative states

| State                                  | Required invariant                                                                                                                                                                                                    | Allowed variation                                                        |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Standalone or InputGroup               | Field is present only standalone; Trigger anatomy and targets remain the same in both paths.                                                                                                                          | InputGroup owns grouped layout and labeling support.                     |
| Pointer presentation                   | Pointer popup carries `multi-selector-popup` and hosts the shared panel content.                                                                                                                                      | Search, groups, options, and empty content follow their ordinary states. |
| Touch presentation                     | BottomSheet owns the Sheet panel, Text owns its Heading, and the sheet hosts the same shared panel content.                                                                                                           | Adaptive or explicit selection may choose this branch.                   |
| Search enabled with a query            | Search row owns `multi-selector-search`; its icons/actions keep their shared owners.                                                                                                                                  | Results may be flat, grouped, or empty.                                  |
| Option, select all, selected, disabled | Option row owns `multi-selector-option` and reflects its current size/state metadata; `highlighted` marks the active option (`aria-activedescendant`), so a theme can style the option the keyboard or pointer is on. | Checkbox state and custom row content vary independently.                |
| Attached or tooltip status             | Status icon replaces the Indicator icon.                                                                                                                                                                              | Tooltip status wraps the icon in a button without changing Icon owner.   |
| Read-only                              | Values stay focusable and submittable; panel, clear, and disclosure affordances are absent.                                                                                                                           | Trigger display, status, and busy presentation remain available.         |

### Transformation and precedence order

- **ORD1 — Change.** Toggle, select-all, clear, or create → `onChange` (with a
  descriptor only for a creation) → `changeAction` with the optimistic value.

### Performance and resources

- **PR1 — Bounded resources.** The component adds no event listener or
  observer of its own; its timers are an animation frame that moves focus as
  the panel opens and the typeahead reset timeout. Announcements use the shared
  polite channel.
- **PR2 — The keyboard module is MultiSelector's own.** Its keyboard behavior
  builds on the shared `useHighlightedOptionHover` and `useTypeahead`. No
  shared engine models a grid row's option and action cells, so
  `architecture:react-component-runtime` INV19's shared engines do not fit.

## Accessibility contract

Existing field, combobox, listbox, checkbox, live-region, and dismissal behavior
remains unchanged when editable. Initial focus follows the presentation rules
below. A read-only value stays focusable,
retains `role="combobox"`, and exposes `aria-readonly="true"` plus
`aria-expanded="false"`. Its rendered content remains the combobox value. It does
not expose `aria-controls`, `aria-activedescendant`, or an active selection
surface. The implicit listbox popup describes the widget's selection capability;
read-only state communicates that its values cannot currently change. Chromium's
button-hosted combobox mapping omits the ARIA read-only property, so a localized
accessible description also announces that state. Search and non-search modes use
the same read-only combobox semantics because neither exposes a search control in
this state.

- **AR1 — The listbox is named by the label.** In every presentation the
  listbox's accessible name is the field's label (`label`), as `component:Selector`
  AR1 states. A required or optional state stays on the field's control, not in
  the listbox name, as the required rule below states.

With `hasSearch`, MultiSelector follows `component:Selector` AR1's required rule
through the same shared implementation: the editable trigger is a role-less
button and carries no `aria-required`; the search input carries it while the
list is open; and the closed trigger states the required state in its
accessible name, through the Field label's visible marker, or else in a hidden
"Required" description. Without search, the trigger is the combobox and
carries `aria-required`.

With `hasSearch`, a bottom sheet on a coarse primary pointer initially focuses
its panel without first focusing the search input, whether the sheet opens from a tap, Enter or ArrowDown. While the panel has focus, it passes ArrowDown, ArrowUp, ArrowLeft, ArrowRight, Home, End, PageUp, PageDown and Enter to the list, so they move and toggle the highlight, and reach and run an option's action, as they do in the list (FR12); a key on search, on the list or on another control in the sheet reaches only that element. A printable character other than Space typed on the panel moves focus to search and goes into it, so the query starts with that character. Escape and Tab behave as elsewhere. While the panel has focus it points `aria-activedescendant` at the highlighted option or the active action, as a sheet without search does, so assistive technology follows the highlight and the action. This applies to the built-in
trigger and `renderTrigger`, with explicit `bottom-sheet` or `adaptive` resolved
to a bottom sheet. The person can focus search to enter a query. Without
`hasSearch`, a bottom sheet initially focuses the listbox; a `renderTrigger`
popover does the same. With `hasSearch`, popovers and fine-pointer sheets
initially focus the search input.

With `renderTrigger`, the caller's control carries `aria-haspopup`, `aria-expanded`,
and `aria-controls` for the listbox, and the listbox carries `aria-label` from
`label` instead of `aria-labelledby` the trigger. Opening follows the initial-focus
rules above. When the search input or listbox has focus, it owns arrow, Enter,
Escape, and typeahead keys while open, so an anchor that cannot take focus still
leaves a keyboard path.

After keyboard input the active option draws the shared focus ring inside its
edge, as `component:Selector` AR5 states; the ring's color meets 3:1 against
the listbox in light and dark (`spec:AST-020` FR1, WCAG 2.2 1.4.11). After
pointer input the active option keeps the overlay fill alone. In a grid, an
active action cell draws its own ring instead.

The create row is a `role="option"`, or a `role="row"` with an empty action
cell in a grid (FR10), with `aria-selected="false"` and no checkbox indicator. When it is the only result, the polite live region announces its
label rather than the empty-search message, so what is announced matches what is
on screen; picking it announces the creation. The result count and the create
row's label come from the search's own replacing announcer, so a newer one
replaces one not yet spoken (`spec:AST-086` FR9), and selection messages keep
their own announcer.

- **AR2 — An empty popup is a named group.** With no options (not loading,
  nothing matches, no create row), the popup is a `group` named as its
  listbox is, not a listbox or grid, and the empty message is its content; the
  listbox or grid role returns when options match (FR10).

- **AR3 — Active option under iOS VoiceOver.** Under iOS VoiceOver, which does
  not voice `aria-activedescendant`, a keyboard move between options also
  announces the active option politely ('{label}, {n} of {total}'; 'selected'
  when it is); this is a `spec:AST-013` FR6 workaround, removed once iOS
  VoiceOver follows `aria-activedescendant` (`spec:AST-020` FR1, WCAG 2.2
  4.1.2). Other screen readers follow `aria-activedescendant` alone, so a move
  is not announced twice. Implementation gap: in a grid, a move between an
  option's cell and its action cell is not announced.

## Design relationships

| Anatomy or state              | Design requirement                                                                                | Representation authority       | Hierarchy role    | Component contract |
| ----------------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------ | ----------------- | ------------------ |
| Field                         | Provides the label and optional supporting content outside InputGroup; omitted inside InputGroup. | Field component                | Supporting        | FR1, FR4           |
| Trigger                       | Presents the current selection or placeholder and opens the active presentation.                  | Current source and public docs | Prominent         | FR1, FR3           |
| Icon-rendered start icon      | Presents a semantic or component icon through Icon.                                               | Icon component                 | Supporting        | FR1, FR4           |
| Caller-rendered start content | Presents arbitrary caller content directly in the trigger's start slot.                           | Caller-supplied content        | Context-dependent | FR1                |
| Trigger clear button          | Removes every selected value through the shared field clear action.                               | Field component                | Supporting        | FR1, FR4           |
| Status icon                   | Presents attached or tooltip validation state through Icon.                                       | Icon component                 | Supporting        | FR1, FR4           |
| Indicator icon                | Presents disclosure state when status presentation does not replace it.                           | Current source and public docs | Supporting        | FR1, FR3           |
| Search row                    | Provides query entry at the top of the shared panel content.                                      | Current source and public docs | Supporting        | FR2, FR3, FR5      |
| Search icon                   | Presents the search affordance through Icon.                                                      | Icon component                 | Supporting        | FR2, FR4           |
| Search clear button           | Clears a present query through the shared field clear action.                                     | Field component                | Supporting        | FR2, FR4           |
| Option row                    | Presents one option or the select-all choice and owns row interaction/state.                      | Current source and public docs | Prominent         | FR2, FR3           |
| Option checkbox indicator     | Presents the option's selected, unselected, or indeterminate state through CheckboxInput.         | CheckboxInput component        | Supporting        | FR2, FR4           |
| Option divider                | Separates adjacent groups when a public divider entry is present in the options data.             | Divider component              | Supporting        | FR2, FR4           |
| Section heading               | Labels a visible group of option rows.                                                            | Current source and public docs | Supporting        | FR2, FR3           |
| Empty state                   | Presents no-results content when a search leaves no rows; the no-options content is the FR2 gap.  | Current source and public docs | Prominent         | FR2, FR3           |
| Pointer popup                 | Paints the anchored pointer surface around the shared panel content.                              | Current source and public docs | Prominent         | FR3, FR5           |
| Touch sheet heading           | Names the bottom-sheet presentation above the shared panel content.                               | Text component                 | Prominent         | FR4, FR5           |
| Touch sheet                   | Paints the BottomSheet surface around the same shared panel content.                              | BottomSheet component          | Prominent         | FR4, FR5           |

The seven current MultiSelector targets remain on their shipped visible elements.
Nested shared primitives keep their own owners. The Pointer popup and Touch sheet
are intentionally separate rows because they use different surface owners; the
Touch sheet adds a Heading owned by Text. Search, option, divider, section, and
empty-state content remains one shared tree.

### Theming anatomy

<!-- anatomy-theming:v1 -->

```json
{
  "Field": {"delegatesTo": {"owner": "component:Field", "target": "field"}},
  "Trigger": {"target": "multi-selector"},
  "Icon-rendered start icon": {
    "delegatesTo": {"owner": "component:Icon", "target": "icon"}
  },
  "Caller-rendered start content": {
    "none": {
      "reason": "intentional: Arbitrary ReactNode content is caller-owned and receives no MultiSelector target."
    }
  },
  "Trigger clear button": {
    "delegatesTo": {
      "owner": "component:Field",
      "target": "input-clear-button"
    }
  },
  "Status icon": {
    "delegatesTo": {"owner": "component:Icon", "target": "icon"}
  },
  "Indicator icon": {"target": "multi-selector-indicator-icon"},
  "Search row": {"target": "multi-selector-search"},
  "Search icon": {
    "delegatesTo": {"owner": "component:Icon", "target": "icon"}
  },
  "Search clear button": {
    "delegatesTo": {
      "owner": "component:Field",
      "target": "input-clear-button"
    }
  },
  "Option row": {"target": "multi-selector-option"},
  "Option checkbox indicator": {
    "delegatesTo": {
      "owner": "component:CheckboxInput",
      "target": "checkbox-indicator"
    }
  },
  "Option divider": {
    "delegatesTo": {"owner": "component:Divider", "target": "divider"}
  },
  "Section heading": {"target": "multi-selector-section-heading"},
  "Empty state": {"target": "multi-selector-empty-state"},
  "Pointer popup": {"target": "multi-selector-popup"},
  "Touch sheet heading": {
    "delegatesTo": {"owner": "component:Text", "target": "heading"}
  },
  "Touch sheet": {
    "delegatesTo": {
      "owner": "component:BottomSheet",
      "target": "bottom-sheet"
    }
  }
}
```

## Family and system relationships

- `architecture:public-component-api` and `spec:AST-011/DEC-1` own the
  read-only API and its cross-input meaning.
- `spec:AST-055` owns the caller-rendered trigger (FR8).
- `spec:AST-001` owns option-source pending state (FR2).
- `architecture:component-theming-surface` owns anatomy qualification, local
  target mapping, delegation, and exclusion of removed aliases.
- `architecture:layer-runtime` owns the current Popover host and the distinction
  between browser popover and native-dialog sheet presentation.
- `family:overlay-dismissal` owns shared Escape and platform-close ordering. The
  Pointer popup participates through its composed Popover owner; the Touch sheet
  inherits BottomSheet's current local-only adoption gap.
- Field, CheckboxInput, Divider, Icon, Text, and BottomSheet retain ownership of
  their delegated targets and presentation.

## Verification map

| Contract            | Verification                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Representative states                                                                                                                                                                                                             | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                                   | Audit section                       |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| FR1, FR2            | `MultiSelector.test.tsx` render, labels, count, sections, list-structure, search-affordance, select-all, and empty-state cases; "keeps a standalone secondary trigger out of the group geometry"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Standalone and grouped; search; sections; select-all; empty                                                                                                                                                                       | A missing Field, trigger part, search row, option, divider, heading, or empty state fails; the no-options cases assert the current FR2 gap pending conformance. Evidence gap: no test asserts that the InputGroup path omits the Field.                                                                                                                           | `audit:MultiSelector/anatomy`       |
| AR1                 | `MultiSelector.test.tsx` "names a bottom-sheet listbox from label" (with and without search), "keeps the required state on the trigger, not in the listbox name", and "names the popover popup by the label, not by the trigger" (with options and empty)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Sheet; search on and off; required                                                                                                                                                                                                | A listbox named by anything but `label`, or a required field whose control does not announce it, fails.                                                                                                                                                                                                                                                           | `audit:MultiSelector/accessibility` |
| FR3, FR6            | `MultiSelector.test.tsx` theme-target cases (empty state, clear icon, indicator icon, disabled state, option row, popup); `themingTargets.test.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Every local target; shared clear glyph                                                                                                                                                                                            | A missing or moved target, or a clear glyph with a component alias, fails. Evidence gap: no test asserts the `multi-selector-search` or section-heading targets.                                                                                                                                                                                                  | `audit:MultiSelector/theming`       |
| FR4                 | `MultiSelector.test.tsx` "routes the clear glyph through the shared clear button" and statusVariant cases; the "MultiSelector delegated theming owners (FR4)" cases                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Shared clear and status; popover and sheet parts                                                                                                                                                                                  | A clear or status that leaves its shared owner fails; a Field, start icon, CheckboxInput, Divider, BottomSheet, or sheet Heading part that leaves its owner's target fails.                                                                                                                                                                                       | `audit:MultiSelector/theming`       |
| FR5                 | `MultiSelector.test.tsx` "uses a bottom sheet and stays open while toggling options", "uses a bottom sheet for adaptive presentation on compact touch", "moves keyboard focus into a bottom-sheet listbox"; the "MultiSelector one panel tree (FR5)" cases                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Popover and sheet; search, sections, dividers, options, empty state                                                                                                                                                               | A sheet that closes on a toggle or lacks the listbox fails; a sheet whose search, section, divider, and option rows differ from the popover's in role, name, or order, or whose empty-search text differs, fails.                                                                                                                                                 | `audit:MultiSelector/behavior`      |
| FR7                 | `MultiSelector.test.tsx` isReadOnly cases; "exposes a read-only combobox and description without stale surface links"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Read-only with loading; pointer, keyboard, typeahead; open→read-only→editable, popover and sheet, StrictMode                                                                                                                      | A read-only field that opens or changes fails; a surface that stays open, reopens, or calls `onOpenChange(false)` other than once after `isReadOnly` turns on fails.                                                                                                                                                                                              | `audit:MultiSelector/behavior`      |
| FR8                 | `MultiSelector.test.tsx` trigger render prop, searchable adaptive touch-sheet initial focus, read-only, and focus-return cases; `MultiSelector.fr10.test.tsx` renderTrigger cases                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Caller control closed and open; handle; disabled; focus return                                                                                                                                                                    | A caller control that does not open the panel, name the listbox, or get focus back, or a handle that opens a disabled selector, fails.                                                                                                                                                                                                                            | `audit:MultiSelector/behavior`      |
| FR9                 | `MultiSelector.test.tsx` hasCreate cases; `CreateRow.a11y.chromium.spec.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Create offered, committed, skipped, absent while loading; warning                                                                                                                                                                 | A create row for an exact match, while loading, or without search, or a creation without its descriptor, fails.                                                                                                                                                                                                                                                   | `audit:MultiSelector/behavior`      |
| FR10                | `MultiSelector.test.tsx` option-actions (grid), ring-under-mixed-input, and create-row-in-grid cases; `OptionActions.a11y.chromium.spec.ts`; "reaches an option's action with ArrowRight on a touch sheet's panel"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Listbox and grid; RTL; search; hover; Tab; a searchable touch sheet opened on its panel; `aria-activedescendant` on the panel following the action                                                                                | A grid without actions, a listbox with them, a wrong cell activation, reversed RTL arrows, or an action control as a tab stop fails; ArrowRight on the panel that doesn't reach the action, or Enter that toggles the option instead, fails; a panel whose `aria-activedescendant` doesn't follow fails. Evidence gap: not yet checked with a real screen reader. | `audit:MultiSelector/accessibility` |
| FR11                | `MultiSelector.focusableDisabled.test.tsx` cases; `MultiSelector.test.tsx` disabledMessage cases, "trigger keeps its tab stop when disabled (spec:AST-085 FR1)", "shows no disabled focus ring after a pointer pick (spec:AST-085 FR6)", "shows loading state with a spinner and aria-busy", "is excluded from form data when disabled"; `BusyOwnerAnnouncement.test.tsx` MultiSelector cases                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Disabled with and without a reason; loading; pending Action                                                                                                                                                                       | Native `disabled`, an open or caller handler while disabled, a value submitted while disabled, an unlinked reason, or a missing busy announcement fails. Evidence gap: no test asserts the busy-only paint.                                                                                                                                                       | `audit:MultiSelector/accessibility` |
| FR12                | `MultiSelector.test.tsx` keyboard cases ("supports keyboard navigation with ArrowDown/ArrowUp", "End/Home jump the highlight to the last/first option (non-search)", "PageDown/PageUp jump the highlight to the last/first filtered option", "Home/End move the search caret, not the option highlight", "toggles item with Enter key", "does not toggle the highlighted option on a composing Enter (IME)", "closes on Escape", "closes combobox on Tab and moves focus to next element", "opens the listbox with ArrowDown from a focused trigger", the Delete and Backspace clear cases), and "tabs from the search input to the clear button (keeping the popup open) when a query is showing it"; "moves and toggles the highlighted option with keys pressed on a touch sheet's panel"; "moves focus to search with a character typed on a touch sheet's panel" | Current source and tests; a sheet opened with ArrowDown, then ArrowDown and Enter on the panel; a character typed on the panel after a tap, Enter or ArrowDown open; `aria-activedescendant` on the panel following the highlight | A key that does the wrong move, a composing Enter that toggles, or a clear with nothing selected fails; a panel that drops the keys, or handles a key twice, fails; a typed character that doesn't move focus to search or is lost fails; a panel whose `aria-activedescendant` doesn't follow fails. Evidence gap: not yet checked with a real screen reader.    | `audit:MultiSelector/accessibility` |
| FR13                | `MultiSelector.fr10.test.tsx` cases; `MultiSelector.test.tsx` caller aria-labelledby cases; `MultiSelectorTextSize.a11y.browser.spec.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Control box; caller handlers; renderTrigger; theme, 200% and phone text sizes; narrow wrapped badges; grouped                                                                                                                     | A root styling prop, `control*` off the control box, a caller handler before the built-in one, or a lost caller name or description fails; in the browser, a trigger off its token at theme size, not grown or clipped at 200%, or off its group's row fails. Gap: no test skips a cancelled key's caller `onKeyDown`.                                            | `audit:MultiSelector/layout`        |
| FR14, ORD1          | `MultiSelector.test.tsx` announcements, result-announcement, count-text, and form-participation cases; hasCreate announcement cases                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Toggle, select-all, clear; search counts; loading; form                                                                                                                                                                           | A missing or wrong announcement, a search-result announcement while loading, or a wrong form entry fails. Evidence gap: no test asserts the `onChange`-before-`changeAction` order.                                                                                                                                                                               | `audit:MultiSelector/behavior`      |
| FR15                | `MultiSelector.test.tsx` "with the built-in trigger, a light dismiss onto another field leaves focus there, and Escape returns it to the trigger"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Escape; light dismiss onto another field                                                                                                                                                                                          | A trigger that takes focus back from another field, or loses it on Escape, fails.                                                                                                                                                                                                                                                                                 | `audit:MultiSelector/behavior`      |
| FR16                | `Selector.searchHighlight.test.tsx` MultiSelector suite; `MultiSelector.test.tsx` search Left/Right case                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | typing after arrowing, then ArrowDown, then Enter                                                                                                                                                                                 | A highlight kept from the previous list, or an Enter that picks a row the user did not highlight, fails.                                                                                                                                                                                                                                                          | `audit:MultiSelector/accessibility` |
| FR18                | `MultiSelector.openHighlight.test.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | ArrowDown, ArrowUp, Enter and a press on a closed list whose first and last options are disabled; a list with no enabled option                                                                                                   | An opening highlight on a disabled option, or any highlight when no option is enabled, fails.                                                                                                                                                                                                                                                                     | `audit:MultiSelector/accessibility` |
| AR2                 | `MultiSelector.test.tsx` "with no matching options, the popup is a named group, not a listbox, and the input still controls it" and "is a named group while a query matches nothing, and the grid again when it matches"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | A search that matches nothing; a grid whose query matches nothing; a cleared query                                                                                                                                                | A listbox or grid in the page with no options, an unnamed popup, a popup that switches between listbox and grid, or an `aria-controls` that names no element, fails.                                                                                                                                                                                              | `audit:MultiSelector/accessibility` |
| Search required     | `MultiSelector.searchRequired.test.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Required with search: closed, open, form hides the marker; required without search                                                                                                                                                | An `aria-required` on the role-less trigger, an unannounced required state when closed, or a search combobox without it while open, fails.                                                                                                                                                                                                                        | `audit:MultiSelector/accessibility` |
| AR3                 | `MultiSelector.test.tsx` "MultiSelector active option announcement"; a real-iPhone VoiceOver check (`spec:AST-094` DEC-27)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Arrow moves in the search field under iOS WebKit, an option that is selected, a pointer move, and a browser whose screen readers follow `aria-activedescendant`                                                                   | A key move between options under iOS WebKit that announces no name, no position or no selected state, or any announcement from a pointer move or off iOS WebKit, fails.                                                                                                                                                                                           | `audit:MultiSelector/accessibility` |
| PR1                 | Evidence gap: no test asserts the absence of listeners or the timer bounds                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | —                                                                                                                                                                                                                                 | —                                                                                                                                                                                                                                                                                                                                                                 | `audit:MultiSelector/behavior`      |
| Active option       | `MultiSelector.activeOption.test.tsx`: the ring after keyboard input, the fill alone after pointer input, the ring again when keyboard input follows; the indicator measured against the listbox in light and dark                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | keyboard-active option, pointer-active option                                                                                                                                                                                     | Removing the ring, drawing it after pointer input, or an indicator under 3:1 against the listbox fails                                                                                                                                                                                                                                                            | `audit:MultiSelector/accessibility` |
| Theming anatomy map | `scripts/check-knowledge.mjs`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Canonical anatomy and targets                                                                                                                                                                                                     | Missing, extra, prefixed, stale, or alias-backed mappings fail repository validation.                                                                                                                                                                                                                                                                             | `audit:MultiSelector/theming`       |

## Current-state impact

- **Loading read as no options (FR2).** `isLoading` withholds the Empty state,
  the create row, and search announcements, so a person searching while the
  field reports loading sees and hears nothing, against `spec:AST-001` FR4.
- **Zero options (FR2).** A field with no options keeps an actionable trigger
  that opens a "No options" list instead of a read-only no-choice state,
  against `spec:AST-001` FR3 and FR6.

## Decision log

- **DEC-1 — Anchored mode opens through `handleRef`, not a controlled
  `isOpen`.** The caller-rendered trigger itself follows `spec:AST-055`. The
  component keeps owning open state, and `handleRef`/`onOpenChange` open it from
  a keystroke elsewhere and report every change — the rule already written on
  `ComplexSelectorHandle`. Rejected: an `anchorRef` plus controlled `isOpen`,
  which mirrors open state in the parent and reintroduces the focus pitfalls
  that rule names.

  **Decider:** `cixzhang`, 2026-10-03

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables, examples, search or selection
algorithms, implementation steps, or shared layer and theming rules. It links to
their owners.
