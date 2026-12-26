---
schema_version: 1
template_version: 3
kind: architecture
id: architecture:contracts-package
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
owners: [cixzhang]
applies_to:
  [
    packages/native/src/contract/,
    packages/native/apple/Sources/AstryxNative/Generated/,
  ]
verified_by: [packages/native/src/contract/contracts.test.ts]
deciding_specs: [spec:AST-112/DEC-19, spec:AST-082/DEC-7, spec:AST-017/FR2]
---

# Contracts package architecture

<!-- Describe the system, not the project: present tense, what it does. No proposals, history, pull requests, research, or project status (what is built so far, what goes first) in the record. A requirement gap reads `<FR or INV id> gap: <observable mismatch>`; one line such as `Status: in progress` may say the record is still in progress. See docs/contributing/spec-writing.md and report its rubric results in the pull request. -->

Status: in progress. Each invariant names its basis: **decided** (a dated owner decision with the record that holds it, or a current record) or **proposed** (awaiting the owner).

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Governing contract      | `spec:AST-112` DEC-19: the contracts are a private workspace package, built into each package, and `@astryxdesign/native` is deprecated. `spec:AST-082` DEC-7: every public prop has one definition, the contracts leave `@astryxdesign/native`, and generation serves only existing consumers.                                                                                                                     |
| System behavior         | Each component's contract is a block in its spec record (`architecture:component-contracts`). One private package, `packages/contracts`, holds the generator that reads those blocks and writes each consumer's props types into that consumer's own `types/` directory, where they are committed and the consumer's components use them. No published package depends on or names the contracts (INV1–INV6, INV9). |
| End-user impact         | None for people using an app. Web pages gain 0 bytes (INV3).                                                                                                                                                                                                                                                                                                                                                        |
| Builder impact          | A web app installs `@astryxdesign/core` as today and nothing more. A React Native app installs only its platform package. A reviewer reads a props change in the committed `types/` directory of the package it changes (INV5). A current `@astryxdesign/native` user follows the migration steps.                                                                                                                  |
| Compatibility/readiness | Private package, outside the published compatibility promise (`spec:AST-017` FR2). A contract change is classified by the published surface it changes (INV7). Current-state impact lists the gaps.                                                                                                                                                                                                                 |
| Review checks           | Reject a published package that lists the contracts package as a dependency, peer dependency, or optional dependency, or a published declaration, module, or binding that imports or names it; a contracts import of an Astryx package; committed props types that differ from regenerated ones; a component that redeclares a generated prop; a generator for a consumer that does not exist.                      |
| Governing rules         | `spec:AST-112/DEC-19`; `spec:AST-082/DEC-7`, FR3, FR5, FR14, FR16; `spec:AST-017` FR1, FR2, FR4, FR5, FR7.                                                                                                                                                                                                                                                                                                          |

This table is a review projection; the body below is authoritative.

## Purpose

Every platform that offers a component follows one definition of its props
(`spec:AST-082` FR3). This record owns where that definition lives, how each
platform receives it, and how drift is caught. The outcomes stay in
`spec:AST-082` and `spec:AST-112`; this record holds the mechanism.

## System model

Each component's API shape is a block in its spec record: the component's
name, props, events, and slots, and which props are core and which belong to
one platform, with the reason (`spec:AST-082` FR3). Each platform's additions
are a block in that platform's record. `architecture:component-contracts`
owns that vocabulary (INV9).

`packages/contracts` is a private workspace package. It holds the generator
that reads the blocks and writes each consumer's form.

Generation serves only the consumers that exist (`spec:AST-082` DEC-7):

| Consumer                                    | What it builds in                                                                                      | What its user installs or imports                                         |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| Web (`@astryxdesign/core`)                  | Its props types, generated into `packages/core/src/types/`, committed, and in its declarations         | `@astryxdesign/core`, as today. Nothing else.                             |
| React Native (`@astryxdesign/react-native`) | Its props types, generated into `packages/react-native/src/types/`, committed, and in its declarations | Its platform package only. Nothing from the contracts or Core's web code. |

A contract change reaches every consumer when its props types are
regenerated; the regenerated files are part of the same change. No consumer reads another consumer's contracts, and
the contracts read no Astryx package (INV8, proposed).

## Boundaries and invariants

