---
schema_version: 3
template_version: 4
kind: module
id: module:TextInput/useInputMask
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
owners: [cixzhang]
review_triggers: [public-api, behavior, accessibility, react-runtime]
verified_by: []
parent_component: component:TextInput
references:
  [
    architecture:public-component-api,
    family:input-fields,
    component:TextInput/FR16,
  ]
---

# useInputMask module contract

<!-- Describe the system, not the project: present tense, what it does. No proposals, history, pull requests, research, or project status (what is built so far, what goes first) in the record. A requirement gap reads `<FR or INV id> gap: <observable mismatch>`; one line such as `Status: in progress` may say the record is still in progress. See docs/contributing/spec-writing.md and report its rubric results in the pull request. -->

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `useInputMask({mask, value, onChange, htmlName, isDisabled})` returns `inputProps` (`value`, `onChange`, `inputMode: 'numeric'`) to spread onto a controlled `TextInput`, and, with `htmlName`, `hiddenInputProps` (`type: 'hidden'`, that name as `name`, the raw `value`, and `disabled` with `isDisabled`). `createInputMask` is its non-React equivalent with the same options and return concepts. Exports: `useInputMask`, `createInputMask`, `UseInputMaskOptions`, `UseInputMaskReturn`, and `InputMaskInputProps`. `mask` is a pattern where `#` is a digit slot and every other character is a literal; there are no named masks. |
| Behavior                | Controlled only. The raw value goes in and comes out; the field shows it formatted, and a form posts it raw. Formatting is pure and runs at render. The change event writes the formatted text and the caret into the input before it reports the raw value.                                                                                                                                                                                                                                                                                                                                                                                |
| End-user impact         | A person typing a phone number, a postal code, or an ID sees the literals appear as they type, keeps the caret at their edit, can paste a whole value once, and the form receives the digits without the literals.                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Builder impact          | New and opt-in. The caller keeps the raw value in its own state, spreads `inputProps` onto `TextInput`, gives the field its format hint through the field's `description`, and, to post the field, passes `htmlName` (with `isDisabled` for a disabled field) and renders an input with `hiddenInputProps`.                                                                                                                                                                                                                                                                                                                                 |
| Compatibility/readiness | Additive (`[feat]`): one hook, one factory, and three types; no other export, default, or DOM change. Authority: `draft`. Implementation gap against DEC-3: the pending-input cycle is not shared with DateInput, TimeInput, and NumberInput (Parent and system relationships). Requirement gaps: FR3 (a digit typed over a selected literal digit equal to it is lost when no change event fires) and FR10 (`changeAction` shows and sends its unformatted browser text while the action is pending).                                                                                                                                      |
| Review checks           | Reject a layout effect, a ref, or pending-caret state in the hook; a format that reads the DOM, `Intl`, or the locale; an uncontrolled or `defaultValue` mode; a named mask; a reported or posted value that carries the pattern's literals; a `name` on `inputProps`; a returned member the hook does not set; a `createInputMask` whose options, meanings, or return concepts differ from the hook's.                                                                                                                                                                                                                                     |
| Governing rules         | `architecture:public-component-api` INV10, INV21, INV22; `family:input-fields` FR10, FR14; `component:TextInput` FR16.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

This table is a review projection; the body below is authoritative.

## Intent

`useInputMask` formats a fixed-shape text field, such as a phone number, a
postal code, or an ID, while a person types. It is a hook that returns props to
spread onto `TextInput`, not a component and not a `TextInput` prop: a mask
takes a string and gives a string, with no value type of its own and no picker,
so a component would repeat every `TextInput` prop, and a prop would put a rare,
opinionated concern on a common field (DEC-1). The caller's state and the form
hold the raw value; the literals exist only in what the field shows.

## Compatibility and migration

- Released default preserved: not yet released.
- Compatibility class: additive (`[feat]`): `useInputMask`, `createInputMask`,
  and their three types; no other export, default, or DOM change.
- Migration decision: none.

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The pattern grammar: digit slots and literals (FR1).
- The mapping between the raw value and the display text (FR2, FR3, FR8).
- The caret during an edit, and how a paste is read (FR4, FR5).
- The controlled-only contract and what a parent that keeps its old value sees
  (FR6, FR7).
- The returned props, the raw form value, and the non-React equivalent (FR10,
  FR11).

**Does not own / non-goals**

- The field itself: its label, description, status, clear control, keyboard
  props, and styling are `component:TextInput`'s and `family:input-fields`'s.
