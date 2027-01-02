---
schema_version: 4
template_version: 1
kind: system-spec
id: spec:AST-017
authority: current
archive_reason: null
superseded_by: null
approved_by: imdreamrunner
approved_at: 2026-10-29
phase: accepted
owners: [cixzhang, josephfarina]
affects_architecture:
  [
    architecture:public-component-api,
    architecture:cli-surface,
    architecture:theme-tokens,
  ]
affects_families: []
affects_contributing:
  [
    contributing:release-process,
    contributing:templates,
    contributing:cli-conventions,
  ]
affects_consumer_docs: [release-process, templates]
---

# Release Compatibility & Versioning system spec

<!-- review-applicability:v1 -->

```json
{
  "scope": "global",
  "triggers": {
    "compatibility": [
      "DEC-1",
      "DEC-5",
      "DEC-6",
      "DEC-7",
      "DEC-8",
      "DEC-9",
      "DEC-10",
      "DEC-11",
      "DEC-12",
      "DEC-13",
      "DEC-14",
      "DEC-17",
      "DEC-18",
      "DEC-19",
      "DEC-20",
      "DEC-21",
      "FR3",
      "FR4",
      "FR5",
      "FR12",
      "FR14",
      "FR15",
      "FR16",
      "FR17",
      "FR18",
      "FR19",
      "FR20",
      "FR21",
      "FR22",
      "FR23",
      "FR24",
      "FR25",
      "FR26",
      "FR27",
      "FR27a",
      "FR28",
      "FR29",
      "FR29a",
      "FR29b",
      "FR29c",
      "FR29d",
      "FR30",
      "FR31",
      "FR32",
      "FR33",
      "FR34",
      "FR35",
      "FR36",
      "FR37",
      "FR38",
      "FR39",
      "FR40",
      "FR41",
      "FR42",
      "FR43",
      "FR44",
      "FR45",
      "FR46",
      "FR47",
      "FR48",
      "FR49",
      "FR50",
      "FR51",
      "FR52",
      "FR53",
      "FR54",
      "FR55",
      "FR56",
      "FR57",
      "FR58",
      "DEC-15",
      "DEC-16",
      "DEC-22",
      "FR59",
      "DEC-25",
      "FR60",
      "DEC-26",
      "DEC-27",
      "DEC-28",
      "DEC-30",
      "DEC-24",
      "FR61",
      "FR62",
      "DEC-32",
      "DEC-33",
      "DEC-34",
      "DEC-35"
    ]
  }
}
```

<!-- path-applicability:v1 -->

```json
{
  "paths": [
    "packages/core/src/gestures/GestureHost.ts",
    "packages/core/src/hooks/useRenamedProp.ts",
    "packages/core/src/utils/presentation.ts",
    "packages/core/src/utils/selectionLock.ts"
  ]
}
```

## Intent

Give contributors, reviewers, and release owners one durable contract for evolving
published Astryx surfaces. Classify every change from the installed consumer it
affects, isolate experimentation from stable behavior, stage deprecations and
behavior corrections explicitly, and make a planned minor traceable to one locked
final-patch baseline.

A valid consumer of the latest stable release is the compatibility test. The label is
not a risk or severity score: a small rename can be incompatible, while a large
rewrite can remain compatible when released usage is preserved. A real bug can also
be incompatible when consumers validly rely on its released behavior; that case is a
`[breaking]` change that names the authority the released behavior violated and lands
in a declared minor (FR31–FR34).

Components take their compatibility rules from this spec. Every other published
surface, such as the CLI, takes its compatibility contract from its own current record
(FR54). Every surface goes through the one release process this spec defines.

For CLI controls, keep every supported behavior discoverable and put each control on
the narrowest surface that owns it. Global controls require evidence that their value
and meaning are global. Cross-cutting guarantees must be complete, observable, and
independent for each invocation.

Admission is part of that contract. Main declares the next planned version, and a
release branch releases exactly that version. Incompatible work ships only in a
release whose declared version is a minor. A release does not change shape because
one removal merged ahead of the decision to allow it.

## Non-goals

- Freezing implementation details or every byte of generated example code.
- Defining component or template naming conventions, other than the `_experimental`
  suffix FR21 and DEC-28 define and the `_DEPRECATED` suffix FR56 reserves for the
  rename step.
- Treating private packages, canaries, unreleased work, or explicitly marked
  experimental surfaces as stable public API.
- Replacing the public Release Process, Changesets, migration tooling, or direct
  component and feature authorities. This spec owns the lifecycle and evidence those
  mechanisms implement; it does not duplicate their operational or product rules.

## Requirements

- **FR1 — Breaking changes require caller adaptation.** A change is breaking only
  when a valid consumer scenario supported by the latest stable release of a
  published package must change source or configuration to keep its code,
  interaction, data, semantic output, or supported workflow working, or loses a
  stable public surface. FR3's numeric-stepper presentation adaptation is not
  a stable-surface loss when every condition in that rule holds. The review
  names the consumer scenario and the released surface it uses. For a surface
  other than a component, FR54 decides which scenarios are valid and supported.
- **FR2 — Classify against the latest stable release.** A surface added and then
  renamed, removed, or reworked before any stable release has no installed
  consumer and is not breaking. Private or ignored packages are outside the
  published compatibility promise. Promotion from a private package into a
  published package is additive from the published side.
- **FR3 — Released contracts include function and semantics, not exact appearance.**
  Compatibility covers public exports and import paths; requiredness, accepted values,
  defaults, return types, callbacks, and error behavior; documented interaction and
  accessibility behavior; stable CLI command names, options, exit behavior, and
  machine-readable schemas; and other explicitly documented public extension points.
  Internal implementation, undocumented markup, source layout, and exact appearance are
  not stable merely because a consumer can observe them. A change only to existing
  content's appearance, spacing, typography, layout styling, or visual default is
  nonbreaking when public API, accepted inputs, interaction, accessibility semantics,
  data, and machine-readable output keep working. It uses `[fix]` when it restores
  current visual authority and `[feat]` when it intentionally changes visual direction.
  Its Changeset names the old and new appearance and how to keep the old look when a
  supported escape exists. A default that changes a functional or semantic contract is
  judged under FR1 instead. Its Changeset names the old and new default and the prop or
  option that restores the old default, which is the migration. When the new default is
  a touch presentation or an open-surface touch input mode
  (`architecture:public-component-api` INV16), that restoring input is the component's `presentation` value that keeps its previous
  surface and input mode. A change to documented
  interaction or accessibility behavior made for accessibility conformance is
  classified under FR53.

  Numeric-entry fields MAY hide compact, component-owned auxiliary increment
  and decrement buttons on coarse primary pointers as a nonbreaking
  presentation adaptation, even when those buttons are documented and leave
  the accessibility tree. This narrow rule applies only while existing public
  props, types, exports, accepted values, validation, submitted values, and
  numeric callbacks remain unchanged; direct numeric entry remains accessible
  on the coarse-pointer device; and the field's role, accessible name, value
  semantics, focusability, and keyboard stepping remain supported. Callers
  MUST need no source or configuration migration. Non-coarse-pointer steppers
  remain available, and the component record MUST state the pointer-conditioned
  availability and verify the preserved entry and stepping contracts. Such an
  intentional adaptation uses a patch `[feat]` Changeset that describes the
  buttons' changed availability; it requires no opt-out or deprecation path.
  This rule does not cover removing a public prop or export, removing an action
  other than auxiliary numeric stepping, or losing an accessible numeric-entry
  path. Those changes remain subject to FR1.

- **FR4 — Preserved old usage is nonbreaking.** A rename or replacement is
  nonbreaking when the old released call, import, option, identifier, or input
  continues to work with equivalent meaning through a compatibility alias or
  adapter. A deprecation may warn and point to the replacement, but removing that
  compatibility path is the breaking event.
- **FR5 — Additive and victim-free contract restorations are nonbreaking.** New
  optional capabilities, new components, new commands, broader accepted inputs, and
  new templates are nonbreaking when old usage is unchanged. A fix that restores an
  already-documented contract is nonbreaking only when no valid consumer of the
  released faulty behavior must change. When a supported consumer relies on that
  behavior and the correction breaks the consumer, FR32–FR35 classify it as an
  incompatible fix even though the implementation violated authority. A proposal
  that intentionally replaces the documented contract is not a fix, except an
  accessibility behavior fix under FR53.
- **FR6 — Risk does not override compatibility.** Low adoption, low likelihood,
  engineering approval, or confidence that affected callers are uncommon does not
  make an incompatible released contract nonbreaking. Conversely, implementation
  size, visual scope, or review difficulty does not make a compatible change
  breaking.
- **FR7 — Changeset tags and lifecycle metadata are orthogonal.** Existing primary
  tags remain the authoring vocabulary: corrections use `[fix]`, compatible
  capabilities and replacement-first staging use `[feat]` or the established narrower
  tag, approved removals use `[breaking]`, and confined experiments use
  `[experimental]`. The tag and the Changeset body are the whole declaration: a
  victim-free correction is `[fix]` with a patch bump; a replacement-first
  deprecation is `[feat]` that names the replacement and the migration and stays
  patch-compatible while old usage works; a removal or a behavior-correcting
  incompatibility is `[breaking]` and states the old valid usage, the replacement or
  corrected behavior, and the migration (FR8). Lifecycle ids (`DEP-*`, `IFIX-*`,
  `CLN-*`) and classification metadata are optional descriptive cross-references,
  never a requirement to merge. While Astryx packages remain on `0.x`, the
  incompatible tier is minor; compatible work is patch. A Changeset's bump states the
  tier its change requires; it never sets the release version, which is the version
  main declares under FR46.
  Documentation-only, test-only, and private-package-only changes need no Changeset,
  nor does a change only to a package in lab (FR26).
  Translation-catalog updates and newly added languages need no Changeset, nor
  English-catalog description or formatting edits that preserve every message key
  and default message. This exemption never covers removal of a released locale
  import path, which follows FR3–FR4 and FR31.
  Existing Changesets keep their current tag and validated bump semantics and MUST NOT
  be mass-migrated. `pnpm changeset:new` remains the authoring path, and
  `pnpm check:changesets` validates tag, bump, contributors, and the declared tier;
  the migration text is reviewed under FR8. Changeset coverage also reads the pull
  request's generated public API delta (`architecture:public-component-api` INV24):
  a removed public row, an optional member that becomes required, or a new required
  component prop needs a `[breaking]` Changeset
  naming that package when the row is incompatible both against the merge base and
  against the latest release's surface, so the change ships only in the next
  breaking version (DEC-36). A member main added after the latest release is not
  released surface, and changing it again is not a break (FR2). Rows tagged
  experimental are not judged, because experimental changes
  ship in a patch (FR22); reachable members tagged internal are public API
  (`architecture:public-component-api` INV12) and are judged. Whether any other
  signature change breaks callers, and whether a codemod applies (FR8), stays with
  review. Members of an experimental item are exempt as the item is. Not checked
  mechanically, and left to review under FR1: a narrowed type or union edit, an
  item that loses more overloads than it gains, and a required experimental prop.
  Classify each published package update in
  multi-package work. A fixed-group version-only co-bump needs no Changeset entry by
  itself, but a generated dependency or peer-range edit is part of that package's
  update and must be classified and named. When primary tags differ, use separate
  Changesets so each package retains its own author-facing category.
- **FR8 — Migration evidence matches the affected surface.** Every planned removal
  and incompatible fix names the old valid usage, the replacement or corrected
  behavior, and how consumers migrate. Supply an `astryx upgrade` codemod when
  consumer source, configuration, metadata, or project files can be rewritten
  mechanically. When no rewrite is possible, preserve an explicit compatibility
  adapter or provide concrete replacement instructions and record why a codemod would
  be vacuous. Codemods follow `spec:AST-040` and include positive, negative, and
  second-run idempotence fixtures plus downstream proof. A package in lab needs no
  codemod or migration note (FR26).
- **FR9 — Template slugs are mutable catalog data.** A template slug identifies an
  entry in the current template catalog; it is data about that template, not a
  contractual CLI API. Renaming a slug is nonbreaking even when
  `astryx template <old-slug>` no longer resolves. The Changeset and release note
  describe the catalog rename so builders can find the new value, but the rename
  does not use the `[breaking]` category or require an alias or codemod.
- **FR10 — Template content and metadata are expected to evolve.** Adding a
  template, rebuilding its starter source, or changing its slug, human-facing
  name, description, category, keywords, or example data is nonbreaking while the
  CLI's stable command and machine-readable schema contracts remain compatible.
  Generated starter code is not promised byte-for-byte stability across releases,
  and existing projects are not rewritten when a template improves.
- **FR11 — The CLI contract surrounds the catalog.** The `template` command name,
  supported options, exit behavior, and machine-readable response schema are
  contractual surfaces under FR3. Individual catalog values returned through that
  schema, including template slugs, names, descriptions, categories, keywords, and
  starter content, are not independently stable API identifiers.
- **FR12 — Supported inter-package ranges are contracts.** For an update to a
  published package, its latest stable release's documented installation scenarios
  and declared dependency or peer ranges define the supported companion package
  versions. The update is breaking for that package when upgrading it alone makes
  any such combination stop working unchanged, including by narrowing or raising
  the range. A coordinated upgrade that works does not change that classification.
  A dependency bump is not breaking when every previously supported combination
  keeps working. Keep every previously supported version in range and provide an
  adapter when needed; otherwise classify the narrower or higher-floor range as
  breaking, describe the range change in its Changeset release note, and meet FR8's
  migration obligation.
- **FR13 — Stable machine schemas project every field.** A stable CLI response
  contract includes fields inside discriminated `data` entries as well as the
  outer envelope. Every field is present in the canonical response type, contract
  tests, text projection where the command provides one, and complete
  consumer-facing schema documentation. A field shown in one section of the
  text projection is not repeated in another. Adding an optional field is nonbreaking
  when old consumers continue unchanged, but it remains a public schema update and
  does not bypass current-authority review or documentation.
- **FR14 — No supported CLI behavior is hidden.** Any Astryx CLI behavior
  available in a supported flow—including behavior selected automatically and
  behavior selected by an Astryx-owned control—is a public surface and MUST be
  documented and discoverable. Every caller-settable control that changes command
  selection, work, output, side effects, or exit behavior is part of that surface,
  whether spelled as a command, option, positional argument, package field, or
  configuration key. The CLI MUST NOT define or read an Astryx-owned environment
  variable for any purpose. A variable is Astryx-owned when Astryx defines its
  semantics, regardless of its name or prefix; standard platform variables remain
  outside this prohibition unless Astryx assigns them an Astryx-specific meaning.
  Automation MUST use the documented programmatic API.
  Public controls MUST define their accepted values, default, precedence and
  interactions, error behavior, and a representative invocation. Commands and
  options MUST appear in generated help and the machine-readable manifest; help
  leaves out the ones the run's base does not serve and counts them. An
  option's text in help also leaves out a part that names a command or option
  the run's base does not serve: on a base without layout skeletons, the
  `template --list` text does not name `--skeleton`. The
  manifest lists every command and every command's option with `available`;
  the global options, which every base serves, carry none (`spec:AST-114`
  FR7).
  Automatic behavior and other controls MUST either appear there or be linked from
  those discovery surfaces to consumer documentation. A
  normal invocation mode MUST have a documented command, option, or configuration
  surface. Private test hooks and maintainer rollout gates MAY affect tests,
  diagnostics, or staged availability without becoming public controls, but they MUST
  NOT use environment variables, require action from supported consumers, or serve as
  the sole interface to a supported mode. The user-facing behavior they gate remains
  subject to this requirement once supported.
