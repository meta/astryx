---
schema_version: 3
template_version: 7
kind: component
id: component:Typeahead
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-11-01
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, theming, accessibility]
verified_by:
  [
    packages/core/src/Typeahead/BaseTypeahead.test.tsx,
    packages/core/src/Typeahead/Typeahead.test.tsx,
    packages/core/src/Typeahead/Typeahead.fr10.test.tsx,
    packages/core/src/Typeahead/Typeahead.statusTooltip.test.tsx,
    packages/core/src/Tokenizer/__tests__/TokenizerStatusTooltip.a11y.chromium.spec.ts,
    packages/core/src/Typeahead/TypeaheadItem.test.tsx,
    packages/core/src/theme/themingTargets.test.ts,
    scripts/check-knowledge.mjs,
  ]
modules: []
families:
  [
    family:input-fields,
    family:input-fields/FR7,
    family:input-fields/FR10,
    family:overlay-dismissal,
  ]
design_specs: []
architecture:
  [
    architecture:component-theming-surface,
    architecture:layer-runtime,
    architecture:public-component-api,
  ]
contributing: []
system_specs:
  [
    spec:AST-020/FR9,
    spec:AST-056/FR1,
    spec:AST-085,
    spec:AST-085/FR1,
    spec:AST-086/FR8,
    spec:AST-092/FR4,
  ]
---

# Typeahead component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                               |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Public contract         | `selectionBehavior` opts into showing and editing the selection in the input. Search, field, `menu`, `handleRef`, and `value` / `onChange` stay on Typeahead's existing surface.                       |
| Behavior                | A Field-wrapped BaseTypeahead. The default mode shows a selected value as an editable Token; inline selection shows its label in the editable input. Clear sets `null`.                                |
| End-user impact         | People search and pick one value. Inline selection lets them edit the selected label in place.                                                                                                         |
| Builder impact          | Builders style the field through `container*` and `control*` and theme six Typeahead targets.                                                                                                          |
| Compatibility/readiness | Additive: without `selectionBehavior`, the default token behavior and DOM are unchanged. Caller handlers while disabled are listed under Current-state impact.                                         |
| Review checks           | Reject a lost target, a Token beside the input instead of over it, an input left in the Tab order behind a Token, a caller key handler that cancels navigation, or a reason not linked from the input. |
| Governing rules         | `family:input-fields`; `spec:AST-085` FR1, FR2; `component:BaseTypeahead`; `architecture:component-theming-surface`.                                                                                   |

This table is a review projection; the body below is authoritative.

## Intent

Typeahead renders a single-selection search control with an optional standalone
Field shell and delegates its combobox engine and popup results to BaseTypeahead.

## Compatibility and migration

- Released default preserved: `yes`
- Compatibility class: additive. It adds the optional `menu` and
  `handleRef` props (FR11); without them, no default or DOM changes. The result
  popup surface carries the `typeahead-popup` class (FR2)
- Inline selection (FR16–FR19) is additive. Omission or `token` uses the Token.
- Controlled/uncontrolled behavior: `value` is controlled
- Migration decision: none

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The painted Input surface and its `typeahead` target.
- The Dropdown and Empty state rendered by BaseTypeahead and their
  `typeahead-dropdown` and `typeahead-empty-state` targets.
- Default item content rendered by TypeaheadItem and its
  `typeahead-item` target.
- The stable outer Result row and its `typeahead-option` target, which carries
  the row's size and its `highlighted` and `selected` states (FR13).
- The Result group heading, which has no Typeahead target.
- Marking its frame for the touch press check. Typeahead writes the private
  attribute `data-astryx-field-frame` only through its owner module,
  `packages/core/src/privateAttributes/fieldFrame.stylex.ts`
  (`architecture:public-component-api` INV23). The press check reads the mark
  and measures the frame as the entry's visible box (`spec:AST-094` FR42).

**Does not own / non-goals**

- Standalone field-shell presentation — rendered by Field and themed through
  Field's current `field` target; omitted when Typeahead is inside InputGroup.
- The Selected token — rendered by Token and themed through Token's current
  `token` target.
- The Clear button — rendered by Field's InputClearButton and themed through
  Field's current `input-clear-button` target.
- Loading-indicator presentation — owned by `component:Spinner`. Typeahead
  decides only where the indicator sits.
