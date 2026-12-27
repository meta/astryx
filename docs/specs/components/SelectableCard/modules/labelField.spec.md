---
schema_version: 3
template_version: 4
kind: module
id: module:SelectableCard/labelField
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
owners: [cixzhang]
review_triggers: [behavior, interaction, accessibility]
verified_by:
  [
    packages/core/src/SelectableCard/SelectableCardLabelField.test.tsx,
    packages/core/src/SelectableCard/__tests__/SelectableCardLabelField.interaction.browser.spec.ts,
  ]
parent_component: component:SelectableCard
references:
  [
    spec:AST-144,
    component:TextInput,
    component:TextArea,
    architecture:knowledge-contracts,
    architecture:component-import-boundaries,
  ]
---

# labelField host module contract

<!-- path-applicability:v1 -->

```json
{
  "paths": ["packages/core/src/SelectableCard/labelFieldHost.ts"]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                            |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | None. `LabelFieldHostContext` in `packages/core/src/SelectableCard/labelFieldHost.ts` is an internal context: a member provides it around its `labelField`, and TextInput and TextArea read it. It is not exported.                                                                                                                                                                 |
| Behavior                | It carries the member's `label`, the control's id, the id of the hidden copy of the input's text that describes the control (empty for a password field), whether the member is disabled and picked, a function that picks the member, and the member's control, so the input takes the shape `component:TextInput` FR1 and `component:TextArea` FR1 give it inside a `labelField`. |
| End-user impact         | A "Something else" member's input is named by the member, picks it when focused or typed in, and is a Tab stop only while the member is picked.                                                                                                                                                                                                                                     |
| Builder impact          | None.                                                                                                                                                                                                                                                                                                                                                                               |
| Compatibility/readiness | Internal; no API, default, or DOM change for a caller.                                                                                                                                                                                                                                                                                                                              |
| Review checks           | Reject a second way for an input to learn it is in a `labelField`, an input that reads the member's state from anywhere else, and a provider other than a member that takes `labelField`.                                                                                                                                                                                           |
| Governing rules         | `architecture:knowledge-contracts` DEC-22; `spec:AST-144` FR7–FR12; `component:SelectableCard` FR7; `component:TextInput` FR1, AR1; `component:TextArea` FR1.                                                                                                                                                                                                                       |

This table is a review projection; the body below is authoritative.

## Intent

TextInput and TextArea drop their Field, label and status inside a member's
`labelField` and take the member's label instead. They need to know they sit
in one, and which member it is. InputGroup's contexts tell a field it is
grouped, which every field and Button read and which gives grouped styling and
naming; a `labelField` admits only TextInput and TextArea and names them by
the member, so it has its own context.

## Compatibility and migration

- Released default preserved: `yes`
- Compatibility class: internal; no API, default, or observable delta for a
  caller
- Migration decision: none required

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- What a member tells the input in its `labelField`: its label, its
  control's id, the id the field gives a hidden copy of its text (empty for a
  password field), its disabled and picked state, how to pick it, and its
  control.

**Does not own / non-goals**

- The input's shape inside a `labelField` — owned by `component:TextInput` and
  `component:TextArea`.
- The member's selection and keyboard model — owned by `component:SelectableCard`
  and `component:SelectableCardGroup`.

## Public API and concepts

| Concept | Closed values or states | Meaning                                                  | Default | Owner                              | Stability |
| ------- | ----------------------- | -------------------------------------------------------- | ------- | ---------------------------------- | --------- |
| host    | a member, or none       | the member around the input; none outside a `labelField` | none    | `module:SelectableCard/labelField` | stable    |

## Behavioral contract

| ID  | Candidate invariant                                                                                                                                                                                                                                                                                                                                                           | Basis                                 | Draft review state |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- | ------------------ |
| FR1 | A member that takes `labelField` provides the host around it, and only there: its `label`, its control's id (a caller's `aria-labelledby` on the input follows it), the id the field gives a hidden copy of its text (the control's description; empty text, or a password field's text, adds none), `isDisabled`, `isPicked` (its selection), `pick`, and its control's ref. | `spec:AST-144` FR7                    | human decision     |
| FR2 | `pick` selects a radio member or checks a checkbox member and never unpicks; on a disabled member it does nothing.                                                                                                                                                                                                                                                            | `spec:AST-144` FR9                    | settled            |
| FR3 | Without a host, TextInput and TextArea render as they do everywhere else.                                                                                                                                                                                                                                                                                                     | current behavior                      | settled            |
| FR4 | A one-line field's text centers on the member's label line, beside the indicator, at every field size (`sm`, `md`, `lg`). With nothing under it, the member is as tall as a member with a label.                                                                                                                                                                              | `component:SelectableCard` FR7; DEC-1 | human decision     |
| FR5 | ↑ in the input returns focus to the member's control only with the caret at the very start. An email field reports no caret, so there ↑ returns only while the field is empty, where the caret can only be at the start; with text in it, ↑ does what the browser does.                                                                                                       | `spec:AST-144` FR10                   | human decision     |

## Accessibility contract

- **AR1 — Named and described.** The input is named by the member's label, and
  the member's control is described by the input's text, except in a password
  field, whose text never describes it (`spec:AST-144` FR11).

## Design relationships

| Anatomy or state | Design requirement                                                           | Representation authority | Module contract |
| ---------------- | ---------------------------------------------------------------------------- | ------------------------ | --------------- |
| Label field      | No visual representation is introduced; the input draws as a borderless line | prescribed               | FR1             |

## Parent and system relationships

- `component:SelectableCard` provides the host for its `labelField` (FR7).
- `component:TextInput` FR1 and `component:TextArea` FR1 read it.

## Verification map

| Contract | Verification                                                                                                                  | Representative states                                         | Mutation or failure expectation                                                 |
| -------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| FR1–FR3  | `SelectableCardLabelField.test.tsx`                                                                                           | TextInput and TextArea; picked, unpicked, disabled            | An input outside a `labelField` that changes, or one that does not pick, fails. |
| FR4      | `SelectableCardLabelField.interaction.browser.spec.ts` ("at every field size, the input's text sits on the label line")       | A `sm`, `md` and `lg` TextInput field beside a labeled member | A field whose text center sits more than 1 px off the label's fails.            |
| FR5      | `SelectableCardLabelField.test.tsx` ("↑ leaves an email field only while it is empty, since an email field reports no caret") | An email field, empty and with text                           | ↑ leaving an email field that holds text, or staying in an empty one, fails.    |
| AR1      | `SelectableCardLabelField.interaction.browser.spec.ts`; `SelectableCardLabelField.test.tsx`                                   | Typed text; a password field; Chromium accessibility tree     | A control not described by the typed text, or described by a password, fails.   |

## Decision log

### DEC-1 — A field at every size sits on the label line

**Reference:** `module:SelectableCard/labelField/DEC-1`

A one-line field of each size takes its own trim, so its text centers on the
label line (FR4). An engineering owner accepts its first-load cost on a page
that renders TextInput without a `labelField`, over
`architecture:component-import-boundaries` INV10's allowance (that record's
named entry).

Rejected: a trim for the default size only, which leaves a small field's text
above the label line and a large field's below it.

## Open questions

- None.

## Content boundary

This record does not duplicate the inputs' shape or the member's keyboard
model. It links to their owners.
