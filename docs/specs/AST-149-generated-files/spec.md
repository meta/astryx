---
schema_version: 4
template_version: 2
kind: system-spec
id: spec:AST-149
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-12-16
phase: accepted
owners: [cixzhang]
affects_architecture: [architecture:rtl-audit-evidence]
affects_families: []
affects_contributing: []
affects_consumer_docs: []
---

# Generated files system spec

## Intent

A contributor changes a source file and reviews only that change. Every
generated file (FR1) is built on the contributor's machine, in CI, and when a
package is packed, and is never committed. A theme change touches only its
theme package; a Lab change touches only the Lab package. No
pull request carries a regenerated copy, so no copy pulls in another package's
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

## Requirements

- **FR1 — Generated files live only in `__generated__` directories.** A
  generated file is a file of one of these kinds, which a script or compiler
  writes from other repository files and no person edits:
  - the CLI's theme templates, swatch colors, palette engine, pack-time
    catalogs, and README tables;
  - React Native's generated themes, icon data, and contracts;
  - the Swift package's generated props, themes, tokens, and localized
    strings;
  - Core's data tokens, i18n runtime, CLDR tables, and motion roles;
  - the probe theme and the setup contract;
  - the sandbox's exported routes and motion-lab data, and the docs site's
    generated data.

  Every generated file lives in a directory named `__generated__`, at any
  depth, and no authored file lives inside one. A tool-written file of any
  other kind is outside this record and stays where its own record puts it.
  FR8's contract records and these committed files keep their own record's
  check: a file a consumer installs straight from a repository commit with no
  install step (the agent plugin's skill, `spec:AST-081` FR13); an accepted
  palette snapshot, which an author accepts (`spec:AST-008` DEC-10); and a
  measured record that a scheduled job refreshes in its own pull request (the
  Node legs' test-duration records, `spec:AST-030` FR22).

  FR1 gap: other tool-written files stay committed, or in their own folders,
  outside `__generated__` under their own records: accepted visual-regression
  baselines (`architecture:knowledge-contracts` INV22, `spec:AST-030` FR12),
  release changelogs (`spec:AST-017` FR50), test snapshots
  (`__snapshots__/*.snap`), the interaction legs' duration record
  (`.github/playwright-leg-durations.json`), the theme packages' palette
  references and receipts with their checks (the six theme records and
  `architecture:theme-tokens`), and Core's generated locales
  (`architecture:internationalization` INV15).

- **FR2 — Generated files are never committed.** The repository's root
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
  - A committed record of a public contract (a package's public exports, such
    as React Native's export snapshot, and the public registry routes) is an
    authored record that a tool may write. It changes only when that public
    contract changes.
  - Lists derived from source, such as the sandbox's exported routes, are
    generated files (FR1). A measured record is committed only as FR1 allows.
  - A ratchet baseline fails a change only for a new violation. A change that
    fixes a listed violation passes without editing the baseline; a scheduled
    job removes fixed entries.
- **FR9 — A Lab change stays inside the Lab package.** A change to a Lab
  component or block changes files only under `packages/lab/`, plus its
  stories and its Changeset. No committed record or audit ledger outside
  `packages/lab/` lists a Lab component; the audits still run on Lab stories
  and report their results. A Lab-only change keeps the Lab-only CI route
  (`spec:AST-030` FR26). FR9 gap: `apps/storybook/rtl-audit/targets.json`
  lists Lab story targets, and the comment-provenance and shared-identity lint
  baselines list Lab files, outside `packages/lab/`.
- **FR10 — CI scope and review follow sources.** A source change runs the
  lanes of every package that generates from it, and those lanes generate
  before they test. No lane, code owner, or record review rule is selected by
  a path inside a `__generated__` directory. No drift check exists for a
  generated file; building it is the check.

### Platform support

- Supported feature/engine floor: Node and pnpm versions in the root
  `package.json`; Swift Package Manager for the Swift package.
- Unsupported behavior: a Swift app that pins a repository commit (FR6 limit).
- Browser evidence: none; this contract has no browser-observable behavior.

## Current-state impact

- `spec:AST-112` FR4 and DEC-19: the Swift generated from the contracts is
  built by FR3 and FR4 and is not committed.
- `spec:AST-112` FR15: each package's documentation is built with the package;
  its verification builds it instead of checking a committed copy.
- `spec:AST-066` FR1, `spec:AST-140` FR11, and `spec:AST-030` FR26 and FR33:
  the data tokens, the native seams, the token docs, and React Native's
  generated files are built, and building them is the check (FR10).
- `spec:AST-030` FR26: a Lab component's entry file is its new story; the
  public registry route lock lists no Lab component (FR9).
- `architecture:rtl-audit-evidence`: its committed not-applicable ledger lists
  no Lab component (FR9); a Lab component's verified N/A reason lives in a
  ledger inside `packages/lab/`, and the Lab audit run admits and reports it.
- Generated surfaces this record moves into `__generated__` and out of git:

  | Surface                                                   | Readers                         |
  | --------------------------------------------------------- | ------------------------------- |
  | CLI theme templates, swatch colors, palette engine        | `astryx theme eject`, CLI docs  |
  | CLI README generated tables                               | npm package page                |
  | React Native generated themes, icons, contracts           | React Native package, docs site |
  | Swift generated props, themes, tokens, localized strings  | Swift package                   |
  | Core data tokens, i18n runtime, CLDR tables, motion roles | Core, specs                     |
  | Probe theme, setup contract                               | visual gate, CLI                |
  | Sandbox exported routes and motion-lab data               | sandbox build                   |

- Already uncommitted outputs (the docs site's generated data, the CLI's
  pack-time catalogs) move into `__generated__` directories.

## Verification

| Contract | Verification                                                                                        | Representative states                                        | Mutation or failure expectation                                            |
| -------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | -------------------------------------------------------------------------- |
| FR1      | Repository check lists every generator's output paths and asserts each is inside `__generated__`    | root scripts, package scripts, app scripts                   | A generator writing outside `__generated__` fails the check                |
| FR2      | CI check over `git ls-files` at the pull request head                                               | tracked file in a nested `__generated__`                     | Committing any generated file fails the check and names it                 |
| FR3      | Fresh clone, `pnpm install`, then tests, type checks, Storybook build, sandbox build, `swift build` | clean clone; edited theme source with no explicit generate   | Removing the install hook or a package pre-step fails the clean run        |
| FR3      | Generator rerun with unchanged inputs                                                               | second run after install                                     | A rewritten file or a stale leftover output fails                          |
| FR4      | Pack check: pack, install into a clean project, load every entry point and bin                      | CLI `theme eject`, React Native import, Swift `apple/` build | A generated file missing from a tarball fails the load                     |
| FR4      | Packed file list compared with the last published version's                                         | every published package                                      | A dropped or moved published path fails                                    |
| FR5      | Theme-source change in a pull request                                                               | Neutral palette edit                                         | Any changed path outside the theme package, its tests, or Changeset fails  |
| FR6      | `swift build` from a checkout after install and from the packed `apple/` directory                  | Astryx and AstryxNative products                             | Missing generated Swift fails the build                                    |
| FR7      | README check                                                                                        | CLI README                                                   | A generated marker in a committed document fails                           |
| FR8      | Baseline check on a change that fixes a listed violation                                            | lint baseline with a fixed entry                             | Requiring the entry's removal fails the case                               |
| FR9      | Lab-only change classification                                                                      | new Lab component with blocks and a story                    | Any required path outside `packages/lab/`, its stories, or Changeset fails |
| FR10     | Scope classifier cases                                                                              | theme source change; `__generated__` path in a list          | A lane, owner, or review rule keyed on `__generated__` fails               |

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
package's CI lanes and review.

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

### DEC-3 — Committed records list no Lab surface

**Reference:** `spec:AST-149/DEC-3`
**Decider:** `cixzhang`, `2026-12-16`

Lab is experimental, so its routes, exports, and audit results are not public
contracts. Keeping Lab out of committed records keeps a Lab review to Lab
files. Lab audits still run and report; their committed evidence is recorded
when a component moves to Core.

## Open questions

None.
