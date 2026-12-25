---
schema_version: 3
template_version: 7
kind: component
id: component:NumberInput
authority: current
archive_reason: null
superseded_by: null
approved_by: imdreamrunner
approved_at: 2026-10-29
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, theming, accessibility]
verified_by:
  [
    packages/core/src/NumberInput/NumberInput.test.tsx,
    packages/core/src/NumberInput/NumberInput.fr10.test.tsx,
    packages/core/src/NumberInput/NumberInput.rejectedEntry.test.tsx,
    packages/core/src/NumberInput/numberInputCommit.test.ts,
    packages/core/src/NumberInput/numberParser.test.ts,
    packages/core/src/NumberInput/numberParser.docblock.test.ts,
    packages/core/src/NumberInput/__tests__/NumberInput.a11y.test.tsx,
    packages/core/src/NumberInput/__tests__/NumberInput.a11y.chromium.spec.ts,
    packages/core/src/NumberInput/__tests__/NumberInput.coarse-pointer.a11y.chromium.spec.ts,
    packages/core/src/InputGroup/InputGroup.test.tsx,
  ]
modules: []
families: [family:input-fields]
design_specs: [design:reduced-motion]
architecture:
  [
    architecture:icon-resolution-and-component-slots,
    architecture:component-size-cascade,
    architecture:component-theming-surface,
    architecture:internationalization,
    architecture:public-component-api,
  ]
contributing: []
system_specs:
  [
    spec:AST-085,
    spec:AST-086,
    spec:AST-102,
    spec:AST-117,
    spec:AST-118,
    spec:AST-085/FR2,
  ]
---

# NumberInput component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                       |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | NumberInput is a controlled numeric field with Field props, size, status, `min`, `max`, `step`, `isIntegerOnly`, `formatValue`, `units`, `entryErrorBehavior`, `onEntryErrorChange`, `isLoading`, `changeAction`, steppers, wheel stepping, clear, disabled and read-only states, and input-family part props. |
| Behavior                | A text-backed `spinbutton`; a typed draft commits on blur or Enter, parsed for the locale and clamped to the range. Arrow keys, the wheel, and the steppers step on a grid and commit at once (FR5; the steppers hide under a coarse primary pointer).                                                         |
| End-user impact         | Coarse-pointer users enter numbers directly, because the compact steppers hide under a coarse primary pointer (FR5, DEC-1). Keyboard stepping remains available. A rejected entry shows a message and is announced, never while unfinished; disabled fields remain reachable; read-only is not announced.      |
| Builder impact          | Numeric callbacks remain unchanged, and existing NumberInput calls need no source or configuration migration; `entryErrorBehavior` and `onEntryErrorChange` are optional new props. A theme styles the stepper buttons through `number-input-stepper` and its `direction` state (FR17).                        |
| Compatibility/readiness | Hiding the steppers under a coarse primary pointer is non-breaking: numeric values, validation, direct entry, and keyboard stepping remain supported (FR5). The read-only exposure and reduced-motion clear-button gaps remain listed under Current-state impact.                                              |
| Review checks           | Reject loss of the steppers when requested under a fine pointer, or steppers shown under a coarse primary pointer (FR5, DEC-1), per-keystroke `onChange`, an unparsable commit, an off-grid or out-of-range step, a disabled field that leaves the tab order or submits, or stepping during IME composition.   |
| Governing rules         | FR5, AR4 and DEC-1 own stepper availability by pointer; `family:input-fields` FR3, FR4, FR8–FR11; `spec:AST-085` FR1–FR3, FR6; `spec:AST-086` FR3, FR4; `spec:AST-017` FR1, FR3, FR7; `architecture:internationalization`; `design:reduced-motion` DR1.                                                        |

This table is a review projection; the body below is authoritative.

## Intent

NumberInput collects one number. It owns locale-aware parsing, the draft and
commit policy, range clamping, stepping, formatted display, and the numeric
field's adaptation to Field and InputGroup under `family:input-fields`.
Consumer usage lives in `NumberInput.doc.mjs`.

## Compatibility and migration

- Released default preserved: `yes`; `step={1}`, wheel stepping on, no
  steppers, no clear, `size="md"`, `statusVariant="attached"`,
  `entryErrorBehavior` behaving as `'complete'`, the shipped behavior
- Compatibility class: non-breaking presentation adaptation; public prop
  names, types, exports, numeric values and callbacks, validation, direct entry,
  and keyboard stepping remain unchanged under `spec:AST-017` FR3's numeric-stepper
  presentation rule; `entryErrorBehavior` is additive (FR14, `spec:AST-117`);
  an unfinished draft shows no rejection, a draft that does not parse stays on
  blur while a form still posts the committed number, or the proposed number
  while a `changeAction` is pending (FR6), and a rejection
  shows a message (FR15, FR16): an accessibility behavior fix that ships in a
  patch (`spec:AST-017` FR53, `spec:AST-118`); `onEntryErrorChange` is additive