- **FR15 — Global controls require CLI-wide value and semantics.** An option is
  global when the root parser accepts it across commands or the manifest lists it in
  `globalOptions`. A new behavior-changing option MAY be global only when it
  represents one coherent CLI-wide invariant, solves a demonstrated
  supported-consumer need that a narrower surface cannot solve, and has defined,
  meaningful, non-no-op behavior for every executable command and subcommand. The proposal MUST enumerate those surfaces
  from generated help and the machine-readable manifest and state the control's
  behavior, output or error effect, and verification for each one. A command on
  which the control has no meaningful effect is evidence that the proposed scope is too broad. A behavior that applies to only part of the
  CLI MUST be placed on the nearest command, command group, or programmatic API that
  owns it. The same name MUST keep the same meaning throughout that scope, and names
  MUST describe the exact controlled capability rather than make broad claims such as
  `safe`, `secure`, `trusted`, or `isolated`. A safety or trust control MUST also
  define its trust boundary and fail closed before untrusted input can execute or
  cause a side effect.
- **FR16 — Cross-cutting guarantees define and close their boundary.** A claim that
  prevents a class of execution, data access, or side effect MUST define the trusted
  inputs, denied actions, and the points where protection begins and ends. It MUST
  cover every current entry point and fail closed for an unknown or newly added
  extension point.
- **FR17 — Suppressed work is observable.** When a safety or reduced-capability
  control intentionally omits a normally available source, capability, or unit of
  work, every successful machine-readable result MUST identify the active mode and
  what category was omitted. Human-readable output MUST project the same fact. A
  partial or empty result MUST NOT look like an ordinary complete success. If the
  operation cannot produce a useful conforming result, it MUST return a stable
  structured error and, for the CLI, a nonzero exit code before any write or external
  side effect.
- **FR18 — Programmatic controls are explicit and invocation-scoped.** A
  programmatic control MUST be an explicit API input and MUST NOT depend on ambient
  mutable process state. Concurrent calls MUST be able to select different values
  independently. When the CLI and programmatic API expose the same control, they MUST
  share accepted values, defaults, precedence, observable behavior, and error
  semantics.
- **FR19 — Configuration is admitted only on evidence.** A new configuration key,
  or a new accepted value that changes CLI behavior, MUST be justified by a
  reproducible supported-consumer case in which automatic detection and
  established project conventions produce the wrong result. The proposal MUST
  record that case and the convention it tried first. When an established
  convention or automatic detection can express the need, the CLI MUST use it
  instead of adding configuration. Configuration MUST NOT duplicate a value the
  CLI can derive.
- **FR20 — Integration contributions compose predictably and visibly.** A
  configuration setting MAY accept contributions from integrations only when its
  entry in the public configuration contract (the exported `AstryxConfig` type
  and the configuration schema reference consumers read through the CLI) states:
  that integrations may contribute; the exact form of a contribution; how the app
  value and all contributions combine, and in what order; the one documented
  control through which an app refuses inherited contributions; and what happens
  when a contribution fails. The setting owns that rule; an integration cannot
  change it. An integration declares each contribution statically in its
  integration module, either as a field of the exported `AstryxIntegration`
  manifest type or as a documented named export, and the integration authoring
  reference documents that form. Importing an integration module MUST NOT
  contribute anything as a side effect. The CLI MUST let a caller inspect the
  effective value of each such setting and the source of each part (the app or a
  named integration) through a documented command or programmatic API. Unless a
  setting's contract states and justifies otherwise: app and integration
  contributions combine rather than replace one another; the app's own value
  applies first, then integrations in their resolved order; a failing
  contribution is skipped without removing the others or changing the command's
  result; the app refuses all inherited contributions through one documented
  control; and loading the project more than once in one invocation applies each
  contribution once. No integration contribution can remove or weaken a value
  supplied by the app or by another integration. When a setting protects the
  project, a failed contribution MUST fail closed instead of being skipped.
- **FR21 — Experimental APIs are explicit and opt-in before publication.** A
  public surface inside a stable published package is outside the stable
  compatibility promise only when its first stable release exposes it through a
  canonical experimental boundary and marks it in both declarations and consumer
  documentation. On an existing stable component, experimental props and callbacks
  live inside one optional `experimental` prop object; omitting that object preserves
  the component's stable defaults and behavior. A behavior or utility module without a public
  contract, such as motion, gesture, or keyboard handling, stays internal: it is
  never exported, as experimental or otherwise, except through Core's
  `./internal/*` subpaths, which are reserved for Astryx's own packages,
  undocumented, outside the compatibility promise, versioned in lockstep with
  Core, and limited by lint (`architecture:react-component-runtime` INV13) to
  Core and to the private Lab and Charts packages, which pin Core's exact
  version; a swizzled copy of a Lab component also keeps importing a StyleX module Core exports there, since its identity is its path (`spec:AST-110` FR1). In Core, an experimental public
  API's status is
  visible at the call site where it is used, carried by the name the caller
  writes, not only in docs, declarations, or a file path; a component's
  `experimental` prop object meets this, and any other deliberately
  experimental public API meets it with an `_experimental` name suffix, such
  as `useDrag_experimental` (DEC-28). The CLI's
  own records own its experimental marking (FR54). No file path or subpath, for a
  component or a module, conveys experimental status by itself. Declarations
  carry `@experimental`; authored docs carry machine-readable
  `stability: 'experimental'` metadata and state that the surface may change or be
  removed in a patch release. Prose-only warnings and reviewer knowledge do not
  establish this boundary. Any public experimental API in Core also carries
  its own specification decision.
- **FR22 — Experimental changes are patch-level and stay confined.** Adding,
  changing, renaming, or removing an explicitly experimental surface uses an
  `[experimental]` Changeset and a patch bump. An incompatibility confined to that
  boundary is `[experimental]`, not `[breaking]`; the Changeset authoring and
  validation process MUST derive and enforce a patch bump for the category even when
  the experimental surface changes incompatibly. Its release note names the affected
  surface and replacement when one exists. A compatibility alias is optional; a
  codemod is supplied when a mechanical migration would materially reduce caller
  work. This exception never covers a change to stable defaults, stable runtime or
  accessibility behavior, ordinary import paths, non-experimental props, or stable
  CLI commands and machine schemas; those changes follow FR1–FR8. The discover
  listing of experimental icon-set packages that FR27 names is part of the
  experimental surface: a change to it uses `[experimental]`. A released stable
  surface cannot be retroactively demoted to experimental.
- **FR23 — Promotion creates a stable contract deliberately.** Promotion is an
  owner-approved change that removes the experimental marker, exposes the settled
  prop, callback, hook, function, or type on its normal stable surface, and uses a
  `[feat]` Changeset. From that release forward, FR1–FR8 protect the promoted surface.
  Moving a component API out of the `experimental` prop object or removing an
  export's experimental marking names the stable replacement and
  supplies a codemod when the rewrite is mechanical. Keeping a deprecated
  experimental alias for a transition is encouraged but is not itself part of the
  new stable promise.
- **FR24 — Experimental status is verified per public surface.** Release review
  compares the previous published surface with current declarations and authored
  docs, verifies that their experimental markers agree, and rejects an
  `[experimental]` Changeset when any incompatible delta reaches a stable surface.
  Integration-theme contribution capability remains the one grandfathered surface;
  no other released surface may be enrolled retroactively. Its contribution
  metadata, discovery, and authoring contract may evolve in patch releases until an
  explicit promotion removes the marker. This prohibition does not turn an
  unpublished field or behavior into stable API merely because an adjacent feature
  was released. Integration-template replacement-specific fields and behavior—its
  `replaces` declaration, replacement selection, optional list projection, and
  expanded conflict fields—remain pre-publication surfaces under FR2 until their first
  stable release; that classification is not experimental enrollment. Previously
  released same-id conflict warning behavior remains stable. The surrounding stable
  CLI command names, options, exit behavior, and machine-readable envelope remain
  protected under FR3 and FR13.
- **FR25 — Stable Core and every published stable package default to compatibility.**
  Outside a declared minor, changes to behavior, types, exports, CSS or tokens,
  documented markup or selectors, accessibility semantics, persistence, CLI,
  configuration, schemas, build tooling, contractual documentation operations, and
  package files MUST be additive, implementation-equivalent, a nonbreaking default
  change under FR3, a victim-free contract restoration under FR5, or an accessibility
  behavior fix under FR53; a breaking change lands only in a declared minor (FR31). Documentation catalog names and routes
  follow
  FR45. An internal label, low adoption, or lack of a source-level API change does
  not weaken this rule; Core's `./internal/*` subpaths are outside it (FR21).
- **FR26 — Public lifecycle state is explicit.** Each public surface is
  `experimental`, `stable`, `deprecated`, or `removed`; private and unreleased surfaces
  remain outside the published lifecycle. A package is in lab from when its
  `package.json` marks it `private` and canary-only (`spec:AST-033` FR4) until it marks
  neither. While a package is in lab, it needs no Changeset, codemod or migration note
  and is outside the published release lifecycle; once it marks neither, it follows
  FR7, FR25, FR28 and FR31 like any published package. Stable cannot become experimental. Deprecated
  behavior remains supported until a `[breaking]` removal merges for a declared minor
  (FR31).
- **FR27 — Experimental isolation covers every surface kind.** Whole experimental
  components remain in the private canary-only Lab package governed by the public
  Component Lifecycle. FR21 continues to govern stable-component props and exports.
  Experimental CLI controls use a dedicated experimental namespace; configuration
  uses an experimental object; CSS and tokens use dedicated experimental exports and
  names; persistence uses a feature- and schema-versioned experimental namespace;
  build tooling uses experimental exports/configuration; and docs use marked
  experimental routes. An omitted opt-in MUST leave stable defaults, output, routes,
  data, and behavior unchanged. For icon sets, installing a package that declares
  `experimental.iconSets` is an opt-in, as setting `experimental.iconSet` is
  (`spec:AST-084/DEC-13`). Promotion requires owner approval and a `[feat]`
  Changeset; withdrawal uses `[experimental]` and MUST prove no stable spillover.
  Named exceptions follow; stable output names no experimental surface any
  of them does not name. First, stable theme help and docs, one theme line of the agent
  docs block, one line of `init`'s next steps (beside, never instead of, its
  existing steps), and one line in each of the `theme eject` and
  `theme palette generate` results MAY point at the experimental theme editor
  (`experimental theme editor`, `experimental theme preview`) as the way to make
  and change a theme, and `experimental theme preview app <dir>` as the starter
  app that shows a theme when there is no app yet, phrased for theme work only
  and labeled experimental each time; these lines name no other experimental
  surface. When `theme add` copies a shared theme that carries the theme
  editor's saved state, the add MAY write that state's data files to the
  editor's folder for the theme and read them with the editor's settings
  checks, and the app copy it writes MAY carry the editor's own mark line,
  which names the editor command that rewrites the copy, because the editor
  finds its app copy by that mark; the add's printed output and JSON name no
  experimental surface. This exception ends when the theme editor graduates
  or is removed. Another named
  exception covers the command that writes a page as one HTML file: the
  answer to an unknown top-level word that asks for it (`export`, `render`,
  `share`, `bundle`, `snapshot`, `standalone`) MAY suggest
  `experimental export`, labeled experimental, and never runs it, because
  people and agents who type those words mean that command; the exception
  ends when the command graduates or is removed. The command writes only a
  page that uses Astryx: one whose script holds a module of an Astryx package
  or that imports an Astryx stylesheet; it refuses any other page with
  `ERR_RENDER_NOT_ASTRYX` and writes nothing, so the suggestion never turns a
  page without Astryx into an Astryx file. The same exception covers
  the command that turns such a file back into its page: the answer to an
  unknown top-level word that asks for it (`import`, `back`, `restore`,
  `unrender`, `reverse`) MAY suggest `experimental import`, labeled
  experimental, and never runs it; it ends when the export exception ends.
  Another named exception covers sharing a page as one HTML file: the CLI's
  two guides that teach it (`cli/experimental/share-a-page` and
  `cli/experimental/export-pages`) set `searchable: true`, and no other doc
  may. In an Astryx project (one that installs or declares `@astryxdesign/core`
  or `@astryxdesign/cli`), or outside any package (no package.json at or
  above the folder), `astryx search`, the `search()` API and an index
  `exportSearchIndex()` makes there MAY return each of them as one entry,
  whose own text says it is experimental; in a package without Astryx none of
  them returns the guides, and every other experimental doc stays out of
  search. This exception ends when that command graduates or is removed.
  A further named exception: `astryx discover` may list experimental icon-set
  packages in a project where icon features are off. Such an entry shows only the catalog's descriptor
  text, the install line, the opt-in command
  (`astryx experimental icon use <package>/<set>`), and, when the catalog lists
  the set's definitions, how many of the CLI's icon definitions it maps
  (`definitions: N/M`, in text only); it is marked `[experimental]` in text
  and `experimental: true` in JSON (on a package entry, `experimentalFields`
  names its icon-set field). The set's icons and definitions themselves, and
  every other command, `astryx search` and its discover line included, stay
  behind the icon feature gate. This exception ends when icon
  sets graduate or are removed.
  A further named exception: one line of the agent docs block MAY name
  `experimental export`, only when the project's installed CLI has it and only
  for a request to share a page as one file; that exception ends when export
  graduates or is removed.
- **FR27a — A Lab-to-Core promotion removes the Lab copy with no alias.** When a
  component promotes from Lab to Core, Lab removes it and its exports, with no alias
  or re-export; the promotion's `[feat]` Changeset names the Core import path. This
  holds whether the component keeps its name in Core or takes a new one. Lab's copy
  and exports are removed in the promotion change itself. FR22's optional
  compatibility alias and FR23's transition alias do not apply to a Lab component.
  Lab is the private, canary-only incubation package (FR27), so the removal carries
  no stable-compatibility obligation, and one component keeps one import path
  (`spec:AST-017/DEC-35`).