- General Icon presentation for an Icon-rendered start icon.
- Arbitrary ReactNode start or item content supplied by the caller.
- A target for the Result group heading; none exists (OQ1).
- Shared layer lifecycle, positioning, and dismissal behavior.

## Public concepts

`selectionBehavior` chooses how a single selection is shown and edited: `token`
(the default) or `inline`. It does not change the `value` / `onChange` item
contract or give the caller control of the search query. BaseTypeahead and
TypeaheadItem keep their own records. `menu`, `handleRef`
(`open()` and `close()`) and `onOpenChange` are BaseTypeahead's
(`component:BaseTypeahead` FR13–FR16), forwarded unchanged.

## Behavioral and layout contract

| ID   | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Basis                                                                     |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| FR1  | The current standalone presentation contains a Field and painted Input surface; the supported InputGroup path renders the same Input surface without a Field. In token mode the surface contains an editable input when unselected or editing, and a Selected token plus collapsed input when selected and not editing. Inline mode follows FR16.                                                                                                                                                                                                                                                                                                                                                                                                                                | Current source, docs, and tests                                           |
| FR2  | Input surface, Dropdown, Empty state, Result row, and Default item content carry the Typeahead targets documented in `Typeahead.doc.mjs`, and the result popup surface carries `typeahead-popup` beside the shared `popover`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Current source, docs, and tests                                           |
| FR3  | Every result, whether default or caller-rendered, sits inside the same stable outer Result row that owns option semantics, highlight, selected styling, pointer interaction, and keyboard indexing.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Current source and tests                                                  |
| FR4  | `typeahead-item` reaches only the standard TypeaheadItem label/supporting-content branch inside a Result row. A custom `renderItem` branch or caller-provided `item.element` does not receive that target; the outer Result row carries `typeahead-option` in every branch (FR13).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Current source and owner tests                                            |
| FR5  | The Result group heading is a stable visible concept but no Typeahead target reaches it (OQ1). The selected row is reached through the `typeahead-option` target's `selected` state (FR13); the selected check inside it uses a generic Icon.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Current source                                                            |
| FR6  | When present, Field, Selected token, Clear button, Status icon, Spinner, and Icon-rendered start icon retain their Field, Token, Spinner, and Icon theming owners; arbitrary ReactNode start and item content stays caller-owned.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Current composition and owners                                            |
| FR7  | A disabled Typeahead keeps the input's Tab stop with `aria-disabled` and `readOnly` (`spec:AST-085` FR1), opens and picks nothing, and drops search work in flight when it becomes disabled; with a `disabledMessage` it links the reason Tooltip through `aria-describedby`. Caller handlers other than focus and blur MUST NOT run while disabled (FR2). Implementation gap: a disabled input still runs caller click, pointer, and key handlers (`component:BaseTypeahead` FR9).                                                                                                                                                                                                                                                                                              | `spec:AST-085` FR1, FR2; current tests                                    |
| FR8  | In token mode with a selected value and not editing, the Token paints over the collapsed input, which leaves the Tab order, and the Token's button, named by the field label and the value, is the Tab stop; clicking the Token enters edit mode, which searches the value's label and restores the input to the Tab order; blur without an action restores the Token; a composing Escape does not leave edit mode; a non-composing Escape in edit mode with the list hidden leaves edit mode: it restores the Token and moves focus to the Token's button, so focus never falls to the page body; Escape with the list shown hides the list first (`spec:AST-075` FR4). With `hasClear`, the clear button calls `onChange(null)`, and clearing while editing empties the input. | Current tests                                                             |
| FR9  | The field has no root styling props: `control*` reaches the input surface and `container*` the Field box (`family:input-fields` FR10); DOM props and the ref reach the combobox input in both paths; a caller `onKeyDown` runs after built-in key handling, once per key, and also for keys on the clear button; a caller `aria-labelledby` follows the field's own name. The surface keeps one row with the end controls in flow at the inline end, and its height is the shared element size as a minimum.                                                                                                                                                                                                                                                                     | `family:input-fields` FR10; current tests                                 |
| FR10 | The result list follows `component:BaseTypeahead` FR12: a press on the field's input or its buttons, or in the list, keeps it open, and a press anywhere else closes it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `component:BaseTypeahead` FR12                                            |
| FR11 | `menu` and `handleRef` reach BaseTypeahead unchanged, so the menu's listbox and dialog roles, its open handle and its focus return follow `component:BaseTypeahead` FR13–FR16, and `onOpenChange` reports the same opens and closes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `component:BaseTypeahead` FR13–FR16                                       |
| FR12 | In token mode, Backspace or Delete on the focused Token's button acts on the selected value. With `hasClear`, it clears the value as the clear button does: `onChange(null)`, a polite announcement that names the cleared value through the shared live region, and focus on the empty input, as a Tokenizer token's removal does. Without `hasClear`, it enters edit mode, as a click on the Token does. A disabled field ignores both keys.                                                                                                                                                                                                                                                                                                                                   | Current tests                                                             |
| FR13 | Each result option row carries the `typeahead-option` target with `size`, `highlighted` and `selected` reflections. `highlighted` marks the active option, the one `aria-activedescendant` names, so a theme can style the option the keyboard or pointer is on, as it can an Item or CommandPaletteItem row; the default content inside the row keeps `typeahead-item`.                                                                                                                                                                                                                                                                                                                                                                                                         | `architecture:public-component-api` DEC-2; `component:BaseTypeahead` FR17 |
| FR14 | Typeahead takes the package-internal opening query of `component:BaseTypeahead` FR18 and passes it to its BaseTypeahead, so `component:PowerSearch` FR29 and FR30 can open a `string` search-source editor on the text a "More" row carries; a caller has no prop for it. An empty field mounts with its input holding that text, searched as BaseTypeahead FR18 states. A field that mounts with a selected value does not read the opening query; the selection is shown as a Token (FR8) or in the input (FR16).                                                                                                                                                                                                                                                              | `component:BaseTypeahead` FR18; `component:PowerSearch` FR29, FR30        |
| FR15 | A status paints the status border. Outside InputGroup, `attached` and `tooltip` placement show a trailing status icon in the end controls, after the clear button; `detached` placement shows its glyph only in the message box; inside InputGroup no status icon renders. `tooltip` renders no message box, and with a message its status icon is a focusable button whose tooltip holds the message and describes the input; hover, keyboard focus, or a tap reveals it, and a click on it keeps focus on it. A click on the plain `attached` icon moves focus to the input, as a click elsewhere in the field does. The input's description names the message box only when one renders.                                                                                      | `family:input-fields` FR8; `component:TextInput` FR9                      |
| FR16 | With `selectionBehavior="inline"`, the same named, editable combobox is present before and after a pick. It shows the accepted `value.label` as input text, not a Token or placeholder. The label is not a search query (`component:BaseTypeahead` FR19). A normal pick clears the query and results, closes the list and returns focus to the input; an explicit reopen from the selection callback follows `component:BaseTypeahead` FR16. The first user edit of a committed label requests `onChange(null)` once and uses the edited text as the search draft.                                                                                                                                                                                                               | DEC-1; `component:BaseTypeahead` FR1, FR16, FR19                          |
| FR17 | An externally supplied or replaced value takes precedence over the draft. It shows the new label without focusing the field, searching the label or emitting `onChange` or `onChangeQuery`. Focus return from a closing dialog follows `component:BaseTypeahead` FR15. It discards the old query, results, highlight and pending work, and closes the old menu (`component:BaseTypeahead` FR19). Applying the same selected ID and label again does not reset the field. Clearing from outside empties a displayed label; accepting the `null` requested by the first edit preserves the draft and its work.                                                                                                                                                                     | DEC-1; `component:BaseTypeahead` FR19                                     |
| FR18 | In inline mode, with `hasClear`, the existing Clear button empties the text and returns focus to the same input. It sends `onChange(null)` if there is a selection, not when clearing a draft alone. `hasClear=false` hides the button, not the ability to edit. Escape dismisses the popup in the existing layer order; with no popup, Typeahead does not consume Escape. The listbox uses Enter to select an eligible highlighted option. When the listbox is open without one, Enter does not submit a containing form; with the listbox closed, Typeahead does not use Enter for selection. IME-owned keys do not activate these commands.                                                                                                                                   | DEC-1; FR6; `family:overlay-dismissal`; `component:BaseTypeahead` FR5     |
| FR19 | Inline mode uses the existing source, option rendering, label, status and start-content slots. It does not infer an icon or avatar from item data or add a theming target. Rows for an earlier query cannot be picked with a click, tap or Enter, including during debounce (`component:BaseTypeahead` FR3, FR5). Disabling the inline field keeps its Tab stop and closes its menu. Closing on disable or selection replacement reports one `onOpenChange(false)` if the menu was open.                                                                                                                                                                                                                                                                                         | DEC-1; FR6, FR7, FR11; `component:BaseTypeahead` FR5, FR19                |

