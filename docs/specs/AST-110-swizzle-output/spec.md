---
schema_version: 4
template_version: 2
kind: system-spec
id: spec:AST-110
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-10-31
phase: accepted
owners: [cixzhang, josephfarina]
affects_architecture: [architecture:cli-surface, architecture:layer-runtime]
affects_families: []
affects_contributing: []
affects_consumer_docs: [cli, styling-overview]
---

# Swizzle output system spec

<!-- path-applicability:v1 -->

```json
{
  "paths": [
    "packages/cli/api/swizzle/**",
    "packages/cli/clients/cli/commands/swizzle*"
  ]
}
```

<!-- Describe the system, not the project: present tense, what it does. No proposals, history, pull requests, or research in the record; see docs/contributing/spec-writing.md and report its rubric results in the pull request. -->

## Intent

A product team runs `astryx swizzle <Name>` to own a component's source. The
copy builds in their app with no edits, answers to the same theme targets and
class names, and behaves like the package component it came from until they
change it. Core and the CLI keep that true for every component swizzle offers,
and the repository proves it on `main` after merge and in full before every
release, for every component but Lab's (DEC-5).

## Non-goals

- Which component a name copies and what `swizzle --list` reports:
  `spec:AST-035` FR11–FR12 and `architecture:cli-surface` INV28.
- Where the command runs: `spec:AST-081` FR3.
- Proving Lab's exports. The swizzle proof covers Core's components and the
  components of the integration packages (Charts, RichText, Vega); Lab's
  exports are outside it (DEC-5).
- How a product configures StyleX for its own code: the build package's
  options and the product's StyleX configuration own that.
- Keeping a copy the product has edited in step with later Core releases.
- Making Core's internal helpers public API (`spec:AST-017` FR21,
  `architecture:public-component-api` INV12).
- Equivalent internal implementations remain valid when they satisfy this
  contract.
- Internal modules, files, function names, algorithms, data structures, storage
  layouts, manifests, journals, locks, transaction protocols, and CI job/workflow
  topology belong in architecture or implementation unless callers or
  interoperating systems intentionally depend on that exact mechanism as a public
  protocol. In that case, state who depends on it and why an equivalent
  implementation would not satisfy the contract.

## Requirements

- **FR1 — An ejected component builds on its own.** In a project with the same
  Core version and a StyleX compiler, the output of
  `astryx swizzle <Name>` type-checks and bundles with no edits. It imports from
  its owner package only paths that package's `exports` lists, and never a
  `./internal/*` path, except a StyleX module that another Astryx package
  exports under `./internal/` in its package exports, which the copy keeps
  importing by that exported path, since its identity is its path. The npm packages the copied files import are the owner
  package's own dependencies; swizzle reports each one with the version range the
  owner package declares, and the copy builds once the product installs them.
- **FR2 — The helpers it needs come with it.** Every module the component
  reaches that is not reachable through a public export is copied into the
  output, keeping its folder layout relative to the component, and copied files
  import each other by relative path. A module from another Astryx package goes
  under a folder named after that package, at its path in that package's
  source. A component whose file sits directly in its package's
  components folder, as in Charts, RichText and Vega, is copied alone: the
  private modules it reaches go under a folder named after its package, beside
  the component, so two copies in one output folder never write the same path,
  and names the package exports publicly are imported from the package. A
  component in a folder of its own or in a family folder, as in Core and Lab,
  copies that whole folder. A symbol the owner package exports publicly
  is imported from that public path. Nested folders the component imports are
  copied with it. The output holds only source the component runs: tests,
  stories, spec records, and component docs are not copied. When a helper the
  copy needs already exists in the output from an earlier swizzle, an identical
  file is reused; a different file is never overwritten, even with
  `--overwrite`, which replaces only the component's own files: the new helper
  is written alongside under a version-suffixed name, and only the new copy's
  imports point at it, except a private attribute owner module and the
  unexported style modules it imports, which FR4 governs.
