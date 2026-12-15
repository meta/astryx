---
schema_version: 4
template_version: 2
kind: system-spec
id: spec:AST-147
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
phase: proposed
owners: [imdreamrunner]
affects_architecture: []
affects_families: []
affects_contributing: []
affects_consumer_docs: []
---

# React Native platform API foundations system spec

<!-- Describe the system, not the project: present tense, what it does. No proposals, history, pull requests, research, or project status (what is built so far, what goes first) in the record. A requirement gap reads `<FR or INV id> gap: <observable mismatch>`; one line such as `Status: in progress` may say the record is still in progress. See docs/contributing/spec-writing.md and report its rubric results in the pull request. -->

## Intent

A person building an app with `@astryxdesign/react-native` finds the app's UI
and the complete native UI toolkit in one package, plugs the app's own data and
behavior in at points named for what they do, and adds separate packages for
concerns that serve no interface. This record owns what the platform API holds,
how outside data and behavior enter it, how an add-on attaches to it, and where
an app configures it. Each specific plug-in point and add-on is specified in a
record of its own that builds on this one.

## Non-goals

- The API of any specific plug-in point or add-on.
- Which entries and native pieces the package holds: `spec:AST-112/FR5`,
  `spec:AST-112/FR20`, and `spec:AST-112/DEC-25`.
- How native code registers, crosses the boundary, and sits beside an app's
  native code: `spec:AST-140/FR1` to `spec:AST-140/FR9` and
  `spec:AST-140/FR11`.
- Equivalent internal implementations remain valid when they satisfy this
  contract.
- Internal modules, files, function names, algorithms, data structures, storage
  layouts, manifests, journals, locks, transaction protocols, and CI job/workflow
  topology belong in architecture or implementation unless callers or
  interoperating systems intentionally depend on that exact mechanism as a public
  protocol. In that case, state who depends on it and why an equivalent
  implementation would not satisfy the contract.

## Requirements

- **FR1 — The platform API is the app's UI and its native UI toolkit.**
  - `@astryxdesign/react-native` holds the app's UI: Astryx's components with
    their native halves, and the opt-in capabilities that make up the complete
    native UI toolkit (`spec:AST-112/FR20`, `spec:AST-112/DEC-25`).
  - Concerns that serve no interface live in add-ons (FR3) or in the app:
    network security, identity, telemetry, and app infrastructure, such as a
    host app's runtime namespaces. The package reaches them only through
    plug-in points (FR2).

  FR1 gap: on iOS and on Android, the package's core carries a network layer,
  per-namespace HTTP state (cookie jar, URL cache, sessions, and request
  handler) for a Preview project's runtime with its cookie and cross-origin
  rules, and the Preview boundary's capability gate, and its storage modules
  and file caches keep their data by the runtime's namespace, the app's or a
  Preview project's.

- **FR2 — Outside data and behavior enter through plug-in points named for
  their purpose.**
  - The package takes data and behavior from the app or an add-on only through
    plug-in points. Each plug-in point serves one purpose and is named for it,
    such as an external link handler or a provider of credentials. The package
    has no general container of services and no extension context.
  - Each plug-in point states what the package does when nothing is plugged
    in, and an app that plugs in nothing gets that behavior.
  - Each plug-in point is described in a record.

  FR2 gap: `HostServicesProvider`, a root-entry export, and `AstryxAppRoot`'s
  `hostServices` prop take logging, feature flags, analytics, link opening,
  sharing, and performance marks through one provider, and the package itself
  uses none of its feature flags, analytics, or sharing.

  FR2 gap: no record describes the plug-in points of the package's native
  registry: the namespace clearers, the client certificate provider, the
  external link handler, and the capability policy on iOS and on Android, and
  on iOS also the namespace of a view, the opened-URL claimer, the check for
  live Preview hosts, and the sealed asset data.

- **FR3 — An add-on is a package of its own.**
  - An add-on is a separate package that brings native code, or a concern that
    stays outside the package (FR1), to an app. Astryx's own module packages
    are add-ons, with the platform-layer and release rules of
    `spec:AST-112/FR20`.
  - An add-on declares, generates, and registers its own native modules and
    views through React Native's code generation and autolinking, as the
    package's platform layer does (`spec:AST-140/FR1`). Its native code sits
    beside Astryx's native code under `spec:AST-140/FR9`.
  - An add-on describes itself in an extension declaration, a file in the
    package's declaration format that the add-on's package manifest names: its
    name, version, and supported platform range, its native pieces with their
    typed interface and test double, and the host declarations its native code
    needs, such as usage strings, permissions, Info.plist keys, and Android
    manifest entries. An app lists the add-ons it uses in its Astryx options,
    and every route writes an add-on's host declarations as it writes a
    capability's: the Expo package's configuration plugin at prebuild,
    `astryx rn shell`, and `astryx rn apply` (`spec:AST-112/FR4`,
    `spec:AST-112/DEC-5`).
  - An add-on may also bring its own Expo configuration plugin for an Expo
    app. That plugin writes only the add-on's own keys, and the add-on's
    extension declaration lists each of them too.
  - An add-on reaches the package's native helpers and native plug-in points
    through the package's public native API on each platform: its public
    headers on iOS and its public Kotlin API on Android. The rest of the
    package's native code stays private to the package.
  - The package depends on no add-on, as it depends on no module package
    (`spec:AST-112/FR20`).

  FR3 gap: the extension declaration format holds no Info.plist key other than
  usage strings, and the routes write an add-on's usage strings and Android
  permissions only; its manifest components and `uses-feature` entries are
  documentation that no route writes.

