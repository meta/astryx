---
schema_version: 1
template_version: 3
kind: architecture
id: architecture:choice-groups
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
owners: [cixzhang]
applies_to: [docs/architecture/choice-groups.md]
verified_by: [scripts/check-contracts.test.mjs]
deciding_specs: [spec:AST-082/FR3]
---

# Choice groups architecture

<!-- Describe the system, not the project: present tense, what it does. No proposals, history, pull requests, research, or project status (what is built so far, what goes first) in the record. A requirement gap reads `<FR or INV id> gap: <observable mismatch>`; one line such as `Status: in progress` may say the record is still in progress. See docs/contributing/spec-writing.md and report its rubric results in the pull request. -->

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Governing contract      | Each member's own component record: `component:RadioList`, `component:SegmentedControl`, `component:TabList`. This record decides no behavior of its own.                                   |
| System behavior         | One shared `choice` module carries what the three groups have in common: one chosen value the caller controls, a change request, arrow keys between options, and a group's disabled reason. |
| End-user impact         | None directly. The three groups move, choose and explain a disabled state the same way wherever their records agree.                                                                        |
| Builder impact          | A group's contract block binds the module's ports instead of restating the shared behavior.                                                                                                 |
| Compatibility/readiness | Records only. INV2 gap: `selectOn` and the hover event carry pairing behavior no member record states.                                                                                      |
| Review checks           | Reject a member block that restates a port the module owns, and a port that broadens a member record's behavior.                                                                            |
| Governing rules         | `spec:AST-082/FR3`; `architecture:component-contracts`.                                                                                                                                     |

This table is a review projection; the body below is authoritative.

## Purpose

RadioList, SegmentedControl and TabList each choose one option among several.
Each component record owns its own behavior. This record owns the contract
module the three share, so a group's contract block binds it once rather than
repeating it.

## System model

The `choice` module block below lists the ports a group binds and the host
events the module takes. `kind` and `option` are fixed bindings: the group's
pattern and its option component. `value` and `onChange` carry the chosen
option, which the caller controls. `selectOn` says whether moving focus
chooses; the device's pairing decides it.

```astryx
module: choice
parts:
  host: {}
ports:
  kind:
    type: enum[radio-list,segmented-control,tab-list]
    doc: Which choice pattern (a fixed binding).
  option:
    type: string
    doc: The option component's contract name (a fixed binding).
  value:
    type: string
    doc: The chosen option's value (controlled); the host maps it to the option's index.
  menuOption:
    type: string
    doc: A second option kind that opens a menu of options (TabList's TabMenu); option feeds count both kinds.
  isDisabled: {type: boolean, doc: The isDisabled the component binds.}
  hasDisabledMessage: {type: boolean, doc: A disabled reason is given.}
  pattern:
    type: enum[navigation,tabs]
    doc: A tab strip's pattern (a fixed binding where it does not vary).
  orientation:
    type: enum[horizontal,vertical]
    doc: The orientation the component binds.
  overflow: {type: string, doc: A tab strip that scrolls (`scroll`).}
  selectOn:
    type: enum[activate,focus]
    doc: 'Whether moving focus chooses: the pairing decides.'
  onChange: {type: callback(string), doc: Runs with the chosen option's value.}
  fade:
    type: boolean
    doc: Whether the strip fades at an edge where tabs overflow.
  arrow_start:
    type: boolean
    doc: Whether the start scroll control shows, because tabs overflow before the start.
  arrow_end:
    type: boolean
    doc: Whether the end scroll control shows, because tabs overflow past the end.
events: {activate: host, 'key:arrows': host, focus-change: host, hover: host}
```

## Boundaries and invariants

- **INV1 — A choice group's contract block binds the module, not a copy.** A
  member's block uses `choice` and binds its ports; it does not restate them.
- **INV2 — The module adds no behavior of its own.** Each port carries a rule a
  member's record already states. Where members differ (a tab strip's
  pattern, the menu option), the port is a fixed binding the member sets.

## Change coupling

A port added to the module is a change to every member record that binds it,
in the same change.

## Owning code

- This record — the `choice` module block.

## Deciding specs

- `spec:AST-082/FR3` — a component has a core contract and a contract per
  platform.

## Verification

| Invariant | Evidence                                       | Failure signal                                    |
| --------- | ---------------------------------------------- | ------------------------------------------------- |
| INV1      | `pnpm check:contracts`                         | A member binds a port the module does not declare |
| INV2      | Review of each port against the member records | A port carries a rule no member record states     |