- Entry rejection and its error behavior: `family:input-fields` FR14 and FR15.
  TextInput rejects nothing, so a masked TextInput takes no entry error
  behavior.
- Named masks, masks whose separators come from `Intl` or the locale, and
  slots for anything but a digit.

## Public API and concepts

| Concept            | Closed values or states                                                         | Meaning                                                           | Default                   | Owner                           | Stability    |
| ------------------ | ------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------- | ------------------------------- | ------------ |
| pattern            | `#` (a digit slot); any other character (a literal)                             | The shape the field shows                                         | none                      | `module:TextInput/useInputMask` | experimental |
| raw value          | a string of the digits in the slots, in order                                   | What the caller's state holds, the hook reports, and a form posts | none                      | `module:TextInput/useInputMask` | experimental |
| display            | the raw value with the pattern's literals                                       | What the field shows                                              | `''`                      | `module:TextInput/useInputMask` | experimental |
| input props        | `value` (the display), `onChange`, `inputMode: 'numeric'`                       | What the caller spreads onto `TextInput`                          | none                      | `module:TextInput/useInputMask` | experimental |
| hidden input props | `type: 'hidden'`, `name`, `value` (the raw value), `disabled` with `isDisabled` | What posts the raw value under `htmlName`                         | absent without `htmlName` | `module:TextInput/useInputMask` | experimental |

## Behavioral contract

| ID   | Candidate invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Basis                                            | Draft review state |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ------------------ |
| FR1  | In `mask`, each `#` is a slot for one digit, and every other character is a literal, including a digit. The hook takes no named masks and no separators from `Intl` or the locale.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Owner direction (DEC-1)                          | settled            |
| FR2  | The display is a pure function of the raw value and the pattern, computed at render with no DOM access. It fills the slots in order and puts each literal before the slot that follows it, stops after the last filled slot, so an empty value shows nothing and no placeholder glyphs, and drops digits past the last slot. Server markup matches the first client render.                                                                                                                                                                                                                                                                                                                                                                                       | Owner direction (DEC-2)                          | settled            |
| FR3  | A typed digit fills the slot at the edit, and the literals around it appear as the person types. A character that is not a digit enters nothing. The hook reads each edit against the previous display, so deleting a literal never moves the digits around it. FR3 gap: a digit typed over a selected literal digit equal to it can leave the text unchanged, so no change event fires for the edit and the digit is lost.                                                                                                                                                                                                                                                                                                                                       | Owner direction (DEC-1)                          | settled            |
| FR4  | Inside the change event, while the browser still owns the edit, the hook writes the formatted text into the input and sets the caret at the edit's position, then reports the raw value. React's controlled commit finds the input already holding that text, so the caret stays. The hook uses no layout effect, no ref, and no pending-caret state.                                                                                                                                                                                                                                                                                                                                                                                                             | Owner direction (DEC-3)                          | settled            |
| FR5  | A paste of a whole value, with more digits than the pattern has slots, is read once: the digits of the pattern's literals before its first slot, such as a country code, are dropped from the front, and the rest fill the slots. A paste at the start of the field whose text begins with those leading literals, such as `+1`, drops them too, whatever its length. A pasted value that follows the pattern's shape from where it lands reads its literal positions as literals; a paste that does not follow the shape is read digit by digit, as above.                                                                                                                                                                                                       | Owner direction (DEC-1)                          | settled            |
| FR6  | When the parent does not take the reported value, its next render passes the old value, which differs from the text the hook wrote, so React writes the old display and the caret moves to the end.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Owner direction (DEC-3)                          | settled            |
| FR7  | The hook is controlled only: `value` and `onChange` are required, and there is no `defaultValue` or uncontrolled mode, so the server never renders an unformatted value.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Owner direction (DEC-2)                          | settled            |
| FR8  | `onChange(value, event)` reports the raw value, with none of the pattern's literals, and the change event, in the order `TextInput`'s own `onChange` uses. `inputProps` carries no `name`. With the `htmlName` option, `hiddenInputProps` carries `type: 'hidden'`, that name as `name`, and the raw value, so an input that takes them posts the raw value and the field's own input posts nothing. A disabled field submits nothing: with `isDisabled`, `hiddenInputProps` also carries `disabled`, so its input posts nothing. FR8 limit: a hook renders no element, so the raw value posts where an input with `hiddenInputProps` renders; that input is the caller's, so `architecture:component-style-authoring` INV7 does not count it in TextInput's DOM. | Owner direction (DEC-1, DEC-4)                   | settled            |
| FR9  | The hook supplies no format hint. FR9 limit: it cannot tell assistive technology the expected shape; the field's `description` carries that hint, as for any TextInput.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Owner direction (DEC-1)                          | settled            |
| FR10 | The hook returns exactly `inputProps` and, with `htmlName`, `hiddenInputProps`. `inputProps` carries exactly the display `value`, a change handler with `TextInput`'s `onChange(value, event)` signature, which reads the input from the event, and `inputMode: 'numeric'`, because every slot takes a digit; a caller's `inputMode` set after the spread wins (`component:TextInput` FR16). It carries no `ref` and no other `TextInput` prop. FR10 gap: with `changeAction`, a masked `TextInput` shows and sends the browser's unformatted text while the action is pending, because `TextInput` reads its input's own value for a pending action; the masked value reaches an action through `onChange`.                                                      | Owner direction (DEC-3, DEC-4)                   | settled            |
| FR11 | `createInputMask` is the hook's non-React equivalent (`architecture:public-component-api` INV22): it takes the same options with the same names and meanings and returns the same concepts, the input props and the hidden input props, for an input element that no React tree renders, with the same formatting, caret, paste, and report rules (FR1–FR8).                                                                                                                                                                                                                                                                                                                                                                                                      | `architecture:public-component-api` INV22; DEC-4 | settled            |