- Controlled/uncontrolled behavior: controlled only; `value` (`number`, `null`,
  or `undefined`) is the committed value, and NumberInput keeps only an
  uncommitted text draft of its own and, while a `changeAction` is pending, the
  proposed number (FR6)
- Migration decision: no caller source or configuration migration; numeric
  input functionality remains available through direct entry and keyboard
  stepping, and the stepper aids show under a fine pointer and hide under a
  coarse primary pointer (FR5, DEC-1)

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The text-backed spinbutton and its numeric ARIA values.
- Locale-aware parsing, draft validity, and the commit, clear, or revert
  decision.
- Stepping by keyboard, wheel, and steppers, and the stepping grid.
- Formatted display at rest and the form value it submits.
- Units text, the invalid-entry announcement, and the steppers.
- The stepper icon's `numberInput:stepperDown` extension key, which
  `architecture:icon-resolution-and-component-slots` hands to NumberInput.
- Disabled, disabled-reason, and read-only behavior; the `number-input`
  target; its grouped adaptation.
- Marking its frame for the touch press check. NumberInput writes the private
  attribute `data-astryx-field-frame` only through its owner module,
  `packages/core/src/privateAttributes/fieldFrame.stylex.ts`
  (`architecture:public-component-api` INV23). The press check reads the mark
  and measures the frame as the entry's visible box (`spec:AST-094` FR42).

**Does not own / non-goals**

- Label, description, label icon, label tooltip, status message placement, and
  `width` — owned by Field under `family:input-fields` (shared owner section).
- The clear button's own rendering and tooltip — owned by the shared clear
  control (`family:input-fields` FR11).
- InputGroup row geometry — owned by InputGroup under `family:input-fields`
  (shared owner section).
- The parser and commit helpers — internal; other components reuse them but
  they are not public.

## Public concepts

| Concept              | Closed values or states     | Meaning                              | Availability by variant/orientation/state   | Default                                           | Owner                   | Stability | Invalid-value behavior                                                                                                    |
| -------------------- | --------------------------- | ------------------------------------ | ------------------------------------------- | ------------------------------------------------- | ----------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------- |
| Range                | `min`, `max`, each optional | Inclusive bounds a commit clamps to. | Always.                                     | unbounded                                         | `component:NumberInput` | Stable    | `min` above `max` (after integer rounding): no number commits; Enter and blur keep every draft, rejected as `outOfRange`. |
| Step                 | positive finite number      | Stepping increment.                  | Arrow keys, wheel, steppers.                | `1`                                               | `component:NumberInput` | Stable    | A missing, non-positive, non-finite, or (integer-only) fractional step becomes `1`.                                       |
| Integer only         | off, on                     | Only whole numbers parse and commit. | Always.                                     | off                                               | `component:NumberInput` | Stable    | A fractional draft is invalid.                                                                                            |
| Draft                | none, valid, invalid        | Uncommitted typed text.              | While editing.                              | none                                              | `component:NumberInput` | Stable    | Not applicable.                                                                                                           |
| entry error behavior | `complete`, `blur-or-enter` | When its own rejections show.        | Typed drafts.                               | the nearest FormLayout's default, else `complete` | `spec:AST-117`          | Stable    | TypeScript rejects other values.                                                                                          |
| Clearable            | off, on                     | Whether the value may become `null`. | Widens `onChange` to accept `null` when on. | off                                               | `component:NumberInput` | Stable    | Not applicable.                                                                                                           |
| Entry error          | `NumberInputEntryError`     | The revealed rejection, for the app. | Through `onEntryErrorChange`.               | `null`                                            | `spec:AST-118`          | Proposed  | Kinds: `unreadable`, `fractional` (integer-only), `outOfRange` (`min` above `max`).                                       |
| Size                 | `sm`, `md`, `lg`            | Control height.                      | Always.                                     | Inherited size, else `md`                         | `family:input-fields`   | Stable    | TypeScript rejects other values.                                                                                          |

### Contract block

This record's contract, in the vocabulary of `architecture:component-contracts`. `pnpm check:contracts` validates it.