### Allowed variation

- Standalone Typeahead renders Field; the supported InputGroup path omits it.
- Token mode shows an editable input while empty or editing and a Token while a
  selection is not being edited. Inline mode shows the selection in the same
  editable input. Neither mode adds a shared part or target.
- A Result row may contain standard TypeaheadItem content, custom `renderItem`
  content, or a caller-provided `item.element`. Only the standard TypeaheadItem
  label/supporting-content branch carries `typeahead-item`.
- Results may be ungrouped or grouped. Group wrappers and headings do not gain a
  target from that variation.
- Semantic names and icon component types render through Icon. Arbitrary ReactNode
  start content renders directly and stays caller-owned.

### Representative states

| State                         | Required invariant                                                                                           | Allowed variation                                                                     |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| Standalone or InputGroup      | Field is present only standalone; Input surface anatomy and targets remain the same in both paths.           | InputGroup owns grouped layout and labeling support.                                  |
| Empty or editing              | Editable input remains inside the `typeahead` Input surface.                                                 | Query, loading state, and popup visibility may vary.                                  |
| Selected in token mode        | Token presents the value while the input is collapsed.                                                       | Clear button follows `hasClear` and disabled state.                                   |
| Selected in inline mode       | Editable combobox shows the selected label.                                                                  | Clear follows `hasClear` and disabled state; start content follows the existing slot. |
| Results with default renderer | Outer Result row carries `typeahead-option`; inner TypeaheadItem carries `typeahead-item`.                   | Item label, icon/avatar, and description may vary.                                    |
| Results with custom renderer  | Outer Result row carries `typeahead-option`; custom content receives no `typeahead-item`.                    | Caller owns the inner result content.                                                 |
| Grouped and selected results  | The selected row carries `typeahead-option` with its `selected` state; the group heading remains untargeted. | A generic Icon paints the selected check.                                             |
| Empty completed search        | Empty state carries `typeahead-empty-state` inside the Dropdown.                                             | Consumer-supplied empty text may vary.                                                |