### Transformation and precedence order

- **ORD1 — Read, format, place, report.** In one change event, the hook reads
  the raw value from the edit (FR3, FR5), writes the formatted text (FR2), sets
  the caret (FR4), and then calls `onChange` (FR8).
- **ORD2 — A caller's later prop wins.** A `TextInput` prop that the caller
  sets after spreading `inputProps`, such as `inputMode`, replaces the spread
  value (FR10).

### Performance and resources

- **PR1 — No work outside events and render.** Formatting is a pure render-time
  computation (FR2), and every DOM write happens in the change event (FR4); the
  hook schedules no effect and keeps no state.

## Accessibility contract

- **AR1 — The field keeps its own semantics.** The hook writes no ARIA. The
  field's name, description, status, and keyboard props stay `TextInput`'s
  (`component:TextInput` FR16, `family:input-fields` FR10). The hidden input
  is not in the accessibility tree.
- **AR2 — The caret stays where the person edits.** A screen reader and a
  keyboard user find the caret at their edit after each change (FR4), not at
  the end of the field, except when the parent keeps its old value (FR6).

## Design relationships

No visual representation is owned by this hook. The field's look is
`component:TextInput`'s.

## Parent and system relationships

- `component:TextInput` owns the field the props spread onto. The hook
  composes onto a `family:input-fields` member, and every family rule still
  holds for that member, including FR10 (base props reach the control).
- Linked, not copied (`architecture:public-component-api` INV10): the hook takes
  and returns strings, owns no theme surface, and has no native-platform
  counterpart.
- Implementation gap against DEC-3 (one pending-input cycle shared by the
  masked field, DateInput, TimeInput, and NumberInput): each of DateInput,
  TimeInput, and NumberInput runs its own cycle (a pending value while typing, a
  parse at blur, a format at commit), and `useInputMask` runs its own. Masking is
  the only one of the four that formats during typing, which is why only it
  places the caret.

## Verification map