- **INV1 — The contracts package is private and never published.** Decided by the owner, 2026-11-18 (`spec:AST-112` DEC-19). `packages/contracts` has `"private": true`, is
  outside every release group, is not marked `astryx.canaryOnly`, and no
  release or canary publishes it. Its workspace name
  is `@astryxdesign/contracts` (proposed); because it never publishes, the
  name is internal.
- **INV2 — No published package depends on or names the contracts.** No
  published manifest lists the contracts package as a dependency, peer
  dependency, or optional dependency: decided by the owner, 2026-11-18
  (`spec:AST-112` DEC-19). No published declaration, module, or binding imports
  or names it: proposed.
- **INV3 — Core's declarations build in the contract types; web gains 0 bytes.**
  Decided by the owner, 2026-11-18 (`spec:AST-112` DEC-19). Core's props types
  are part of Core's own source (INV5), so its published declarations are
  self-contained, and web pages gain 0 bytes from the contracts.
- **INV4 — React Native's types build in their own contracts.** Decided by the
  owner, 2026-11-18 (`spec:AST-112` DEC-19). The React Native package's props
  types are part of its own source (INV5) and publish inside its own
  declarations (`spec:AST-082` FR5).
- **INV5 — Each consumer's props types are generated into its own `types/`
  directory and committed.** Decided by the owner, 2026-12-18. Generated code
  is committed with a check that fails when it is stale (`spec:AST-112`
  DEC-19); the props types are that code, in `packages/core/src/types/` and
  `packages/react-native/src/types/`. They stay outside any `__generated__/`
  directory, so a reviewer reads a props change in the package it changes.
  Each component's props type comes from its generated type; a platform's
  additions extend it, and a component never redeclares a generated prop.
- **INV6 — Generation serves only existing consumers.** Decided by the owner,
  2026-12-01 (`spec:AST-082` DEC-7) and 2026-12-18. The contracts package
  generates Core's types and React Native's types, and no other target. A
  generator for a new target, such as Swift or Kotlin, arrives with the
  package that consumes it and that platform's record.
- **INV7 — A contract change is classified by the published surface it
  changes.** Decided (`spec:AST-017` FR1, FR2, FR4, FR5, FR7, a current record). The contracts package
  itself carries no compatibility promise. Each change is classified by its
  effect on each published package that builds it in:
  - a new optional prop, event, or slot, or a broader accepted value in Core's
    types, is nonbreaking under FR5 and ships as a patch `[feat]` under FR7;
  - a removed or renamed prop, a narrowed accepted value, or a newly required
    prop in Core's types is breaking under FR1 and ships only in a planned
    minor as `[breaking]` (FR7), unless the old usage keeps working through an
    alias under FR4;
  - a change that reaches only a canary-only package (the React Native package
    or the Swift package) carries no promise while that package is canary-only
    (`spec:AST-082` FR15);
  - a change that alters no published declaration, module, or binding ships
    nothing to consumers and needs no Changeset (FR7).
- **INV8 — The contracts read no Astryx package.** Proposed. The contracts
  package imports no Astryx package, so a contract change reaches every
  consumer the same way and none waits on another. A package-boundary check
  refuses a contracts import of an Astryx package and a Core import of a native
  platform package (`spec:AST-082` FR14, FR16).

- **INV9 — The definitions live in the spec blocks.** Decided by the owner,
  2026-12-18. A component's contract is the block in its spec record, and a
  platform's additions are the block in that platform's record
  (`architecture:component-contracts`). The contracts package holds no
  definitions of its own; the generator reads the blocks and names no
  platform.
- **INV10 — The generator runs on Node alone.** Proposed. The generator and
  its checks are Node and TypeScript, so a fresh clone builds its props types
  with `pnpm install` and no other toolchain.

## Migration from `@astryxdesign/native`

`@astryxdesign/native` is deprecated (decided: `spec:AST-112/DEC-19`). For its
current users:

1. **The npm canary stops.** `@astryxdesign/native` publishes no further
   version, and its npm deprecation message names its successor (proposed).
2. **Web code** changes nothing: Core's own types carry the contract types
   (INV3).
3. **React Native apps** take components and types from
   `@astryxdesign/react-native` (`spec:AST-112` FR4; proposed). Where the
   platform type conditions and `defineNativeTheme` live is `spec:AST-112` OQ8.
