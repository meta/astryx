---
schema_version: 4
template_version: 2
kind: system-spec
id: spec:AST-149
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-12-23
phase: proposed
owners: [cixzhang]
affects_architecture: []
affects_families: []
affects_contributing: []
affects_consumer_docs: []
---

# Generated files system spec

<!-- path-applicability:v1 -->

```json
{
  "paths": [".gitignore"]
}
```

## Intent

A contributor changes a source file and reviews only that change. Every
generated file (FR1) is built on the contributor's machine, in CI, and when a
package is packed, and is never committed. The contract props types are the
one exception: they are committed, with a staleness check (FR1, DEC-4). A theme or Lab change rewrites no
generated copy in another package. No pull request carries a regenerated copy, so no copy pulls in another package's
CI lanes, owners, or review rules, and no drift check fails because a copy was
not refreshed.

People who install a published Astryx package see no change: every package
ships the same files and behaves the same.

## Non-goals

- How each generator computes its output. Each generator's own record owns
  that; this record owns where the output lives, when it is built, and that it
  is never committed.
- Authored files that tools only check, such as the CLI's block templates,
  test fixtures, and Changesets.
- Equivalent internal implementations remain valid when they satisfy this
  contract.
- Tool-written files outside FR1's list, each governed by its own record:
  accepted visual-regression baselines (`architecture:knowledge-contracts`
  INV22, `spec:AST-030` FR12), release changelogs (`spec:AST-017` FR50), test
  snapshots (`__snapshots__/*.snap`), the interaction legs' duration record,
  the theme packages' palette references and receipts and their checks
  (`spec:AST-008` DEC-10 and the six theme records), and Core's generated
  locales and runtime catalogs (`architecture:internationalization` INV15).
- Committed records and audit lists that name Lab components, each governed by
  its own record: the public registry route lock and the Lab-only CI route
  (`spec:AST-030`), the RTL audit's ledger and targets
  (`architecture:rtl-audit-evidence`), test timing records, interaction and
  release lists, visual-gate exclusions, and lint baselines.
- React Native's export snapshot and how it relates to
  `architecture:public-component-api` INV24, governed by those records.

## Requirements