- **FR4 — An app configures the platform API in JavaScript first.**
  - An app configures the package and its plug-in points from JavaScript,
    through the props of its providers and roots and through the functions it
    calls. A plug-in point whose input is plain data or JavaScript behavior
    takes it from JavaScript.
  - A plug-in point takes a native provider only when the provider's work
    needs native code, such as reading credentials from the platform's secure
    storage. An app or an add-on registers such a provider from native code.
  - What the app's native build needs, its capabilities and add-ons with their
    host declarations, stays in the app's Astryx options (`spec:AST-112/FR4`).

### Platform support

- Supported feature/engine floor: the iOS and Android floors of
  `spec:AST-112`'s Platform support.
- Unsupported behavior: an add-on runs only where `@astryxdesign/react-native`
  runs, so not in Expo Go (`spec:AST-112/FR11`).
- Device evidence: library tests for JavaScript configuration and for each
  plug-in point with nothing plugged in; native unit tests on iOS and Android
  for native plug-in points; and an add-on built beside the package in a
  generated app and in an Expo app.

## Current-state impact

- This record adds the platform API's scope, plug-in point, add-on, and
  configuration rules on top of `spec:AST-112` FR5, FR20, and DEC-25 and
  `spec:AST-140` FR1 and FR11, which stay as they are, and `spec:AST-140/FR9`
  apart from the claims the next item names.
- When this record ships, these current claims change, because FR1 places
  their concerns in add-ons or in the app: `spec:AST-140/FR9`'s bullet on the
  HTTP cache guarantees of clear on sign-out and its bullet on the MetricKit
  subscriber, the matching states of `spec:AST-140`'s FR9 and DEC-10
  verification rows, and `spec:AST-140/DEC-10`.
- The code this record governs that differs from it: the package's network
  layer, the Preview boundary's capability gate, and the runtime namespaces of
  its storage modules and file caches (FR1 gap), the host
  services provider and the native registry's plug-in points (FR2 gaps), and
  the extension declaration format (FR3 gap).
- A record that specifies a plug-in point or an add-on builds on this record.

## Verification

| Contract | Verification                                                                                                                                                                  | Representative states                                                                | Mutation or failure expectation                                                                                                                    |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1      | Review of every native folder and JavaScript export of the package against FR1's concerns                                                                                     | the core; each opt-in capability; each entry                                         | A network layer, an identity store, a telemetry sink, or a host app's runtime infrastructure in the package                                        |
| FR2      | Review of each plug-in point's name, purpose, and record; library and native tests of each plug-in point with nothing plugged in                                              | each plug-in point, set and unset                                                    | A plug-in point that serves several purposes, an extension context, or a plug-in point with no stated behavior when unset                          |
| FR3      | An add-on with its own code generation spec, registration, and extension declaration, built beside the package through each route; a check of the package's public native API | iOS and Android; the Expo package's plugin, `astryx rn shell`, and `astryx rn apply` | An add-on that needs a private native symbol of the package, a declared host key that a route does not write, or a package dependency on an add-on |
| FR4      | Library tests that set each plug-in point with plain-data or JavaScript input from JavaScript; review of each native-only plug-in point                                       | each plug-in point                                                                   | A plug-in point with plain-data or JavaScript input that only native code can set                                                                  |

## Decision log

### DEC-1 — Concerns that serve no interface plug in from outside

**Reference:** `spec:AST-147/DEC-1`
**Decider:** proposed; pending owner review

The platform API stays a UI toolkit, so its size, its permissions, and its
review stay those of UI. Network security, identity, telemetry, and app
infrastructure differ from app to app, so each app or add-on brings its own
and plugs it in at a point named for that one purpose, which keeps every
outside dependency visible in the API.

Rejected: one general host-services or extension context, because a caller
cannot tell from it which concerns the package uses, and each new service
widens one shared object.

## Open questions

- **OQ1 — Where outside Astryx do a Preview host's network layer and
  capability gate live?** (`human-api`) Preview is a separate tool outside
  Astryx (`spec:AST-112/DEC-18`). Options: in the app that hosts Preview
  projects; or in a package of that app's own.
