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
and the complete native UI toolkit in one package, and plugs the app's own data
and behavior in at points named for what they do. This record owns what the
platform API is, how outside data and behavior enter it, and where an app
configures it. Each specific plug-in point is specified in a record of its own
that builds on this one.

## Non-goals

- The API of any specific plug-in point.
- Which entries and native pieces the package holds: `spec:AST-112/FR5`,
  `spec:AST-112/FR20`, and `spec:AST-112/DEC-25`.
- How native code registers, crosses the boundary, and sits beside an app's
  native code: `spec:AST-140/FR1` to `spec:AST-140/FR9` and
  `spec:AST-140/FR11`.
- Equivalent implementations remain valid when they satisfy this contract.
- Modules, files, function names, algorithms, data structures, storage
  layouts, manifests, journals, locks, transaction protocols, and CI job/workflow
  topology belong in architecture or implementation unless callers or
  interoperating systems intentionally depend on that exact mechanism as a public
  protocol. In that case, state who depends on it and why an equivalent
  implementation would not satisfy the contract.

## Requirements

- **FR1 — The platform API is the app's UI and its native UI toolkit.**
  `@astryxdesign/react-native` is the app's UI and its complete native UI
  toolkit, including the storage and networking that its own components, and
  the content they host, need (`spec:AST-112/FR20`, `spec:AST-112/DEC-25`).
  Code that is not related to UI belongs in the app, or in a library the app
  installs.

  FR1 gap: the package's core carries per-project network state, runtime
  namespaces, and a capability gate that serve the React Native runtimes a
  host app starts beside its own.

- **FR2 — Outside data and behavior enter through plug-in points named for
  their purpose.**
  - Components take outside data and configuration through plug-in points.
    For example, a component that loads remote content may take a per-host
    client certificate that the app configures in JavaScript.
  - The package takes data and behavior from the app only through plug-in
    points. Each plug-in point serves one purpose and is named for it, such as
    an external link handler or a provider of credentials. The package has no
    general container of services and no catch-all context.
  - Each plug-in point states what the package does when nothing is plugged
    in, and an app that plugs in nothing gets that behavior.
  - Each plug-in point is described in a record.
  - At a plug-in point, the app may bring native code of its own or of a
    library it installs:
    - It registers its native modules and views through React Native's code
      generation and autolinking, as the package's platform layer does
      (`spec:AST-140/FR1`), and that native code sits beside Astryx's under
      `spec:AST-140/FR9`.
    - It reaches the package's native helpers and native plug-in points
      through the package's public native API on each platform: its public
      headers on iOS and its public Kotlin API on Android. The rest of the
      package's native code stays private to the package.
    - A library the app installs may ship an Expo configuration plugin of its
      own, which writes the Info.plist keys and Android manifest entries that
      its native code needs in an Expo app.
  - The package depends on nothing app-specific: no app code and no library
    that the app brings to a plug-in point.

  FR2 gap: `HostServicesProvider`, a root-entry export, and `AstryxAppRoot`'s
  `hostServices` prop take logging, feature flags, analytics, link opening,
  sharing, and performance marks through one provider, rather than one
  plug-in point per purpose.

  FR2 gap: no record describes the plug-in points of the package's native
  registry: the namespace clearers, the client certificate provider, the
  external link handler, and the capability policy on iOS and on Android, and
  on iOS also the namespace of a view, the opened-URL claimer, the check for
  live hosted runtimes, and the sealed asset data.

- **FR4 — An app configures the platform API in JavaScript first.**
  - An app configures the package and its plug-in points from JavaScript,
    through the props of its providers and roots and through the functions it
    calls. A plug-in point whose input is plain data or JavaScript behavior
    takes it from JavaScript.
  - A plug-in point takes a native provider only when the provider's work
    needs native code, such as reading credentials from the platform's secure
    storage. The app registers such a provider from native code, itself or
    through a library it installs.
  - What the app's native build needs stays in the app's Astryx options
    (`spec:AST-112/FR4`).

### Platform support

- Supported feature/engine floor: the iOS and Android floors of
  `spec:AST-112`'s Platform support.
- Unsupported behavior: native code that the app brings to a plug-in point
  runs only where `@astryxdesign/react-native` runs, so not in Expo Go
  (`spec:AST-112/FR11`).
- Device evidence: library tests for JavaScript configuration and for each
  plug-in point with nothing plugged in; native unit tests on iOS and Android
  for native plug-in points; and a library with native code that plugs in,
  built beside the package in a generated app and in an Expo app.

## Current-state impact

- This record adds the platform API's scope, plug-in point, and configuration
  rules on top of `spec:AST-112` FR4, FR5, FR20, and DEC-25 and `spec:AST-140`
  FR1, FR9, and FR11.
- The code that this record's gap lines describe: the per-project network
  state, runtime namespaces, and capability gate (FR1 gap), and the host
  services provider and the native registry's plug-in points (FR2 gaps).
- A record that specifies a plug-in point builds on this record.

## Verification

| Contract | Verification                                                                                                                                                                                                                                                                                                                   | Representative states                                                               | Mutation or failure expectation                                                                                                                                                                                                                                                                                             |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1      | Review of every native folder and JavaScript export of the package against FR1                                                                                                                                                                                                                                                 | the core; each opt-in capability; each entry                                        | Code in the package that is not related to UI                                                                                                                                                                                                                                                                               |
| FR2      | Review of each plug-in point's name, purpose, and record; library and native tests of each plug-in point with nothing plugged in and with app data, configuration, or native code plugged in; a check of the package's public native API; a library with native code and an Expo configuration plugin built beside the package | each plug-in point, set and unset; iOS and Android; a generated app and an Expo app | A plug-in point that serves several purposes, a catch-all context, a plug-in point with no stated behavior when unset, a component that reaches outside data or configuration other than through a plug-in point, native code that needs a private symbol of the package, or a package dependency on something app-specific |
| FR4      | Library tests that set each plug-in point with plain-data or JavaScript input from JavaScript; review of each native-only plug-in point                                                                                                                                                                                        | each plug-in point                                                                  | A plug-in point with plain-data or JavaScript input that only native code can set                                                                                                                                                                                                                                           |

## Decision log

### DEC-1 — The package is UI; outside data and behavior plug in

**Reference:** `spec:AST-147/DEC-1`
**Decider:** proposed; pending owner review

The platform API is the app's UI and its complete native UI toolkit, including
the storage and networking that its own components, and the content they host,
need, and code that is not related to UI belongs in the app or in a library it
installs. A
component that needs outside data or configuration takes it through a plug-in
point named for that one purpose, so every outside dependency stays visible in
the API.

Rejected: one general host-services or catch-all context, because a caller
cannot tell from it what the package takes from the app, and each new service
widens one shared object.

## Open questions

None.
