---
schema_version: 3
template_version: 7
kind: component
id: component:PowerSearchFilterEditor
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, theming, accessibility]
verified_by:
  [
    packages/core/src/PowerSearch/PowerSearchFilterEditor.test.tsx,
    packages/core/src/PowerSearch/PowerSearchEditPopover.test.tsx,
    packages/core/src/PowerSearch/PowerSearch.missingProps.test.tsx,
    packages/core/src/PowerSearch/PowerSearchDateZone.test.tsx,
    packages/core/src/__tests__/hostDataAttributes.test.tsx,
    packages/core/src/PowerSearch/__tests__/PowerSearchFilterEditorAudit.a11y.chromium.spec.ts,
  ]
modules: []
families: []
design_specs: []
architecture:
  [
    architecture:public-component-api,
    architecture:react-component-runtime,
    architecture:component-test-sufficiency,
  ]
contributing: []
system_specs: []
---

# PowerSearchFilterEditor component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                              |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `PowerSearchFilterEditor` takes `PowerSearchEditorProps`: `config`, `filter`, `mode`, `onSave`, `onCancel`, and optional `saveButtonLabel`, `isReadOnly` and `timezoneID`. It is exported from `@astryxdesign/core` and its `./PowerSearch` subpath, and wraps the editor content PowerSearch's popover renders, for a builder's `components.Editor`. |
| Behavior                | It renders field and operator selectors, the value editor for the operator's value type, and a footer with Delete (edit mode only), Cancel and a save button. Enter saves, Escape cancels, and a built-in value editor's value control takes focus when it mounts (for a date or date-range value, the field's calendar button).                      |
| End-user impact         | People who reach this editor through a `components.Editor` override edit one filter from the keyboard or the pointer: they land on the value (on the calendar button for a date or date-range value), save with Enter or the save button, and leave with Escape or Cancel.                                                                            |
| Builder impact          | A builder who overrides `components.Editor` can render this component to reuse the default editor's controls, passing the same `config` as the PowerSearch it edits. PowerSearch's value-menu cap and a typed opening query do not reach it (FR12).                                                                                                   |
| Compatibility/readiness | Released default preserved; authority draft. FR11 gap: the component takes no `ref` and no `className`, `style` or `xstyle` (OQ1). FR12 gap: it cannot pass PowerSearch's value-menu cap or opening query (OQ2).                                                                                                                                      |
| Review checks           | Reject a lost field-keyed remount, a save from an IME composition Enter or from Enter on a focused button, a second save after a custom editor saved, a Delete in create mode or read-only, or a value control that does not take focus when it mounts.                                                                                               |
| Governing rules         | `component:PowerSearch` FR14, FR22, FR24–FR26, FR31; `architecture:public-component-api` INV5, INV8; `architecture:react-component-runtime` INV2, INV3a.                                                                                                                                                                                              |

This table is a review projection; the body below is authoritative.

## Intent

`PowerSearchFilterEditor` is the exported wrapper over the editor content
PowerSearch's popover renders for one filter. A builder renders it from a
custom `components.Editor` to reuse the default controls; PowerSearch itself
renders the content directly, and its bottom-sheet presentation uses its own
value step unless a `components.Editor` override is set
(`component:PowerSearch` FR14). The wrapper owns the editor's controls, its
keyboard model and its save and cancel calls. The PowerSearch that opens it
owns the surface around it: the popover or the bottom-sheet step, its name,
its width, and where focus goes when it closes.

## Compatibility and migration

- Released default preserved: yes.
- Compatibility class: none; this record states shipped behavior only.
- Controlled/uncontrolled behavior: the editor keeps its own draft of the
  filter, seeded from `filter` when it mounts (FR3).
- Migration decision: none. The `ref` and styling-input gap is OQ1; the value-menu cap and opening query gap is OQ2.

## Ownership boundary

**Owns**

- The field, operator and value controls, and the footer.
- The editor's draft of the filter and when it calls `onSave` and `onCancel`.
- The keyboard model inside the editor.
- Focus on the value control when it mounts.

**Does not own / non-goals**

- The popover or sheet around the editor, its accessible name, width and
  placement, and focus after it closes — owned by `component:PowerSearch`.
- Each value type's editor — owned by the PowerSearch value editors.
- The filter list and when a saved filter is committed — owned by
  `component:PowerSearch`.

## Public concepts

| Concept    | Closed values or states | Meaning                                                                          | Availability by variant/orientation/state | Default                                                                                                        | Owner                               | Stability | Invalid-value behavior                                                      |
| ---------- | ----------------------- | -------------------------------------------------------------------------------- | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ----------------------------------- | --------- | --------------------------------------------------------------------------- |
| mode       | `create`; `edit`        | Whether the filter exists; only `edit` offers Delete.                            | Always.                                   | required                                                                                                       | `component:PowerSearchFilterEditor` | released  | Required by the type.                                                       |
| save label | absent; caller string   | The save button's label.                                                         | Always.                                   | localized "Apply"                                                                                              | `component:PowerSearchFilterEditor` | released  | —                                                                           |
| read-only  | `false`; `true`         | The field, operator and value controls are disabled and Delete does not show.    | Always.                                   | `false`                                                                                                        | `component:PowerSearchFilterEditor` | released  | Boolean-constrained.                                                        |
| zone       | absent; IANA zone id    | The zone date values are read and saved in (`component:PowerSearch` FR25, FR26). | Date value types.                         | the UTC day for a date-only value (`component:PowerSearch` FR25); the viewer's zone for a date and time (FR26) | `component:PowerSearch`             | released  | Follows `component:PowerSearch` FR25.                                       |
| config     | the PowerSearch config  | The fields and operators the editor offers.                                      | Always.                                   | required                                                                                                       | `component:PowerSearchFilterEditor` | released  | Throws a development error when missing; a production build does not check. |

## Behavioral and layout contract

| ID   | Candidate invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Basis                                                                  | Draft review state |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ------------------ |
| FR1  | The editor renders a field selector named by the localized `@astryx.powersearch.editor.field` ("Field"), an operator selector named `@astryx.powersearch.editor.operator` ("Operator") when the field has at least one visible operator and has more than one operator or its operator takes a value, the value editor for the operator's value type, and a footer. A `nested` value type renders the nested editor in place of the operator and value controls. An `empty` value type renders no value editor and no footer (FR2).                                                                                                                                                                                                                                                                                                                                                | Current source and tests                                               | verify             |
| FR2  | The footer holds Delete when `mode` is `edit` and `isReadOnly` is not set, Cancel, and the save button labelled `saveButtonLabel` or the localized "Apply". The save button is disabled until the draft has an operator and a value. An operator whose value type is `empty` shows no footer.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Current source and tests                                               | verify             |
| FR3  | The editor keeps a draft of the filter, seeded from `filter` when it mounts. A `filter` with another `field` remounts the editor, so the draft restarts from it; a `filter` with the same field keeps the draft.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Current source and tests                                               | verify             |
| FR4  | Choosing a field sets that field's default operator and clears the value. Choosing an operator keeps the value when the new operator has the same value type, and clears it otherwise. Choosing a field or operator whose value type is `empty` saves that filter once, after the selector has closed. Re-choosing the current operator saves nothing; re-choosing the current field saves nothing when the draft already has that field's default operator, and otherwise resets to the default operator and saves when that operator's value type is `empty`.                                                                                                                                                                                                                                                                                                                    | Current source and tests; `architecture:react-component-runtime` INV2  | verify             |
| FR5  | Save calls `onSave` with the draft's field, operator and value. Delete calls `onSave(null)`. Cancel calls `onCancel`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Current source and tests                                               | verify             |
| FR6  | Enter inside the editor saves when the save button is enabled. Enter does not save during an IME composition, when a button has focus (that button acts), when a custom value editor already saved from the same key (`component:PowerSearch` FR31), or when a control inside the editor handled the Enter first, such as choosing an option in an open list. Escape calls `onCancel` unless a control inside the editor handled it first.                                                                                                                                                                                                                                                                                                                                                                                                                                         | Current source and tests; `component:PowerSearch` FR31                 | verify             |
| FR7  | For every value type except `nested` and `empty`, when the value editor mounts — when the editor opens, and when a field or operator change replaces it — its first element that is an input, button, textarea or select without the native `disabled` attribute, or that has a `tabindex` other than `-1`, gets focus one frame later; when the browser cannot focus that element (a hidden input, say), focus does not move. For every other built-in value editor that element is the value control, also in a read-only editor, where it stays focusable while disabled (`spec:AST-085` FR1); for a `date_absolute` or `date_range` value it is the field's calendar button, which for a range sits outside the Tab order. A ref callback on the value cell moves the focus; no Effect does. The `nested` editor and an `empty` operator have no value cell and move no focus. | Current source and tests; `architecture:react-component-runtime` INV3a | verify             |
| FR8  | With `isReadOnly`, the field, operator and value controls are disabled and Delete does not show. Cancel and the save button stay, except that an `empty` operator shows no footer (FR2).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Current source and tests                                               | verify             |
| FR9  | `timezoneID` reaches the value editors, which read and save date values in that zone (`component:PowerSearch` FR25, FR26).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `component:PowerSearch` FR25, FR26                                     | settled            |
| FR10 | A development build throws a development error when `config` is missing. The raw `config` is indexed before the controls read it, so they show field and operator labels.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Current source and tests                                               | verify             |
| FR11 | Host `data-*` attributes reach the editor's root element (`architecture:public-component-api` INV5). A public DOM component MUST accept `ref` (INV8). Implementation gap: the component takes no `ref`, and no `className`, `style` or `xstyle`; `PowerSearchEditorProps` is the props type every custom editor shares. Which element they name is OQ1.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `architecture:public-component-api` INV5, INV8                         | human decision     |
| FR12 | PowerSearch passes its `maxOperatorMenuItems` and, for a filter added from a typed query, that query to the editor content it renders. Implementation gap: `PowerSearchEditorProps` carries neither, so in a `components.Editor` override that renders this wrapper, the string and entity value menus keep their own cap of 10 suggestions instead of PowerSearch's `maxOperatorMenuItems`, and an editor that searches (a search source, an entity list, or an `enum_list` value's Tokenizer) does not open on the typed query. A text field still receives the typed text, as the value of the `filter` PowerSearch passes. Whether the wrapper takes them is OQ2.                                                                                                                                                                                                              | Current source                                                         | human decision     |