```astryx
component: NumberInput
cites:
  - FR1
  - FR5
  - FR7
  - FR8
  - AR1
  - AR4
  - AV1
  - FR6
  - FR13
  - FR17
  - ORD2
  - ORD3
  - PR1
  - FR3
  - FR11
  - FR14
  - FR15
  - ORD1
  - FR18
outcome:
  role: spin-button
  name: visible-label
  described_by: visible-label
  actions: [increment, decrement]
  sequential: adjust
  states: [disabled, invalid, busy]
parts:
  root: {}
  label text: {filled_by: label}
  control:
    reflects:
      readonly: {set: prop.isDisabled}
  units: {filled_by: units}
  clear: {}
  decrement: {}
  increment: {}
  description:
    filled_by: description
    marks: [describes]
props:
  label: {type: text, required: true, doc: Names the field.}
  value:
    type: number
    required: true
    doc: The committed number, or empty (controlled).
  onChange:
    type: callback(number)
    required: true
    doc: Each committed number (a step commits at once).
  changeAction:
    type: callback(number awaitable)
    doc: Async change after onChange; the field shows the proposed number until it settles (FR18).
  isLoading:
    type: boolean
    default: false
    doc: 'Busy: the field''s busy state (FR18).'
  min: {type: number, doc: The lowest number.}
  max: {type: number, doc: The highest number.}
  step: {type: number, default: 1, doc: The step grid; one by default (FR4).}
  hasNumberSteppers:
    type: boolean
    default: false
    doc: − and + buttons, under a fine pointer (FR5).
  units: {type: text, doc: Text after the number; part of the description (FR7).}
  isIntegerOnly: {type: boolean, default: false, doc: Whole numbers only.}
  hasClear:
    type: boolean
    default: false
    doc: A clear button while there is a value (FR8).
  isWheelEnabled: {type: boolean, default: true, doc: The wheel steps the focused field.}
  isReadOnly:
    type: boolean
    default: false
    doc: Keeps and submits its value; no stepping (FR10).
  isDisabled:
    type: boolean
    default: false
    doc: Focusable, exposed disabled, inert, dimmed.
  size: {type: 'enum[sm,md,lg]', default: md, doc: Control size.}
  isLabelHidden: {type: boolean, default: false, doc: The label only names.}
  description: {type: text, doc: Describes the field.}
  placeholder: {type: text, doc: Shown while empty.}
  formatValue:
    type: function(number->string)
    doc: The number as shown at rest (FR6).
  status:
    type: named(NumberInputStatus:record{type:enum[error,warning,success],message?:string})
    doc: Field status.
  entryErrorBehavior:
    type: enum[complete,blur-or-enter]
    doc: When a rejected entry shows (FR14).
offers:
  value-adjustment:
    - assistive-adjust
    - rotary
    - step-keys
    - engage-then-step
    - page-keys
    - spoken-set
  text-entry:
    - physical-keys
    - scan-keyboard
    - touch-keyboard
    - dictation
    - character-wheel
    - handwriting
    - grid-keyboard
    - handoff
  focus-indication: [focus-ring-on-keys, focus-invert, no-focus-indication]
  tip-trigger: [tip-hover-focus, tip-hover, tip-focus, tip-always, tip-described-only]
  tip-presentation: [tip-overlay, tip-inline, tip-announced]
uses:
  entry-error-mode:
    part: root
    bind: {}
  number-draft:
    part: control
    bind:
      value: prop.value
      min: prop.min
      max: prop.max
      integer: prop.isIntegerOnly
      clearable: prop.hasClear
      disabled: prop.isDisabled
axes:
  - {label: text entry, role: text-entry}
  - label: value
    role: value-adjustment
    available:
      any:
        - {set: device.intent.adjust-step}
        - {set: device.intent.adjust-continuous}
        - all:
            - {set: device.intent.move-focus}
            - {set: device.intent.activate}
        - {set: device.assistive-tech}
        - {set: device.fine-pointer}
    allow:
      mapping: [stepped, relative-continuous]
  - {label: focus, role: focus-indication}
  - label: tooltip
    role: tooltip
    allow:
      tip-touch: ['off']
```

### Number draft module block

The behavior this component composes, in the vocabulary of `architecture:component-contracts`: the ports its contract binds and the host events the module takes. Only this component uses it.

```astryx
module: number-draft
ports:
  value: {type: number, doc: The value the component binds.}
  min: {type: number, doc: The min the component binds.}
  max: {type: number, doc: The max the component binds.}
  integer: {type: boolean, doc: Fractions are rejected.}
  clearable: {type: boolean, doc: An empty draft clears the value.}
  disabled: {type: boolean, doc: The disabled the component binds.}
```

## Behavioral and layout contract