- **FR28 — A planned minor needs no prior deprecation; a patch does.** A change
  landing in a declared minor needs no deprecation path: its `[breaking]` Changeset
  describing the change, with the replacement and migration where they help the
  reader, is enough. A deprecation path is required only when the next planned release
  is a patch, because a compatible release can only prepare a break: the patch ships
  the working replacement while old usage remains equivalent, with an exact migration
  command or codemod when the rewrite is mechanical or ordered, testable instructions
  when it is not, and the removal lands in a later minor. A public record MAY describe
  a deprecation with a stable `DEP-*` id and its replacement, migration, and state; the
  record describes and never gates.
- **FR29 — Deprecation adds no production-runtime behavior.** Marking a surface
  deprecated MUST NOT add a production runtime branch, log, byte, network action,
  changed render, or changed output. Compatibility code needed to keep an already
  released old contract working is separate from warning delivery and MUST preserve
  that contract. A development-only runtime diagnostic is permitted only when runtime
  information is necessary to explain an ambiguous coexistence state, such as both an
  old and replacement prop being supplied; it explains the direct owner's precedence
  rule and is not the primary deprecation channel.
- **FR29a — Warnings live at the earliest accurate authoring surface.** TypeScript
  declarations use static `@deprecated` metadata. Build-interpreted source and
  configuration warn in the authoring, validation, or build reader that can name the
  exact source use. CLI commands and options expose the replacement
  in their machine result and emit at most one human-readable stderr warning per
  invocation. CSS and tokens use static diagnostics. Rendered applications never emit
  a warning merely because a deprecated surface is used. Warnings MUST NOT change a
  successful exit status, canonical output, machine-readable stdout, generated output,
  or rendered behavior.
- **FR29b — Guidance teaches one modern path.** Every warning names the exact
  replacement, stable versioned instructions, and exact migration command when one
  exists. Maintained API docs, generated docs, templates, examples, stories,
  starter output, and agent-facing guidance teach only the replacement. Explicit
  reference remains available for the deprecated surface, visibly labeled with the
  same replacement and modernization route. A warning MUST NOT ship before those
  instructions and that route exist.
- **FR29c — Modernization is safe and verifiable.** A mechanical migration is
  previewable, idempotent, evidence-scoped, and complete under `spec:AST-040`; it
  preserves the old observable result as its baseline and reports every uncertain or
  blocked case. Non-mechanical migration gives short, ordered, testable instructions
  rather than saying only to update manually. The direct owner names the applicable
  source, type, build, runtime, visual, accessibility, and CLI proof. Maintained Astryx
  packages and authoring surfaces migrate in the deprecation patch.
- **FR29d — Each public surface projects the lifecycle without inventing another one.**
  Whole components remain exported, renderable, accessible, themeable, and explicitly
  discoverable, but leave recommendations and copyable examples; their exports and
  docs carry the replacement and modernization route, with no render-time deprecation
  warning. Deprecated props and values keep old-only behavior, declare deterministic
  old-plus-new precedence, and statically name the replacement; codemods rewrite proven
  static uses and report spreads or dynamic expressions they cannot prove. Theme API
  fields, helpers, tokens, targets, and source keep identical normalization and rendered
  output; declarations use `@deprecated`, and theme build or validation reports exact
  source uses without `defineTheme`, theme mounting, or applications warning at
  runtime. Deprecated CLI commands and options remain accepted with their released
  exit status, canonical stdout, JSON envelope, and side effects; help and explicit
  lookup label them, human mode warns once on stderr, machine mode carries the
  deprecation metadata, and generated examples use the replacement. When old and new
  CLI controls coexist, their direct command contract defines precedence or rejects
  the ambiguous combination identically in text and JSON modes.
- **FR30 — Deprecation minima come only from direct authority.** This global spec
  imposes no elapsed-time or release-count minimum. The structural minimum is that the
  final patch preserves old and new behavior together. A direct current spec MAY
  require a duration or number of stable releases for its own surface and names it
  there. Release cadence MUST NOT be
  interpreted as a deprecation clock or eligibility gate.
- **FR31 — No breaking change ships without a planned minor; the gate is the declared
  version.** When `main` declares a minor (`x.y.0`), a `[breaking]` Changeset is
  admitted and the change merges on ordinary review and CI. When `main` declares a
  patch (`x.y.z`, `z > 0`), any `[breaking]` Changeset fails pull-request CI; what may
  merge is the deprecation under FR28. `pnpm check:changesets` enforces this on every
  pull request from the fixed group's declared version. Each incompatible delta maps to
  exactly one `[breaking]` Changeset, which is the one place a reader finds the
  description; maintained sources teach the replacement once the removal lands.
  Lifecycle records and the release manifest describe removals; neither gates a merge.
- **FR32 — A correction with a released victim is a breaking change.** When
  pre-existing current authority proves released behavior wrong, unsafe, or
  nonconforming AND a valid latest-stable consumer relies on that behavior such that
  the correction breaks code, interaction, persisted data, output, or a supported
  workflow, the correction is `[breaking]` and follows FR31 for the declared tier,
  stating the corrected contract and the migration. A visible correction with no valid
  released victim remains `[fix]` under FR5. An accessibility behavior fix is not a
  breaking correction: FR53 classifies it. For a surface other than a component, the
  surface's compatibility contract decides whether a caller is a released victim
  (FR54).
- **FR33 — A correction's authority and victim are named.** The `[breaking]`
  Changeset or its pull request names the pre-existing authority the released behavior
  violated, a latest-stable reproducer, and the migration. Without pre-existing
  authority, the proposal is a new contract decision for the direct owner, not a fix.
  For an accessibility behavior fix, the authority is the conformance target FR53
  names, and the owner records any behavior decision the fix needs in the component's
  record.
- **FR34 — A correction follows the same tier rule.** In a declared minor a breaking
  correction merges on its `[breaking]` Changeset. When `main` declares a patch, the
  patch ships the corrected opt-in or adapter beside the old behavior (FR28) and the
  later minor removes the old behavior. A breaking correction cannot enter a release
  as an incidental compatible fix.
- **FR35 — Emergency correction is narrow and never relabeled as a patch.** Only
  urgent security, privacy, severe accessibility, or comparable critical ongoing
  harm MAY bypass replacement-first coexistence or ordinary scheduling. Waiting must
  materially extend the harm; no additive mitigation, containment, adapter, or safe
  rollout may be available; the contract owner and relevant incident owner must
  approve a dedicated record; public-safe incident evidence and restricted
  attestation must justify urgency; exact-main quality and migration gates still run;
  and the release contains no unrelated feature, cleanup, or incompatible fix.
  Migration ships with the release; an incomplete emergency codemod records an owner,
  bounded follow-up, fixtures, and delivery target. Rollback never restores known
  harmful behavior: use containment or safe-forward correction.
- **FR36 — Minor frequency is planning guidance, not eligibility.** Plan minors
  generally no more often than once every fourteen calendar days. The plan records
  the interval from the prior minor for owner review. CI reports the interval but
  MUST NOT derive deprecation eligibility, a final-patch-to-minor wait, or an
  exception requirement from it.
- **FR37 — Every minor has an owner-named target and a manifest generated at the
  cut.** The release owner names the exact target version on `main` (FR46); any code owner (`.github/CODEOWNERS`) may name that the next plan is a minor (FR51). The minor's breaking set
  is the set of `[breaking]` Changesets merged for it. At the cut the release generates
  its manifest from the consumed Changesets as authored (FR41) — the breaking ones are
  the minor's migration inventory, the rest its compatible fixes — and freezes it with
  the cut for release notes and audit. The manifest describes; it never gates a merge. The release fails closed on any incompatible delta between the final patch and
  the minor that no merged `[breaking]` Changeset describes (FR39, FR43). Operational
  runbooks may add execution detail but cannot authorize or widen the breaking set.
- **FR38 — The final patch is the paired minor's locked baseline.** Publish the final
  patch with deprecated behavior still working, record its
  exact source and package/docsite/visual/contract receipts, then lock that baseline.
  The paired minor MAY follow sequentially and immediately when ready and explicitly
  authorized; no wait exists unless a direct authority requires one.
- **FR39 — Every final-patch-to-minor delta has exactly one class.** The diff MUST
  partition into: (a) removals or corrections each described by one merged
  `[breaking]` Changeset; (b) a closed
  list of version, changelog, lockfile-integrity, tag, provenance, digest,
  build-timestamp, and source-map metadata; or (c) independently patch-compatible
  fixes under FR40. Strict equivalence is the target. Unrelated features, additive
  product capabilities, incompatible fixes outside approved corrective cleanup,
  refactors with public deltas, and unclassified changes are prohibited.
- **FR40 — Compatible fixes may be disclosed separately in the minor.** Each has its
  own `[fix]` Changeset, current authority or standard, latest-stable regression test,
  representative unchanged paths, and downstream proof, and is listed apart from the
  breaking set in the release description. If the fix lands before final-patch lock,
  include it in both
  releases. If it lands after publication or lock, it MAY enter the minor as a
  disclosed compatible delta; do not recut the final patch solely for bookkeeping.
  CI MUST independently prove patch eligibility. Release notes separate cleanup from
  compatible fixes.
- **FR41 — Release artifacts use closed schemas and invent no fields.** The cut-time
  manifest (FR37) freezes each consumed Changeset exactly as authored — path, content
  digest, packages, category, headline, contributors, and body — and derives breaking
  versus compatible from the category; editorial text is generated from the body, never
  from parallel fields a human must backfill. It also carries the release-metadata
  deltas and the baseline receipts. The equivalence receipt carries final and candidate
  digests plus `unclassifiedDeltas`. Unknown fields and one delta mapped more or less
  than once fail.
- **FR42 — Contributors declare compatibility intent once.** The Changeset is the
  declaration: its tag and body state whether the change is compatible, a deprecation
  with its replacement and migration, or a `[breaking]` change with its migration.
  No parallel classification vocabulary, id, or plan field is required. Existing
  Changesets need no backfill. Contributors state intent; maintainers resolve missing
  authority. External contributors are not required to invent policy.
- **FR43 — CI validates semantics, not labels.** Pull-request CI compares latest
  stable to head to establish released victims and base to head to attribute deltas.
  Release CI compares final patch to paired minor and assigns every delta exactly once
  to cleanup, release metadata, or compatible fix. It checks exports/types, runtime,
  CSS/tokens, DOM/accessibility/visual/RTL, CLI/help/routes/schema, persistence, docs,
  package files, supported package combinations, old-client/new-metadata behavior,
  fixed-group membership, required evidence, and tag/classification/bump coupling.
  Plain failures name the victim, missing evidence, and exact repair path.
- **FR44 — Exact-main release gates and rollback preserve one identity.** The final
  patch and paired minor each use one immutable source identity for build, package
  artifacts, gate receipts, tag, publish, and release record. Missing authority,
  manifest coverage, required migration, exact-main evidence, or any unclassified
  delta aborts the cut. Partial publishing resumes the same bytes. A bad release rolls
  forward with a compatible patch that restores aliases or the prior safe
  compatibility mode; critical-harm recovery follows FR35 and never restores the
  harmful behavior.
- **FR45 — Documentation catalog display names and routes are mutable data.** A
  display name or docs-tree route identifies an entry in the current documentation
  catalog; it is not a contractual CLI operation or machine-readable schema. Renaming
  or moving an entry is nonbreaking even when its former value stops resolving, and
  requires no compatibility alias or codemod. Release metadata identifies the
  replacement value. The `docs` command name, options, exit behavior, and response
  schemas remain contractual under FR3 and FR13. Template identifiers, slugs, display
  names, and names are outside this requirement and remain governed separately by FR9,
  FR11, and applicable registry identity contracts.
- **FR46 — Main declares the next planned version.** The fixed package group's
  version in main's `package.json` files is the owner-selected next release plan. A
  release owner may raise or lower it before a cut, and any code owner may raise it to the minor successor (FR51); after a cut, changing it affects
  only main's future plan because the release branch remains bound to its cut
  declaration. Pending Changesets do not derive or promote the version. Pull-request
  lint does not compare main's declaration with the newest stable tag or an active
  cut. Canary publication owns that ordering boundary instead: the fixed group MUST
  declare one plain version; a declaration strictly above the newest stable tag
  publishes `<declared version>-canary.<commit>`, equality publishes nothing, and a
  lower or split declaration fails rather than publishing. Scheduled canary
  publication runs at most once an hour, from main's tip at that time, and a release
  owner can also publish a canary from main on demand. The hourly limit caps
  frequency only and promises no freshness: a missed or late run leaves the previous
  canary in place. A tip whose canary packages are all published publishes nothing
  (DEC-31). Changeset admission still refuses `[breaking]` work while main declares a
  patch and admits it while main declares the minor successor.
- **FR47 — A release branch releases the declared version.** A release branch's
  version is the fixed-group version declared at its cut commit. Admission, the
  release plan, Changeset consumption, changelog generation, and stable
  publication run only on a release branch. Consuming Changesets writes changelog
  entries under the declared version and never moves it: a `[breaking]` Changeset
  on a branch that declares `0.7.0` releases `0.7.0`, and a patch Changeset on a
  branch that declares `0.6.8` releases `0.6.8`. Pending Changesets MUST NOT
  choose the version: an entry waiting to be released is the work admission
  governs, never evidence for the version that carries it.
- **FR48 — Admission checks the declared tier.** The declared version is either
  the patch successor or the minor successor of the latest stable release, and
  that successor is the release tier. For FR49's authenticated owner recut, the
  archived never-published tag is omitted from the release-base calculation, so
  the prior published stable tag still defines that tier; the archived tag stays
  present as evidence. In a patch release, a Changeset carrying the
  `[breaking]` category is inadmissible and MUST be rejected before the release
  consumes it. The admissible routes are FR28's replacement-first deprecation,
  which keeps old usage equivalent and lets the removal ship in a minor release,
  or an owner bump of main to the minor successor before the cut. This gate
  decides patch-versus-minor admission and nothing else; the lifecycle conditions
  of FR28, FR31, FR32, and FR37, and every review and release requirement outside
  this record, continue to apply on their own terms and are neither restated nor
  enforced here.
- **FR49 — The declared version fails closed.** A release is refused when the
  fixed group does not declare one identical `MAJOR.MINOR.PATCH` version; when the
  release version differs from the version declared at the cut commit; when no
  stable release exists to compare against; and when the declared version is
  neither the patch nor the minor successor of the latest stable release,
  including a version that is already released. The latest stable release is the
  newest `vX.Y.Z` tag, except that an authenticated owner recut omits its matching
  archived never-published tag from admission and Changeset versioning while the
  tag stays present as evidence. The release plan and marker bind that omission to
  the verified receipt digest, version, tag name, and tag commit. A prerelease or
  canary identifier is publication metadata and is never a declared version or a
  base. An existing stable-version tag also
  refuses a new release lifecycle unless every publication effect is absent and a
  SHA-256-verified `tagged-unpublished-owner-recut-authority` receipt matches the
  declared version and the tag's local commit object. That owner recut keeps the
  archived tag until the replacement final gate, then records its deletion before
  creating the replacement tag. A published version or an unauthenticated reuse is
  always refused.