### Allowed variation

- **AV1 — Surface.** A `components.Editor` override that renders this wrapper
  shows it in PowerSearch's popover or in the bottom-sheet value step; the
  editor's controls and keyboard model do not change.
- **AV2 — Value type.** Each value type renders its own value editor.

### Representative states

| State     | Required invariant                                                                                                                                     | Allowed variation                                                     |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| edit      | Field, operator, value, Delete, Cancel, save; a built-in value editor's value control has focus (for a date or date-range value, its calendar button). | Any value type except `nested` and `empty`, which have no value cell. |
| create    | No Delete; the save button is disabled until the draft has an operator and value.                                                                      | Any value type except `empty`, which shows no footer.                 |
| read-only | Disabled field, operator and value controls; no Delete.                                                                                                | Cancel and save stay, except for an `empty` operator.                 |
| empty     | An `empty` operator saves on choice and shows no footer.                                                                                               | —                                                                     |

### Transformation and precedence order

- **ORD1 — Enter.** An IME composition first, then a focused button, then a
  custom editor's own save, then a control that handled the Enter, then the
  editor's save.

### Performance and resources

- **PR1 — No retained resource.** The editor adds no document or window
  listener, observer or Effect. The value cell's ref callback schedules one
  animation frame and cancels it when the cell unmounts.