### Transformation and precedence order

- **ORD1 — Display.** Inline mode → the editable input with the accepted label
  or draft (FR16, FR17). Token mode with editing or no value → the editable input;
  token mode with a value not being edited → the Token over the collapsed input.

### Performance and resources

- **PR1 — Delegated resources.** Search timers and stale-response rejection are
  BaseTypeahead's (`component:BaseTypeahead` PR1); Typeahead adds no listener of
  its own.

## Accessibility contract

Combobox, listbox, option, live-region, and dismissal semantics are
`component:BaseTypeahead`'s.

- **AR1 — One field.** The input is named by the Field label (and a caller
  `aria-labelledby` after it) and described by the description and status; the
  combobox exposes the resolved required state as `aria-required` and an error
  status as `aria-invalid`, keeping a caller's own values when the field's state
  is off.
- **AR3 — Token button name.** In token mode, while a Token shows, its button
  is the Tab stop and is named by the field label (or a caller
  `aria-labelledby`) and the value.
- **AR4 — Inline focus.** In inline mode the named combobox is the field’s Tab
  stop with or without a selected value. It retains the visible focus indicator,
  required/error state and description association. The listbox and
  active-descendant rules are unchanged.
- **AR2 — Hidden input behind a Token.** While a Token shows, the collapsed
  input is out of the Tab order, so Tab reaches the Token's controls and moves
  on (FR8).

## Design relationships

