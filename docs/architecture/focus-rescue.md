---
schema_version: 1
template_version: 3
kind: architecture
id: architecture:focus-rescue
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
owners: [cixzhang]
applies_to: [docs/architecture/focus-rescue.md]
verified_by: [scripts/check-contracts.test.mjs]
deciding_specs: [spec:AST-082/FR3]
---

# Focus rescue architecture

<!-- Describe the system, not the project: present tense, what it does. No proposals, history, pull requests, research, or project status (what is built so far, what goes first) in the record. A requirement gap reads `<FR or INV id> gap: <observable mismatch>`; one line such as `Status: in progress` may say the record is still in progress. See docs/contributing/spec-writing.md and report its rubric results in the pull request. -->

Status: in progress.

## Contract at a glance

| Area                    | Contract                                                                                                                                                                        |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Governing contract      | Each member's own component record: `component:CommentPin`, `component:LayoutPanel`, `component:SideNav`, `component:TransferList`. This record decides no behavior of its own. |
| System behavior         | One shared `focus-rescue` module: before a focused element leaves, focus moves to the first destination in the same region, so it is never lost to the document.                |
| End-user impact         | None directly. The members behave the same way wherever their records agree.                                                                                                    |
| Builder impact          | A member's contract block binds the module instead of restating the shared behavior.                                                                                            |
| Compatibility/readiness | Records only. INV1 gap: CommentPin and TransferList do not yet bind the module in a contract block.                                                                             |
| Review checks           | Reject a member block that restates a port the module owns, and a port that broadens a member record's behavior.                                                                |
| Governing rules         | `spec:AST-082/FR3`; `architecture:component-contracts`.                                                                                                                         |

This table is a review projection; the body below is authoritative.

## Purpose

CommentPin, LayoutPanel, SideNav and TransferList share this behavior, and each member's record owns its own use of it.
This record owns the contract module they share, so each member's block binds
it once rather than repeating it.

## System model

```astryx
module: focus-rescue
doc: Focus moves to the first destination there before a focused element leaves.
ports: {}
```

## Boundaries and invariants

- **INV1 — A member's contract block binds the module, not a copy.**
- **INV2 — The module adds no behavior of its own.** Each port carries a rule a
  member's record already states.

## Change coupling

A port added to the module is a change to every member record that binds it, in
the same change.

## Owning code

- This record — the `focus-rescue` module block.

## Deciding specs

- `spec:AST-082/FR3` — a component has a core contract and a contract per
  platform.

## Verification

| Invariant | Evidence                                       | Failure signal                                    |
| --------- | ---------------------------------------------- | ------------------------------------------------- |
| INV1      | `pnpm check:contracts`                         | A member binds a port the module does not declare |
| INV2      | Review of each port against the member records | A port carries a rule no member record states     |