4. **Swift users** keep building the Swift package in `packages/native/apple`.
   Where the Swift binding lives after the deprecation is `spec:AST-112` OQ8.
   No Swift is generated from the spec blocks (INV6).
5. **Contract authors** edit the block in the component's spec record, or in
   the platform's record, and regenerate the props types in the same change
   (INV5, INV9).

## Current-state impact

- INV1 gap: no `packages/contracts` package exists. The contract model and the
  Swift generator live in `packages/native/src/contract`, and the
  `@astryxdesign/native` canary publishes them.
- INV3 gap: Core's published declarations carry no contract types.
- INV4 gap: the React Native package's contracts are written against Core's
  component documentation and its own additions files, not generated from the
  spec blocks.
- INV5 gap: neither `packages/core/src/types/` nor
  `packages/react-native/src/types/` exists, and components declare their own
  props types.
- INV8 gap: the contract model in `packages/native` derives contracts from
  Core's component documentation, so the contracts read Core.
- INV9 gap: no spec record holds a contract block yet.

## Change coupling

A change to a contract block or the generator regenerates the committed props
types in the same change, and the staleness check fails when they differ
(INV5). A change to any published package's manifest or
declarations reruns the package-boundary check (INV2, INV8). A new generator
target is a change to this record (INV6).

## Owning code

- `packages/native/src/contract/` — the contract model, the Swift generator,
  and the drift test; the INV1 gap names its successor, `packages/contracts`.
- `packages/native/apple/Sources/AstryxNative/Generated/` — the committed,
  generated Swift that the deprecated package keeps; no generator here writes
  it (INV6).

## Deciding specs

- `spec:AST-112/DEC-19` — the contracts are a private workspace package built
  into each package; generated platform code is committed with a CI drift
  check; `@astryxdesign/native` is deprecated.
- `spec:AST-082/DEC-7` — the contracts do not live in `@astryxdesign/native`, which is deprecated; every public prop has one definition that each surface builds in; contracts are generated only for consumers that exist.
- `spec:AST-017/FR2` — private packages are outside the published
  compatibility promise; FR1, FR4 and FR5 classify a change to a published
  package, and FR7 sets its Changeset tag and bump.

## Open questions

- Where `@astryxdesign/native`'s Swift binding, `defineNativeTheme`, and the
  platform type conditions live after the deprecation is `spec:AST-112` OQ8.
  INV9 records the owner's answer to the source form `spec:AST-112` OQ2 asks
  about.

## Verification

| Invariant | Evidence                                                                                                                                            | Failure signal                                                                                                                                                            |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| INV1      | Release-group configuration, the canary publish set, and the contracts package manifest                                                             | The contracts package lacks `"private": true`, appears in a release group, or is marked `astryx.canaryOnly`                                                               |
| INV2      | `npm pack` file, manifest, and declaration scan of every published package                                                                          | A published package lists the contracts package as a dependency, peer dependency, or optional dependency; a published declaration, module, or binding imports or names it |
| INV3      | Core's packed declarations type-check with the contracts package absent; first-load size of the reference pages                                     | A Core declaration imports the contracts package; a reference page gains bytes from contract types                                                                        |
| INV4      | The React Native package's packed declarations type-check with the contracts package absent                                                         | A React Native declaration imports the contracts package                                                                                                                  |
| INV5      | The staleness check over each consumer's committed `types/` directory, and a type assertion per component that its props type is its generated type | A committed props type differs from its regenerated form; a component's props drop, add, or retype a generated prop                                                       |
| INV6      | Review of the generators against the consumer table                                                                                                 | A generator writes a target no package in the repository consumes                                                                                                         |
| INV7      | The Changeset classification review (`spec:AST-017`) of a change to Core's generated types                                                          | A removed, renamed, or narrowed prop in Core's types ships as a patch without an alias                                                                                    |
| INV8      | Package-boundary check                                                                                                                              | The contracts import an Astryx package; Core imports a native platform package                                                                                            |
| INV9      | `pnpm check:contracts` (`architecture:component-contracts`) and review of the generator's inputs                                                    | The generator reads a definition outside a spec block, or names a platform                                                                                                |
| INV10     | A fresh clone's `pnpm install` on a machine with Node alone                                                                                         | Building the props types needs a toolchain other than Node                                                                                                                |