| Anatomy or state              | Design requirement                                                                                                   | Representation authority       | Hierarchy role    | Component contract |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------ | ----------------- | ------------------ |
| Field                         | Provides the label and optional supporting content outside InputGroup; omitted inside InputGroup.                    | Field component                | Supporting        | FR1, FR6           |
| Input surface                 | Paints the control around the editable input or selected token.                                                      | Current source and public docs | Prominent         | FR1, FR2           |
| Icon-rendered start icon      | Presents a semantic or component icon through Icon.                                                                  | Icon component                 | Supporting        | FR6                |
| Caller-rendered start content | Presents arbitrary caller content directly in the input surface's start slot.                                        | Caller-supplied content        | Context-dependent | FR6                |
| Selected token                | In token mode, presents the selected value outside edit mode through Token.                                          | Token component                | Prominent         | FR1, FR6           |
| Spinner                       | Indicates a search in flight, at the end of the input surface.                                                       | Spinner component              | Supporting        | FR6                |
| Clear button                  | Removes the selected value through the shared field clear action.                                                    | Field component                | Supporting        | FR6                |
| Status icon                   | Trailing status icon (attached, tooltip); a button under `tooltip`.                                                  | Field component                | Supporting        | FR6, FR15          |
| Popup surface                 | The layer the Dropdown opens in; carries `typeahead-popup` beside `popover`.                                         | Current source and public docs | Supporting        | FR2                |
| Dropdown                      | Paints the anchored listbox surface containing results or Empty state.                                               | Current source and public docs | Prominent         | FR2                |
| Empty state                   | Presents the no-results message after a completed empty search.                                                      | Current source and public docs | Prominent         | FR2                |
| Result row                    | Owns option semantics, interaction, highlight, selection styling, and keyboard index for every result.               | Current source and tests       | Prominent         | FR3, FR4, FR13     |
| Default item content          | Presents the standard TypeaheadItem label and optional supporting content inside a Result row.                       | TypeaheadItem component        | Prominent         | FR2, FR4           |
| Caller-rendered item content  | Presents custom `renderItem` or `item.element` content inside the stable Result row.                                 | Caller-supplied content        | Context-dependent | FR3, FR4, FR6      |
| Result group heading          | Labels a visible group of Result rows.                                                                               | Current source                 | Supporting        | FR5                |
| Selected result state         | Presents selected row weight and a trailing check; reached through the `typeahead-option` target's `selected` state. | Current source                 | Supporting        | FR5, FR13          |

`typeahead-option` is on the stable outer Result row, which owns interaction and
state for both default and custom content, and reflects its size and its
`highlighted` and `selected` states (FR13); `typeahead-item` is on the default
inner TypeaheadItem content only. Group headings are untargeted (OQ1).

### Theming anatomy

<!-- anatomy-theming:v1 -->

```json
{
  "Field": {"delegatesTo": {"owner": "component:Field", "target": "field"}},
  "Input surface": {"target": "typeahead"},
  "Icon-rendered start icon": {
    "delegatesTo": {"owner": "component:Icon", "target": "icon"}
  },
  "Caller-rendered start content": {
    "none": {
      "reason": "intentional: Arbitrary ReactNode content is caller-owned and receives no Typeahead target."
    }
  },
  "Selected token": {
    "delegatesTo": {"owner": "component:Token", "target": "token"}
  },
  "Spinner": {
    "delegatesTo": {"owner": "component:Spinner", "target": "spinner"}
  },
  "Clear button": {
    "delegatesTo": {
      "owner": "component:Field",
      "target": "input-clear-button"
    }
  },
  "Status icon": {
    "delegatesTo": {
      "owner": "component:Field",
      "target": "input-status-icon"
    }
  },
  "Popup surface": {"target": "typeahead-popup"},
  "Dropdown": {"target": "typeahead-dropdown"},
  "Empty state": {"target": "typeahead-empty-state"},
  "Result row": {"target": "typeahead-option"},
  "Default item content": {"target": "typeahead-item"},
  "Caller-rendered item content": {
    "none": {
      "reason": "intentional: Custom renderItem and item.element content is caller-owned and does not receive the standard TypeaheadItem target."
    }
  },
  "Result group heading": {
    "none": {
      "reason": "reachability-gap: No current public target reaches the visible result-group heading."
    }
  },
  "Selected result state": {"target": "typeahead-option"}
}
```

## Family and system relationships

- `spec:AST-092` incremental search results reach Typeahead through
  BaseTypeahead; Typeahead adds no props for them.
- `architecture:component-theming-surface` owns anatomy qualification, local
  target mapping, delegation, and factual `none` dispositions.