| Contract | Verification                                                                                                               | Representative states                                                               | Mutation or failure expectation                                                                                                                 |
| -------- | -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| FR2      | `useInputMask.test.tsx` `formatMaskedValue` cases                                                                          | A full, a partial, an empty, and a too-long raw value                               | A literal after the last filled slot, a placeholder glyph, or an unclamped digit fails                                                          |
| FR2, FR7 | Server-render and hydration test of a masked `TextInput`                                                                   | A filled field rendered on the server, then hydrated                                | Server markup that differs from the first client render, or a hydration warning, fails                                                          |
| FR1      | `useInputMask.test.tsx` literal-digit case                                                                                 | A pattern with a literal country code                                               | A literal digit read as a typed digit fails                                                                                                     |
| FR3, FR8 | `useInputMask.test.tsx` formatted-value and raw-report case                                                                | A filled field, one extra digit typed                                               | A reported value with literals, a missing change event, or a display past the last slot fails                                                   |
| FR4      | `useInputMask.test.tsx` mid-value deletion case                                                                            | A digit deleted in the middle                                                       | A caret that leaves the edit fails                                                                                                              |
| FR5      | `useInputMask.test.tsx` pasted country-code, start-of-field country-code, pasted formatted-value, and unshaped-paste cases | A whole value pasted with its country code                                          | A country code read into the slots fails                                                                                                        |
| FR6      | A rendered `TextInput` whose parent never updates `value`                                                                  | Typing into a field whose parent keeps its old value                                | A field that keeps the new text, or a caret that is not at the end after the re-render, fails                                                   |
| FR8      | Raw-submit test: a form with a masked `TextInput` and an input with `hiddenInputProps`                                     | A filled field posted through `FormData`; with and without `htmlName`, and disabled | A posted value with literals, a post under the field's own input, `hiddenInputProps` without `htmlName`, or a post from a disabled field, fails |
| FR10     | Type and return test of `inputProps` and `hiddenInputProps`                                                                | With and without `htmlName`; a caller `inputMode` after the spread                  | A `ref`, a `name`, or any other member on `inputProps`, a missing `inputMode`, or a spread value that beats a later caller prop fails           |
| FR11     | `createInputMask` parity test against `useInputMask`, on a plain input element                                             | The same patterns, typing, deletion, paste, and report cases as FR1–FR8             | An option, a meaning, or a return concept that differs from the hook's, or a different display, caret, or report, fails                         |
| AR1, AR2 | Real-keyboard and accessibility-tree check of a masked `TextInput` with a `description` hint                               | Typed, edited in the middle, and pasted                                             | ARIA written by the hook, a hidden input in the tree, or a caret at the end after a middle edit, fails                                          |

## Decision log

### DEC-1 — A mask is a hook that returns props to spread, with a `#` pattern and raw values

**Reference:** `module:TextInput/useInputMask/DEC-1`
**Decider:** `cixzhang`, `2026-08-15 13:43 PT` (public comment)

The owner said: "Not a component.", "Not a TextInput prop either.", "Masking is
rare and opinionated, and TextInput should stay light.", "So: a `useInputMask`
hook that returns props to spread, following
`useInputContainer`/`useClickableContainer`.", and "Raw digits in and out — the
parens never reach the form. Going straight to `{pattern}` rather than named
masks, per your note above."

Rejected: an input-mask component and a `TextInput` mask prop, in the owner's
words above.

### DEC-2 — Formatting is pure and the hook is controlled only

**Reference:** `module:TextInput/useInputMask/DEC-2`
**Decider:** `cixzhang`, `2026-08-15 13:43 PT` (public comment)

The owner said: "Keep formatting pure and render-time — `format(value, mask)`
with no DOM access — so server HTML matches first client render; all imperative
work stays in event handlers, which never run on the server." and "Explicit
patterns and controlled-only keep this boring."

Rejected: separators from `Intl` or the locale, and uncontrolled or
`defaultValue` entry, which break hydration.

### DEC-3 — The change event corrects the DOM, with no layout effect

**Reference:** `module:TextInput/useInputMask/DEC-3`
**Decider:** `cixzhang`, `2026-08-15 13:43 PT` (public comment)

The owner said: "No layout effect.", "Correct the DOM inside the change event,
while the caret is still the browser's own edit", "No ref, no pending-caret
state.", "Share the pending-input cycle.", and "Worth a test either way: a
parent that ignores `onChange`."

Rejected: a layout effect that restores the caret after the commit.

### DEC-4 — The returned shape follows the owner's outcomes and the system's rules

**Reference:** `module:TextInput/useInputMask/DEC-4`
**Decider:** Specs consistency ruling, `2026-12-05`, applying DEC-1, DEC-3,
`architecture:public-component-api` INV21 and INV22, and `component:TextInput`'s
`onChange`

The returned props hold only what the hook sets, with no `ref`, so the type
promises nothing the hook does not deliver (DEC-3, INV21). The raw value posts
through a hidden input under `htmlName`, because the field's own input holds the
display text (DEC-1). `onChange` passes the event after the value, as
`TextInput`'s does. `inputMode` is `numeric` because every slot takes a digit.
The props reach any input, so the hook has a `create…` equivalent (INV22).

Rejected: a `rawValue` return, a second name for the value the caller passes
in (INV21).

## Open questions

- Whether the hook reads the native `input` event for a digit typed over a
  selected literal digit equal to it (the FR3 gap): accept the gap as
  recorded, or read the native `input` event for that edit, which FR10's
  exact member list would need to allow.

## Content boundary

This record does not duplicate consumer signatures or examples, which live in
`useInputMask.doc.mjs`, or `TextInput`'s field contract, which it links.