- **FR50 — The published release branch squashes back into current main.** After
  branch-owned tag and stable publication are verified, one merge-back change applies a
  squash projection of the exact published release branch onto then-current main. It
  carries the branch's exact generated changelogs, release notes, promoted codemods,
  and frozen Changeset deletions; it does not regenerate or copy those outputs
  independently. Branch-only active lifecycle marker and plan files do not land on
  main. Between cut and merge-back, main's declaration is whatever main currently
  holds; the release branch cannot change it. The three-way merge MUST preserve that
  declaration, every post-cut main commit, every post-cut Changeset byte, and every
  unrelated newer main field; a conflict holds the merge for explicit resolution. A
  trusted required check binds the merge-back to the immutable tag, release branch head,
  and plan digest, proves the release-owned bytes and frozen deletions equal the branch,
  proves post-cut preservation, and refuses every unrelated mutation. FR50 never chooses
  or lowers the next plan. Merge-back preserves main's current declaration. When it
  equals or falls below the released version, FR46's canary publication check emits no
  prerelease at equality and fails below it.
- **FR51 — The next plan is prepared at the cut and remains separate from merge-back.**
  When a release cut succeeds, release tooling prepares one pull request from current
  main that changes every fixed-group package version, every generated exact internal
  pin, the lockfile, and version-stamped compatibility asset to the successor plan. The
  default is the cut version's patch successor. The minor successor is used only when
  a code owner (`.github/CODEOWNERS`) explicitly names that minor as the next plan; any one of them decides alone. Pending `[breaking]` Changesets are not that decision. The plan MUST NOT merge before the cut version's first
  publication effect (FR49) makes it non-reusable. Under DEC-34, a tagged version with
  no publication effect anywhere stays reusable for an owner recut from the moment its
  tag appears, however often a recut replaces that tag, until its first publication
  effect; while it is reusable, the successor plan does not merge, so a recut from main
  releases the same version and not its successor. After the version becomes
  non-reusable, the successor plan may land through normal gates
  before or after FR50; merge-back preserves an already-landed newer plan. A terminal
  cut that remains reusable under this owner-recut exception, or that has neither an
  immutable tag nor stable package publication, closes its prepared plan unmerged. If
  main already carries a newer owner plan, the prepared change closes or refreshes
  instead of duplicating or lowering it. Other main work need not wait, and FR46
  remains the independent canary-publication safety boundary. The plan remains
  malleable under FR46 until the next cut.
- **FR52 — Repository evidence follows codemods through promotion.** A codemod staged
  for an unreleased change may move from `transforms/next/` into the immutable
  `transforms/v<declared-version>/` folder during release generation. A checked-in test,
  validator, documentation generator, or other repository evidence that reads that
  transform's source MUST identify the transform independently of its lifecycle folder
  and resolve its staged or promoted location as appropriate. It MUST fail when the
  transform is missing, when multiple candidates make the identity ambiguous, or when
  the promoted source no longer exposes the same transform identity and declared entry
  set. It MUST NOT keep a duplicate transform solely to preserve the staged path.
  Promotion remains one generated release output under FR47 and FR50; this requirement
  changes no consumer migration contract.
- **FR53 — Accessibility behavior fixes are not breaking.** A change whose purpose is
  to make a released component conform to its accessibility target — a WCAG 2.2 Level
  A or AA success criterion, the required parts of an APG pattern the component adopts
  under `spec:AST-020/FR15`, or a current accessibility requirement in its record — is
  `[fix]` and patch-eligible, even when it replaces documented interaction or
  accessibility behavior: roles, accessible names, states and properties, focus
  movement, and keyboard behavior. No deprecation precedes it and no coexistence path
  is required. An accessibility behavior fix requires no app-layer code change:
  existing public props, types, exports, tokens and documented usage keep working
  unchanged. It may add optional public surface (for example a new optional prop),
  which is not breaking and is admitted under the existing rules for public additions;
  it never removes, renames, or narrows existing surface. It ships as a patch `[fix]`,
  with a release-note line when documented behavior changes; its Changeset names the
  old and new behavior and the accessibility target it serves. A change that would
  require apps to edit code must be redesigned so the component absorbs it, or it is
  classified under FR1.
- **FR54 — A surface other than a component defines its own compatibility contract.**
  Each published surface other than a component takes its compatibility contract from
  its own current record. For the CLI, that record is `architecture:cli-surface`. The
  contract states which consumer scenarios are valid and supported, what counts as a
  released victim, and which corrections to the surface are `[fix]` and which are
  `[breaking]`. The surface record's owners decide that contract through the record's
  normal approval, and this record does not restate it. Where the surface record
  states a rule for a case, that rule decides the classification of that case. Where
  it is silent, FR1–FR6 and this record's rules for that surface apply. A surface rule
  turns on the change and its contract, never on risk or adoption (FR6), and covers
  only released, published surfaces (FR2). The release process in this record applies
  to the result unchanged: Changeset categories and bump tiers (FR7, FR22), migration
  evidence (FR8), experimental isolation (FR21–FR27), the patch, minor, and emergency
  paths (FR28, FR31, FR34, FR35, FR48), deprecation and coexistence (FR29–FR30), and
  the release gates (FR37–FR44). A surface record defines only whether a change is
  breaking; it never changes how a change ships. A change any surface record classifies
  as `[breaking]` lands only in a declared minor (FR31) or through the emergency path
  (FR35), never in a patch release, and no surface record can make it patch-eligible by
  redefining a release rule. Components keep the rules in this record, including FR3 and
  FR53.
- **FR55 — A component deprecation is staged.** A public component, or a public prop
  or subcomponent of one, leaves the stable surface through up to three steps. Each
  step is its own change with its own Changeset, and a step ships only after the
  previous step is in a stable release.

  | Step                             | What changes                                                                                                                                                                                                                                                                                                                       | Tag and tier                                                                                                                 | Old usage                                                                  |
  | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
  | 1. Doc deprecation               | The declarations carry `@deprecated` naming the replacement; consumer docs, CLI templates and blocks, stories, and agent-facing docs teach the replacement (FR29b); a `DEP-*` record in the owning record (FR58) MAY describe the replacement, the migration, and the rename decision (FR57); it describes and never gates (FR28). | `[feat]`, patch (FR7, FR28)                                                                                                  | Works exactly as released; no production-runtime change or warning (FR29). |
  | 2. Rename deprecation (optional) | The export is renamed to `<Name>_DEPRECATED` (FR56); the released name stops resolving.                                                                                                                                                                                                                                            | `[breaking]`, declared minor (FR31), with an `astryx upgrade` codemod that rewrites imports to the `_DEPRECATED` name (FR8). | Works under the `_DEPRECATED` name with unchanged behavior.                |
  | 3. Removal                       | The surface, its `_DEPRECATED` export when step 2 ran, and a subpath that existed only for it are removed.                                                                                                                                                                                                                         | `[breaking]`, declared minor (FR31), with the migration and, where the rewrite is mechanical, a codemod (FR8).               | Gone; the Changeset names the replacement and the migration.               |

  Step 1 is the first step of every component deprecation and needs no minor. Steps 2
  and 3 land in a declared minor; one minor MAY carry step 2 for one surface and step 3
  for another. Whether step 2 runs is decided per surface under FR57; a surface that
  skips it goes from step 1 to step 3. A deprecated prop or prop value has no step 2:
  it is not an export, so it goes from step 1 to step 3 under the coexistence rules of
  FR29d. The spacing between steps is the structural minimum of FR30 and FR38 and no
  more: step 1 is in a stable release, with old usage working, before the minor that
  renames or removes, and step 3 lands in a later declared minor than step 2. This
  record adds no elapsed-time or release-count minimum (FR30); the owning record
  (FR58) MAY require a longer transition for its surface and names it there. Release
  cadence is not a clock (FR36). A removal that lands in a declared
  minor with no prior deprecation remains admissible under FR28; this requirement
  governs the path once an owner deprecates a surface instead of removing it outright.

- **FR56 — The rename step changes the export identifier and nothing else.**
  `<Name>_DEPRECATED` is the released export name with the suffix `_DEPRECATED`
  appended (`BottomSheetSwitcher_DEPRECATED`). The component export and every export
  that exists only for it — its props type, its own subcomponents, hooks, and types —
  take the suffix in the same change, so one codemod run rewrites one import set.
  Everything else keeps its released identity: the component-root import subpath (the
  symbol inside it renames; a subpath is removed only at step 3), theme targets, CSS
  class names, data attributes, template identifiers, documentation catalog identity,
  the `DEP-*` id, and runtime behavior. The renamed surface keeps every FR29d guarantee
  under its new name: exported, renderable, accessible, themeable, and explicitly
  discoverable, with reference docs reachable under the released name and the
  `_DEPRECATED` name and leading with the replacement. The rename adds no
  production-runtime behavior (FR29). In the final-patch-to-minor delta (FR39) the
  rename is one removal under FR39(a): the released name's removal together with its
  `<Name>_DEPRECATED` export is a single cleanup delta described by the step's one
  `[breaking]` Changeset, not an additive capability. The `_DEPRECATED` suffix is reserved for this
  step: a public export carrying it is one whose `@deprecated` declarations and
  deprecation Changeset are in a stable release (step 1), and its removal is planned.
- **FR57 — Usage evidence decides the rename step; the owner decides.** The owner of
  the owning record (FR58) decides whether step 2 runs; when the surface has no
  current record, an engineering owner rules, as FR42 has maintainers resolve missing
  authority, and no record is created for the ruling. The `[breaking]` Changeset of
  step 2, or of step 3 when the rename is skipped, states the decision and its
  evidence; the Changeset is the declaration (FR42), and a kept `DEP-*` record repeats
  the ruling in its `rename` row as description (FR7, FR28). The evidence is the usage
  that remains after maintained surfaces migrate in the deprecation patch (FR29c):
  imports of the surface the owner finds in public code search and in the downstream
  consumers the owner knows. The rename runs when remaining imports are unknown or
  more than the maintainers can migrate themselves, so the in-code marker is the one
  signal that reaches every remaining caller. It is skipped when every known remaining
  caller can be migrated by the maintainers or by the step-1 migration, because the
  rename would then cost a minor without adding a signal. Usage decides only whether
  the extra step runs; it never changes a change's compatibility class (FR6).
- **FR58 — Each step projects the lifecycle state.** After each step, every surface
  that shows the deprecated component agrees on its state:

  | Surface                                                                                                            | After step 1                                                                                                                                                                                                                            | After step 2                                                             | After step 3                                             |
  | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | -------------------------------------------------------- |
  | Declarations                                                                                                       | `@deprecated` naming the replacement                                                                                                                                                                                                    | `@deprecated` on `<Name>_DEPRECATED`; the released name is absent        | Absent                                                   |
  | Consumer reference (`astryx component <Name>`, the doc site)                                                       | Leads with the deprecation and the replacement; the reference is retained (FR29b)                                                                                                                                                       | The same, reachable under both names, and shows the `_DEPRECATED` import | Removed; the replacement's reference names the migration |
  | Maintained guidance (CLI templates and blocks, examples, starter output, agent-facing docs and its component list) | Teaches only the replacement; the component list labels the surface deprecated and names the replacement                                                                                                                                | The same, listing `<Name>_DEPRECATED`                                    | The surface is absent                                    |
  | Stories                                                                                                            | The surface's own stories are FR29b's labelled explicit reference: titled `(deprecated)`, naming the replacement and the modernization route, and pointing to the replacement's stories; every other story teaches only the replacement | The same, under the `_DEPRECATED` name                                   | Removed                                                  |
  | `DEP-*` record `state`, when kept                                                                                  | `deprecated`                                                                                                                                                                                                                            | `renamed`                                                                | `removed`                                                |
  | `CLN-*` record `state`, when kept                                                                                  | Each planned cleanup `pending`                                                                                                                                                                                                          | The rename cleanup `released`; the removal cleanup `pending`             | The removal cleanup `released`                           |

  A `DEP-*` record and its `CLN-*` records are optional description of these steps
  (FR7, FR28, DEC-18). A `DEP-*` record's `state` has one read point: the merge of
  the change that ships the step, ahead of the release that carries it. A missing
  or lagging record never gates a step, and a kept `DEP-*` record that disagrees
  with the last merged step is a record defect. A kept `DEP-*` record's `state`
  moves `proposed` (recorded before the doc deprecation merges) → `deprecated`
  (from the merge of step 1, the doc deprecation) → `renamed` (from the merge of
  step 2, the rename) → `removed` (from the merge of step 3, the removal), skipping
  `renamed` when step 2 is skipped. Its `cleanup` row
  names one `CLN-*` id per breaking step, the rename and the removal, mirroring the one
  `[breaking]` Changeset each incompatible delta has (FR31); its `rename` row names
  `<Name>_DEPRECATED` with its `CLN-*` id, or `skipped` with the FR57 evidence, or
  `undecided`. A `CLN-*` record's `lifecycle` row names its `DEP-*` id, and its `state`
  moves `pending` → `released`, read, as its name says, from the release that
  carries the cleanup, not from the merge: between the merge of a breaking step
  and its release the `DEP-*` record already reads `renamed` or `removed` while the
  cleanup still reads `pending`. The owning record is the surface's own current
  record: for a prop, the current record of the component that carries it; for a
  subcomponent, its own current module record when it has one, otherwise the carrying
  component's current record; for a whole component, its own current record. While
  the surface ships under either name (steps 1 and 2), that record stays `current` and
  states that the surface still works and is deprecated. At the merge of step 3 —
  the point `removed` is read from — a whole component's own record, and a
  subcomponent's own module record, are archived:
  `superseded`, linking the replacement's current record, or `withdrawn` when there is
  none. The `DEP-*` description then moves to the current record of the replacement or
  the parent when one exists, or stays only in the released Changesets. A surface with
  no current record keeps no `DEP-*` record: its Changesets and the deprecation note
  in its consumer reference are the description, and this requirement creates no
  record for it.

- **FR59 — Touch work leaves fine-pointer behavior alone unless it has a reason.**
  A change made for touch or coarse-pointer use may change what people using a mouse,
  trackpad, or other fine pointer see or do only to fix a defect those people actually
  hit, or for deliberate cross-device consistency the pull request names. Either way
  the pull request shows fine-pointer evidence before and after the change. A new
  fine-pointer look or feel is never part of touch work, including a
  cross-device consistency change: it needs its own owner decision under the
  governing design or component record. Otherwise fine-pointer behavior and
  appearance stay as they were.