- **FR3 — Shared runtime state stays single.** A module whose state coordinates
  components with each other (the layer stack, the modal outlet, interaction
  modality, the bottom-sheet stack, the announcement channel of `spec:AST-086`
  FR9) keeps that state in one store per document, under a registered key that
  carries the store's protocol version. A copy and the package component on the
  same protocol version use the same store, so stacking, Escape, focus return,
  modality, and announcements behave as they do with the package
  alone. A copy on another protocol version keeps a store of its own and never
  reads a store of a different shape. A context that connects a provider to its
  consumers is coordinating state too: its context object lives under the same
  kind of versioned key, so a copied `useToast` reaches the package's
  `LayerProvider`. Copies of Core on one React share each context; a context
  is never shared across two Reacts in one process, so one request never reads
  another's provided value. A symbol that identifies objects across modules, such as a
  brand or a context key, is registered under the same kind of key, so a copy
  and the package agree on it. Each such store, brand or registry has one
  versioned slot per page, and one that holds React components or elements has
  one per React. The rule holds in both directions: a copy inside
  a package overlay, and package components inside a copied Dialog or other
  overlay. A package component inside an open copied modal delivers its
  announcements inside that modal (`spec:AST-086` FR14), and package group and
  layout context stops at the copy's layer boundary as it does at a package one
  (`spec:AST-038` FR7). A module whose state only caches work may be duplicated
  by a copy.
  RichText markdown extensions carry no identifying symbol and match by
  shape: a plain `{name, plugin}` object that a copy of this code accepts
  (`spec:AST-064` FR1).
- **FR4 — Private attributes stay contained.** Each private data attribute's
  owner module (`architecture:public-component-api` INV23) that the component
  imports travels with the copy, so callers, the copy included, still never
  write the attribute by hand. Swizzle copies an imported owner module, and any
  unexported style module it imports, whole: the copy is unedited except that
  imports of modules the package exports are rewritten to their package
  subpaths, as the component's own files are; unexported dependencies keep
  their relative imports in the same layout. Re-swizzling skips an identical
  existing copy and refuses a changed one without `--overwrite`.
- **FR5 — Theme targets and class names are unchanged.** The copy answers to the
  same theme targets and emits the same documented class names, data attributes,
  and custom properties as the package component of that version, so a theme,
  `xstyle`, and product CSS reach it the same way. Swizzle marks its output
  directory as Astryx source with an `astryx-swizzle.json` file that names the
  owner package and its version. It writes the marker only into an output
  directory it owns: one the copy creates, an empty one, or one it marked
  before. For any other directory it writes no marker, and the `swizzle.copy`
  result and the command's output name what the directory holds and how to add
  the marker by hand. `@astryxdesign/build` compiles every module
  under a marked directory in its library pass, with the library class prefix,
  into `astryx-base` below `astryx-theme`, so a theme's component overrides
  apply to the copy as they do to the package component. This placement holds
  for products that build with `@astryxdesign/build`. The marker is a protocol
  between the swizzle copy and the build package; a path rule alone cannot
  tell a copy from the product's own code.
- **FR6 — Behavior matches the package.** Until the product edits it, the copy's
  keyboard handling, focus, roles, names, states, announcements, and events match
  the package component of the same version.
- **FR7 — Every offered component is proven on main.** After a change to a
  component package's source or to the swizzle copy merges, `main`'s checks
  eject every component swizzle can copy into a clean project, type-check it,
  bundle it with a StyleX compiler, and render it once on the server; a failure
  there is fixed forward on `main` (DEC-3). Every pull request proves the Core
  targets its own change reaches, unlabelled; `ci:run-swizzle` proves every
  package's targets the change reaches (`spec:AST-030` FR12). Every release check
  runs the same proof for every component and also renders each copy in a real
  browser.
  Every component swizzle can copy means Core's components as `swizzle --list`
  offers them (`spec:AST-035` FR12) and every component of each integration
  package in the repository other than Lab, copied with `--package` (DEC-5).
  A source check fails when a module that FR3 covers creates a module-local
  Symbol, WeakMap or registry instead of a registered shared key.

### Platform support

- Supported feature/engine floor: the product uses the same Core version the
  copy came from and a StyleX compiler; FR5's cascade placement needs
  `@astryxdesign/build`. Browser support is Core's.
- Unsupported behavior: a project without a StyleX compiler fails at import, as
  the command's output states. On the stock StyleX plugins a copy builds and
  behaves as FR1 and FR6 state, but its rules land in the product's layer, above
  `astryx-theme`. A copy kept across a Core upgrade is outside FR1 and FR6.
- Browser evidence: a real-browser render of every copy at release time (FR7);
  server rendering on `main` is the smoke evidence.

## Current-state impact

- The CLI's swizzle copy follows the component's module graph (FR1–FR2, FR4),
  and writes no test, story, spec, or doc file. The CLI owner implements and
  owns these changes.
