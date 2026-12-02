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

Status: in progress. Each invariant names its basis: **decided** (an owner decision, dated, with the record that holds it) or **proposed** (awaiting the owner).

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                       |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Governing contract      | `spec:AST-112` DEC-19: the contracts are a private workspace package, built into each package, and `@astryxdesign/native` is deprecated. `spec:AST-082` DEC-7: every public prop has one definition, the contracts leave `@astryxdesign/native`, and generation serves only existing consumers.                                                                                                |
| System behavior         | One private package, `packages/contracts`, holds every component's API shape. It generates Core's contract types, React Native's types, and the Swift for `packages/native/apple`. Each published package builds in what it uses; none depends on or names the contracts (INV1–INV6).                                                                                                          |
| End-user impact         | None for people using an app. Web pages gain 0 bytes (INV3).                                                                                                                                                                                                                                                                                                                                   |
| Builder impact          | A web app installs `@astryxdesign/core` as today and nothing more. A React Native app installs only its platform package. A Swift build needs no JavaScript toolchain (INV5). A current `@astryxdesign/native` user follows the migration steps.                                                                                                                                               |
| Compatibility/readiness | Private package, outside the published compatibility promise (`spec:AST-017` FR2). A contract change is classified by the published surface it changes (INV7). Gaps today: no `packages/contracts` workspace package exists (INV1); Core's declarations carry no contract types (INV3); no React Native package exists (INV4); the contract model reads Core's component documentation (INV8). |
| Review checks           | Reject a published manifest, declaration, module, or binding that names the contracts package; a contracts import of an Astryx package; committed Swift that differs from regenerated Swift; a generator for a consumer that does not exist.                                                                                                                                                   |
| Governing rules         | `spec:AST-112/DEC-19`; `spec:AST-082/DEC-7`, FR3, FR5, FR14; `spec:AST-017` FR1, FR2, FR4, FR5.                                                                                                                                                                                                                                                                                                |

This table is a review projection; the body below is authoritative.

## Purpose

Every platform that offers a component follows one definition of its props
(`spec:AST-082` FR3). This record owns where that definition lives, how each
platform receives it, and how drift is caught. The outcomes stay in
`spec:AST-082` and `spec:AST-112`; this record holds the mechanism.

## System model

`packages/contracts` is a private workspace package. It holds, per component,
the API shape: the component's name, props, events, and slots, and which props
are core and which belong to one platform, with the reason a platform leaves a
prop out (`spec:AST-082` FR3). It also holds the generators that turn that
shape into each consumer's form.

Generation serves only the consumers that exist (`spec:AST-082` DEC-7):

| Consumer                                                        | What it builds in                                               | What its user installs or imports                                         |
| --------------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Web (`@astryxdesign/core`)                                      | Contract types, inlined in Core's published declarations        | `@astryxdesign/core`, as today. Nothing else.                             |
| React Native (`@astryxdesign/react-native`, `spec:AST-112` FR4) | Its own generated contract types, in its published declarations | Its platform package only. Nothing from the contracts or Core's web code. |
| Swift (`packages/native/apple`)                                 | Generated Swift source, committed to the Swift package          | The Swift package's source. Its build runs no JavaScript.                 |
| Kotlin (Android)                                                | Nothing                                                         | No Android package exists, so nothing is generated for it.                |

A contract change reaches every consumer the next time that consumer builds or
its Swift is regenerated. The flow is one way: the contracts read no Astryx
package, and no consumer reads another consumer's contracts.

## Boundaries and invariants

- **INV1 — The contracts package is private and never published.** Decided by the owner, 2026-11-18 (`spec:AST-112` DEC-19). `packages/contracts` has `"private": true`, is
  outside every release group, and no release publishes it. Its workspace name
  is `@astryxdesign/contracts` (proposed); because it never publishes, the
  name is internal.
- **INV2 — No published package depends on or names the contracts.** Decided by the owner, 2026-11-18 (`spec:AST-112` DEC-19). No published manifest lists the contracts package as
  a dependency, peer dependency, or optional dependency, and no published
  declaration, module, or binding imports or names it.
- **INV3 — Core's declarations build in the contract types; web gains 0 bytes.**
  Decided by the owner, 2026-11-18 (`spec:AST-112` DEC-19). Core's build inlines the contract types its
  public types use, so its published declarations are self-contained. The
  contract types add no JavaScript to any Core entry
  (`architecture:component-import-boundaries` INV10).
- **INV4 — React Native's types build in their own contracts.** Decided by the owner, 2026-11-18 (`spec:AST-112` DEC-19). The React Native package generates its platform
  contracts when it builds and publishes them inside its own declarations
  (`spec:AST-082` FR5).
- **INV5 — Generated Swift is committed and checked for drift.** Decided by the owner, 2026-11-18 and 2026-12-01 (`spec:AST-112` DEC-19, `spec:AST-082` DEC-7). The Swift for `packages/native/apple` is
  committed source. A CI check regenerates it from the contracts and fails when
  the committed files differ, naming the stale file and the command that
  regenerates it.
- **INV6 — Generation serves only existing consumers.** Decided by the owner,
  2026-12-01 (`spec:AST-082` DEC-7). The
  contracts package generates Core's types, React Native's types, and the Swift
  for `packages/native/apple`, and no other target. A generator for a new
  target arrives with the package that consumes it.
