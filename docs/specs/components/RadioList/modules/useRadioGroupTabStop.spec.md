---
schema_version: 3
template_version: 4
kind: module
id: module:RadioList/useRadioGroupTabStop
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-12-05
owners: [cixzhang]
review_triggers: [behavior, interaction, accessibility]
verified_by:
  [
    packages/core/src/RadioList/RadioList.test.tsx,
    packages/core/src/RadioList/__tests__/RadioListTabStop.a11y.chromium.spec.ts,
    packages/core/src/SelectableCardGroup/SelectableCardGroup.test.tsx,
    packages/core/src/SelectableCardGroup/__tests__/SelectableCardGroupRadio.a11y.chromium.spec.ts,
  ]
parent_component: component:RadioList
references: [component:SelectableCardGroup, architecture:knowledge-contracts]
---

# useRadioGroupTabStop module contract

<!-- path-applicability:v1 -->

```json
{
  "paths": ["packages/core/src/utils/radioGroupTabStop.ts"]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                          |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | None. `useRadioGroupTabStop(name)` and `keepFirstRadioInTabOrder(group, name)` in `packages/core/src/utils/radioGroupTabStop.ts` are internal: `component:RadioList` and `component:SelectableCardGroup` import the hook and the helper. Neither is exported from a package.                                                                      |
| Behavior                | The hook returns `onKeyDown` and `onBlur` for a radio group's element: on a Tab press from one of the group's own radios, the group's other radios with that `name` leave the Tab order for that press and return after it, or when a radio of the group loses focus. The helper keeps the first radio the group's Tab stop when none is checked. |
| End-user impact         | Tab or Shift+Tab from any of a group's radios leaves its radios in one press, also in Chromium after a re-render writes the radios' `name` while none is checked; a control inside an option or card keeps its own Tab stop.                                                                                                                      |
| Builder impact          | None.                                                                                                                                                                                                                                                                                                                                             |
| Compatibility/readiness | Internal hook shared by two components; no API, default, or DOM change.                                                                                                                                                                                                                                                                           |
| Review checks           | Reject a copy of this handler in another component, a radio left out of the Tab order after the press, a handler that acts on a nested group's radios or on a key other than Tab, and a global listener.                                                                                                                                          |
| Governing rules         | `architecture:knowledge-contracts` DEC-22 (an internal hook another component imports needs a record); `component:RadioList` FR4 and PR1; `component:SelectableCardGroup` AR1 and PR1.                                                                                                                                                            |

This table is a review projection; the body below is authoritative.

## Intent

A native radio group is one Tab stop: the browser skips the other radios that
share its `name`. Chromium can stop Tab on another radio of the group anyway:
when script focused a radio and the checked one comes next, or when a re-render
writes the radios' `name` while none is checked. This hook is the one place that
keeps such a group one Tab stop, so RadioList and SelectableCardGroup fix it
the same way.

## Compatibility and migration

- Released default preserved: `yes`
- Compatibility class: internal; no API, default, or observable delta for a
  caller
- Migration decision: none required

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The Tab-press exit of a radio group: which radios leave the Tab order for one
  press, and when they return.
- Which radio is the Tab stop after a clear leaves none of a group's radios
  checked (FR4).

**Does not own / non-goals**

- When a group calls the helper, arrow-key movement and selection — owned by
  `component:RadioList` FR4 and `component:SelectableCardGroup` AR1.
- Focus return and roving focus in other components — owned by their records.

## Public API and concepts

| Concept       | Closed values or states                   | Meaning                                                             | Default | Owner                                   | Stability |
| ------------- | ----------------------------------------- | ------------------------------------------------------------------- | ------- | --------------------------------------- | --------- |
| `name`        | the group's radio `name`                  | the radios the hook acts on; a radio with another `name` is not one | none    | `module:RadioList/useRadioGroupTabStop` | stable    |
| pending press | none, or one press waiting to be restored | the other radios' saved `tabindex` values until the press is done   | none    | `module:RadioList/useRadioGroupTabStop` | stable    |

## Behavioral contract

| ID  | Candidate invariant                                                                                                                                                                                                                                                                                                                                                                                                                                          | Basis                                                                                                                                                | Draft review state |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| FR1 | On a Tab or Shift+Tab press without Ctrl or Meta from a radio with the hook's `name` inside the group element, the hook sets `tabIndex` to `-1` on every other radio with that `name` in the group element.                                                                                                                                                                                                                                                  | DEC-1; current behavior                                                                                                                              | settled            |
| FR2 | It restores each of those radios' previous `tabindex` (or removes the attribute when there was none) one task after the press, when a radio of the group loses focus, or before it handles the next Tab press, whichever comes first.                                                                                                                                                                                                                        | current behavior                                                                                                                                     | settled            |
| FR3 | A key other than Tab, Ctrl+Tab or Meta+Tab, and a press from an element that is not a radio with the hook's `name` (a nested group's radio included) change nothing.                                                                                                                                                                                                                                                                                         | current behavior                                                                                                                                     | settled            |
| FR4 | `keepFirstRadioInTabOrder(group, name)`: when none of the group element's radios with that `name` is checked, the first stays in the Tab order and every other one leaves it; when one is checked, it changes nothing. `component:SelectableCardGroup` calls it after the commit that applies a `type="singleClearable"` clear, and `component:RadioList` after the commit that applies an `isClearable` clear, also one the parent applies in a transition. | `spec:AST-144` (with nothing picked, before any pick or after a clear, a group's radios are one Tab stop: the first member of a SelectableCardGroup) | settled            |

### Performance and resources

- **PR1 — Per press only.** The hook adds no global listener or observer. It
  holds one ref and schedules one timeout per Tab press it handles.

## Accessibility contract

- **AR1 — One Tab stop.** Tab or Shift+Tab from any of a group's radios
  leaves its radios in one press; a control inside an option or card keeps its
  own Tab stop (WAI-ARIA radio group pattern).

## Design relationships

| Anatomy or state | Design requirement                                                                    | Representation authority | Module contract |
| ---------------- | ------------------------------------------------------------------------------------- | ------------------------ | --------------- |
| focused radio    | No visual representation is introduced; the focus indicator is the owning component's | prescribed               | AR1             |

## Parent and system relationships

- `component:RadioList` owns the hook and uses it for its group (FR4, PR1).
- `component:SelectableCardGroup` uses it for a single choice (AR1, PR1).

## Verification map

| Contract      | Verification                                                                                                                 | Representative states                                                      | Mutation or failure expectation                                                                       |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| FR1, FR2, FR3 | `RadioList.test.tsx` Tab-order cases; `SelectableCardGroup.test.tsx` Tab-press cases                                         | One Tab press; a second press before the restore; a nested group; Ctrl+Tab | A radio left out of the Tab order, a nested group's radios changed, or another key acting fails.      |
| FR4           | `SelectableCardGroup.test.tsx` kept-value and transition cases; `SelectableCardGroupRadio.a11y.chromium.spec.ts` clear cases | A clear the parent applies; a clear the parent keeps                       | A first radio left out of the Tab order after a clear, or a kept chosen radio taken out of it, fails. |
| AR1           | `RadioListTabStop.a11y.chromium.spec.ts`; `SelectableCardGroupRadio.a11y.chromium.spec.ts` re-render case                    | Script-focused radio; a re-render with none chosen, then Tab               | A second Tab stop inside the group fails.                                                             |

## Decision log

### DEC-1 — One shared internal file for the radio-group Tab stop

**Reference:** `module:RadioList/useRadioGroupTabStop/DEC-1`
**Decider:** `cixzhang`, `2026-12-05 23:12 PT` (option "Share one internal file")

The owner chose to have SelectableCardGroup reuse RadioList's Tab-stop handler
from one shared internal file, so a fix to the handler reaches both groups.

Rejected: a private copy of the handler in SelectableCardGroup.

## Open questions

- None.

## Content boundary

This record does not duplicate consumer signatures or the components' keyboard
models. It links to their canonical owners.