- The FR7 proof runs in `main`'s heavy lanes (`spec:AST-030` FR21), in full in
  every release check (`release-swizzle-proof`, which `release-check`
  requires) and in a release re-check, and in every pull request for the Core
  targets its own change reaches (every package's with `ci:run-swizzle`).
- `architecture:layer-runtime`: the layer stack, the modal outlet, and the
  layer contexts (`LayerProvider` and its consumers, such as `useToast`) keep
  their state and context objects under versioned keys (FR3, DEC-2).
- `useAnnounce` keeps the announcement channel of `spec:AST-086` FR9 under a
  versioned key, so a copied Dialog joins the package's announcer instead of
  mounting a second pair of live regions (FR3, DEC-2).
- The `swizzle.copy` result lists each helper with whether it was written,
  reused, or written under a version-suffixed name (FR2), and each npm
  dependency the copy imports with the owner package's declared range (FR1).
  An existing component file still fails with `ERR_FILE_EXISTS` unless
  `--overwrite` is passed; an existing helper never fails the command and is
  never replaced, with or without `--overwrite` (FR2), except an owner module
  and its unexported style modules, which a changed copy refuses without
  `--overwrite` and replaces with it (FR4).
- `@astryxdesign/build`'s Next integration under Turbopack compiles modules
  under an `astryx-swizzle.json` directory in the library pass (FR5).
- The `swizzle` command doc states FR1 and FR6 for product teams.

### Known gaps

- The copy sends `../X/file` imports to the public `X` entry, which lacks the
  internal helpers, and deep StyleX modules are missing from Core's exports
  (FR1, FR2).
- Copies include spec records and test files and leave out nested folders
  (FR2), and `swizzle --list` offers folders that are not components
  (`spec:AST-035` FR12).
- In the reverse direction, a package picker inside a copied Dialog announces
  outside the copied modal (`spec:AST-086` FR14) (FR3).
- The result does not yet report whether each shared module was written,
  reused or replaced (FR2's impact bullet); adding that receipt field is the CLI
  owner's call.
- Core's private type additions, such as `focusVisible`, do not travel with a
  copy, and a unique symbol splits identity between a copied and a package
  AppShell (FR1, FR3).
- Copies of components that import npm packages, such as d3 and vega-util, do
  not build until the product installs them, and swizzle does not name them
  (FR1).
- Some names `swizzle --list` offers differ from their folder's export names
  (Chat, NavMenu, Indicator, Resizable) (`spec:AST-035` FR12).
- Products on the stock StyleX plugins have no library-pass setting, so a
  copy's rules land above `astryx-theme` there and theme component overrides do
  not reach it (FR5).
- The pull request that makes this record current adds the
  `architecture:cli-surface` pointer to this record.

## Verification

| Contract         | Verification                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Representative states                                                                                                                                                                                                                                                                                                                                                                                                                            | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1              | Eject every offered component into a clean project; type-check and bundle                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Every component in `swizzle --list`; Core, Charts, RichText, Vega; a component that imports an npm dependency                                                                                                                                                                                                                                                                                                                                    | A type or resolve error, or an import of a path the owner's `exports` lacks or of `./internal/*`, other than a StyleX module another Astryx package exports there (FR1), fails, or a dependency the copy imports goes unreported                                                                                                                                                                                                                            |
| FR2              | Import graph of each output; `copy.test.mjs` "a Core copy and a one-file component copy in one folder" (Popover and RichTextEditor, in both orders) and "ChartAxis from the installed Charts package"                                                                                                                                                                                                                                                                                                                        | Helpers in `utils`, `hooks`, `Layer`; nested folders; colocated tests and docs; a helper an earlier swizzle wrote, identical and different; a one-file component (`ChartAxis`); two copies swizzled into one output folder, in both orders                                                                                                                                                                                                       | A copied file imports a module that is neither in the output nor a public export, or a test, story, spec, or doc is copied, or an existing helper other than an owner module (FR4) is overwritten, or a one-file component's private module lands outside its package folder, or two copies in one output folder overwrite each other's modules                                                                                                             |
| FR3              | Render a copied and a package layer component together; inspect stores; open, stack, and Escape                                                                                                                                                                                                                                                                                                                                                                                                                              | Dialog over package Popover; BottomSheet over package Dialog; modality; a copied `useToast` under the package `LayerProvider`; a symbol-branded object passed between copy and package; a swizzled Outline type-checked against the package's `MarkdownPluginEntry`; a copied Dialog announcing beside a package component; a package picker inside a copied Dialog announcing a result count; a package grouped control inside a copied overlay | In either direction (copy under package, package under copy): two stores of one protocol version exist in a document, Escape and focus return differ from the package alone, a copied consumer misses the package provider, a brand check fails, a second live region appears instead of one announcer (`spec:AST-086` FR9), an announcement escapes the open modal (`spec:AST-086` FR14), or group context crosses the layer boundary (`spec:AST-038` FR7) |
| FR3              | `sharedContexts.test.tsx` "gives each React its own context under a key, and one per React": a second React instance loads a copy of the shared-context module                                                                                                                                                                                                                                                                                                                                                               | Two copies on one React; a copy on a second React in the same process                                                                                                                                                                                                                                                                                                                                                                            | Two copies on one React getting different contexts, or a copy on a second React getting the same context object, fails                                                                                                                                                                                                                                                                                                                                      |
| FR3              | `sharedRealm.test.ts` and `sharedContexts.test.tsx`: two loads of each shared-state shape resolve one slot, and a React-bound slot is one per React; FR7's source check fails on module-scope state outside a registered shared key unless its baseline lists it with a reason or a fix group. Slots use literal stable names; React-bound slots use the per-React form; brands carry the required phantom member                                                                                                            | Two loads on one React; a load on a second React                                                                                                                                                                                                                                                                                                                                                                                                 | A second load gets its own slot, or a React-bound slot crosses Reacts                                                                                                                                                                                                                                                                                                                                                                                       |
| FR3              | `scripts/shared-identity.test.mjs` `sharedSlots` cases                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | a slot a record shares by name, listed in `scripts/shared-identity.baseline.json` `sharedSlots` with its exact declaring files and a reason naming that record                                                                                                                                                                                                                                                                                   | an unlisted repeated slot, a listed slot declared outside its files or with another helper, version or type arguments, a stale `sharedSlots` entry, or an entry without a reason passes                                                                                                                                                                                                                                                                     |
| FR3              | `markdownExtensions.copy.test.ts`: two loads of RichText's `markdownExtensions.ts`, as the package and a swizzled copy, each read an extension the other made                                                                                                                                                                                                                                                                                                                                                                | A package-made and a copy-made extension                                                                                                                                                                                                                                                                                                                                                                                                         | Either load reads the other's extension as empty, so the test fails                                                                                                                                                                                                                                                                                                                                                                                         |
| FR4              | Scan each output for private data-attribute names and selectors; compare copied owner modules with the package's                                                                                                                                                                                                                                                                                                                                                                                                             | Components that reach an owner module                                                                                                                                                                                                                                                                                                                                                                                                            | A hand-written private attribute name or selector, or an edited owner module, in the output                                                                                                                                                                                                                                                                                                                                                                 |
| FR5              | Render package and copy side by side under a theme with component overrides; compare                                                                                                                                                                                                                                                                                                                                                                                                                                         | Default; each variant; a theme component override; a copy built by `@astryxdesign/build`                                                                                                                                                                                                                                                                                                                                                         | A theme override, documented class name, data attribute, or theme target reaches one and not the other                                                                                                                                                                                                                                                                                                                                                      |
| FR5              | Swizzle into a new folder, an empty one, a marked one, and one holding a product module; read the folder and the `swizzle.copy` result                                                                                                                                                                                                                                                                                                                                                                                       | Default output; `--output` to a product folder; a folder of earlier copies with no marker                                                                                                                                                                                                                                                                                                                                                        | A marker lands in a folder that holds a product module, a new, empty or marked folder is left unmarked, or the result omits what a skipped folder holds                                                                                                                                                                                                                                                                                                     |
| FR6              | The component's own interaction and accessibility checks run against the copy                                                                                                                                                                                                                                                                                                                                                                                                                                                | Keyboard, pointer, screen-reader tree                                                                                                                                                                                                                                                                                                                                                                                                            | A check that passes on the package fails on the copy                                                                                                                                                                                                                                                                                                                                                                                                        |
| FR7              | `main`'s swizzle proof and the release check's `release-swizzle-proof`, every component rendered in Chromium; both cover Core's list and every integration package's components except Lab's through `--package`; the export enumeration skips `packages/lab`. `release-check-workflow.test.mjs`: the release check requires `release-swizzle-proof`, and a failed, skipped or cancelled proof fails it; `ci-swizzle-proof.test.mjs`: a pull request without `ci:run-swizzle` proves the Core targets its own change reaches | A change to component source; a change to the swizzle copy; an unrelated change; Core, Charts, RichText, Vega                                                                                                                                                                                                                                                                                                                                    | An offered component missing from the proof, an unlabelled pull request that reaches a Core target and starts no leg, `main`'s proof not running after a change to component source or to the swizzle copy merges, or a release that publishes without a passing proof                                                                                                                                                                                      |
| FR7              | `scripts/shared-identity.test.mjs` over the source of the packages swizzle copies from, against its baseline                                                                                                                                                                                                                                                                                                                                                                                                                 | A module-local `Symbol()` brand in an FR3 module; the same brand under `sharedKey`; a module-scope registry an exported register function writes                                                                                                                                                                                                                                                                                                 | The module-local brand or registry passes, the `sharedKey` brand fails, or a baseline entry the source no longer has stays listed                                                                                                                                                                                                                                                                                                                           |
| DEC-3 auto scope | the PR-time swizzle job's scope test (`ci-swizzle-proof.test.mjs`, `scope.test.mjs`)                                                                                                                                                                                                                                                                                                                                                                                                                                         | an unlabelled Core change; a Core target's doc; docs-only, spec-only and Lab-only changes                                                                                                                                                                                                                                                                                                                                                        | an unlabelled pull request that reaches a Core target starts no leg, or a docs-only or Lab-only change starts one                                                                                                                                                                                                                                                                                                                                           |

- `FR5` (theme comparison) gap: no check fails when "the copy answers to the same theme targets and emits the same documented class names, data attributes, and custom properties as the package component of that version" is broken.
- `FR6` gap: no check fails when "behavior matches the package" is broken.

## Decision log

### DEC-1 — Swizzle copies what a component needs and imports what is public

**Reference:** `spec:AST-110/DEC-1`
**Decider:** `cixzhang`, `2026-10-31`

A copy that builds is the whole value of swizzle, and the helpers a component
reaches are internal by `spec:AST-017` FR21. The copy therefore carries those
helpers with it and imports only public paths, so no internal helper becomes
public API to make a copy build.

Rejected: exporting the helpers copies need, because anything reachable from a
package path is public (`architecture:public-component-api` INV12).

### DEC-2 — Shared runtime state lives in versioned document stores

**Reference:** `spec:AST-110/DEC-2`
**Decider:** `cixzhang`, `2026-10-31`

A copy is a second bundle of the same modules. Core already keeps interaction
modality and the bottom-sheet stack in a per-document store under a registered,
versioned key so that duplicate bundles share one state; FR3 applies that rule
to every coordinating module, so copying a module never splits a stack and no
new public entry is needed.

Rejected: never copying stateful modules and importing a contained package
instance instead, because it needs a public runtime entry with a compatibility
promise only copies need, and leaves a copy on another version without the
state it needs.

### DEC-3 — The swizzle proof runs on main and on each pull request's own Core scope

**Reference:** `spec:AST-110/DEC-3`
**Decider:** `cixzhang`, `2026-11-17 08:01 PT`

The proof ejects and builds every offered component, which is heavy work for
each pull request while CI room is held to the ceiling `spec:AST-030` DEC-16
sets. It runs in `main`'s checks and, for every pull
request, for the Core targets that change reaches; release checks keep the full
proof, so no release ships an unproven copy.

Rejected: a proof only on `main` or only with a label (fix-forward on main let
failures merge).

**Amended 2026-12-04.** Every pull request runs the swizzle proof for the Core
targets its own change reaches, with no label, and the required check blocks
merge on any failure; a change to Core source or to a Core target's doc starts
the legs, and each slice proves the Core targets that change reaches; a change
to no Core source, Core target doc or toolchain path starts none; a toolchain
change proves every Core target. The `ci:run-swizzle` label proves every
package's targets the change reaches, and every target for a toolchain change.
On `main`, a change to a target's doc proves that target. Decider: `cixzhang`,
`2026-12-04 07:46 PT`: "Those need to be merge blocking".

### DEC-4 — Plugin input matches by shape, not by a shared key

**Reference:** `spec:AST-110/DEC-4`
**Decider:** `cixzhang`, `2026-12-03 21:40 PT`

A RichText editor or view swizzled from this release on takes markdown
extensions as plain `{name, plugin}` objects, so an extension made by the
package and one made by such a copy are interchangeable without a registered
key. The owner's notes, 21:40 to 21:45 PT: "If we seizzle rich text why
wouldn’t we swizzle the whole plugin?", "Why is the type so strict for a
plugin?", "Plugins should accept shapes that match not exact?", and "Yeah just
use structural topping".

Rejected: a registered brand on each extension, which adds a public member
only copies need, and copy-local extensions, which make a product create its
extensions from the copy it renders.

### DEC-5 — The swizzle proof leaves Lab out

**Reference:** `spec:AST-110/DEC-5`
**Decider:** `cixzhang`, `2026-12-04 07:46 PT`

The proof copies, builds and renders no Lab component, and keeps no Lab
sample. A change to Lab's source or manifest proves no target.

The owner: "I think lab doesn't need to be swizzle proof".

Rejected: Lab samples kept to swizzle-proof Lab.

## Open questions

- None.