## Accessibility contract

- **AR1 — Named controls.** The field and operator selectors are named by
  their localized labels, visually hidden; the value editor names its own
  controls.
- **AR2 — Keyboard.** Every action is reachable from the keyboard: Tab moves
  through the controls, Enter saves (FR6), and Escape cancels.
- **AR3 — Focus on open.** Except for `nested` filters and `empty` operators,
  focus lands on a built-in value editor's value control when the editor
  opens (FR7), so a person types the value first. For a `date_absolute` or
  `date_range` value it lands on the field's calendar button (FR7).

## Design relationships

No current design record governs component-local visual tuning. The controls
are the shared Selector and Button; the editor's layout uses spacing tokens and
a container query that wraps its control row below 400 px.

## Family and system relationships

- `component:PowerSearch` owns the surface around the editor, its width and
  name (FR1–FR9, FR24), read-only fields (FR22), date semantics (FR25, FR26)
  and custom editors' saves (FR31).
- `architecture:public-component-api` owns the `data-*` and `ref` requirements
  in FR11.
- `architecture:react-component-runtime` owns the rule that FR7's focus moves
  without an Effect (INV3a).

## Verification map

| Contract | Verification                                                                                                                                                                           | Representative states                                    | Mutation or failure expectation                                                                                    | Audit section                                 |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------- |
| FR1, AR1 | `PowerSearchFilterEditor.test.tsx` labels case; `PowerSearchFilterEditorAudit.a11y.chromium.spec.ts` open receipts                                                                     | Preset filters in light and dark, right to left          | A missing or unnamed field or operator selector fails.                                                             | `audit:PowerSearchFilterEditor/accessibility` |
| FR2, FR5 | `PowerSearchFilterEditor.test.tsx` save-label, save, cancel and mode cases; audit spec Cancel and Delete steps                                                                         | Edit and create; Cancel; Delete                          | A Delete in create mode, a Cancel that saves, or a Delete that keeps the filter fails.                             | `audit:PowerSearchFilterEditor/behavior`      |
| FR3      | `PowerSearchFilterEditor.test.tsx` remount cases                                                                                                                                       | A new field; the same field                              | A kept draft after a field change, or a lost draft on a value change, fails.                                       | `audit:PowerSearchFilterEditor/behavior`      |
| FR4      | `PowerSearchEditPopover.test.tsx` empty-operator and field-change cases                                                                                                                | Empty operator; field change                             | A double save, or a save on re-choosing the current choice, fails.                                                 | `audit:PowerSearchFilterEditor/behavior`      |
| FR6, AR2 | `PowerSearchEditPopover.test.tsx` Enter, IME, focused-button and custom-editor cases; audit spec Escape step                                                                           | Enter on a value; Enter on each button; Escape           | A save from a composition Enter or a focused button, a second save, or an Escape that keeps the editor open fails. | `audit:PowerSearchFilterEditor/accessibility` |
| FR7, AR3 | `PowerSearchFilterEditor.test.tsx` focus cases (open, a new `filter` field, a field chosen in the editor); audit spec open receipts, which open the editor content through PowerSearch | Open; a new `filter` field; a field chosen in the editor | Removing the focus move makes both fail.                                                                           | `audit:PowerSearchFilterEditor/accessibility` |
| FR8      | `PowerSearchFilterEditor.test.tsx` read-only case                                                                                                                                      | Read-only field                                          | An enabled field or operator selector, or a Delete, fails.                                                         | `audit:PowerSearchFilterEditor/behavior`      |
| FR9      | `PowerSearchDateZone.test.tsx`                                                                                                                                                         | Four host zones                                          | A value read or saved outside `timezoneID` fails.                                                                  | `audit:PowerSearchFilterEditor/behavior`      |
| FR10     | `PowerSearch.missingProps.test.tsx`; labels case                                                                                                                                       | Missing config; raw config                               | No development error, or field keys shown in place of labels, fails.                                               | `audit:PowerSearchFilterEditor/api`           |
| FR11     | `__tests__/hostDataAttributes.test.tsx`; evidence gap: nothing covers the missing `ref` and styling inputs, which the type omits                                                       | Host `data-*`                                            | A `data-*` attribute that does not reach the root fails.                                                           | `audit:PowerSearchFilterEditor/api`           |
| FR12     | Evidence gap: nothing covers the missing value-menu cap and opening query, which the type omits                                                                                        | —                                                        | —                                                                                                                  | `audit:PowerSearchFilterEditor/api`           |

## Decision log

No component-local decision.

## Open questions

- **OQ1 — Should the editor accept `ref`, `className`, `style` and `xstyle` on its root, and should `PowerSearchEditorProps`, which every custom editor shares, carry them?** (`human-api`)
- **OQ2 — Should `PowerSearchEditorProps` carry PowerSearch's value-menu cap and the typed opening query, so the wrapper matches the content PowerSearch renders?** (`human-api`)

## Content boundary

This file does not duplicate consumer prop tables/examples, current audit
results, implementation steps, or family/system rules. It links to their owners.
