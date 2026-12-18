---
schema_version: 1
template_version: 3
kind: architecture
id: architecture:listbox
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
owners: [cixzhang]
applies_to: [docs/architecture/listbox.md]
verified_by: [scripts/check-contracts.test.mjs]
deciding_specs: [spec:AST-082/FR3]
---

# Listbox architecture

<!-- Describe the system, not the project: present tense, what it does. No proposals, history, pull requests, research, or project status (what is built so far, what goes first) in the record. A requirement gap reads `<FR or INV id> gap: <observable mismatch>`; one line such as `Status: in progress` may say the record is still in progress. See docs/contributing/spec-writing.md and report its rubric results in the pull request. -->

Status: in progress.

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                          |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Governing contract      | Each member's own component record: `component:Selector`, `component:ComplexSelector`, `component:Typeahead`, `component:Tokenizer`, `component:CommandPalette`, `component:TabMenu`. This record decides no behavior of its own. |
| System behavior         | One shared `listbox` module carries what the members' popup option lists have in common: a highlighted option by id, one selection, and keys and typeahead that move the highlight.                                               |
| End-user impact         | None directly. The members' option lists move and choose the same way wherever their records agree.                                                                                                                               |
| Builder impact          | A member's contract block binds the module's ports instead of restating the shared list behavior.                                                                                                                                 |
| Compatibility/readiness | Records only. INV1 gap: CommandPalette and TabMenu do not yet bind the module in a contract block.                                                                                                                                |
| Review checks           | Reject a member block that restates a port the module owns, and a port that broadens a member record's behavior.                                                                                                                  |
| Governing rules         | `spec:AST-082/FR3`; `architecture:component-contracts`.                                                                                                                                                                           |

This table is a review projection; the body below is authoritative.

## Purpose

Selector, ComplexSelector, Typeahead, Tokenizer, CommandPalette and TabMenu
each open a list of options in a popup. Each component record owns its own
behavior. This record owns the contract module their lists share, so each
member's block binds it once rather than repeating it.

## System model

The `listbox` module block below lists the ports a member binds and the host
events the module takes. `value` and `onChange` carry the selected option,
and `open` and `onOpenChange` the popup's state; the member's caller controls
both.

```astryx
module: listbox
doc: 'A popup list of options: highlight by id, one selection, typeahead.'
ports:
  value: {type: string, doc: The selected option id.}
  open: {type: boolean, doc: The open the component binds.}
  onChange: {type: callback(string), doc: The onChange the component binds.}
  onOpenChange: {type: callback(boolean), doc: The onOpenChange the component binds.}
events:
  key:arrows: the part it runs on
  key:home: the part it runs on
  key:end: the part it runs on
  key:typeahead: the part it runs on
  hover: the part it runs on
```

## Boundaries and invariants

- **INV1 — A member's contract block binds the module, not a copy.** A member
  that opens a popup option list uses `listbox` and binds its ports.
- **INV2 — The module adds no behavior of its own.** Each port and event
  carries a rule a member's record already states.

## Change coupling

A port added to the module is a change to every member record that binds it,
in the same change.

## Owning code

- This record — the `listbox` module block.

## Deciding specs

- `spec:AST-082/FR3` — a component has a core contract and a contract per
  platform.

## Verification

| Invariant | Evidence                                       | Failure signal                                    |
| --------- | ---------------------------------------------- | ------------------------------------------------- |
| INV1      | `pnpm check:contracts`                         | A member binds a port the module does not declare |
| INV2      | Review of each port against the member records | A port carries a rule no member record states     |