- **FR60 — Components are built from minimal DOM, and reducing it is compatible.**
  A component renders one element per role, themable part, or named wrapper,
  expresses states through attributes and styles, renders content once, and
  mounts one presentation per open layer, under the two budgets and the
  exception path `architecture:component-style-authoring` INV7 states. Removing
  or merging undocumented elements to meet it is compatible (FR3); an element a
  current theme target or documented anatomy names stays. A component exceeds a
  budget only through an owner exception recorded with its element counts.
  Under touch, a component renders no more elements than under a fine pointer,
  except that a layer, a surface mounted only while open (a sheet, popover,
  menu, context menu, dialog, toast, or lightbox), may render up to 5 more
  elements while open, and fewer is preferred (DEC-29). Each added element is
  an internal node with a job its component's record names; the allowance
  adds no anatomy part and no theme target. Decoration, such as a pill, an
  edge tint, a shadow, or a tint, SHOULD be drawn by a pseudo-element or an
  existing element. While closed, a layer and its trigger render no more
  elements than under a fine pointer. Repeated components, such as rows, list
  items, and controls like Button, Switch, and CheckboxInput, keep the strict
  budget, at rest and pressed. Anything beyond this needs an owner exception
  with before and after counts.
- **FR61 — A release branch admits only a proven test repair after its generated bump.**
  When an exact release-branch gate finds a test or harness defect after the generated
  version pull request has merged, one repair commit may move that branch only when its
  stable patch id and exact changed-line digest equal one non-merge commit still present
  in current `main`. Every changed path is a test under `__tests__`, a `*.spec.*` or
  `*.test.*` file, or the interaction harness; docsite paths and snapshots are excluded. The repair
  changes no package, product, Changeset, assertion, test control, timeout, retry, or
  snapshot. The validator that recognizes this class first lands on `main` through
  ordinary review and green CI, then judges the release pull request from its trusted
  base. If an active release branch predates that validator, the release owner appends
  one normal fast-forward policy synchronization commit after `validate-policy-carry`
  proves that its policy-only file set and resulting file contents exactly equal the
  branch-specific bundle reviewed in the validator commit already merged on `main`. The
  bundle is based on the active release head. It carries this validator and scope change
  plus the existing undecided-scope contract fallback that treats every file as changed
  when GitHub truncates the file list; it carries no other later `main` workflow or
  product work. This sync is not a pull request, uses no force or admin operation, marks no check, grants no release state, and changes no
  package, product, Changeset, or release output. For `v0.7.12` only, if that
  first sync's normal release-branch CI exposes an incomplete validator or a
  missing contract test for the carried fallback, one second and final
  fast-forward policy sync may follow from the current release head. Its exact
  reviewed bundle changes only `scripts/release/active-release.mjs`,
  `scripts/release/active-release.test.mjs`, and
  `.github/scripts/touched-components.test.mjs`. Every change is an exact port
  of a normal pull request already merged on `main`; CodeBunny approves the
  corrective commit's exact head before the fast-forward; and the full
  visual, accessibility, RTL, product, and test release gate reruns on that
  head. No third sync is admitted. The repair branch rebases onto the final sync, so
  every required check runs under the new trusted base before the repair can merge. The
  repair receives CodeBunny approval at its exact
  head and every normal product and test lane runs and passes. After it merges, the full
  exact-head release gate runs again and must pass before tagging or publication. A
  retry, skipped check, admin merge, or manual override cannot substitute for any proof
  in this rule.
- **FR62 — Only the release identity starts a stable publish.** A stable publish
  that is not a dry run runs only when both the account that dispatched the release
  workflow and the account that triggered the run are listed in
  `.github/RELEASE_OWNERS` on `main`. The publish job reads that list from `main`,
  never from the release tag, so a release branch cannot add itself to it; a change
  to the list is a reviewed pull request to `main`. A dry run publishes nothing and
  needs no listed account, and canaries keep DEC-31's rules. The check runs from the
  tag's own release workflow, so a release whose tag was cut before the check has
  none.

### Platform support

- Supported feature/engine floor: every published Astryx package and stable CLI
  release.
- Unsupported behavior: private packages, unreleased branch state, canary-only
  surfaces, and surfaces that meet FR21's explicit experimental contract carry no
  stable compatibility promise.
- Browser evidence: not applicable to the classification itself; a browser-owned
  compatibility claim still follows the governing component or platform spec.

## Authority relationships

This spec owns compatibility classification for components, and the release process
every surface's classification goes through: lifecycle state, release-pair delta
classes, and the evidence that admits them. A surface other than a component defines
its own compatibility contract in its current record (FR54). It delegates narrower
questions rather than restating them:

- [`spec:AST-002` — Public API admission and operation shape](../AST-002/spec.md)
  owns whether a public API concept should exist and its semantic shape.
- [`architecture:public-component-api` — Public component API](../../architecture/public-component-api.md)
  owns the stable component contract; this spec owns how it evolves.
- [`architecture:cli-surface` — CLI surface architecture](../../architecture/cli-surface.md)
  and [`spec:AST-042` — CLI command admission and programmatic parity system spec](../AST-042-cli-command-admission/spec.md)
  own CLI structure, admission, and parity. `architecture:cli-surface` also owns the
  CLI's compatibility contract under FR54; this spec owns the release process that
  applies it.
- [`architecture:theme-tokens` — Theme token architecture](../../architecture/theme-tokens.md)
  owns token semantics; this spec owns compatibility and experimental isolation.
- [`spec:AST-013` — Browser and platform support system spec](../AST-013/spec.md)
  owns support floors and fallbacks; this spec owns release treatment of a support
  reduction.
- [`spec:AST-035` — Integration template replacement system spec](../AST-035/spec.md)
  owns template-replacement semantics. This spec classifies each field and behavior
  against the latest stable release: unpublished replacement-specific surfaces follow
  FR2, while previously released same-id conflict warning behavior remains stable.
- [`spec:AST-040` — Evidence-based consumer file modification system spec](../AST-040-consumer-file-modification/spec.md)
  owns what a codemod may edit and the evidence it requires; this spec owns when a
  migration must supply one.
- [`spec:AST-010` — Structured percentage useResizable configuration system spec](../AST-010/spec.md)
  and [`spec:AST-043` — Date and time input presentation system spec](../AST-043-input-presentation/spec.md)
  own their concrete mappings and any surface-specific deprecation minimums.
- The owning record (FR58) — the surface's own current record while it ships, then
  the replacement's or parent's current record after removal — owns that surface's
  rename decision and its evidence (FR57), any longer transition (FR30), and its
  `DEP-*` record when one is kept; an engineering owner rules through the Changeset
  when no current record exists. This spec owns the steps, tiers, and projections
  (FR55–FR58).
- [`spec:AST-030` — Positive CI surface routing system spec](../AST-030/spec.md)
  owns pull-request lane routing; this spec owns the compatibility checks each
  affected surface must receive and the exact-main release gate.
- [`spec:AST-039` — Integration contribution descriptor system spec](../AST-039/spec.md)
  is a related draft, not authority. If promoted, it links its compatibility readers
  and removals to this lifecycle.