| ID   | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Basis                                                                  |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| FR1  | The input is a native text input with `role="spinbutton"`, `inputMode` `numeric` when integer-only and `decimal` otherwise, `aria-valuemin` and `aria-valuemax` from the range, `aria-valuenow` from the committed `value`, or from the proposed number while a `changeAction` is pending, and `aria-valuetext` set to the formatted value when `formatValue` is supplied.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Current tests                                                          |
| FR2  | Typing changes only a draft; `onChange` is not called while typing. A draft is valid when it parses for the active locale (grouping, decimal separator, digit script, and sign), meets integer-only, and the field's `min` is not above its `max`; a number outside an ordinary range is valid and clamps at commit (FR3). An invalid draft shows its rejection as FR15 states, through a persistent assertive region where no status shows it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `spec:AST-086` FR3; `architecture:internationalization`; current tests |
| FR3  | On blur the draft resolves once: an empty draft clears (`onChange(null)` when clearable and a value exists) or reverts, and the draft ends; an unparsable or wrong-kind draft, or any number when `min` is above `max`, stays in the field with its rejection (FR15); otherwise the number clamps to the range, commits with `onChange(number)` when it differs from `value`, or from the proposed number while a `changeAction` is pending (FR6), and the draft ends. Enter resolves a valid draft the same way and clears an empty draft when clearable. Enter commits nothing for an empty draft without `hasClear`, which stays in the field and is not marked invalid, or for an unparsable or wrong-kind draft, or any draft when `min` is above `max`, which stays in the field and shows its rejection (FR15). Enter ends the draft only when its commit clamped. In a field that is not disabled, every Enter outside composition then calls `onEnter`, whatever it committed. A new `value` that the caller passes in the same update as any Enter or blur that keeps the rejection, as Table's inline filter does when it restores its value, does not replace the kept draft, so the rejected text and its message stay; a later new `value` replaces it (FR6). | Current tests; `spec:AST-118` FR4                                      |
| FR4  | ArrowUp and ArrowDown without modifiers, the wheel over the focused input (when `isWheelEnabled`), and the steppers step by one grid position and commit at once. The grid starts at `min` (when it suits integer-only) or 0. From an empty field or an emptied draft, up goes to `min` or 0 and down to `max` or 0. Results round to the finer of the step's and the grid start's precision (at most 12 decimal places), clamp to the range, and never leave integer-only; a stepper that cannot move does nothing, while an arrow or wheel step that cannot move still ends the draft, committing a valid draft's number and dropping an unparsable one. A caller `onKeyDown` that prevents an arrow cancels that step. A wheel step stops the page from scrolling; otherwise the page scrolls.                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Current tests                                                          |
| FR5  | With `hasNumberSteppers`, increment and decrement buttons render at the end of the control under a fine pointer. Under a coarse primary pointer they are hidden from layout and the accessibility tree at every viewport width, with no opt-out, and the control keeps its normal themed end padding: two stacked compact buttons are too small to tap reliably, which is the input reason `architecture:public-component-api` INV32 asks for (DEC-1). Direct numeric entry and keyboard stepping remain available. When shown, the buttons are outside the tab order, are named with the localized increment and decrement phrases and the label, keep focus on the input when pressed, and expose `aria-disabled` when stepping that way cannot move or the field is disabled or read-only. Holding a stepper with a mouse or a pen repeats the step, the first repeat after 0.5 s and then faster; each repeated value shows as the field's draft, and the field commits once, through `onChange`, when the hold ends by release or pointer cancel. A single click steps and commits at once.                                                                                                                                                                            | `spec:AST-085` FR1, FR2; current tests                                 |
| FR6  | With `formatValue`, the input shows the formatted committed value at rest and the plain locale-formatted number while focused. With `formatValue`, the form value is submitted from a hidden input carrying the raw committed number, and the visible input has no `name`. Without it, the visible input carries `name` and a form posts its text, a draft that Enter submits included; while blur keeps a rejected draft (FR3, FR15), a hidden input carries `name` with the committed number as the field shows it on the latest stable release (the plain number while unfocused, the plain locale-formatted number while focused) and the visible input carries none, until the person edits the draft or a new `value` replaces it (`spec:AST-118` FR4). While a `changeAction` is pending, the input and the submitted form value use the proposed number in place of the committed one, with or without `formatValue` (`family:input-fields` FR6).                                                                                                                                                                                                                                                                                                                   | Current tests; `spec:AST-118` FR4                                      |
| FR7  | `units` renders as secondary text after the input and is part of the input's description.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Current tests                                                          |
| FR8  | With `hasClear`, a clear button shows while `value`, or the proposed number while a `changeAction` is pending, is not `null` and the field is editable. Activating it calls `onChange(null)`, drops the draft, and focuses the input as TextInput's clear does. The clear button is a ghost small `component:Button`, so its press scale MUST NOT apply under reduced motion (`design:reduced-motion` DR1). Implementation gap: it still scales under reduced motion.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `family:input-fields` FR11; current tests                              |
| FR9  | NumberInput is disabled when its own `isDisabled` or an enclosing InputGroup's `isDisabled` is true; an enabled group never re-enables a field that disables itself (`spec:AST-085` FR7). Disabled: `aria-disabled="true"` and `readOnly` on the input, a kept tab stop, no submitted value, no draft commit (a draft in progress is dropped), no stepping by any route, no caller handlers other than focus and blur, Enter cancelled, the clear button hidden, the control dimmed, and a keyboard focus ring. With `disabledMessage`, a reason tooltip opens on hover and keyboard focus and describes the input.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `spec:AST-085` FR1–FR3, FR6; `family:input-fields` FR4; current tests  |
| FR10 | Read-only: `readOnly`, full opacity, still submitted, no edits, and no stepping by keyboard, wheel, or steppers; the wheel then scrolls the page. Disabled wins when both are set.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Current tests                                                          |
| FR11 | Arrow and Enter keys that belong to an IME composition neither step nor commit.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Current tests                                                          |
| FR12 | Field composition, InputGroup adaptation, status presentation, start icon, click-to-focus, size and iOS text floor, and the prop targets match `component:TextInput` FR1, FR9, FR11–FR13, including its implementation gaps (an error status without text, the color-only `detached` status, and the grouped description), plus a `labelIcon` passed to Field.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `family:input-fields` FR3, FR8–FR10; current tests                     |
| FR13 | The control box carries `astryx-number-input` with `data-size`, `data-status`, `data-disabled`, and `data-readonly`. A theme `padding` in any spelling on `number-input` pads the control box and the stepper column together.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `architecture:component-theming-surface`; current tests                |
| FR14 | Its own rejections follow `entryErrorBehavior` (`spec:AST-117` FR1, FR2). A typed number is complete only at commit, so under either value the field marks and announces no rejection while the person types, and Enter or blur reveals the draft's current rejection, its signals together and announced once, as FR15 states (`spec:AST-117` FR3, FR4); a number that FR3 clamps reveals no rejection. A revealed rejection clears as soon as the draft is valid or empty (`spec:AST-117` FR5). Because both values behave the same, the field reads no `FormLayout` default.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `spec:AST-117` FR1–FR6; source and tests                               |
| FR15 | Its own rejections follow `spec:AST-118`. A typed number is complete only at commit, so while the person types it marks, shows, and announces nothing, whatever the draft (`spec:AST-118` FR1–FR3). At Enter or blur, a draft that does not parse, a fraction when integer-only, or any number when `min` is above `max` stays with its rejection, and after blur a form posts the committed value, or the proposed number while a `changeAction` is pending (FR6; `spec:AST-118` FR4); a number outside an ordinary range clamps and commits (FR3). Standalone, a rejection shows the invalid-number message as the error status unless FR16 shows a caller's, sets `aria-invalid`, colors the text secondary, and announces once; in an InputGroup it sets `aria-invalid`, and its message shows as the group's status as `component:InputGroup` FR7 states, unless FR16 puts a caller's `error` status in its place. It clears when the draft is valid or empty (`spec:AST-118` FR5, FR6).                                                                                                                                                                                                                                                                               | `spec:AST-118` FR1–FR6; current tests                                  |
| FR16 | A caller `error` status with a message always shows in place of the field's message; an `error` status without one, or a `warning` or `success` status, never replaces a rejection's message. While the caller's error shows, `aria-invalid` stays set, and the alert announces the rejection's message once, or with the callback the caller's (`spec:AST-118` FR7). `onEntryErrorChange` receives a `NumberInputEntryError` when the revealed rejection changes, and `null` when it ends: `kind` is `unreadable`, `fractional`, or `outOfRange`; `text` is the typed text; `value` is its number, for `fractional` and `outOfRange`. Typing, Enter, blur, a new `value`, `min`, `max`, or `isIntegerOnly`, and disabling each report a change; an unchanged rejection never reports again; unmounting with one standing reports `null` (`spec:AST-118` FR8).                                                                                                                                                                                                                                                                                                                                                                                                              | `spec:AST-118` FR7, FR8; current tests                                 |
| FR17 | Each stepper button carries `number-input-stepper` and reflects `data-direction` as `increment` or `decrement` (DEC-2). The target is a class and an attribute and sets no style.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Current source and `themeIndicatorSeams.test.tsx`                      |
| FR18 | `isLoading` shows the field's busy state and `changeAction` runs after `onChange` in a transition with the proposed number shown until it settles, as `family:input-fields` FR5 and FR6 describe; both are regular props, loaded with NumberInput (DEC-3).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `family:input-fields` FR5, FR6; DEC-3                                  |

