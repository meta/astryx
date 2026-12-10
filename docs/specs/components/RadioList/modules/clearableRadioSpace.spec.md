---
schema_version: 3
template_version: 4
kind: module
id: module:RadioList/clearableRadioSpace
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-12-10
owners: [cixzhang]
review_triggers: [behavior, interaction, accessibility]
verified_by:
  [
    packages/core/src/RadioList/RadioList.test.tsx,
    packages/core/src/RadioList/__tests__/RadioListClear.a11y.browser.spec.ts,
    packages/core/src/SelectableCardGroup/SelectableCardGroup.test.tsx,
    packages/core/src/SelectableCardGroup/__tests__/SelectableCardGroupClear.a11y.browser.spec.ts,
  ]
parent_component: component:RadioList
references:
  [component:SelectableCard, spec:AST-144, architecture:knowledge-contracts]
---

# clearableRadioSpace module contract

<!-- path-applicability:v1 -->

```json
{
  "paths": ["packages/core/src/utils/clearableRadioSpace.ts"]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                         |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | None. `handleClearableRadioSpace(event, isChecked)` in `packages/core/src/utils/clearableRadioSpace.ts` is internal: `component:RadioList` (RadioListItem) and `component:SelectableCard` import it. It is not exported from a package.                                          |
| Behavior                | For a Space keydown on a radio in a group that a click on the checked radio clears: on the checked radio it sends one click, and the clear follows the click; a held Space's repeat keydowns are taken, so its keyup does not pick the radio back. The caller filters the event. |
| End-user impact         | Space on the chosen option of a clearable RadioList or single-choice SelectableCardGroup clears it once, and holding Space neither clears and re-picks it nor picks it again.                                                                                                    |
| Builder impact          | None.                                                                                                                                                                                                                                                                            |
| Compatibility/readiness | Internal helper shared by two components; no API, default, or DOM change.                                                                                                                                                                                                        |
| Review checks           | Reject a copy of this step in another component, a clear on Enter or on an arrow key, a second click from one press, and a held Space that changes the choice after its first keydown.                                                                                           |
| Governing rules         | `architecture:knowledge-contracts` DEC-22 (an internal helper another component imports needs a record); `component:RadioList` FR10; `component:SelectableCard` FR8; `spec:AST-144` FR1–FR4.                                                                                     |

This table is a review projection; the body below is authoritative.

## Intent

A browser sends no click for Space on a radio that is already checked, so a
clearable group cannot clear on Space through the native radio alone. This
helper is the one place that turns that Space into the click the group clears
on, so RadioList and SelectableCard clear on Space the same way.

## Compatibility and migration

- Released default preserved: `yes`
- Compatibility class: internal; no API, default, or observable delta for a
  caller
- Migration decision: none required

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- What one Space keydown on a clearable group's radio does: one click on the
  checked radio, and nothing from a held Space's repeats (FR1–FR3).

**Does not own / non-goals**

- Which keydowns reach it (Space only, no input method composition, the
  group clearable), and the clear itself: owned by `component:RadioList`
  FR10 and `component:SelectableCard` FR8.
- The Tab stop of a cleared group: owned by `component:RadioList` FR4 for a
  RadioList and by `module:RadioList/useRadioGroupTabStop` FR4 for a
  SelectableCardGroup.

## Public API and concepts

| Concept     | Closed values or states | Meaning                                                       | Default | Owner                                  | Stability |
| ----------- | ----------------------- | ------------------------------------------------------------- | ------- | -------------------------------------- | --------- |
| `isChecked` | `true`, `false`         | whether the radio the Space keydown reached is checked        | none    | caller                                 | stable    |
| repeat      | first keydown, repeat   | whether the keydown is a held Space's repeat (`event.repeat`) | none    | `module:RadioList/clearableRadioSpace` | stable    |

## Behavioral contract

| ID  | Candidate invariant                                                                                                                                                             | Basis                                                             | Draft review state |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ------------------ |
| FR1 | On the first keydown of a Space press on a checked radio, the helper prevents the keydown's default and sends one click to the radio, and the group's clear follows that click. | DEC-1; `component:RadioList` FR10; `component:SelectableCard` FR8 | settled            |
| FR2 | A repeat keydown of a held Space, on a checked or an unchecked radio, has its default prevented and sends no click, so the press changes the choice at most once.               | DEC-1; current behavior                                           | settled            |
| FR3 | The first keydown of a Space press on an unchecked radio changes nothing, so the browser picks that radio as usual.                                                             | current behavior                                                  | settled            |

### Performance and resources

- **PR1 — No state.** The helper holds no state, adds no listener or timer,
  and acts only on the keydown it is given.

## Accessibility contract

- **AR1 — One change per press.** Space on the chosen radio of a clearable
  group clears it once; a held Space neither clears and re-picks it nor picks
  it again, and Enter, arrows and focus moves never clear (`spec:AST-144`
  FR1–FR4; WAI-ARIA radio group pattern).

## Design relationships

| Anatomy or state | Design requirement                                                                    | Representation authority | Module contract |
| ---------------- | ------------------------------------------------------------------------------------- | ------------------------ | --------------- |
| cleared radio    | No visual representation is introduced; the unchecked state is the owning component's | prescribed               | AR1             |

## Parent and system relationships

- `component:RadioList` owns the helper; RadioListItem uses it with
  `isClearable` (FR10).
- `component:SelectableCard` uses it for a member of a
  `type="singleClearable"` SelectableCardGroup (FR8).

## Verification map

| Contract | Verification                                                                                                                                                                                                                          | Representative states                                    | Mutation or failure expectation                                                                               |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| FR1, FR3 | `RadioList.test.tsx` "Space on the checked radio clears it; Enter does not" and "Space on an unchecked radio leaves it to the browser"; `SelectableCardGroup.test.tsx` "Space on the chosen radio clears it once; Enter never clears" | Checked radio, Space; unchecked radio, Space; Enter      | No clear on Space, a clear on Enter, or a click or a prevented keydown from an unchecked radio's Space fails. |
| FR2, AR1 | `RadioListClear.a11y.browser.spec.ts`; `SelectableCardGroupClear.a11y.browser.spec.ts` held-Space cases (trusted repeat keydowns)                                                                                                     | A held Space on the checked radio; a held Space after it | A clear followed by a re-pick, or a second change from one held press, fails.                                 |

## Decision log

### DEC-1 — One shared internal file for the clearable Space step

**Reference:** `module:RadioList/clearableRadioSpace/DEC-1`
**Decider:** `cixzhang`, `2026-12-10 06:36 PT` (option A, "Share one file")

The owner chose to keep the clearable Space step in one shared internal file,
`utils/clearableRadioSpace.ts`, with its own record, so a fix to the step
reaches both RadioList and SelectableCard.

Rejected: a copy of the step in each component.

## Open questions

- None.

## Content boundary

This record does not duplicate consumer signatures or the components' keyboard
models. It links to their canonical owners.