- The public [Component Lifecycle](https://github.com/meta/astryx/wiki/Component-Lifecycle)
  owns whole-component Lab-to-Core readiness. Lab remains the private canary-only
  incubation boundary; this spec owns the compatibility effect of promotion.
- The public [API Conventions](https://github.com/meta/astryx/wiki/API-Conventions),
  [Distribution](https://github.com/meta/astryx/wiki/Distribution), and
  [Release Process](https://github.com/meta/astryx/wiki/Release-Process) pages
  are operational projections. When they discuss compatibility lifecycle, they MUST
  link here and cannot create competing rules.
- [`.changeset/config.json`](../../../.changeset/config.json),
  [`scripts/check-changesets.mjs`](../../../scripts/check-changesets.mjs), and
  [`.github/workflows/ci.yml`](../../../.github/workflows/ci.yml) implement fixed
  grouping, declaration validation, and checks. Their current behavior is not policy
  when it differs from this spec. The `fixed` group in that config is why one
  incompatible Changeset puts every published package in a minor release.
  `check-changesets.mjs` validates Changeset format on every pull request, and the
  release-branch tooling under [`scripts/release/`](../../../scripts/release/)
  implements FR47–FR51 admission, versioning, merge-back, and next-plan validation;
  none of these files may narrow or widen the rule it implements.

The direct current owner decides the intended product contract. For a surface other
than a component, its record also decides what counts as breaking (FR54). This spec
decides the release process every change goes through. The public Release Process
decides how an eligible release is operated. A direct spec cannot waive compatibility silently;
an incompatible change to its surface lands in a declared minor under FR31.

## Current-state impact

Public lifecycle classification remains in force with these operational effects:

- stable changes default to compatible patch treatment;
- experimental containment extends to every public surface kind;
- a breaking change ships only in a declared minor, described by its `[breaking]`
  Changeset; when `main` declares a patch, a deprecation ships first — warnings stay
  at authoring surfaces, production runtime stays unchanged, and an executable
  modernization route precedes warning delivery;
- a component deprecation is staged: a doc deprecation in a patch, an owner-decided
  `<Name>_DEPRECATED` rename in a declared minor, and removal in a later declared
  minor, with the `DEP-*` record, when kept, docs, stories, and agent-facing docs
  projecting the current step;
- planned minors use a locked final-patch baseline, and the cut generates the
  release description from the consumed Changesets;
- minor frequency remains planning guidance and creates no deprecation or pair wait;
- contributor declarations are the Changeset tag and body, with no parallel
  lifecycle metadata and no migration of existing Changesets;
- documentation catalog display names and routes remain mutable data while the stable
  `docs` command and machine-readable schemas stay contractual;
- exact-main release comparison rejects unclassified deltas;
- under DEC-34, a tagged version with no publication effect anywhere stays
  reusable for an owner recut, however often a recut replaces its tag, until its
  first publication effect, and its successor plan waits until then; and
- a surface other than a component is classified by its own record's compatibility
  contract, and the release process here applies to the result;
- touch work that changed fine-pointer behavior only as a side effect becomes
  touch-only with fine pointers unchanged, and a fine-pointer visual change proposed
  alongside touch work, such as a new modal backdrop dim, becomes its own design
  decision (FR59);
- no file path or subpath marks a surface experimental and Core's behavior and
  utility modules without a public contract stay unexported, except through
  the reserved `./internal/*` subpaths (FR21);
- a component that promotes from Lab to Core leaves Lab with no alias or re-export
  (FR27a).

FR27a gap: Lab exports `tokenize`, `tokenizeAsync`, `SYNC_TOKENIZE_THRESHOLD`, and
`SyntaxToken` as re-exports of Core's `CodeBlock` entry.

FR27a gap: no automated check compares Lab's exports with Core's, so review applies
FR27a to each promotion change.

FR58 gap: `astryx component --list` labels no deprecated component and names no replacement; `BottomSheetSwitcher` (`component:BottomSheetSwitcher` DEP-0015, step 1) lists only its name and import.

Main declares the next planned version, and Changeset admission uses that declaration
to refuse `[breaking]` work on a patch plan. Pull-request lint does not compare the
declaration with stable or an active cut. The canary publisher compares at publication
time: strictly above stable publishes, equality skips, and lower or split declarations
fail closed. A release branch releases the cut's declaration unchanged and admits
incompatible work only when it is a minor; the Changeset cannot choose that version
itself. Published branch bytes squash back into current main without regeneration,
post-cut consumption, or plan changes. Release tooling prepares the separate successor
plan at cut time—patch by default, minor only when a code owner names it—and holds it until the
cut version becomes non-reusable. It may then land before or after merge-back without
holding unrelated main work; a terminal cut with neither an immutable tag nor stable
package publication closes it unmerged.

Codemod promotion relocates staged transform source into the immutable release folder.
Repository evidence that reads a transform follows that lifecycle location and treats a
missing or ambiguous identity as a failure rather than preserving a duplicate source.

These requirements alter no published package by themselves and need no Changeset.
Authoring helpers, validators, metadata projections, compatibility snapshots, release
workflows, and contributor guidance implement the contract. Until each projection
lands, maintainers apply its requirement in review and release approval.

## Verification

| Contract  | Verification                                                                                                                                                                                                                                                                                                                                                    | Representative states                                                                                                                                                                                                                                                                                                                                                                                   | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1–FR3   | PR compatibility statement plus latest stable package inspection                                                                                                                                                                                                                                                                                                | released export, narrowed type, changed interaction default; unreleased and private surface; visual-only spacing, typography, layout styling, or default appearance; a new touch presentation or open-surface touch mode as a default                                                                                                                                                                   | A change is labeled from diff size or possibility alone, a functional contract loss is hidden as visual-only, or a pixel-only change is tagged `[breaking]` even though callers need no source or configuration change, or such a touch default names no `presentation` value that restores the previous surface and mode                                                                                                                                                                                                                                                                                                                      |
| FR4–FR6   | Old-usage type/runtime/CLI regression test                                                                                                                                                                                                                                                                                                                      | alias retained, deprecation warning, broad rewrite, low-adoption caller                                                                                                                                                                                                                                                                                                                                 | Contractual old usage fails despite a nonbreaking label, or risk is substituted for compatibility                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| FR7–FR8   | `pnpm check:changesets` (tag, bump, contributors, declared tier) and the Changeset coverage check, plus FR8 migration review of `[breaking]` text                                                                                                                                                                                                               | existing `[fix]`, `[feat]`, `[breaking]`, and `[experimental]` tags paired with compatible, deprecation, planned-removal, or incompatible-fix metadata; a change only to a package in lab, and the same package once its `package.json` marks it neither `private` nor canary-only                                                                                                                      | A new lifecycle replaces an established tag, tag/metadata/bump diverge, an incompatible correction uses bare `[fix]`, migration is unusable, a change only to a package in lab is asked for a Changeset, or a package that left lab ships a change without one                                                                                                                                                                                                                                                                                                                                                                                 |
| FR9–FR13  | CLI contract tests, response-schema/type snapshots, text projections, generated consumer docs, and template catalog/output tests                                                                                                                                                                                                                                | slug rename, metadata edit, source rebuild, optional field addition, command or schema change                                                                                                                                                                                                                                                                                                           | Catalog data is frozen as API, a command/schema incompatibility is mislabeled as catalog-only, or a response field lacks a complete projection                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| FR12      | Minimum and representative supported-version tests plus manifest and release-note review                                                                                                                                                                                                                                                                        | retained range, narrowed range, adapter, coordinated upgrade                                                                                                                                                                                                                                                                                                                                            | An in-range combination breaks under a nonbreaking label, or release coordination hides the affected package or migration                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| FR14      | Help/manifest snapshots, public API and consumer docs, and focused contract tests                                                                                                                                                                                                                                                                               | command, option, API/config, private rollout/test hook                                                                                                                                                                                                                                                                                                                                                  | Supported behavior is hidden, an environment variable changes behavior, or automation lacks a documented API                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| FR15      | Full manifest-derived command matrix, supported-consumer evidence, and scope-specific contract tests                                                                                                                                                                                                                                                            | global invariant, scoped command group, single command, programmatic API                                                                                                                                                                                                                                                                                                                                | A global control is a no-op for any command, has different meanings, or replaces a narrower owning surface                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| FR16–FR18 | Boundary inventory, hostile side-effect probes, response snapshots, and concurrent API tests                                                                                                                                                                                                                                                                    | known and new extension, partial result, text/JSON/API parity, independent concurrent calls                                                                                                                                                                                                                                                                                                             | A route bypasses the guarantee, omitted work looks complete, or one invocation changes another                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| FR19–FR20 | Proposal evidence with a regression fixture for the detection failure, plus composition and provenance tests                                                                                                                                                                                                                                                    | convention covers the case, detection fails, app plus two integrations, refusal, failing contribution, repeated load                                                                                                                                                                                                                                                                                    | A key ships without a reproduced detection failure, a contribution displaces the app or applies twice, a part of the effective value has no inspectable source, or a failure silently weakens protection                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| FR21–FR24 | Published-surface comparison, declaration/doc metadata checks, import-boundary checks, and Changeset classification review                                                                                                                                                                                                                                      | experimental prop object, experimental subpath, patch evolution, promotion, unpublished adjacent field, stable warning behavior, integration theme; a component or module `/experimental` subpath; an `_experimental` export; a behavior module; an `./internal/*` subpath imported from Core, Lab, Charts, and any other package; a swizzled copy's import of an exported `./internal/*.stylex` module | A prose-only marker excludes a stable API, adjacency falsely publishes a new field, an experimental export leaks through a stable path, a patch changes stable behavior, or a promoted API remains unprotected, a file path or subpath alone marks a surface experimental, a behavior, utility, or internal module without a public contract is exported other than through `./internal/*`, an `./internal/*` subpath is documented or imported outside packages FR21 names other than a swizzled copy's exported StyleX module, or an experimental public API in Core does not show its status at the call site in the name the caller writes |
| FR25–FR27 | Stable-surface inventory and experimental-boundary matrix                                                                                                                                                                                                                                                                                                       | package/API, CSS/token, CLI/config, persistence, build tooling, docs, whole Lab component                                                                                                                                                                                                                                                                                                               | An unmarked experiment changes stable defaults or a stable surface bypasses compatibility review                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| FR27a     | Promotion review: the `[feat]` Changeset names the Core import path, and Lab's entry exports no name that the promoted component exports from Core                                                                                                                                                                                                              | a same-name promotion; a renamed promotion; a Lab re-export of a Core component                                                                                                                                                                                                                                                                                                                         | Lab keeps an alias or re-export of a promoted component, Lab and Core both export the promoted name, or the `[feat]` Changeset omits the Core import path                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| FR28–FR31 | Declared-tier check: on a minor, the `[breaking]` Changeset describes the change (old usage, replacement, migration); on a patch, a breaking Changeset is refused and the deprecation ships instead; declaration/doc/build/CLI warning projections; old/new fixtures; dry-run/idempotence/migration tests; maintained-source and latest-stable upgrade evidence | whole component, prop/value, theme field/helper/token/target/source, CLI command, CLI option; old-only, new-only, both, static/dynamic/uncertain migration, text/JSON, development/production                                                                                                                                                                                                           | A warning has no usable modernization route, production runtime changes for deprecation, maintained guidance teaches the old surface, a migration guesses, old behavior degrades early, cadence invents a wait, or one cleanup id covers multiple incompatible deltas                                                                                                                                                                                                                                                                                                                                                                          |
| FR32–FR35 | Latest-stable victim fixture, pre-existing authority named in the Changeset or pull request, owner review, declared-tier check, and emergency attestation                                                                                                                                                                                                       | victim-free `[fix]`, `[fix]` plus incompatible-fix metadata, coexistence, cleanup transition, critical-harm emergency                                                                                                                                                                                                                                                                                   | A released victim uses bare `[fix]`, a new Changeset tag replaces metadata, a correction record disagrees with its public-surface state, or urgency bypasses migration                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| FR36–FR40 | Owner-declared target, locked final-patch receipt, three-way delta classification against the merged `[breaking]` Changesets, and separated release notes                                                                                                                                                                                                       | ordinary cadence, immediate pair, cleanup, release metadata, pre/post-lock compatible fix                                                                                                                                                                                                                                                                                                               | Cadence becomes eligibility, the final patch is recut for bookkeeping, a feature or incompatible fix enters the incidental-fix lane, or release notes merge cleanup with fixes                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| FR41–FR44 | Schema validation, PR declaration, semantic stable/base/head comparisons, exact-main gate, and immutable publish/rollback receipt                                                                                                                                                                                                                               | duplicate ids, missing evidence, route/schema removal, old-client metadata, partial publish, safe rollback                                                                                                                                                                                                                                                                                              | A label passes without semantics, a delta maps zero or multiple times, fixed-group membership drifts, or a release rebuilds under one identity                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| FR45      | Docs route inventory, repository-reference checks, and Changeset review                                                                                                                                                                                                                                                                                         | catalog entry rename, former-route miss, stable command and JSON schema                                                                                                                                                                                                                                                                                                                                 | Catalog routing is frozen as API, or a rename silently changes the contractual command or response schema                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| FR46–FR47 | Declared-tier Changeset admission, canary publication ordering and cadence, and release-versioning fixtures                                                                                                                                                                                                                                                     | owner increase/decrease, above/equal/below stable, split group, `[breaking]` on patch and minor plans, hourly, on-demand and already-published canary runs                                                                                                                                                                                                                                              | Pending Changesets derive the plan, `[breaking]` passes on a patch or fails on a minor, equality publishes a canary, a lower/split declaration publishes instead of failing, a canary publishes on every push, or a tip whose canaries are all published publishes again                                                                                                                                                                                                                                                                                                                                                                       |
| FR48      | Category and classification admission under each declared tier, including owner-recut admission against the prior published stable tag                                                                                                                                                                                                                          | patch release with `[breaking]`, patch release with a deprecation, minor release with `[breaking]`, owner recut with an archived never-published tag and prior published stable tag                                                                                                                                                                                                                     | Incompatible work passes in a patch release, a deprecation is refused in one, or an owner-recut tier is taken from the archived never-published tag instead of the prior published stable tag                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| FR49      | Malformed and inconsistent declaration fixtures plus command-level owner-recut receipt, archived-tag, plan/marker, admission, and versioning fixtures                                                                                                                                                                                                           | disagreeing group versions, canary identifier, release version unlike the cut manifest, already-released version, skipped version, no stable tag, published-version owner recut, missing or mismatched owner-recut receipt, archived-tag retention through the replacement final gate, recorded deletion before replacement tag                                                                         | An untrustworthy or mismatched declaration is released; an owner recut proceeds with any publication effect present or without a matching SHA-256-verified receipt; the archived tag is deleted before the replacement final gate; or the replacement tag is created before the recorded deletion                                                                                                                                                                                                                                                                                                                                              |
| FR50      | Three-way squash merge-back fixtures bound to the immutable tag, branch head, and plan digest                                                                                                                                                                                                                                                                   | exact branch outputs, frozen deletion, branch-only marker exclusion, post-cut Changeset/manifest edit, newer main declaration, merge conflict, regenerated output                                                                                                                                                                                                                                       | Merge-back differs from release bytes, lands lifecycle files, consumes post-cut work, overwrites a newer main declaration or unrelated field, or chooses a version                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| FR51      | Cut-time successor-plan preparation plus manifest/pin/lockfile/compatibility-asset and lifecycle fixtures                                                                                                                                                                                                                                                       | default patch successor, explicitly named minor, abort before any tag or publication, immutable tag before merge-back, pre-advanced main plan, unrelated main work during equality, successor-plan lifecycle with a tagged unpublished cut, stable publication, replacement tag that publishes nothing                                                                                                  | The plan merges before the cut version's first publication effect, including after a replacement tag that published nothing; the plan survives a terminal cut that is still reusable, including one with a tagged unpublished version or one with neither an immutable tag nor stable publication; it skips the default patch, derives a minor from pending Changesets, splits pins/assets, or the prepared plan or merge-back lowers or duplicates an existing newer plan                                                                                                                                                                     |
| FR52      | Promotion fixtures plus every checked-in source consumer run before and after codemod promotion                                                                                                                                                                                                                                                                 | staged transform, promoted transform, missing source, ambiguous candidates, changed entry identity                                                                                                                                                                                                                                                                                                      | Evidence hardcodes only `next/`, keeps a duplicate source, silently chooses among candidates, or passes when the promoted transform no longer exposes the same identity and entries                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| FR53      | Changeset classification review against the governing component record's accessibility evidence                                                                                                                                                                                                                                                                 | a fix that replaces documented keyboard or focus behavior to meet an adopted APG pattern's required parts; a fix that changes a role, state, or accessible name to meet WCAG 2.2 A/AA; a fix that adds an optional prop                                                                                                                                                                                 | An accessibility fix is held for a minor, given a coexistence path, or classified `[breaking]`; or a change that needs an app-layer code edit, or that removes, renames, or narrows public surface, ships as an accessibility `[fix]`                                                                                                                                                                                                                                                                                                                                                                                                          |
| FR54      | Changeset classification review against the surface's current record, then the same tier admission every Changeset receives                                                                                                                                                                                                                                     | a CLI correction the CLI record classifies as `[fix]`; a CLI change the CLI record leaves undecided; a CLI change the CLI record classifies as `[breaking]` on a patch plan; a component change                                                                                                                                                                                                         | A non-component change is classified by a rule this record restates instead of its surface record, a surface rule turns on risk or adoption, a surface-classified `[breaking]` change ships in a patch or a surface rule makes it patch-eligible, or a component change is classified by a surface record                                                                                                                                                                                                                                                                                                                                      |
| FR55      | Changeset classification review of each step against the declared tier and the previous step's stable release                                                                                                                                                                                                                                                   | doc deprecation on a patch plan; rename on a minor plan; removal on a minor plan; prop deprecation; skipped rename; removal with no prior deprecation on a minor plan                                                                                                                                                                                                                                   | A rename or removal ships in a patch, a step ships before the previous step is in a stable release, a prop receives a rename step, the two breaking steps land in one minor for one surface, cadence is read as a wait, or a missing lifecycle record blocks a step                                                                                                                                                                                                                                                                                                                                                                            |
| FR56      | Export and declaration comparison against latest stable, theme target and class inventory, and codemod fixtures                                                                                                                                                                                                                                                 | component export, props type, own subcomponent, component-root subpath, theme target, CSS class, reference lookup under both names                                                                                                                                                                                                                                                                      | Anything other than the export identifiers renames, the renamed surface loses an FR29d guarantee, the rename changes production runtime, or the suffix appears on an export whose step-1 deprecation is not in a stable release                                                                                                                                                                                                                                                                                                                                                                                                                |
| FR57      | Review of the rename ruling and its evidence in the step's `[breaking]` Changeset                                                                                                                                                                                                                                                                               | high remaining usage with rename; every remaining caller migratable with skip                                                                                                                                                                                                                                                                                                                           | The Changeset states no ruling or no evidence, usage changes a compatibility class, or a lifecycle record is required before the step may merge                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| FR58      | Declaration, reference, guidance, and story inspection after each step; kept-record inspection as description                                                                                                                                                                                                                                                   | after step 1; after step 2; after step 3; skipped rename; surface with no current record                                                                                                                                                                                                                                                                                                                | A projection teaches the old surface, a retained story lacks the `(deprecated)` label or the modernization route, a kept record disagrees with the last merged step, a kept `CLN-*` id covers both breaking steps, a retired component's or subcomponent's own record stays current after the merge of step 3, or a record is created only to carry the description                                                                                                                                                                                                                                                                            |
| FR59      | Pull request review of fine-pointer before-and-after evidence                                                                                                                                                                                                                                                                                                   | a touch change that also fixes a defect fine-pointer users hit; a deliberate cross-device consistency change; a touch-only change; a new fine-pointer look proposed with touch work                                                                                                                                                                                                                     | A touch change alters fine-pointer behavior or appearance with neither reason, shows no fine-pointer before-and-after evidence, or ships a new fine-pointer look without its own owner decision                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| FR60      | Element counts per story at rest and open, fine and coarse pointer, against architecture INV7                                                                                                                                                                                                                                                                   | a surface component at rest; an open layer; a DOM reduction; a recorded exception; an open layer under touch with extra elements                                                                                                                                                                                                                                                                        | An element beyond INV7's budgets with no recorded owner exception, a hidden twin or second presentation, or a DOM reduction that removes a theme target or documented anatomy, or that is classified as breaking; an open layer more than 5 elements over its fine-pointer count, an added element that is themeable, a new anatomy part, or without a job in its record, or a closed layer, trigger, or repeated component above its fine-pointer count                                                                                                                                                                                       |
| FR61      | Release-validator, initial and corrective policy-carry, and scope-routing fixtures; one exact test port; exact-head CodeBunny/CI; then the full release gate                                                                                                                                                                                                    | one non-merge test commit still present on main; stable patch id equal but changed-line digest different; reverted source; product, package, Changeset, snapshot, assertion, test-control, timeout or retry edits; multiple commits; unauthorized policy-carry path; undecidable file list                                                                                                              | A broader change enters the release branch, the carried policy differs from its reviewed main commit, the repair runs a narrow lane, a repeated or waived gate substitutes for proof, or tagging starts before the new exact head passes the full release gate                                                                                                                                                                                                                                                                                                                                                                                 |
| FR62      | `release-publish-workflow.test.mjs` "the release identity" runs the publish job's own step in scratch repositories whose `main` and release tag list different accounts                                                                                                                                                                                         | both accounts listed; an unlisted dispatcher; an unlisted account re-running the job; a tag that lists the dispatcher while `main` does not; an empty or missing list; a dry run by an unlisted account                                                                                                                                                                                                 | An unlisted account publishes, the list is read from the tag, an empty or missing list publishes, or a dry run is refused                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| FR3       | Current component contract, latest-stable inspection, and coarse/non-coarse browser evidence                                                                                                                                                                                                                                                                    | Auxiliary numeric steppers hidden with accessible direct entry and keyboard stepping retained; lost entry path; removed public prop or essential action                                                                                                                                                                                                                                                 | A qualifying numeric-stepper adaptation is labeled breaking, or the narrow rule is used to excuse a lost API, essential action, value/validation/callback contract, or accessible entry path                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

## Decision log

### DEC-1 — Breaking means a released consumer must change

**Reference:** `spec:AST-017/DEC-1`
**Decider:** `cixzhang`, `2026-09-02`

Classify compatibility from the latest stable published contract and name the
consumer scenario that stops working. This makes labels predictable, keeps
unreleased and private experimentation free to change, and prevents low-risk but
incompatible edits from hiding in patch releases.

Rejected: classifying by implementation size, perceived risk, reviewer confidence,
or any observable difference. Those tests either miss real contract breakage or
freeze implementation details and data values that were never promised.

### DEC-2 — Template slugs and source are mutable catalog data

**Reference:** `spec:AST-017/DEC-2`
**Decider:** `cixzhang`, `2026-09-02`

Treat a template slug as data describing the current catalog entry, alongside its
name, description, category, keywords, and starter content. Those values may evolve
in patch releases, including a slug rename that makes the previous value stop
resolving. The release note should make the new value discoverable, but the change
is not `[breaking]` and needs no compatibility alias or codemod.

Keep the surrounding CLI operation contractual: incompatible changes to the
`template` command, its options, exit behavior, or machine-readable schema still
follow the normal breaking-change rule. This lets the template library improve
without confusing current catalog contents with the interface that serves them.

Rejected: treating a slug as stable API merely because it is interpolated into an
exact CLI invocation. That would freeze catalog data and discourage clearer naming
without protecting a contract the template system intends to make.

### DEC-3 — Package updates keep their own range promises

**Reference:** `spec:AST-017/DEC-3`
**Decider:** `cixzhang`, `2026-09-03`

Treat the latest stable package's declared dependency or peer range and documented
installation scenario as its compatibility promise. Consumers may upgrade that
package with any companion version the range still allows; a coordinated release
cannot require an undeclared lockstep upgrade. Classify the package update that
creates the mismatch. Supporting package updates keep their own classifications.
A coordinated breaking range change remains allowed when its Changeset release note
describes the new range and its FR8 migration tells consumers how to move.

Rejected: marking every dependency bump breaking, which would freeze compatible
maintenance, or calling an update nonbreaking merely because a coordinated upgrade
works, which would break supported independent consumers.

### DEC-4 — Stable CLI response fields receive complete projections

**Reference:** `spec:AST-017/DEC-4`
**Decider:** `cixzhang`, `2026-09-06`

Treat every field in a stable machine-readable CLI response—including nested
entry fields—as public schema. Keep its canonical type, contract tests, applicable
text output, and complete consumer documentation aligned in the same change.

An optional field addition may remain nonbreaking when old consumers continue
unchanged. That compatibility result does not make the field private or waive
current-authority and documentation requirements.

Rejected: documenting only the outer envelope, relying on implementation typedefs
as consumer documentation, or treating a response-entry field as mutable catalog
data merely because the value it carries may evolve.

### DEC-5 — Supported CLI behavior is never hidden

**Reference:** `spec:AST-017/DEC-5`
**Decider:** `josephfarina`, `2026-09-23`

Any Astryx CLI behavior available in a supported flow is public and must be
documented and discoverable, including behavior selected automatically. A control
that can change supported CLI behavior is public and must be documented and
discoverable. Its status follows the behavior it changes, not whether it is spelled
as a command, option, package field, or configuration key.

Use an option for invocation-scoped behavior, placed on the nearest command or
command group that owns it; a global option must meet FR15's CLI-wide evidence bar.
Use a documented configuration surface for persistent project behavior. Do not
introduce Astryx-owned environment variables, including aliases for another surface.
Automation uses the documented programmatic API. Private tests use injected test
seams instead of environment variables. A maintainer rollout gate may control staged
availability, but it is not a public user interface, must not use an environment
variable, and cannot be the only way to reach a supported mode. The user-facing
behavior it gates becomes subject to this requirement once supported.

Rejected: documented or undocumented environment-variable controls, naming a hidden
rollout gate as the user interface, or describing a behavior only in prose while
omitting it—or a direct link to its documentation—from generated help and the
machine-readable manifest.

### DEC-6 — Global CLI controls prove global value

**Reference:** `spec:AST-017/DEC-6`
**Decider:** `josephfarina`, `2026-09-23`

Treat a behavior-changing global control as a last resort, not as the default home for
invocation-scoped behavior. Because it changes every command, it requires current
system-spec authority before implementation. Its proposal must show one stable
invariant with meaningful behavior for every command, a supported-consumer need that
narrower command or API scope cannot satisfy, and a manifest-derived command matrix that verifies the claim. A
no-op or different meaning on any command means the control is scoped too broadly.

Put narrower behavior on the nearest command, command group, or programmatic API that
owns it. Name the control for the exact capability it changes rather than using broad
quality claims such as `safe`, `secure`, `trusted`, or `isolated`. A safety or trust
control also defines its trust boundary and fails closed before untrusted input can
execute or cause a side effect.

Rejected: making a control global because several implementations share a switch,
because root parsing is convenient, or because unrelated commands can silently ignore
it. Those approaches enlarge the public surface without establishing coherent value.

### DEC-7 — Cross-cutting controls are complete, observable, and per invocation

**Reference:** `spec:AST-017/DEC-7`
**Decider:** `josephfarina`, `2026-09-23`

Define a cross-cutting guarantee by its complete boundary, not by the current list of
implementation sites. Unknown and future extension points fail closed.

Make work omitted by a safety or reduced-capability mode part of the result contract
so a partial result cannot be mistaken for a complete one. When no useful result
remains, return a stable error before writes or external effects. Pass programmatic controls as explicit inputs, keep
them independent across concurrent calls, and preserve semantics across equivalent CLI
and API surfaces.

Rejected: best-effort interception of known loaders, silent fallback to partial or
empty results, process-global mutable switches, and separate CLI and API meanings. Each can
make the advertised guarantee false while the happy-path tests remain green.

### DEC-8 — Configuration is a last resort, and contributions compose

**Reference:** `spec:AST-017/DEC-8`
**Decider:** `josephfarina`, `2026-09-23`

Every configuration key is permanent public surface under FR3 and FR14, and it
asks every consumer to make a decision. A key often hides a gap in detection, so
detection and established conventions come first, and a new key needs a
reproduced case where they fail.

Integration contributions let one package set shared behavior once, as the
`debug` setting does for organization-wide debug logs, while the app keeps the
final say. The setting defines how contributions combine; an integration only
declares its contribution, in the documented form. Contributions combine with the
app value instead of replacing it, they are isolated from one another, each part
of the effective value can be traced to its source, and a protective setting
fails closed.

Rejected: adding a key because it is easy to add, a key that duplicates a
convention or a derivable value, an integration silently replacing an app value,
an integration defining its own merge rule, contributions made by import side
effects, and one broken integration disabling a setting for every app.

### DEC-9 — Existing stable components incubate APIs behind one explicit boundary

**Reference:** `spec:AST-017/DEC-9`
**Decider:** `cixzhang`, `2026-09-28`

Keep Lab as the canary-only home for an entire experimental component. When an
existing stable component needs to test a new prop or callback, put it inside the
component's optional `experimental` prop object so every callsite opts in visibly
and the ordinary prop namespace stays stable. Put experimental hooks, functions,
and types on the owning component's `/experimental` subpath (DEC-27 replaces
this placement). Mark the same surface
in declarations and authored docs, and keep stable defaults unchanged when the
experimental boundary is unused.

Allow those marked surfaces to evolve through `[experimental]` patch releases.
Promotion is a separate `[feat]` decision that moves the settled API onto its stable
surface; after that release the ordinary compatibility rules apply. Never use an
experimental marker to demote an already stable contract. Integration-theme
contributions remain the single explicitly recorded grandfathered surface because
they shipped before this declaration mechanism while still being introduced for early
iteration.

That retroactive-marker prohibition does not make unpublished additions stable by
association. Integration-template replacement-specific declarations, selection,
optional projection, and expanded conflict fields remain pre-publication under FR2;
their classification is not an experimental enrollment. The already released same-id
conflict warning behavior remains stable.

Rejected: moving a stable component into Lab to test one new API, scattering
`unstableFoo` names through its ordinary prop namespace, relying on prose warnings
that tooling cannot verify, treating every recently added API as implicitly
experimental, and retroactively marking another released stable surface unstable.

### DEC-10 — Replacement-first records own deprecation and cleanup

**Reference:** `spec:AST-017/DEC-10`
**Decider:** `cixzhang`, `2026-09-29`

Keep old and replacement behavior together in the final patch when the next planned
release is a patch; direct authorities may impose a longer transition for their own
surfaces, and release cadence never invents one. DEC-18 supersedes the record-and-
manifest gate this decision once carried.

Rejected: prose-only deprecation, silent removal, a global wait inferred from cadence,
and one cleanup id covering unrelated deltas.

### DEC-11 — Behavior-correcting incompatibility is not an ordinary fix

**Reference:** `spec:AST-017/DEC-11`
**Decider:** `cixzhang`, `2026-09-29`

A correction with a valid released victim is not an ordinary fix: pre-existing
authority proves the expected behavior, latest-stable evidence proves the victim, and
the change ships as `[breaking]` in a declared minor under FR31–FR34. A victim-free
restoration is `[fix]` with patch treatment. DEC-18 supersedes the `incompatible-fix`
classification, `IFIX-*` record and `CLN-*` item this decision once required.

Rejected: treating every visible correction as breaking, and hiding a released victim
behind a bare `[fix]`.

### DEC-12 — The paired minor admits only three delta classes

**Reference:** `spec:AST-017/DEC-12`
**Decider:** `cixzhang`, `2026-09-29`

Lock the final-patch baseline and classify every paired-minor delta as approved
cleanup, closed release metadata, or an independently patch-compatible fix. A fix
that lands after baseline lock may be disclosed in the minor without recutting the
patch solely for bookkeeping. Keep cleanup and compatible fixes separate in both the
manifest and release notes.

Rejected: unrelated features, unclassified deltas, an incompatible fix in the
compatible-fix lane, and strict byte identity that forces a needless replacement
final patch for an independently valid patch fix.

### DEC-13 — Cadence guides planning; readiness and authority gate the cut

**Reference:** `spec:AST-017/DEC-13`
**Decider:** `cixzhang`, `2026-09-29`

Plan minor releases generally no more often than once every fourteen calendar days,
but do not turn that interval into deprecation eligibility or a required wait between
the final patch and paired minor. A ready, authorized pair may publish sequentially.

Rejected: an inferred elapsed-time gate, a special exception merely to publish a
ready pair, and using cadence to waive replacement, migration, cleanup, or exact-main
evidence.

### DEC-14 — Documentation catalog display names and routes are mutable data

**Reference:** `spec:AST-017/DEC-14`
**Decider:** `josephfarina`, `2026-09-29`

Treat a documentation catalog display name or tree route as data identifying a current
entry. It may change in a patch release even when its former value stops resolving.
Release metadata identifies the replacement; no compatibility alias or codemod is
required.

Keep the surrounding operation contractual: incompatible changes to the `docs`
command, its options, exit behavior, or machine-readable response schemas still
follow FR1–FR8 and FR13. Template identifiers, slugs, display names, and names remain
outside this documentation rule and follow FR9, FR11, and applicable registry identity
contracts.

Rejected: treating every route-shaped positional value as stable CLI API. That would
freeze documentation organization rather than protect the command and schema
contracts readers and automation rely on.

### DEC-15 — Main declares the plan; publication enforces ordering

**Reference:** `spec:AST-017/DEC-15`
**Decider:** `cixzhang`, `2026-10-09`; revised `2026-10-12`, `2026-12-11` and `2026-12-21`

Main's `package.json` carries the owner-selected next planned version. Release tooling
runs on a release branch and takes the cut declaration unchanged; admission, versioning,
changelogs, and stable publication happen there. Later main planning cannot change that
branch release. After publication, a three-way squash projection returns the exact
release-owned branch bytes to current main while preserving post-cut work and main's
declaration. A separate owner change declares the patch successor by default, or the
minor successor only when a code owner (`.github/CODEOWNERS`) names it. Any one of them decides alone; none needs another's approval.

Required pull-request lint does not compare main's declaration with stable or an active
cut, because prerelease ordering belongs to canary publication rather than ordinary PR
admission. The canary publisher is the smaller authority boundary: it publishes only
when one plain fixed-group declaration is strictly above the newest stable tag, skips
equality, and fails below-stable or split declarations. Changeset admission independently
refuses `[breaking]` work on a patch plan and admits it on a declared minor.

Rejected: deriving the version from pending Changesets, because the entry being judged
would be its own authorization; publishing a canary at or below stable; regenerating
release outputs during merge-back; and folding the next owner plan into shipped-byte
reconciliation.

Rejected: a dated schedule file beside `package.json`, because two declarations of the
next version can disagree.

Rejected: resetting a newer main declaration to the released version, because release-
branch authority owns shipped outputs, not post-cut planning on main.

### DEC-16 — Deprecation acts at authoring surfaces, not production runtime

**Reference:** `spec:AST-017/DEC-16`
**Decider:** `cixzhang`, `2026-10-07`

A deprecation reaches a builder where the obsolete choice is authored: declarations,
generated reference, theme validation or build, CLI help and invocation, and supported
migration tooling. The working replacement and executable modernization route exist
before warnings begin. Maintained guidance teaches the replacement, while explicit
lookup keeps the deprecated surface and its exact route discoverable.

Production runtime behavior and bytes remain unchanged merely because a surface is
deprecated. The old contract continues working until its separately approved cleanup;
a runtime-only coexistence conflict may receive a development diagnostic explaining
the direct owner's precedence rule. Cleanup follows only after the migration can
preserve or explicitly account for every observable result it owns.

Rejected: a runtime compatibility flag or branch used only to acknowledge deprecation,
a warning without an available modernization path, copyable guidance that keeps
teaching the old surface, and a migration that guesses at uncertain consumer intent.

### DEC-17 — Visual-only changes are compatible even when pixels change

**Reference:** `spec:AST-017/DEC-17`
**Decider:** `cixzhang`, `2026-10-12`

Compatibility asks whether a valid latest-stable caller must edit source or
configuration to keep a supported functional contract working. Removing or renaming a
public surface, narrowing an accepted type, or changing interaction, accessibility
semantics, data, machine-readable output, or another behavior contract can therefore be
breaking. A functional default change's Changeset names the old and new default and the
prop or option that restores the old default; that restoring input is its migration.
Changing only the appearance, spacing, typography, layout styling, or visual default of
existing content is not: it ships as `[feat]` or `[fix]` under FR3 even when an untouched
caller sees different pixels. Its release note names the old and new
appearance and how to keep the old look when a supported escape exists; that escape is
guidance, not a required compatibility migration.

Rejected: treating any pixel difference as a released victim; and calling an
interaction, semantic, data, or machine-output change visual-only because its UI also
looks different.

### DEC-18 — Two rules and two gates

**Reference:** `spec:AST-017/DEC-18`
**Decider:** `cixzhang`, `2026-10-11`

Anything going into a planned minor needs no deprecation first; its `[breaking]`
Changeset describing the change is enough. The two rules that govern compatibility
are: no breaking change ships without a planned minor, and when the next planned
release is a patch a deprecation path is required — deprecate in the patch, remove in
a later minor. The two mechanical gates are pull-request checks: one fails a
`[breaking]` Changeset while `main` declares a patch version and admits it while
`main` declares a minor; the other fails a pull request whose generated public API
delta removes released public API, makes an optional member required or adds a
required component prop with no `[breaking]` Changeset naming the package (FR7,
DEC-36). Everything else — lifecycle records, cleanup ids, the release
manifest, transition rows, migration-evidence cells — is description: the manifest is
generated at the cut from the consumed Changesets exactly as authored and frozen with
the cut as the minor's migration inventory, and the cut fails closed on any
incompatible final-patch-to-minor delta that no `[breaking]` Changeset describes.

Rejected: a lifecycle record and frozen manifest that every removal had to appear in
before merging, which duplicated the Changeset and made bookkeeping the blocker; a
per-record transition requirement and waiver, which the patch rule already expresses;
and dropping the manifest, which would lose the minor's migration inventory.

### DEC-19 — Promotion moves codemod source without invalidating its evidence

**Reference:** `spec:AST-017/DEC-19`
**Decider:** `cixzhang`, 2026-10-14

A staged codemod and its promoted release copy are one transform at two lifecycle
locations. Checked-in evidence identifies the transform and resolves whichever location
the repository state owns; promotion cannot turn a valid source-level guard red merely
by moving the source, and it cannot make that guard silently stop running. Missing,
ambiguous, or identity-changing promotion fails.

Rejected: retaining a duplicate under `next/` after promotion; hardcoding only the
staged path or one release folder; and copying transform declarations into a test.

### DEC-20 — Accessibility behavior fixes are not breaking

**Reference:** `spec:AST-017/DEC-20`
**Decider:** `cixzhang`, `2026-10-14`

Every user of a component that misses its accessibility target is harmed until the
fix ships, and the people harmed most are the ones least able to work around it.
Holding such a fix for a planned minor, or shipping it behind an opt-in beside the
inaccessible behavior, keeps that harm in place to protect callers who depended on
behavior that excluded someone. So a change made for accessibility conformance is a
`[fix]` in the patch line even when it replaces documented roles, names, states, focus
or keyboard behavior. The boundary is the public surface: the fix needs no app-layer code change, may add optional surface, and never removes, renames, or narrows existing surface; a change that would make apps edit code is redesigned so the component absorbs it, or classified as any other change.

Rejected: classifying accessibility corrections as breaking whenever a released
caller observes the old behavior, which delays every conformance fix to a minor.

### DEC-21 — The cut prepares but does not authorize the successor plan

**Reference:** `spec:AST-017/DEC-21`
**Decider:** `cixzhang`, 2026-10-14

The cut knows the default successor and every file that must move together, so it
prepares the separate plan change immediately. That change cannot merge until an
immutable tag or stable package publication makes the cut version non-reusable. It may
then land before or after merge-back because FR50 preserves a newer main declaration.
A terminal cut with neither an immutable tag nor stable package publication closes the
prepared change unmerged.

Rejected: merging the successor before the cut version becomes non-reusable, which
strands a terminal cut with neither a tag nor a publication on a skipped plan; and waiting until merge-back to
prepare information already fixed at the cut.

Amended by DEC-34: a tagged version with no publication effect anywhere stays
reusable for an owner recut, however often a recut replaces its tag, until its
first publication effect, and the successor plan waits until then.

### DEC-22 — Each surface defines what breaks; this record owns the release process

**Reference:** `spec:AST-017/DEC-22`
**Decider:** `cixzhang`, 2026-10-15

The owners of a surface know which of its behaviors callers may rely on and which of
its corrections leave a real victim. A surface other than a component therefore
defines its compatibility contract in its own current record, decided by that record's
owners: the CLI's lives in `architecture:cli-surface`. This record applies the result
through one release process, so every surface uses the same categories, tiers, paths,
gates, and coexistence rules. Components keep their rules here, because the component
contract and its accessibility fixes (DEC-20) are defined across all components in
this record. Where a surface record is silent, this record's rules for that surface
still apply, so no surface is left without a classification.

Rejected: keeping every surface's breaking rules in this record, which makes this
record's owners decide contracts for surfaces they do not own.

### DEC-23 — A touch presentation default is restored by the component's presentation prop

**Reference:** `spec:AST-017/DEC-23`
**Decider:** `cixzhang`, `2026-10-24`

Touch presentations, and the input modes of an open surface under a finger,
serve touch users best when they are the default where they make sense, and
callers know their product better than any default: the caller's decision is
respected. One `presentation` prop that keeps the previous surface
gives every caller the same way to keep it, and the same input is the migration
a functional default change names, so no touch default ships without a way back.
A touch mode of that kind hard-coded inside a component would leave callers no
such choice. Touch styling and touch-only behavior other records define keep
their own rules.

Rejected: a touch presentation or open-surface touch mode callers cannot pin.

### DEC-24 — Components retire in stages, and the rename step is optional

**Reference:** `spec:AST-017/DEC-24`
**Decider:** `cixzhang`, `<P1 date>`; proposed by `imdreamrunner`

A component deprecation begins with a doc deprecation because that step is
compatible: it ships in the next patch, so the replacement and the deprecation reach
builders without waiting for a minor. The in-code marker a rename gives — every
remaining import reads `<Name>_DEPRECATED` in caller source — is worth a `[breaking]`
minor only where callers remain that the maintainers cannot migrate themselves, so the
owner decides it per surface from usage evidence, and a low-usage surface removes
directly after its doc deprecation. The suffix renames the export only; subpaths,
theme targets, classes, and identifiers keep their released names, so the step costs a
caller one import rewrite that a codemod performs. The step's Changeset carries the
ruling and its evidence; lifecycle records stay the optional description DEC-18 makes
them, so no record gates a step.

Rejected: renaming at the first deprecation, because it would force every deprecation
into a minor. Rejected: never renaming, because a high-usage surface then has no
in-code signal in caller source. Rejected: a runtime warning, because FR29 excludes
production-runtime deprecation behavior.

### DEC-25 — Touch work changes fine-pointer behavior only for a defect or deliberate consistency

**Reference:** `spec:AST-017/DEC-25`
**Decider:** `cixzhang`, `2026-10-24`

People using a mouse or trackpad are a released audience, and touch work that
changes their experience as a side effect surprises them without anyone deciding
it. Allowing a fine-pointer change only to fix a defect they hit, or to make
devices consistent on purpose, with before-and-after evidence, keeps touch work
from reshaping desktop by accident while still letting it fix real desktop
problems. A new desktop look or feel is a design choice of its own and gets its own
owner decision.

Rejected: letting touch work change fine-pointer behavior freely, and forbidding every fine-pointer change, which would block real desktop fixes.

### DEC-26 — Components are built from minimal DOM

**Reference:** `spec:AST-017/DEC-26`
**Decider:** `cixzhang`, `2026-10-24`

Correct construction, not a running change budget, is what keeps components
light: one element per role, themable part, or named wrapper, states through
attributes and styles, content rendered once, and one presentation per open
layer. Two budgets make that checkable, one for surface components at rest and
one for open layers, and an owner-recorded exception path covers the cases that
genuinely need more. Because undocumented markup is not a released contract,
reducing DOM to meet the rule is compatible.

Rejected: a budget that only limits how many elements a change may add, which says nothing about what a correct component looks like.

### DEC-27 — A file path never makes a public API experimental

**Reference:** `spec:AST-017/DEC-27`
**Decider:** `cixzhang`, `2026-10-25`

A public module whose only experimental marker is its file path looks like any
other import to the people using it, so they come to depend on it as if it were
stable. Keeping behavior and utility modules without a public contract internal,
never experimental exports,
and requiring any experimental public API in Core to show its status at the
call site where it is used, in the name the caller writes, with its own decision,
keeps the public surface honest about what is promised. The `experimental`
prop object and the `_experimental` name suffix, such as
`useDrag_experimental` (DEC-28), are how that is met today. This replaces DEC-9's placement of experimental hooks,
functions, and types on a component's `/experimental` subpath; DEC-9's
`experimental` prop object stands.

Rejected: `/experimental` subpaths that mark status by path, for modules or components.

### DEC-28 — The experimental name marking is a suffix

**Reference:** `spec:AST-017/DEC-28`
**Decider:** `cixzhang`, `2026-10-25`

A suffix keeps the API's own name first, so `useDrag_experimental` reads and
sorts beside the stable `useDrag` it may become, and promotion only drops the
ending. The call site still shows the status in the name the caller writes, as
DEC-27 requires.

Rejected: an `experimental_` name prefix.

### DEC-29 — An open layer may render up to 5 more elements under touch

**Reference:** `spec:AST-017/DEC-29`
**Decider:** `cixzhang`, `2026-10-25`

Pages render few layers at once, so an open layer can afford a small, fixed
allowance that rows and controls, repeated across a page, cannot. The
allowance covers internal elements with named jobs and never adds anatomy or
theme targets, so themes and docs see the same parts on every pointer.
Decoration belongs on pseudo-elements and existing elements, and each
implementation tries to use fewer than the allowance.

Rejected: strict parity for layers, with an owner exception for every sheet frame.

### DEC-30 — Numeric entry does not depend on compact touch steppers

**Reference:** `spec:AST-017/DEC-30`
**Decider:** `imdreamrunner`, `2026-10-29`

Compact auxiliary numeric steppers may adapt to primary-pointer precision while
accessible direct entry, numeric contracts, and keyboard stepping remain intact.
FR3 defines the conditions for patch-compatible adaptation and its limits;
button visibility is not independently frozen when those conditions hold.

Rejected: classifying every documented auxiliary button's disappearance as breaking despite preserved numeric entry and caller contracts.

### DEC-31 — Canaries publish at most hourly from main's tip

**Reference:** `spec:AST-017/DEC-31`
**Decider:** the Chief with the release owner, `2026-11-05`

Canaries publish at most once an hour from main's tip, a cap on frequency that
promises no freshness, and a release owner can publish one from main on demand.

A canary from a recent main tip serves the people who install `@canary` as well
as one per commit does. Every canary adds a version to each package's npm
document, and a large document slows how quickly npm serves a new version,
stable releases included. A release owner can still publish a canary from main
on demand, for example to prove the publish path before a cut. Stable
publication never waits for a canary.

Rejected: a canary for every commit that reaches main.

### DEC-32 — Post-bump release repairs prove that they are test-only ports

**Reference:** `spec:AST-017/DEC-32`
**Decider:** the Chief with the release owner, `2026-11-09`

A release gate can expose a defect in its own test after the generated version pull
request has merged. Recutting from a newer `main` can add unrelated or undecided
product work, while accepting the red result would waive a release gate. The branch
therefore admits the narrow FR61 class: one test-only patch still present on `main`,
proved by patch id, exact changed-line digest, and explicit content limits. A branch
that predates the rule first receives the branch-specific reviewed policy bundle
through the validated policy-only carry. For `v0.7.12` only, a defect in that
sync's validator or matching workflow-contract test admits one second and final
three-file corrective sync, after its exact bundle has merged on `main` and
CodeBunny has approved the corrective commit's exact head. The repair is then
reviewed and tested normally before a new full exact-head release gate.

Rejected: another unchanged retry, accepting a named flake, copying an unreviewed
patch, allowing product or release-output changes in the repair, or merging around a
required check.

### DEC-33 — Charts reads Core's resolved calendar through an internal entry

**Reference:** `spec:AST-017/DEC-33`
**Decider:** pending engineering-owner approval

Chart value formats receive the calendar that the provider resolves, the same
calendar Core's date components show (`spec:AST-115` FR4), and Core's resolver
is an internal entry. Charts is private and pins Core's exact version, so it
moves in lockstep with Core, and FR21 admits it beside Lab. Native is also
private and pins Core's exact version, but Core's internal entries are web
modules and native apps load nothing web (`spec:AST-082/DEC-7`), so FR21 does not
admit Native.

Rejected: a public resolved-calendar hook, because no current Core contract
defines one.

The same entry gives Charts Core's cached date-time formatter
(`dateTimeFormatFor`) for its time-axis tick text.

### DEC-34 — A missed unpublished release recuts the same version from main

**Reference:** `spec:AST-017/DEC-34`
**Decider:** `cixzhang`, `2026-11-19 20:28:03 PT`

Release versions stay in order. When a release misses its train and no package,
GitHub Release, deployment, or merge-back was published, the next run recuts the
same version from current main instead of skipping it. A tag left by the failed
run is archived evidence, not publication authority. The Chief and release owner
require the new lifecycle to start only from a SHA-256-verified owner-recut receipt
that matches the version and the tag's commit
object. It keeps that tag through the replacement final gate, then records deletion
before it creates the replacement tag. This mechanism never applies to a version
with any publication effect.

Rejected: skipping the missed version, silently retargeting the old tag, deleting
it before the replacement is fully gated, or reusing any published version.

### DEC-35 — A Lab-to-Core promotion removes the Lab copy with no alias

**Reference:** `spec:AST-017/DEC-35`
**Decider:** `cixzhang`, `2026-12-03`, choosing "Remove the Lab copy" (17:54:23 PT)
and stating "when lab promotes it gets removed with no alias from lab" (17:54:44 PT)

A component that promotes from Lab to Core leaves Lab, under the same name or a new
one. Lab keeps no alias or re-export of it, and canary users switch the import to the
Core path that the promotion's `[feat]` Changeset names (FR27a). Lab is private and
canary-only (FR27), so the removal breaks no stable-release promise, and one
component keeps one import path.

Lab's entry exports no `InfoTip`, `InfoTipProps`, or `InfoTipSize`; Core is InfoTip's
one import path (`component:InfoTip` FR4, DEC-2).

Rejected: a Lab alias that re-exports the Core component for one release, because it
gives one component two import paths.

### DEC-36 — A removed or newly required public API lands only with a breaking Changeset

**Reference:** `spec:AST-017/DEC-36`
**Decider:** `cixzhang`, `2026-12-11`, stating "For example, we should block landing
breaking changes unless the next targetted version is a breaking version" (13:55:38 PT)

A pull request whose generated public API delta removes public API that the latest
release ships, makes an optional member required or adds a required component prop
carries a `[breaking]` Changeset naming the package (FR7). `pnpm check:changesets` admits
that Changeset only when main declares the next minor while `0.x` (FR46, FR48), so
the change cannot land in a patch. Rows tagged experimental are exempt, because
experimental changes ship in a patch (FR22); reachable members tagged internal are
public API and are not. The delta decides only these mechanical cases; codemods stay
with review under FR8, because whether a rewrite is mechanical cannot be checked by
a machine. Members of an experimental item are exempt as the item is. Not checked
mechanically, and left to review under FR1: a narrowed type or union edit, an item
that loses more overloads than it gains, and a required experimental prop.

### DEC-37 — The release identity starts stable publication

**Reference:** `spec:AST-017/DEC-37`
**Decider:** pending engineering-owner approval

The active release marker binds which release publishes, not who starts it, so
anyone with dispatch rights can publish `latest`. One listed identity, read from
`main`, makes who publishes a reviewed choice. The daily release runs as that
identity, so no person waits on it, and adding an account is a reviewed pull
request to `main`.

Rejected: a protected environment with required reviewers, because it puts a
person back into the daily automatic release; a list read from the release tag,
because a release branch could then name its own publisher; and a check of the
dispatching account only, because a re-run by another account would publish.

## Open questions

None.