- **FR1 — Generated files live only in `__generated__` directories.** A
  generated file is a file of one of these kinds, which a script or compiler
  writes from other repository files and no person edits:
  - the CLI's theme templates, swatch colors, palette engine, pack-time
    catalogs, and README tables;
  - React Native's generated themes, icon data, contracts, and native seams;
  - the Swift package's generated props, themes, tokens, and localized
    strings;
  - Core's data tokens, CLDR tables, and motion roles, and the contract props types of Core and React Native (committed, below);
  - the probe theme and the setup contract;
  - the sandbox's exported routes and motion-lab data, and the docs site's
    generated data.

  Every generated file lives in a directory named `__generated__`, at any
  depth, except the contract props types below, and no authored file lives
  inside one. A tool-written file of any
  other kind is outside this record and stays where its own record puts it.
  FR8's contract records and these committed files keep their own record's
  check: a file a consumer installs straight from a repository commit with no
  install step (the agent plugin's skill, `spec:AST-081` FR13); an accepted
  palette snapshot, which an author accepts (`spec:AST-008` DEC-10); and a
  measured record that a scheduled job refreshes in its own pull request (the
  Node legs' test-duration records, `spec:AST-030` FR22). The contract props
  types are the one generated file that is committed. The spec blocks generate them into a `types/`
  directory inside each target package (Core and React Native), and that
  package's components type their props with them. A staleness check fails when
  a committed type differs from what the spec blocks generate. Every other
  contracts output, such as conformance rows and token output, is a generated
  file.

- **FR2 — Generated files are never committed.** The contract props types are
  the one exception (FR1, DEC-4). The repository's root
  `.gitignore` ignores `__generated__/` at every depth. CI fails a pull request
  whose head tracks any path inside a `__generated__` directory, and names the
  path. A pull request diff therefore never contains a generated file.
- **FR3 — Every development entry point builds what it reads.**
  - `pnpm install` at the repository root generates every package's
    `__generated__` files. A fresh clone followed by `pnpm install` is a
    working checkout: tests, type checks, Storybook, the docs site, the
    sandbox, the CLI run from source, and the Swift package build without
    another command.
  - Each package's `dev`, `build`, `test`, and `typecheck` scripts first
    regenerate the `__generated__` files that package reads, so an edited
    source reaches its outputs with no separate generate step.
  - Generation is deterministic and incremental. A run whose inputs are
    unchanged rewrites no file. A generator deletes any file in its
    `__generated__` directory that it no longer writes.
- **FR4 — Published packages ship their generated files.** Each package's
  `prepack` regenerates its `__generated__` files before packing, and the
  packed tarball contains every generated file that its exports, bin, or
  shipped assets read. A pack check installs each packed tarball into a clean
  project and loads each entry point and bin. Moving a file into
  `__generated__` changes no published entry point, asset path, or behavior.
- **FR5 — Downstream outputs derive from their source packages.** The CLI's
  theme templates, swatch colors, and palette engine; React Native's themes,
  icon data, and contracts; and the Swift package's themes,
  tokens, localized strings, and generated props are built from Core and the
  theme packages by FR3 and FR4. A change to a theme package's source changes
  files only in that theme package, plus its tests and its Changeset.
- **FR6 — The Swift package builds from generated sources.** Generated Swift
  lives in `__generated__` directories under the Swift package's `Sources/`.
  The Swift package builds from a checkout after `pnpm install` and from the
  `apple/` directory of the packed npm package. FR6 limit: Swift Package
  Manager cannot run the Node generator, so a Swift app cannot depend on a
  raw repository commit; it depends on the packed `apple/` directory.
- **FR7 — No committed document carries a generated section.** A committed
  document is authored throughout. A package README whose published copy
  lists generated tables (commands, error codes, responses) links to the
  generated reference on the docs site; `prepack` writes the tables into the
  packed README.
- **FR8 — Committed contract records change only with their contract.**
  - A committed record of a public contract is an authored record that a tool
    may write. It changes only when that public contract changes.
  - Lists derived from source, such as the sandbox's exported routes, are
    generated files (FR1). A measured record is committed only as FR1 allows.
  - A ratchet baseline fails a change only for a new violation. A change that
    fixes a listed violation passes without editing the baseline; a scheduled
    job removes fixed entries.
- **FR9 — A Lab change rewrites no generated copy outside Lab.** A change to a
  Lab component or block changes no generated file (FR1) outside
  `packages/lab/`. Committed records and audit lists that name Lab components
  are outside this record (Non-goals).
- **FR10 — CI scope and review follow sources.** A source change runs the
  lanes of every package that generates from it, and those lanes generate
  before they test. No lane, code owner, or record review rule is selected by
  a path inside a `__generated__` directory. No drift check exists for a
  generated file; building it is the check. The contract props types are the
  one exception: their staleness check (FR1) fails a stale committed type.

### Platform support

- Supported feature/engine floor: Node and pnpm versions in the root
  `package.json`; Swift Package Manager for the Swift package.
- Unsupported behavior: a Swift app that pins a repository commit (FR6 limit).
- Browser evidence: none; this contract has no browser-observable behavior.

## Current-state impact

- Gaps against this record, each closed by the change that moves its
  surface:
  - FR1 gap: no generated file lives in a `__generated__` directory; each
    surface in the table below still writes to its committed location.
  - FR2 gap: the root `.gitignore` has no `__generated__/` rule, and no CI
    check fails a pull request that tracks a path inside one.
  - FR3 gap: `pnpm install` and the package scripts do not yet generate every
    surface below; a fresh checkout reads the committed copies.
  - FR4 gap: no pack check installs each packed tarball and loads its entry
    points and bins.
  - FR5 and FR9 gap: a theme or Lab source change still rewrites the committed
    CLI, React Native and Swift copies in the same pull request.
  - FR7 gap: the CLI README still carries generated sections.
  - FR10 gap: the drift checks on the committed copies remain, and lane and
    review scope still match their paths.
- Until each record below is amended, this record governs where generated
  output lives and whether it is committed; the listed requirements that
  commit a generated file or check one for drift are gaps here, not rules.
- Current records that this record contradicts and that change as their
  surface moves (OQ1): `spec:AST-112` DEC-19, FR4's contracts drift check, OQ2 and FR15,
  `spec:AST-066` FR1, `spec:AST-140` FR11, `spec:AST-093` FR5, `architecture:theme-tokens` Verification INV9,
  `component:FileInput` Verification FR3–FR5, and `spec:AST-030` FR33 commit
  generated files, require a drift check on them, or place the contract types
  in a shared package.
- Generated surfaces this record moves into `__generated__` and out of git:

  | Surface                                                  | Readers                         |
  | -------------------------------------------------------- | ------------------------------- |
  | CLI theme templates                                      | `astryx theme eject`, CLI docs  |
  | CLI README generated tables                              | npm package page                |
  | React Native generated themes, icons, contracts, seams   | React Native package, docs site |
  | Swift generated props, themes, tokens, localized strings | Swift package                   |
  | Core data tokens, CLDR tables, motion roles              | Core, specs                     |
  | Probe theme, setup contract                              | visual gate, CLI                |
  | Sandbox exported routes and motion-lab data              | sandbox build                   |

- Already uncommitted outputs (the docs site's generated data, the CLI's
  pack-time catalogs, swatch colors and palette engine) move into
  `__generated__` directories.

## Verification

| Contract | Verification                                                                                                                                                  | Representative states                                        | Mutation or failure expectation                                                                                                                                             |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1      | Repository check lists the output paths of every generator of FR1's listed kinds, except the contract props types, and asserts each is inside `__generated__` | root scripts, package scripts, app scripts                   | A generator of a listed kind writing outside `__generated__` fails the check; the contract props types and the committed files of other kinds that FR1 names are outside it |
| FR1      | Staleness check: regenerate the contract props types and compare with the committed `types/` directories                                                      | a changed spec block; an edited committed type               | A committed type that differs from what the spec blocks generate fails                                                                                                      |
| FR2      | CI check over `git ls-files` at the pull request head                                                                                                         | tracked file in a nested `__generated__`                     | Committing any path inside a `__generated__` directory fails the check and names it; the committed contract props types, in `types/`, pass                                  |
| FR3      | Fresh clone, `pnpm install`, then tests, type checks, Storybook build, sandbox build, `swift build`                                                           | clean clone; edited theme source with no explicit generate   | Removing the install hook or a package pre-step fails the clean run                                                                                                         |
| FR3      | Generator rerun with unchanged inputs                                                                                                                         | second run after install                                     | A rewritten file or a stale leftover output fails                                                                                                                           |
| FR4      | Pack check: pack, install into a clean project, load every entry point and bin                                                                                | CLI `theme eject`, React Native import, Swift `apple/` build | A generated file missing from a tarball fails the load                                                                                                                      |
| FR4      | Packed file list compared with the last published version's                                                                                                   | every published package                                      | A dropped or moved published path fails                                                                                                                                     |
| FR5      | Theme-source change in a pull request                                                                                                                         | Neutral palette edit                                         | Any changed path outside the theme package, its tests, or Changeset fails                                                                                                   |
| FR6      | `swift build` from a checkout after install and from the packed `apple/` directory                                                                            | Astryx and AstryxNative products                             | Missing generated Swift fails the build                                                                                                                                     |
| FR7      | README check                                                                                                                                                  | CLI README                                                   | A generated marker in a committed document fails                                                                                                                            |
| FR8      | Baseline check on a change that fixes a listed violation                                                                                                      | lint baseline with a fixed entry                             | Requiring the entry's removal fails the case                                                                                                                                |
| FR9      | Lab change classification                                                                                                                                     | new Lab component with blocks and a story                    | A generated file changed outside `packages/lab/` fails                                                                                                                      |
| FR10     | Scope classifier cases                                                                                                                                        | theme source change; `__generated__` path in a list          | A lane, owner, or review rule keyed on `__generated__` fails                                                                                                                |

## Decision log

### DEC-1 — Generated files live in `__generated__` directories and are never committed

**Reference:** `spec:AST-149/DEC-1`
**Decider:** `cixzhang`, `2026-12-16`

One location and one rule make a generated file recognizable by its path and
keep it out of every diff. Contributors review only what they wrote; a source
change rewrites no copy in another package, widens no CI scope, and adds no
reviewer. Generation runs at install, at each development entry point, and at
pack, so checkouts and published packages keep working.

Rejected: committed generated files with drift checks, because every source
change then rewrites copies in other packages and each copy pulls in that
package's CI lanes and review. DEC-4 names the one exception, the contract
props types.

### DEC-2 — The Swift package depends on its packed directory, not on a commit

**Reference:** `spec:AST-149/DEC-2`
**Decider:** `cixzhang`, `2026-12-16`

The Swift package's manifest is not at the repository root, so Swift Package
Manager cannot resolve it from a repository URL. Swift apps use the package
from a checkout after install or from the packed `apple/` directory, and both
carry the generated Swift.

Rejected: a Swift-only branch or tag that CI fills with generated Swift,
because it adds a release surface for a consumer that cannot exist while the
manifest is nested.

### DEC-3 — Generated files list no Lab surface outside Lab

**Reference:** `spec:AST-149/DEC-3`
**Decider:** `cixzhang`, `2026-12-16`

Lab is experimental, so a Lab change should rewrite no generated copy in
another package. Committed records and audit lists that name Lab components
keep their own records' rules.

### DEC-4 — Contract props types stay committed in each target package

**Reference:** `spec:AST-149/DEC-4`
**Decider:** `cixzhang`, `2026-12-18`

Components type their props with the contract types, so the types live in the
package that uses them and a reader sees them in the source tree. A staleness
check keeps them equal to what the spec blocks generate. They are the one
generated file that DEC-1 lets a commit carry.

Rejected: a separate private types package, because the components that use
the types then import them across packages.

## Open questions

- **OQ1 — Records to amend as each surface moves.** These current
  requirements commit a generated file or require a drift check on one, against
  FR2 and FR10: `spec:AST-112` DEC-19 and FR4's contracts drift check (the Swift generated
  from the contracts is committed and drift-checked, and the Kotlin will be once an Android package exists, and the shared contracts
  are a private workspace package, `packages/contracts`, that Core's and React
  Native's types build in, which DEC-4 replaces with types generated into each
  target package) and OQ2 (the contracts' source form, which the spec blocks would settle as a third option beside its schema and TypeScript), and FR15 (the documentation drift check); `spec:AST-066` FR1 (the data-token drift check);
  `spec:AST-140` FR11 (the native seam check); `spec:AST-093` FR5 (native
  component changes pass the contract drift tests); `architecture:theme-tokens`
  Verification INV9 (`check-cli-theme-bundle.test.mjs` checks the CLI's
  bundled theme copies byte for byte against the packages);
  `component:FileInput` Verification FR3–FR5 (the probe-theme check); `spec:AST-030` FR33 (the React Native lane runs the
  package's generated-file checks). Each changes in the pull request that
  moves the surface it covers; until then this record governs (Current-state
  impact).
- **OQ2 — The contract types' exact paths.** FR1 and DEC-4 name a `types/`
  directory inside Core and React Native; the exact directory under each
  package is not yet named.
