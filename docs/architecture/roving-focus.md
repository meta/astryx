---
schema_version: 1
template_version: 3
kind: architecture
id: architecture:roving-focus
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
owners: [cixzhang]
applies_to: [docs/architecture/roving-focus.md]
verified_by: [scripts/check-contracts.test.mjs]
deciding_specs: [spec:AST-082/FR3]
---

# Roving focus architecture

<!-- Describe the system, not the project: present tense, what it does. No proposals, history, pull requests, research, or project status (what is built so far, what goes first) in the record. A requirement gap reads `<FR or INV id> gap: <observable mismatch>`; one line such as `Status: in progress` may say the record is still in progress. See docs/contributing/spec-writing.md and report its rubric results in the pull request. -->

Status: in progress.

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                            |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Governing contract      | Each member's own component record: `component:ButtonGroup`, `component:ToggleButtonGroup`, `component:SegmentedControl`, `component:TabBar`, `component:TabList`, `component:Toolbar`. This record decides no behavior of its own. |
| System behavior         | One shared `roving-focus` module carries one tab stop over a set, with arrow keys moving focus among its members; a shared `arrow-hint` module carries the hint that names those keys on keyboard entry.                            |
| End-user impact         | None directly. Each set moves focus the same way wherever the members' records agree.                                                                                                                                               |
| Builder impact          | A member's contract block binds the modules' ports instead of restating the shared keyboard model.                                                                                                                                  |
| Compatibility/readiness | Records only.                                                                                                                                                                                                                       |
| Review checks           | Reject a member block that restates a port a module owns, and a port that broadens a member record's behavior.                                                                                                                      |
| Governing rules         | `spec:AST-082/FR3`; `architecture:component-contracts`.                                                                                                                                                                             |

This table is a review projection; the body below is authoritative.

## Purpose

ButtonGroup, ToggleButtonGroup, SegmentedControl, TabBar, TabList and Toolbar
each give a set of controls one tab stop and move focus among them with arrow
keys. Each component record owns its own use of that model. This record owns
the contract modules they share, so each member's block binds them once.

## System model

`roving-focus` takes the set's orientation and its focusable members; arrow
keys move focus among them, and activation and focus changes reach the
member. `arrow-hint` shows, on keyboard entry, a hint naming the arrow keys,
until an arrow key, Escape or blur.

```astryx
module: roving-focus
doc: One tab stop over a set; arrow keys move focus among the members.
ports:
  orientation: {type: 'enum[horizontal,vertical]', doc: Which arrows move focus.}
  members:
    type: content
    doc: 'The part''s focusable members: the host counts them and the disabled ones (no overflow menu: none folded).'
events:
  key:arrows: the part it runs on
  activate: the part it runs on
  focus-change: the part it runs on
```

```astryx
module: arrow-hint
doc: Keyboard entry shows a hint naming the arrow keys until an arrow, Escape or blur.
ports: {}
events:
  focus-enter: the part it runs on
  key:arrows: the part it runs on
  dismiss-key: the part it runs on
  focus-leave: the part it runs on
```

## Boundaries and invariants

- **INV1 — A member's contract block binds the modules, not a copy.**
- **INV2 — The modules add no behavior of their own.** Each port and event
  carries a rule a member's record already states.

## Change coupling

A port added to a module is a change to every member record that binds it, in
the same change.

## Owning code

- This record — the `roving-focus` and `arrow-hint` module blocks.

## Deciding specs

- `spec:AST-082/FR3` — a component has a core contract and a contract per
  platform.

## Verification

| Invariant | Evidence                                       | Failure signal                                  |
| --------- | ---------------------------------------------- | ----------------------------------------------- |
| INV1      | `pnpm check:contracts`                         | A member binds a port a module does not declare |
| INV2      | Review of each port against the member records | A port carries a rule no member record states   |