- `architecture:layer-runtime` owns the current Popover host, positioning,
  outside-press dismissal, and visibility reconciliation used by the Dropdown.
- `family:overlay-dismissal` owns shared Escape and platform-close ordering;
  Typeahead participates through its composed Popover owner.
- Field, Token, and Icon retain ownership of their delegated targets and
  presentation.

## Verification map

| Contract            | Verification                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Representative states                                                                                                                                      | Mutation or failure expectation                                                                                                                                                                                                                            | Audit section                   |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| FR1, FR6            | `Typeahead.test.tsx` Typeahead rendering cases ("renders with label", "renders description text", "shows required indicator", "renders error status message", "shows selected value as a token", "shows clear button when hasClear and value is selected") and value-lane cases                                                                                                                                                                                                                                                                                                   | Standalone; selected; clear; status                                                                                                                        | A missing Field part, Token, or clear button fails. Evidence gap: no test asserts that the InputGroup path omits the Field, or the Spinner and Icon delegation.                                                                                            | `audit:Typeahead/anatomy`       |
| FR2                 | `Typeahead.test.tsx` "exposes the empty state as a themeable target"; `TypeaheadItem.test.tsx`; `themingTargets.test.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Empty search; default item                                                                                                                                 | A missing empty-state target fails; a rendered class absent from the documented targets fails. Evidence gap: no test asserts the `typeahead`, `typeahead-dropdown`, or `typeahead-item` placement.                                                         | `audit:Typeahead/theming`       |
| FR3, FR4, FR5       | `TypeaheadItem.test.tsx` "renders item.element raw in place of the label layout"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Default and caller content                                                                                                                                 | `item.element` that keeps the default layout fails. Evidence gap: no test asserts the untargeted group heading.                                                                                                                                            | `audit:Typeahead/theming`       |
| FR7                 | `Typeahead.test.tsx` disabledMessage cases, including "keeps its tab stop when disabled without a reason" and "drops a search answer that arrives after the field became disabled"; `Typeahead.disabled.a11y.chromium.spec.ts` "Tab reaches the disabled field, which rings and stays read-only"                                                                                                                                                                                                                                                                                  | Disabled with and without a reason                                                                                                                         | A reason not linked from the input, a disabled input without a Tab stop, typing or selecting while disabled, or a search answer that lands after disabling fails. Evidence gap: no test asserts that caller handlers are skipped while disabled.           | `audit:Typeahead/accessibility` |
| FR8, ORD1, AR2, AR3 | `Typeahead.test.tsx` edit-mode and collapsed-input tab-order cases; "hides the list on the first Escape, then restores the Token and focuses its button"; "does not exit edit mode on a composing Escape (IME)"; "calls onChange with null when clear button is clicked"; "does not show clear button when hasClear is false"; "names the token button, the Tab stop while a value shows, by the field label and the value", "names the token button with a caller aria-labelledby as the input is named"                                                                         | Token, edit, blur, clear; Tab order                                                                                                                        | A Token that does not enter edit mode, an input left in the Tab order behind a Token, a composing Escape that leaves edit mode, a clear that does not send `null`, or a token button not named by the label and value fails.                               | `audit:Typeahead/behavior`      |
| FR9, AR1            | `Typeahead.fr10.test.tsx` props-type case; `Typeahead.test.tsx` "forwards DOM props and ref to the combobox input while preserving edit and blur behavior", "forwards DOM props and ref to the input inside InputGroup, with control* on the surface", consumer key-handler cases, caller aria-labelledby cases, and end-controls cases; "exposes the resolved required state on the combobox (FormLayout FR5, AR2)", "marks the combobox invalid for an error status only (WCAG 4.1.2)", "keeps a caller's own aria-invalid and aria-required when the field's own state is off" | Standalone and grouped; key handlers; caller name                                                                                                          | A root styling prop, a dropped DOM prop or ref, a caller key handler that runs first or twice, a lost caller name, a missing `aria-required` or error `aria-invalid`, or end controls out of flow fails. Evidence gap: no test asserts the minimum height. | `audit:Typeahead/layout`        |
| FR10                | `component:BaseTypeahead` FR12's verification                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | —                                                                                                                                                          | —                                                                                                                                                                                                                                                          | —                               |
| FR11                | `BaseTypeahead.menu.test.tsx` "Typeahead forwards the menu and the handle"; `component:BaseTypeahead` FR13–FR16's verification                                                                                                                                                                                                                                                                                                                                                                                                                                                    | A dialog-role menu opened from the handle                                                                                                                  | A menu or handle that does not reach BaseTypeahead fails.                                                                                                                                                                                                  | —                               |
| FR12                | `Typeahead.test.tsx` "Backspace and Delete on the token" cases                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | With and without `hasClear`; disabled                                                                                                                      | A key that does not clear with `hasClear`, a clear without the announcement or without focus on the empty input, or a clear without `hasClear` fails.                                                                                                      | `audit:Typeahead/behavior`      |
| FR13                | `BaseTypeahead.test.tsx` "marks only the active option highlighted on its typeahead-option row"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Arrow navigation over several results                                                                                                                      | A row without the target, or a second highlighted row, fails.                                                                                                                                                                                              | `audit:Typeahead/theming`       |
| FR14                | `Typeahead.test.tsx` opening-query cases                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Opening query: empty field, selected value                                                                                                                 | A field that mounts empty, does not search the opening query, or drops its Token for the opening query fails.                                                                                                                                              | `audit:Typeahead/behavior`      |
| FR15                | `Typeahead.statusTooltip.test.tsx`; `TokenizerStatusTooltip.a11y.chromium.spec.ts` (Typeahead Status Variant Comparison story)                                                                                                                                                                                                                                                                                                                                                                                                                                                    | attached, detached, tooltip; keyboard focus, hover, click                                                                                                  | A tooltip status with no visible icon or reveal, a description naming an absent message box, a click on the info-tip that moves focus to the input, or a click on the plain icon that leaves focus on the page fails.                                      | `audit:Typeahead/status`        |
| FR16, FR17, AR4     | Evidence gap: no component or browser test covers inline selection, first edit, or an external value set during debounce or an in-flight search.                                                                                                                                                                                                                                                                                                                                                                                                                                  | Initial selection; pick by keyboard or tap; accepted `null`; external replacement.                                                                         | A Token, input remount, lost focus or name, automatic label search, lost first edit, or late result after external replacement fails.                                                                                                                      | —                               |
| FR18, FR19          | Evidence gap: no inline-mode test covers Clear, Escape ordering, stale picks by click, tap or Enter, form submission, or disable closing the menu.                                                                                                                                                                                                                                                                                                                                                                                                                                | Clear selection or draft; no Clear button; Escape with list open and then closed; stale rows; open list without an eligible highlight; disable while open. | Duplicate selection callbacks, consuming idle Escape, accepting a stale pick, submitting with an open list, losing the disabled Tab stop, or missing a close notification fails.                                                                           | —                               |
| PR1                 | Covered by `component:BaseTypeahead`'s rows; no test asserts the absence of Typeahead listeners (evidence gap)                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | —                                                                                                                                                          | —                                                                                                                                                                                                                                                          | `audit:Typeahead/behavior`      |
| Theming anatomy map | `scripts/check-knowledge.mjs`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Canonical anatomy and targets                                                                                                                              | Missing, extra, prefixed, stale, or unclassified mappings fail repository validation.                                                                                                                                                                      | `audit:Typeahead/theming`       |

## Current-state impact

- FR16 gap: a selected value outside edit mode shows as a Token; Typeahead
  has no `selectionBehavior` option to show it in the editable combobox.
- **Caller handlers while disabled (FR7).** A disabled Typeahead still runs
  caller click, pointer, and key handlers, against `spec:AST-085` FR2.

## Decision log

### DEC-1 — Inline single selection is opt-in

**Reference:** `component:Typeahead/DEC-1`

**Decider:** Pending approval from a current `.github/ENGOWNERS` member.

`selectionBehavior` chooses how a single selection is shown and edited. Inline
mode lets a person replace their selection without first opening a Token.
The default remains `token`. `component:BaseTypeahead` FR19 owns the shared
input and search behavior that supports inline mode.

Rejected: a second combobox, which would duplicate search, focus and option rules.

## Open questions

- **OQ1 — Should the Result group heading gain a public Typeahead target?**
  (`human-api`) Its current lack of reachability is not settled intent.

## Content boundary

This file does not duplicate consumer prop tables, examples, search algorithms,
implementation steps, or shared layer and theming rules. It links to their owners.