### Allowed variation

- **AV1 — Number formatting.** `formatValue` may return any text; the
  committed value stays numeric.
- **AV2 — Theme padding.** Themes may change `number-input` padding; the
  steppers follow it.

### Representative states

| State                | Required invariant                                                                                                                               | Allowed variation |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------- |
| At rest, formatted   | Formatted text; `aria-valuetext`; hidden raw form value.                                                                                         | Format.           |
| Focused              | Plain locale number, ready to edit.                                                                                                              | Locale.           |
| Invalid draft        | As in FR15: error status; `aria-invalid`; one announcement, with the repeat `spec:AST-118` AR2 states inside an InputGroup; kept; no `onChange`. | —                 |
| Out-of-range commit  | Clamped value committed on blur or Enter.                                                                                                        | —                 |
| Stepper at the bound | That stepper `aria-disabled`; stepping does nothing.                                                                                             | —                 |
| Disabled with reason | Focusable; read-only; not submitted; no stepping; reason tooltip.                                                                                | —                 |

### Transformation and precedence order

- **ORD1 — Typed commit.** Trim → empty check → locale parse → integer check →
  range check (`min` rounded up and `max` rounded down when integer-only) →
  clamp → commit if changed.
- **ORD2 — Step.** Current number (the draft if valid; an emptied draft steps
  from empty, FR4; otherwise `value`, or the proposed number while a
  `changeAction` is pending, FR6) → next grid position → round to the finer
  of the step's and the grid start's precision → clamp → integer check.