- **INV7 — A contract change is classified by the published surface it
  changes.** Decided (`spec:AST-017` FR1, FR2, FR4, FR5, a current record). The contracts package
  itself carries no compatibility promise. Each change is classified by its
  effect on each published package that builds it in:
  - a new optional prop, event, or slot, or a broader accepted value in Core's
    types, is nonbreaking (`[feat]`, a patch) under FR5;
  - a removed or renamed prop, a narrowed accepted value, or a newly required
    prop in Core's types is breaking under FR1 and ships only in a planned
    minor, unless the old usage keeps working through an alias under FR4;
  - a change that reaches only a canary-only package (the React Native package
    or the Swift package) carries no promise while that package is canary-only
    (`spec:AST-082` FR15);
  - a change that alters no published declaration, module, or binding needs no
    Changeset.
- **INV8 — The contracts read no Astryx package.** Proposed. The contracts
  package imports no Astryx package, so a contract change reaches every
  consumer the same way and none waits on another. A package-boundary check
  refuses a contracts import of an Astryx package and a Core import of a native
  platform package (`spec:AST-082` FR14).

Future note: Kotlin generation arrives with an Android package.

## Migration from `@astryxdesign/native`

`@astryxdesign/native` is deprecated (decided: `spec:AST-112/DEC-19`). For its
current users:

1. **The npm canary stops.** `@astryxdesign/native` publishes no further
   version, and its npm deprecation message names its successor (proposed).
2. **Web code** changes nothing: Core's own types carry the contract types
   (INV3).
3. **React Native apps** replace `@astryxdesign/native` with
   `@astryxdesign/react-native` and import components and types from it
   (`spec:AST-112` FR4; proposed until that package publishes).
4. **Swift users** keep building the Swift package in `packages/native/apple`.
   Where that package lives after the deprecation is OQ1; its generated files
   stay committed (INV5) wherever it lives.
5. **Contract authors** edit the definitions in `packages/contracts` and
   regenerate (proposed).

## Current-state impact

- INV1 gap: no `packages/contracts` package exists. The contract model and the
  Swift generator live in `packages/native/src/contract`, and the
  `@astryxdesign/native` canary publishes them.
- INV3 gap: Core's published declarations carry no contract types.
- INV4 gap: no React Native package exists in the repository.
- INV8 gap: the contract model in `packages/native` derives contracts from
  Core's component documentation, so the contracts read Core.

## Change coupling

A change to the contract definitions, a generator, or the generated Swift
reruns the drift check (INV5). A change to any published package's manifest or
declarations reruns the package-boundary check (INV2, INV8). A new generator
target is a change to this record (INV6).

## Owning code

- `packages/native/src/contract/` — the contract model, the Swift generator,
  and the drift test; the INV1 gap names its successor, `packages/contracts`.
- `packages/native/apple/Sources/AstryxNative/Generated/` — the committed,
  generated Swift (INV5).

## Deciding specs

- `spec:AST-112/DEC-19` — the contracts are a private workspace package built
  into each package; generated platform code is committed with a CI drift
  check; `@astryxdesign/native` is deprecated.
- `spec:AST-082/DEC-7` — the contracts do not live in `@astryxdesign/native`, which is deprecated; every public prop has one definition that each surface builds in; contracts are generated only for consumers that exist.
- `spec:AST-017/FR2` — private packages are outside the published
  compatibility promise; FR1, FR4 and FR5 classify a change to a published
  package.

## Open questions

- **OQ1 — Where do the Swift package, the logic core, and its host live?**
  (`human-design`) Options: a private workspace package for Apple platforms
  that the React Native package vendors when it packs (`spec:AST-112` OQ3);
  the platform layer of the React Native package; or a SwiftPM package
  published from the repository.
- **OQ2 — Do component records decide which props are core?** (`human-api`)
  Options: each component record states, per prop, core or the platforms that
  honor it, with the reason, and the contracts are checked against it; or the
  contracts alone hold the split.
- **OQ3 — Does native intent move into the theme definition?** (`human-api`)
  Options: a `native` member of `defineTheme`, experimental under
  `spec:AST-017` FR21; or `defineNativeTheme` kept in each JavaScript native
  platform package, reading its vocabulary from the contracts.
- The source form the contracts are generated from is `spec:AST-112` OQ2.

## Verification

| Invariant | Evidence                                                                                                          | Failure signal                                                                                     |
| --------- | ----------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| INV1      | Release-group configuration and the contracts package manifest                                                    | The contracts package lacks `"private": true` or appears in a release group                        |
| INV2      | `npm pack` file, manifest, and declaration scan of every published package                                        | A published manifest, declaration, module, or binding names the contracts package                  |
| INV3      | Core's packed declarations type-check with the contracts package absent; first-load size of the reference pages   | A Core declaration imports the contracts package; a reference page gains bytes from contract types |
| INV4      | The React Native package's packed declarations type-check with the contracts package absent                       | A React Native declaration imports the contracts package                                           |
| INV5      | `packages/native/src/contract/contracts.test.ts` ("keeps the committed Swift binding in sync with the contracts") | A committed Swift file differs from its regenerated form                                           |
| INV6      | Review of the generators against the consumer table                                                               | A generator writes a target no package in the repository consumes                                  |
| INV7      | The Changeset classification review (`spec:AST-017`) of a change to Core's generated types                        | A removed, renamed, or narrowed prop in Core's types ships as a patch without an alias             |
| INV8      | Package-boundary check                                                                                            | The contracts import an Astryx package; Core imports a native platform package                     |