- **ORD3 — Availability.** Disabled, then read-only, then editable.

### Performance and resources

- **PR1 — One wheel listener.** Each mounted input with wheel stepping on
  holds one non-passive wheel listener on itself; it acts only while that
  input has focus.

## Accessibility contract

- **AR1 — Spinbutton.** FR1; the committed value, or the proposed value while a save is pending, not the draft, is exposed.
- **AR2 — Invalid entry.** A rejected draft shows its message, sets
  `aria-invalid`, and is announced once, together, as FR15 states, and blur
  keeps it, so an entry is never discarded without a message (WCAG 2.2 1.4.1,
  3.3.1). With a caller `error` status, that status shows, and the rejection
  sets `aria-invalid` and is announced once (FR16). Inside an InputGroup, the
  rejection sets `aria-invalid`, and its message shows as the group's status,
  as FR15 states (`spec:AST-118` FR5); the group's status can announce it once
  more, as `spec:AST-118` AR2 states.
  Under `entryErrorBehavior="blur-or-enter"`, the announcement waits for Enter
  or blur (FR14).
- **AR3 — Disabled.** FR9 satisfies `spec:AST-085` FR1, FR5, and FR6.
- **AR4 — Steppers.** The stepper buttons are available under a fine pointer and
  hidden under a coarse primary pointer at every viewport width (FR5, DEC-1);
  direct numeric entry remains available, and arrow keys provide keyboard
  stepping on every pointer type (FR4).
- **AR5 — Read-only exposure.** A read-only NumberInput MUST expose its
  read-only state to assistive technology (WCAG 2.2 4.1.2). Implementation gap:
  the spinbutton exposes no read-only state.

## Design relationships

| Anatomy or state | Design requirement                                                                                                    | Representation authority | Hierarchy role | Component contract |
| ---------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------ | -------------- | ------------------ |
| Input            | Numeric text; secondary color while a rejection shows (FR15).                                                         | Current source and tests | Prominent      | FR2                |
| Units            | Secondary text after the number.                                                                                      | Current source and tests | Supporting     | FR7                |
| Steppers         | Stacked at the end under a fine pointer; hidden under a coarse primary pointer, with normal themed end padding (FR5). | FR5; DEC-1               | Supporting     | FR5, FR13          |

`design:reduced-motion` governs the clear button's press scale (FR8); no other
design record governs NumberInput. The control box carries `number-input`;
the consumer anatomy names no control-box part, so this record carries no
anatomy-theming map.

## Family and system relationships

- `family:input-fields` owns grouped admission, disabled reasons, status
  placement, the focus-zoom floor, prop targets, and the clear tooltip;
  NumberInput adopts them, including `isLoading` and `changeAction` (`family:input-fields` FR5, FR6).
- `spec:AST-085` owns disabled focusability; NumberInput meets it, including
  the steppers.
- `spec:AST-086` FR3 and FR4 own the persistent invalid-entry region.
- `spec:AST-117` owns entry error behavior; FR14 projects its FR1–FR6.
- `spec:AST-118` owns rejected-entry feedback; FR15 and FR16 project its
  FR1–FR8 and NumberInput's point of completion.
- `architecture:internationalization` owns locale resolution the parser uses.
- `component:TextInput` is the reference for the shared text-field behavior
  FR12 names.

## Verification map

| Contract                 | Verification                                                                                                                                                                                                                                                                | Representative states                                                                  | Mutation or failure expectation                                                                                                                                                                   | Audit section                     |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| FR1, AR1                 | `NumberInput.test.tsx` spinbutton-attribute suite and "presents proposed value optimistically while changeAction is pending"; `NumberInput.a11y.chromium.spec.ts`                                                                                                           | Bounded, unbounded, formatted                                                          | A missing role or ARIA value fails.                                                                                                                                                               | `audit:NumberInput/accessibility` |
| FR2, AR2                 | `numberParser.test.ts`; `numberParser.docblock.test.ts`; `NumberInput.test.tsx` invalid-feedback suite                                                                                                                                                                      | Locales, grouping, invalid text                                                        | A misparse, a commit of a guess, or a missing announcement fails.                                                                                                                                 | `audit:NumberInput/behavior`      |
| FR3, ORD1                | `numberInputCommit.test.ts`; `NumberInput.test.tsx` validation, commit-policy, clamping, keyboard-clearing suites                                                                                                                                                           | Blur, Enter, empty, clamp, inverted range                                              | A per-keystroke `onChange`, an unclamped commit, or a wrong clear fails.                                                                                                                          | `audit:NumberInput/behavior`      |
| FR4, FR5, ORD2, AR4, PR1 | `NumberInput.test.tsx` stepping and steppers suites; wheel-listener cases                                                                                                                                                                                                   | Keys, wheel, steppers; bounds; empty; precision                                        | A step off the grid, past a bound, or with modifiers fails. Evidence gap: no test steps from an emptied draft over a value.                                                                       | `audit:NumberInput/behavior`      |
| FR6, FR7                 | `NumberInput.test.tsx` formatted-display, form, and units suites, and "submits the proposed number while a save is pending", with and without `formatValue`; `NumberInput.rejectedEntry.test.tsx` "form value" suite                                                        | Rest and focus; form submission; a draft kept after blur                               | A formatted value submitted, a draft kept after blur posting its text, or units not described, fails.                                                                                             | `audit:NumberInput/behavior`      |
| FR8                      | `NumberInput.test.tsx` hasClear suite                                                                                                                                                                                                                                       | Clear; disabled; read-only                                                             | A clear on a disabled field, or no `null`, fails. Evidence gap: no test presses the clear button under reduced motion.                                                                            | `audit:NumberInput/behavior`      |
| FR9, FR10, ORD3, AR3     | `NumberInput.test.tsx` disabled, disabledMessage, read-only, and form suites; `InputGroup.test.tsx` disabled-propagation cases                                                                                                                                              | Disabled, reason, read-only                                                            | A lost tab stop, a submitted disabled value, or stepping while read-only fails.                                                                                                                   | `audit:NumberInput/accessibility` |
| FR12                     | `NumberInput.fr10.test.tsx`; `NumberInput.test.tsx` status and click-to-focus suites; `NumberInputTextGrowth.a11y.chromium.spec.ts` (each size's height at the default text size, growth that holds the text line at 200%, and a stepper column that spans the grown field) | Standalone and grouped                                                                 | A base prop off the input, or styling on the wrong part, fails. A field off its size at the default text size, one that cuts its line at 200%, or a stepper column shorter than the field, fails. | `audit:NumberInput/api`           |
| FR13                     | `NumberInput.test.tsx` theme-state and stepper-padding suites                                                                                                                                                                                                               | Each padding spelling                                                                  | Steppers that ignore the theme padding fail.                                                                                                                                                      | `audit:NumberInput/theming`       |
| AR5                      | `NumberInput.a11y.chromium.spec.ts` with its recorded known failure                                                                                                                                                                                                         | Read-only                                                                              | The known failure stops matching when the gap closes.                                                                                                                                             | `audit:NumberInput/accessibility` |
| FR11                     | `NumberInput.test.tsx` "does not step or commit on a composing keydown (IME)" and "waits for IME composition to finish before committing"                                                                                                                                   | Composing arrows and Enter                                                             | A step or commit during composition fails.                                                                                                                                                        | `audit:NumberInput/behavior`      |
| FR5, FR13, AR4           | `NumberInput.coarse-pointer.a11y.chromium.spec.ts`                                                                                                                                                                                                                          | Coarse/non-coarse pointers at 390 and 1280 px, LTR/RTL, non-default themed end padding | Visible coarse-pointer steppers, hidden fine-pointer steppers, wrong end padding, or lost direct/keyboard entry fail.                                                                             | `audit:NumberInput/behavior`      |
| FR5                      | `NumberInput.test.tsx` "a held stepper" suite                                                                                                                                                                                                                               | Hold and release; pointer cancel; a bound; clicks; a finger press                      | A commit per repeat, a repeat after the release, or a step after the field turns disabled or read-only fails.                                                                                     | `audit:NumberInput/behavior`      |
| FR14, AR2                | `NumberInput.rejectedEntry.test.tsx` "NumberInput entryErrorBehavior" cases; `Pagination.test.tsx` FormLayout case                                                                                                                                                          | `-`; `1a`; `150` in 10–100; each value; Enter and blur                                 | A signal before commit under `'blur-or-enter'`, a lone signal, an unannounced revert, or a change under `'complete'` fails.                                                                       | `audit:NumberInput/behavior`      |
| FR15, AR2                | `NumberInput.rejectedEntry.test.tsx` "NumberInput rejected entry" suite; `numberInputCommit.test.ts` rejection cases; `InputGroup.memberRejection.test.tsx` grouped cases                                                                                                   | `-`; `1a`; integer-only `1.5`; `150` with `max={100}`; inverted range; typing; commit  | A mark or alert while typing, a missed rejection at commit, a dropped draft, or a lone signal fails.                                                                                              | `audit:NumberInput/behavior`      |
| FR16                     | `NumberInput.rejectedEntry.test.tsx` "onEntryErrorChange" and "rejected entry and a caller status" suites                                                                                                                                                                   | Each kind; no, `error`, `warning`, `success` status; callback or none; unmount         | A missing or repeated report, a wrong `kind` or `value`, or the wrong message over a caller status fails.                                                                                         | `audit:NumberInput/behavior`      |
| FR18                     | `NumberInput.test.tsx` "NumberInput changeAction and isLoading" suite                                                                                                                                                                                                       | isLoading; each commit path; pending display and form post; NaN at rest                | Dropping the Action on a path, running it before onChange, or exposing the committed number while a save is pending fails.                                                                        | `audit:NumberInput/behavior`      |

## Current-state impact

- **Read-only not exposed (AR5).** A read-only NumberInput's spinbutton does
  not expose a read-only state, so assistive-technology users may expect to
  edit it. The accessibility suite records this as a known failure.
- **Clear press under reduced motion (FR8).** The clear button scales to 0.98
  on a press when the person prefers reduced motion, as `component:Button` FR15
  records, against `design:reduced-motion` DR1.
- **Inherited TextInput gaps (FR12).** An error status without a message
  shown only by color and an icon (WCAG 2.2 3.3.1), the color-only `detached` status without a message (WCAG 2.2 1.4.1),
  and the grouped description reference that `component:TextInput` records
  apply here.
- **Stepper icon key.** The steppers resolve their icon through the
  `numberInput:stepperDown` extension key rather than the component-slot model,
  the known deviation `architecture:icon-resolution-and-component-slots` names;
  it exits under that record's exit condition.

## Decision log

NumberInput applies `family:input-fields` and `spec:AST-085`.

### DEC-1 — Compact steppers follow primary-pointer precision

**Reference:** `component:NumberInput/DEC-1`
**Decider:** `imdreamrunner`, `2026-10-29`

Coarse-primary-pointer presentation uses direct numeric entry rather than
compact steppers, independently of viewport width and without an opt-out.
Non-coarse-pointer steppers and keyboard stepping retain their contracts.
The compact buttons are presentation aids: the numeric value, validation,
callback, direct-entry, and keyboard-stepping contracts do not depend on their
visibility. Adapting those aids requires no caller source or configuration
migration.

Rejected: width-based activation, because pointer precision governs this
control affordance rather than the available layout width.

Reaffirmed 2026-12-22 by `cixzhang` after design review: the steppers stay
hidden under a coarse primary pointer, because two stacked compact buttons are
too small to tap reliably even with a larger invisible tap area. This is the
input reason `architecture:public-component-api` INV32 asks for. A
touch-friendly way to step a number would replace the hiding only through a
new decision, tested on a phone.

### DEC-2 — `data-direction` names a stepper button's direction

**Reference:** `component:NumberInput/DEC-2`
**Decider:** `josephfarina`, `2026-11-16`

A theme styles the increment and decrement buttons apart, for a look whose
arrows differ, as a state on the one `number-input-stepper` target (FR17). The
attribute is public because a theme selects on it
(`architecture:public-component-api` DEC-2).

### DEC-3 — NumberInput takes `isLoading` and `changeAction` as regular props

**Reference:** `component:NumberInput/DEC-3`
**Decider:** `cixzhang`, `2026-12-24` (review of this pull request)

Like the other inputs, NumberInput takes `isLoading` and `changeAction` as
regular props. While a save is pending, the field, `aria-valuenow` and the
submitted value use the proposed number. The size is accepted under
`architecture:component-import-boundaries` INV10.

Rejected: a separate opt-in import for busy and save-action support.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables/examples, current audit
results, implementation steps, or family/system rules. It links to their owners.
