---
schema_version: 4
template_version: 2
kind: system-spec
id: spec:AST-112
authority: current
archive_reason: null
superseded_by: null
approved_by: imdreamrunner
approved_at: 2026-12-11
phase: accepted
owners: [imdreamrunner]
affects_architecture: []
affects_families: []
affects_contributing: []
affects_consumer_docs: []
---

# React Native foundation system spec

<!-- Describe the system, not the project: present tense, what it does. No proposals, history, pull requests, or research in the record; see docs/contributing/spec-writing.md and report its rubric results in the pull request. -->

## Intent

A developer builds an iOS and Android app with React Native and Astryx by
installing one package, `@astryxdesign/react-native`: a component library
written in JavaScript over a platform layer that holds its native code. Any
native build carries it, and an Expo app may add
`@astryxdesign/react-native-expo`, a lightweight wrapper with a configuration
plugin and declaration JSON (FR11). The Astryx CLI's React Native
commands create, check, and run the app (`spec:AST-142`). The app gets Astryx's
components, themes, icons, and native capabilities through one consistent
API. The package carries the native code that Astryx's components and
`create` templates use (FR20). An app on generated native projects gets its
native shell from the platform. The app links the native half of Astryx's
components by default, and links each device feature it opts in (FR3).

These packages are the React Native candidate of `spec:AST-082/FR12` for the
`ios` and `android` platforms. They follow `spec:AST-082`: dependencies under
FR13, the canary channel under FR15, the one-way read of core under FR16, and
shared icon names under FR17.

## Non-goals

- Push notifications and background work are out of scope; apps get them
  from their host platform or a third-party SDK.
- Astryx Stage and Preview in the Astryx app are separate tools outside Astryx;
  Astryx specs, releases and docs don't require them.
- Adding Astryx React Native screens to an existing native iOS or Android app
  (brownfield) is out of scope.
- Equivalent internal implementations remain valid when they satisfy this
  contract.
- Internal modules, files, function names, algorithms, data structures, storage
  layouts, manifests, journals, locks, transaction protocols, and CI job/workflow
  topology belong in architecture or implementation unless callers or
  interoperating systems intentionally depend on that exact mechanism as a public
  protocol. In that case, state who depends on it and why an equivalent
  implementation would not satisfy the contract.

## Requirements

- **FR1 — One package and an Expo adapter.** The package carries the native
  code that any Astryx component or `create` template uses; what goes in the
  package, in a module package, or outside Astryx follows FR20. A separate
  package exists when it
  brings a third-party dependency; the Expo adapter is that case, so an app
  outside Expo installs no Expo code. The public set is:
  - `@astryxdesign/react-native`: the React Native platform package that
    `spec:AST-082` DEC-7 names, and the one package every app installs. It holds
    two layers, the per-capability host declarations (FR4), and the React
    Native commands it contributes to the Astryx CLI: the `astryx rn` group,
    which `spec:AST-142` specifies. It carries no Expo code:
    - The library layer: components, the app root (`AstryxAppRoot`), theming,
      the hooks an app uses, and the Astryx router (DEC-9). JavaScript and
      TypeScript only.
    - The platform layer, which holds every line of the package's native code:
      a core that links in every app, with the native half of the library's
      own components, and opt-in capabilities for device features (FR3,
      FR20).
  - `@astryxdesign/react-native-expo`: a lightweight wrapper for Expo apps, a
    configuration plugin plus the declaration JSON it applies at prebuild
    (FR4, FR11). Its peer dependencies are `@astryxdesign/react-native` and
    `expo`. It holds no component, no platform API, and no native code.

  FR1 gap: `@astryxdesign/react-native` carries the Expo configuration plugin.

- **FR2 — Dependencies point one way.**
  - The library layer calls the platform layer directly. The platform layer
    imports nothing from the library layer, in source or in tests.
  - A capability uses the platform's core only. Apart from its loader
    (`AstryxPlatform.capability(name)`), the core imports no capability; the
    loader is the one place that names the capability modules. A need that
    crosses capabilities goes through a registration hook in the core, never
    through an import between capabilities.
  - The library layer reaches an optional capability only through that
    loader. The loader answers the capability's module whenever its
    JavaScript loads, opted in or not, and `null` only when the module cannot
    load. When the app did not opt the capability in, the module's probes
    answer false and its calls resolve `not-linked` (FR3); on a binary that
    records no list of linked capabilities, they resolve `no-module` where
    the native module is missing.
  - The package depends on no other Astryx package at run time, other than
    the reads of `@astryxdesign/core` that `spec:AST-082/FR16` allows; the
    shared contracts are built in (FR4). `@astryxdesign/core`
    and `@astryxdesign/cli` never depend on it (`spec:AST-082/FR14`).
  - The package's only peer dependencies outside Astryx are React and React
    Native.
  - `@astryxdesign/react-native` brings all the native code Astryx needs and
    takes no third-party native dependency, so an Astryx upgrade reaches every
    app through the package alone (FR4); the Expo wrapper's `expo` peer, which its
    configuration plugin uses, is the one third-party dependency of the set
    (FR1). It owns its own recognizers and
    measures its own safe-area insets.
  - `@astryxdesign/react-native` imports nothing from Expo or from
    `@astryxdesign/react-native-expo`, and declares neither as a dependency.
    `@astryxdesign/react-native-expo` reads only the package's declaration
    data (`./declarations/*`, FR5) and adds no capability.

  FR2 gap: `@astryxdesign/react-native-expo` also calls the configuration
  plugin's implementation through `./internal/config-plugin`.

- **FR3 — Astryx's components link by default; an app opts in to each device
  feature.** The core, with the native half of every library component, links
  with the library, in every app. Each opt-in capability is a device feature an app chooses, and
  it carries its own native module, system frameworks, dependencies, manifest
  components, services, and the permission, usage string, or heavy dependency
  that comes with the feature. The app's native build links a capability only
  when the app opts it in: on iOS a Podfile helper adds the capability's
  subspec, and on Android a Gradle property enables its source set. The app
  lists its capabilities in its configuration, and the generator of its native
  project (`astryx rn shell`, or the Expo package's plugin) writes both from that
  list (FR4), as `astryx rn apply` does into the projects of an app that keeps
  its own; an empty list links the core only. The native build records the list of capabilities it links, which the
  core reads. A minimal mode is an explicit opt-out of the default set.
  - Linking is not build policy. The capability list never changes the
    JavaScript engine or how React Native's core is built. Those are separate,
    explicit settings: a generated app states them in its configuration, and
    an app whose native projects are its own sets them itself, with no silent
    default.
  - An app that does not opt a capability in links none of its native code,
    frameworks, or dependencies. The capability's `isAvailable()` and
    `is<View>Available()` answer false, and each of its calls resolves
    `not-linked`.
  - `not-linked` applies to a capability missing from the build's list.
    `no-module` applies to a module that is missing although its capability
    is on the list, or on a binary that records no list
    (`spec:AST-140/FR5`).
  - The package's manifests declare no permission. The generated native
    project carries every permission the app needs (FR4).

- **FR4 — Native code lives in the platform layer.**
  - The library layer contains no native code, and the package has no
    runtime dependency beyond `react`, `react-native`, and the Astryx packages
    FR2 allows.
  - An app on generated projects holds no hand-written Astryx native code,
    and none in its native shell. Its iOS and Android projects are generated from the app's configuration: by `astryx rn shell` (`spec:AST-142`), or by
    Expo's prebuild through `@astryxdesign/react-native-expo`'s configuration
    plugin (FR11). Generated projects are a supported path, and the Expo
    wrapper is optional. Both write the same host declarations, from
    build-system-neutral data that `@astryxdesign/react-native` provides per
    capability (`./declarations/*`, FR5) and that `astryx rn apply` also writes
    into an app's own projects. They always write the core's host declarations, and from the app's list of capabilities they
    write the opt-in (FR3) and the host declarations each listed capability
    needs (permissions, usage descriptions, manifest entries, background
    modes). Every usage description has a default that the app can override,
    and nothing is written for a capability the app does not list. A listed
    capability's own option in the same field adds the declarations of the
    part of the feature it turns on: the camera's `videoAudio` option, for
    video that records sound, adds the microphone's usage description and
    permission.
  - Native projects come from the build system. Generated native projects are
    the default path, and a JavaScript-only app is the recommended one.
  - An app may add third-party native packages, which autolink, and native
    code of its own, as a declared tier that upgrades carry through: the app
    declares that code in its configuration, and `astryx rn shell` and the Expo
    wrapper keep it when they generate the native projects again. Native code
    an app adds beyond the package is the app's.
  - An existing app that keeps its own native projects adopts the package
    without generated ones. It lists its capabilities in the `astryx` field of
    its `package.json`, as a generated app does, and `astryx rn apply` (`spec:AST-142`)
    writes the opt-in (FR3) and the same host declarations into its own `ios/`
    and `android/` projects. Its own native code stays its own, and Astryx's
    native code still reaches it only through the package.
  - An app-level native setting is configuration that the generated project
    carries. JavaScript cannot read or change it at run time.
  - All of the set's native code lives in the platform layer, the app's
    lifecycle hookup included. The core exposes one neutral host entry for the
    app lifecycle, the app-delegate and application lifecycle calls and the
    launch hooks, which any native project calls. The core is
    Expo-neutral: it holds no Expo types, no Expo modules API, no Expo-named
    API and no Expo-specific code path; React Native-specific code is the
    core's job. Each
    app shell, whether the generated one, an Expo app through the Expo
    package's configuration plugin, or a hand-made native project, reaches the
    same lifecycle entry. At prebuild, the Expo package's configuration
    plugin writes the calls to that entry into the generated `AppDelegate` and
    `MainApplication`; `astryx rn shell` writes them into the projects it
    generates; and an app with its own native projects calls the entry itself.
    `@astryxdesign/react-native-expo` carries no native code (FR1, FR11).
  - The platform layer ships its native code as source that the app's native
    build compiles; how the core and each opted-in capability register and
    reach JavaScript is `spec:AST-140/FR1`'s.
  - The platform layer carries all the native code Astryx needs; it takes no
    third-party native dependency (FR2).
  - The React Native platform ships inside
    `@astryxdesign/react-native`, with the native half of Astryx's components
    linked by default and each device feature linked when an app opts it in
    (FR3), because each device feature carries its own native code,
    permissions, and size.
  - The platform derives from the shared contracts. Their props types are
    generated into each target package (`spec:AST-149` DEC-4, which
    supersedes DEC-19's private `packages/contracts`). The Swift generated
    from them is built at install and pack into `__generated__` and never
    committed (`spec:AST-149` FR6); Kotlin is generated the same way once an
    Android package exists (`spec:AST-082` DEC-7). FR4 gap: the contracts and their
    Swift generator live in `packages/native` (`src/contract/`), and the
    generated Swift is committed under
    `packages/native/apple/Sources/AstryxNative/Generated/` with a test that
    fails when it drifts. No published package depends on the contracts, and
    web pages gain 0 bytes from them. `@astryxdesign/native` is deprecated: the
    shared contracts replace it (DEC-19).

- **FR5 — The public surface is deliberate.** Each package declares its entries
  in its `exports` map, and an import outside the map is unsupported. While the
  package is in lab (FR14), its public entries, `./testing` included, may
  change in any canary (`spec:AST-140/FR5`).
  - How native modules and native components are exposed to JavaScript is
    `spec:AST-140/FR1`'s; this requirement owns the package's entries.
  - `.` is the app API: the library layer's components, themes, and hooks,
    and the platform core's always-present objects and result vocabulary. It
    holds no router and no optional capability's objects or views.
  - App-facing components are Core components: their props are the core
    contract plus a platform contract (`spec:AST-082/FR3`, `spec:AST-082/FR5`
    to `spec:AST-082/FR8`). Platform props are typed per platform under
    `spec:AST-082`'s platform-props rules: its `shared` condition, its base
    props, and its prop names and docs; their types derive from the shared
    contracts (FR4). The native controls and hosts are internal
    implementation behind those components; no entry exports one as a
    separate public view.
  - `./storage` (storage) and `./controls` (below) hold the rest of the core's app API; the navigation hosts are
    reached through the Astryx router.
  - `./navigation` holds the Astryx router (DEC-9), the stack navigator
    included (FR23).
  - `./theme`, `./styles`, `./i18n`, and `./markdown` hold the theme objects,
    the style helpers, the strings, and the Markdown parser.
  - `./camera`, `./media`, `./microphone`, `./pdf`, `./photos`, and `./web` are
    the opt-in capabilities' entries (FR20, DEC-25); `./photos` covers the
    person's photo library, saving to it included. `./controls`, part of the
    core,
    holds the library's components whose native half is a native control or a
    gesture view; the controls and views
    themselves stay internal.
  - Apart from the Jest setup file, no entry installs a global when it is
    imported (DEC-10).
  - Every component renders and works on a runtime without `Intl`. There,
    output that needs it falls back to a simpler form, and no `Intl` polyfill
    is installed (DEC-10).
  - The package's own code reads no global `crypto` and does not depend on
    `fetch`'s `redirect: 'error'` or `redirect: 'manual'` modes.
  - `./testing` is the testing surface: mocks of every native module in its
    absent, older, and current shapes, event emitters, the Debug-only frame
    recorder (`recordFrames` and `isFrameRecorderAvailable`,
    `spec:AST-140/FR7`), and a Jest setup file
    (`./testing/jest-setup`), the package's only module with side effects. It
    is public and documented.
  - While the package is in lab, it has two API tiers: public entries, which
    carry no compatibility promise, and package-internal code, which is not
    exported or is exported only through an internal entry. It has no
    `./unstable/*` entry (DEC-24). Once it leaves lab, it has three tiers:
    public entries carry the compatibility promise (FR14); one `./unstable/*`
    namespace holds the names FR23 keeps unstable, each with `@experimental` in
    its declaration and `stability: 'experimental'` in its documentation
    (`spec:AST-017` FR21, FR22), since the path alone conveys no status; and
    internal entries carry no compatibility promise. Every public addition is
    reviewed.
    The documentation site's examples
    and coverage data are generated from the package's source when the site
    builds (FR15), so no entry exports them.
  - Modules that one folder of the library layer imports from another stay
    inside the package unless a public entry names them. Every component
    builds on one contract base (`src/contract/`), one styles factory
    (`createStyles`), and one internal base of the pieces that several
    components share (`src/internal/`), and a component that composes another
    imports that component's own internal and styles modules. One shared base
    keeps each contract, style rule, and shared behavior in one place for
    every component. Core's modules cannot serve as that base: they are web
    code, and the package reads core only as `spec:AST-082/FR16` allows (FR2).
    - The root entry `.` re-exports none of these modules. `./styles` holds
      `createStyles` as a public style helper, and `./markdown` names the
      Markdown parser's functions and its link and image-source checks as
      public API.
    - From outside the package, the internal base is reachable as a whole
      only through `./internal`, and the contract base only through
      `./contract`. Both are internal entries.
    - A component's own internal and styles modules are reachable through no
      other entry.
    - `packages/react-native/src/platform/internal/chromeScrollRest.ts`
      (`subscribeChromeScrollRest`) is an internal module that the drawn tab
      bar imports from the platform folder: rest detection from the scroll
      view's touch, drag, and momentum reports stays inside the package,
      because only the chrome scroll source sees those reports.
      **Decider:** Approved by the RN owner (imdreamrunner), 2026-12-21
    - `packages/react-native/src/internal/motion/` (`motion.ts` and the
      files it re-exports) and `packages/react-native/platform/src/nativeEvent.ts`
      are internal modules that no entry exports: the library's own
      UI-thread motion values over Animated native nodes, and the native
      event mapping they share with the gesture controls.
      **Decider:** Approved by the RN owner (imdreamrunner), 2026-12-21
  - `./commands` is the Node-only entry of the React Native commands
    (`spec:AST-142`).
  - `./declarations` lists the core and every capability that has host
    declarations, and `./declarations/*` holds each one's host declarations,
    which `astryx rn shell`, `astryx rn apply`, and the Expo package's plugin
    write (FR4).
  - `./host` is an internal entry that holds the plumbing that the components
    and the capabilities share, for host implementers.
  - The tooling entries serve an app's build rather than its code: `./babel`
    and `./babel/config` hold the import rewrite for the app's Babel
    configuration, `./shell` holds the font registry that the generated
    pre-entry imports before the app's entry, `./internal/config-plugin` is an
    internal entry that holds the configuration plugin's implementation, and
    `./package.json` is the package manifest.
  - `@astryxdesign/react-native-expo` exports its configuration plugin as
    `./app.plugin.js`, so an Expo app names that package in its plugin list.
    `@astryxdesign/react-native` exports no `./app.plugin.js`.
  - While in lab, the packages carry no deprecated aliases: a canary renames
    or drops a name outright (FR14).

  FR5 gap: number formatting builds `Intl.NumberFormat` with no fallback, and
  on a runtime without `Intl.PluralRules` the package installs one as a
  global.

  FR5 gap: without `Intl.Segmenter`, Avatar's initials fall back to code
  points, which splits a grapheme cluster.

  FR5 gap: the commands' Node-only entry is `./cli`, the bin's dispatcher,
  rather than `./commands` (`spec:AST-142` FR1).

  FR5 gap: `./photos` reads the photo library and exports its assets to files,
  and has no call that saves a photo or a video to the library.

- **FR7 — One capability shape.**
  - Every capability object has `isAvailable(): boolean` (synchronous, cheap,
    cached), and `supports(feature)` where the capability has named features
    (`spec:AST-140/FR5`). Every view has an
    `is<View>Available()` probe. A capability the app did not opt in answers
    false, and its calls answer `not-linked`.
  - A path a platform or an older binary does not support answers
    `unsupported`, or the capability's own reason for an option the platform
    cannot honor. It is never a silent no-op and
    never a quietly weaker behavior.
  - Permissions are explicit: `AstryxPermissions.get` and `request`, and a
    `use<Capability>Permission()` hook. Mounting a view never prompts.
  - Hooks own lifecycle: they cancel their work on unmount and return stable
    callbacks. Module handles and native versions never appear in app-facing types. A
    request that presents system UI (the file picker) may take an
    optional `rootTag` that names the presenting surface.
  - Names follow React Native's own conventions: `source={{uri}}`, `ref`,
    `on<Event>(event)` with one object argument, `is` and `has` booleans, and
    string unions for closed sets. A call takes its subject first and one
    options object, with defaults for every option.
  - While the package is in lab, this shape is an internal convention that
    may change in any canary; the public promise is decided when it leaves
    lab (FR14). It follows the web's current
    conventions (`architecture:public-component-api`) and changes when they
    change.

- **FR9 — The library speaks Astryx; the platform speaks the platform.** The
  platform's public types use platform vocabulary, except the native controls,
  whose appearance is Astryx's design language. The library maps Astryx
  vocabulary onto the platform: icon names onto system symbols
  (`spec:AST-082/FR17`), feedback moments onto haptic kinds, and the theme onto
  native appearance through `defineNativeTheme` (`spec:AST-082/FR10`), which
  carries native-only visual intent on top of the defined theme. `AstryxAppRoot` wires the platform's hosts by default and
  takes `nativeHosts` options; `NativeHostsProvider` composes the same hosts
  for an app that builds its own root.

  FR9 gap: on iOS, the built-in icon names `checkDouble`, `drag`,
  `fileTypeCorner`, and `moreVertical` map to no system symbol
  (`spec:AST-082/FR17`), so iOS draws the theme's glyph for them.

- **FR10 — The packages build on core and on the shared native code.**
  - Tokens, themes, and icon names come from `@astryxdesign/core`'s one theme
    definition (`spec:AST-082/FR10`), read under `spec:AST-082/FR16`. The React
    Native packages never define a second token set.
  - Each React Native component implements a Core component, with core's
    name and core contract (`spec:AST-082/FR3`). Where a React Native–only
    component with no Core counterpart starts is OQ7. Where a component falls
    short of its contract, the gap is a line in that component's own record.
  - The platform's native controls are its own, typed from the Swift (and the
    Kotlin once an Android package exists) that the shared contracts generate
    (FR4).

  FR10 gap: the package gives Neutral control heights and text sizes of its
  own on iOS and on Android.

  FR10 gap: the iOS Default theme is the package's own, with Apple's colors,
  text styles, and corner shapes, rather than a theme from core's definition.

- **FR11 — The build system is the app's; Expo Go is not a target.** The
  platform's host declarations are build-system-neutral data, and the core's
  app-lifecycle entry is neutral too (FR4), so an app builds with whatever
  native build it chooses, and nothing in the platform depends on one.
  - `@astryxdesign/react-native-expo` is a lightweight wrapper: a
    configuration plugin that, at prebuild, applies the declaration JSON (FR4)
    and writes the calls to the core's app-lifecycle entry into the generated
    `AppDelegate` and `MainApplication`. It carries no native code and adds no
    behavior of its own.
  - The platform does not run in Expo Go, which cannot load the package's
    native code.
  - `@astryxdesign/react-native` requires no Expo library
    (`spec:AST-082/FR13`); `expo` is a peer dependency of
    `@astryxdesign/react-native-expo` only, which an app outside Expo never
    installs. Expo's API shapes do not limit the platform's API.
  - On a platform Astryx React Native does not support, such as macOS through
    react-native-macos, the package logs one development warning at startup
    that names the platform, and it never draws icons or charts that are
    silently empty.

  FR11 gap: the package logs no warning on an unsupported platform.

- **FR14 — The React Native packages are in lab and publish only as
  canaries.** `@astryxdesign/react-native` (`packages/react-native`) and
  `@astryxdesign/react-native-expo` (`packages/react-native-expo`) are in lab.
  - A package is in lab while its `package.json` marks it canary-only,
    `"astryx": {"canaryOnly": true}`, beside `"private": true`, as for
    `@astryxdesign/lab` and `@astryxdesign/native`. It leaves lab when it
    drops the canary-only metadata, and that change drops `private` with it
    (`architecture:knowledge-contracts` DEC-25). The canary-only metadata
    owns the package's release channel (`spec:AST-033/FR4`).
  - While in lab, the packages offer no stability guarantee: any canary may
    break their API, their entries (FR5), capability shape (FR7), and
    contracts (DEC-14) included. They carry no deprecated aliases, and no
    deprecation period, codemod, Changeset, or migration note is required
    (`spec:AST-017` FR7, FR26).
  - Only canaries publish. The repository's canary publication, at most once
    an hour from main's tip or on demand from main (`spec:AST-017` FR46),
    stamps both packages with core's declared version, the version of main's
    fixed package group, as `<declared version>-canary.<commit>`, and
    publishes them under the `canary` dist-tag. Their dependencies on other
    Astryx packages, the Expo package's peer dependency on
    `@astryxdesign/react-native` included, name that same canary version.
  - Stable publication skips both packages, so neither publishes a stable
    release or publishes under the `latest` dist-tag.
  - `@astryxdesign/react-native`'s capabilities and commands (`spec:AST-142`)
    ship inside it. `@astryxdesign/react-native-expo` and any module package
    (FR20) publish on the same canary version, from the same commit.
  - The canary publication skips a canary-only package whose npm name does
    not exist. Before a package's first canary, the npm organization's owner
    claims its name and registers the repository's release workflow as its
    trusted publisher.
  - Leaving lab: a package leaves lab when a platform is supported
    (`spec:AST-082/FR15`, DEC-8). In a planned minor it drops `private` and
    the canary-only metadata and joins the fixed package group
    (`spec:AST-017` FR46), and it releases with that group from then on. The
    following start then, with their details decided as part of leaving lab;
    none of them applies while the package is in lab:
    - Public entries carry the compatibility promise (FR5), and internal
      entries such as `./internal` carry none, as in lab.
    - The React Native counterpart of each component that is in web's Lab
      moves to `./unstable/*` until its web counterpart leaves Lab (FR23).
    - A renamed or dropped public name follows `spec:AST-017` FR28 and FR31,
      as for every published package.
    - Each release's changelog comes from its release branch
      (`spec:AST-017` FR47) and lists renamed or removed names, and every
      removal names its migration (`spec:AST-017` FR8).
    - Contract interface checks run from each contract's baseline
      (`spec:AST-140/FR5`).
    - Changesets and codemods follow `spec:AST-017` as for every published
      package.
- **FR15 — Evidence matches the claim.**
  - Evidence for native behavior comes from the iOS Simulator, the Android
    emulator, and devices. The Simulator and the emulator are the source of
    truth during development; every change to native behavior is checked
    there.
  - A passing build is not evidence of behavior. A claim about camera,
    haptic feel, screen-reader behavior, or performance needs a real device.
  - The platform's tests cover each native module in its absent, older, and
    current shapes through `./testing`; `spec:AST-140/FR7` owns the native-layer
    conformance tests.
  - Each package's documentation is generated from the same data as the code
    (its contracts, props, and features), split by capability, and built at
    install and pack, never committed (`spec:AST-149` FR7). FR15 gap: the
    platform README's generated API regions are committed, and a check fails
    when they drift. A prop shared with the web library carries
    per-platform wording where the platforms differ.

- **FR19 — Accessibility follows the core contract on every native surface.**
  - Every native host and control exposes its core contract's semantics under
    VoiceOver and TalkBack: names, roles, states, focus order, and
    announcements (`spec:AST-082/FR3`, `spec:AST-082/FR12`).
  - Touch target size and the system text-size setting follow
    `spec:AST-082/FR11`.
  - Native transitions and gestures follow the reduced-motion preference.
  - Secondary text meets 4.5:1 on the page, surfaces, cards, popovers and
    menus, muted fills, and the grouped page, in light and dark mode, in
    every theme the package ships except iOS Default. The iOS Default
    theme mirrors iOS's own `secondaryLabel` exactly (DEC-23): 3.3:1 on the
    light grouped page at default settings, and Apple's Increase Contrast
    value, which meets 4.5:1, when the person turns that setting on.
  - A screen-reader claim needs a real device (FR15).

  FR19 gap: on a card painted with a palette tint, secondary text keeps its
  page color unless the theme recolors the card's words, and there it can fall
  under 4.5:1, as Chocolate's does in light mode on a cyan, orange, or pink
  card inside another card (4.18:1 to 4.40:1).

- **FR20 — Each native piece has one home.** `@astryxdesign/react-native`
  ships all native code that any Astryx component or any of Astryx's own
  `create` templates uses, so no Astryx component needs a third-party library.
  A native piece goes to one of three homes:
  - **In `@astryxdesign/react-native`**, when an Astryx component or template
    uses it: in the core, or as an opt-in capability when it carries a
    permission, a usage string, or a heavy dependency (FR3, DEC-13), as
    `camera` and `photos` do. A UI capability that Astryx owns and that no
    Astryx component or template uses, a native view or a device feature that
    an app's interface uses, is an opt-in capability of the package, as
    `media`, `microphone`, and `pdf` are (DEC-25).
  - **In a module package of its own**, when Astryx owns a native module that
    serves no interface and that no component uses but several apps share. It
    follows this record's platform-layer rules (FR2 to FR5, FR7, FR15, and
    `spec:AST-140`) and releases with the package (FR14).
  - **Outside Astryx**, otherwise: an app uses its host platform's
    implementation or the libraries it chooses, and Astryx components work
    beside them (`spec:AST-140/FR9`).
  - The core never holds a module because one app needs it, and no Astryx
    package depends on a module package.
  - The core carries what drawing components need. The app-shell pieces, the
    native classes and launch steps of an app's shell, are not capabilities and
    are not in the capability list (FR3): `astryx rn shell` writes them into a
    generated app's native projects, Expo's prebuild writes them into an Expo
    app's projects through `@astryxdesign/react-native-expo`'s configuration
    plugin (FR11), and an app with its own native projects keeps its own
    (FR4). The build
    generates a size table per capability, and a check fails when the table is
    missing a capability.

- **FR23 — React Native counterparts of web Lab components follow web's Lab
  once the package leaves lab.** While the package is in lab, the whole package
  is in lab, so it has neither a lab folder nor an `./unstable/*` entry
  (DEC-24): the stack navigator, with `Screen` and `useScreenScrollProps()`, is
  exported from `./navigation` with the rest of the router, and the React
  Native counterpart of every component in web's Lab is exported from the
  entry that holds its kind.
  - Once the package leaves lab, the React Native counterpart of each
    component that is still in web's Lab, `NavigationStack` and `TabBar` among
    them, lives in the package's lab folder, `packages/react-native/lab/`, and
    is exported only under `./unstable/*` (FR5) until its web counterpart
    leaves Lab; it then moves to the entry that holds its kind. This follows
    the web's Lab-to-Core lifecycle (`spec:AST-017` FR27), as amended in
    Current-state impact.
  - A pull request that changes the lab folder is routed as any other change
    to the package (`spec:AST-030` FR33).

### Platform support

- Supported feature/engine floor: iOS at React Native's own minimum and Android
  API level 24, on React Native's New Architecture only, with the React and
  React Native versions each package declares as peers. How the native code
  registers with React Native's renderer and module system is
  `spec:AST-140`'s.
- Unsupported behavior: a capability a binary lacks answers `not-linked`,
  `no-module`, or `unsupported` (FR3, FR7, `spec:AST-140/FR3`); a view a binary lacks reports itself unavailable
  and the library draws its fallback; Expo Go and the old architecture are not
  supported (FR11); an unsupported platform gets one development warning at
  startup that names it (FR11).

- Browser evidence: none. Native claims are proven on the Simulator, the
  emulator, and devices (FR15).

## Current-state impact

- Two new packages under `packages/`: `@astryxdesign/react-native` and
  `@astryxdesign/react-native-expo`, canary-only (FR1, FR14).
- Once `@astryxdesign/react-native` leaves lab, `spec:AST-017` FR27 keeps the
  React Native counterpart of each component in web's Lab in the package's lab
  folder, under `./unstable/*`, instead of the Lab package until its web
  counterpart leaves Lab (FR23, DEC-24). While the package is in lab, it has
  no lab folder and no `./unstable/*` entry.
- While canary-only, `@astryxdesign/react-native` and
  `@astryxdesign/react-native-expo` stay outside the fixed package group of
  `spec:AST-017` FR46, as other canary-only packages do: the repository's
  canary publication stamps them with that group's declared version, and
  stable publication skips them. They join the group in a planned minor once a
  platform is supported (FR14, `spec:AST-082/FR15`).
- `spec:AST-140` owns the platform code's shared rules: how native pieces
  register and reach JavaScript (FR1), a missing piece (FR2), the result
  vocabulary across the boundary (FR3), the values that cross (FR4), additive
  evolution of native interfaces (FR5), threading (FR6), the native-layer
  conformance tests (FR7), which parts are engine-specific (FR8), and
  coexistence (FR9). This record's FR3 to FR5, FR7, FR15, FR20, and Platform
  support point there.
- Once the package leaves lab, its `./unstable/*` names are experimental under
  `spec:AST-017` FR21 and FR22 (FR5).
- `spec:AST-082` DEC-2 gains one sentence, with **Decider:** cixzhang,
  2026-11-18 13:08:46 PT: `surface` on `Button` and `IconButton` is a situational,
  per-call-site appearance choice, and the look of that surface stays the
  native theme's `material` member.
- `spec:AST-082` DEC-7's existing sentence on where the React Native
  candidate's native code lives names its home: the platform layer of
  `@astryxdesign/react-native` (`spec:AST-112` FR1, FR4), and the shared
  contracts' props types are generated into each target package
  (`spec:AST-149` DEC-4), and `@astryxdesign/native` is deprecated
  (`spec:AST-112` FR4).
- `spec:AST-082` FR5, FR6, FR9, FR10, FR15, FR16, and FR19, and
  `spec:AST-093`, which name `@astryxdesign/native` as the home of the platform
  contracts, their documentation, the Swift and Kotlin bindings, the `ios`,
  `android`, `macos`, and `windows` type conditions (`spec:AST-082` FR5), the
  `shared` condition (FR6), and `defineNativeTheme`, move the
  platform contracts to the shared contracts (DEC-19). Which published package
  carries the public type conditions and the other non-contract parts after
  the deprecation is OQ8.
- The package-boundary check gains the FR2 rules: no import from the library layer in
  the platform layer, no import of Expo or of `@astryxdesign/react-native-expo` in `@astryxdesign/react-native`, no import of a capability from the platform's core outside its loader or from another capability, no third-party native or navigation dependency in `@astryxdesign/react-native`, no third-party dependency of `@astryxdesign/react-native-expo` other than `expo`, no peer dependency outside Astryx other than React, React Native and, for `@astryxdesign/react-native-expo`, `expo`, and no dependency on these packages from core or the CLI.

## Verification

| Contract | Verification                                                                                                                                                                                                                                                                                                                                                                                                                            | Representative states                                                                                                                                                                                                                               | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FR1      | Package manifest check of names, entries, and dependencies; the canary release's package list; a source check of `@astryxdesign/react-native` for Expo code                                                                                                                                                                                                                                                                             | each package in the public set; each capability entry; `@astryxdesign/react-native-expo`'s peers                                                                                                                                                    | A package missing from the set, a set package missing from the canary release, a capability without its entry, Expo code in `@astryxdesign/react-native`, or an Expo package that carries native code or whose peers are other than `@astryxdesign/react-native` and `expo`                                                                                                                                                                                                                                                                                                                                                                                        |
| FR2      | Package-boundary, source, and dependency check                                                                                                                                                                                                                                                                                                                                                                                          | the platform's source and tests; the library and platform layers; the core and each capability; the package's dependencies; `@astryxdesign/react-native-expo`                                                                                       | An import from the library in the platform, a capability import in the core outside its loader, an import between capabilities, a third-party native or navigation dependency in `@astryxdesign/react-native`, a third-party dependency of `@astryxdesign/react-native-expo` other than `expo`, a peer dependency outside Astryx other than React, React Native and, for `@astryxdesign/react-native-expo`, `expo`, or an import of Expo or of `@astryxdesign/react-native-expo` in `@astryxdesign/react-native`                                                                                                                                                   |
| FR3      | Built app with the core only, compared with one per opted-in capability: binary symbols and the merged manifest; unit tests of each capability's `isAvailable()` and a call's reason                                                                                                                                                                                                                                                    | the native half of each library component; a capability's native module, frameworks, dependencies, permissions; an opted-out capability; a missing module of an opted-in one; a binary that records no list                                         | A core-only app that lacks a library component's native half, an app that did not opt a capability in links any of its native code or declarations, `isAvailable()` answers true for it, a call resolves a reason other than `not-linked`, or a missing module of an opted-in capability, or one on a binary that records no list, resolves a reason other than `no-module`                                                                                                                                                                                                                                                                                        |
| FR4      | `npm pack` file list; a sample app's projects generated by `astryx rn shell` and by Expo's prebuild from configuration with a capability list; an existing app's own projects after `astryx rn apply` with the same list; the contract props types' staleness check (`spec:AST-149` FR1); a dependency check of every published package; a web page's bundle size; a source check of the core for framework-specific names and branches | the package's files; the sample's iOS and Android projects from each generator; an app's own projects before and after `astryx rn apply`; a default and an overridden usage description; the committed contract props types against the spec blocks | Native code outside the platform layer, the package manifests declare a permission, the sample needs a manual native edit, `astryx rn shell`, Expo's prebuild, and `astryx rn apply` write different declarations or opt-ins, `astryx rn apply` writes Astryx native code into the app, the generated project lacks the core's declarations, it writes a usage description other than the default or the app's override, a committed contract props type that differs from what the spec blocks generate, a published package that depends on the contracts, a web page that gains bytes from them, or an Expo-named symbol or an Expo-specific branch in the core |
| FR5      | `exports` map and public-entry name check; package-boundary check of `./unstable/*` imports; source check of global reads                                                                                                                                                                                                                                                                                                               | `.`, `./storage`, `./theme`, `./styles`, `./i18n`, each capability entry, `./testing`, `./testing/jest-setup`, `./navigation`, `./declarations/*`, the Expo package's `./app.plugin.js`, `./internal`, `./contract`                                 | A private name on `.`, a deep import resolving, an entry outside the three tiers, an `./unstable/*` entry in lab, an `./unstable/*` name without `@experimental` or `stability: 'experimental'` out of lab, a public addition without review, a router or optional capability exported from `.`, a deprecated alias of the package's own while it is in lab, a `./app.plugin.js` in `@astryxdesign/react-native`, a module with side effects other than the Jest setup, an import other than the Jest setup that installs a global, package code that reads the global `crypto` or depends on `fetch`'s redirect modes, or an entry that changes `fetch`           |
| FR7      | Unit tests of each capability's probes, permissions, and hook cleanup                                                                                                                                                                                                                                                                                                                                                                   | an older binary; a view mounted without permission; unmount                                                                                                                                                                                         | A silent no-op, a prompt on mount, or work that outlives its component                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| FR9      | Source check of platform public types; library tests of the mappings and the default hosts                                                                                                                                                                                                                                                                                                                                              | an icon name; a feedback moment; a theme change                                                                                                                                                                                                     | Astryx vocabulary in a generic capability type, or the app root without hosts                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| FR10     | Token comparison between the library and core's theme; a name check of each component against core; a type check of the native controls against the contracts' generated Swift; review of each component's record against its core contract                                                                                                                                                                                             | every token; each component; each native control                                                                                                                                                                                                    | A token value that differs from core's, a component name that differs from core's, a native control whose types differ from the contracts', or a component that differs from its core contract with no gap line in its record                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| FR11     | The sample app built with `astryx rn shell` projects, with Expo's prebuild through `@astryxdesign/react-native-expo`, and with an app's own projects; a launch test per platform of the calls to the core's app-lifecycle entry; a source check of the core for Expo types and Expo modules API                                                                                                                                         | the sample with every capability opted in; each build system                                                                                                                                                                                        | A build that needs a manual native edit, one build system that writes declarations or lifecycle calls the others do not, `@astryxdesign/react-native` requiring an Expo library or holding Expo types or Expo modules API, native code or behavior in the Expo package beyond its plugin and declaration JSON, or a lifecycle entry that is not called at launch                                                                                                                                                                                                                                                                                                   |
| FR14     | Package manifest check of both packages' metadata; the canary publication's package list and stamped versions; the stable publication's package list                                                                                                                                                                                                                                                                                    | each package's `package.json`; an hourly canary; an on-demand canary; a stable release                                                                                                                                                              | A package without `"private": true` or `"astryx": {"canaryOnly": true}`, a canary of either package on a version other than the fixed group's declared version or from another commit, an Astryx dependency on another version, a capability published apart, or either package in a stable release or under the `latest` dist-tag                                                                                                                                                                                                                                                                                                                                 |
| FR15     | Review of each native change's evidence; documentation builds                                                                                                                                                                                                                                                                                                                                                                           | a native behavior change; a renamed API                                                                                                                                                                                                             | A native claim backed only by a build or by anything other than the Simulator, the emulator, or a device, or documentation that no longer matches                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| FR19     | VoiceOver and TalkBack checks on devices; runs at the largest text size and with reduced motion; contrast tests of each theme's secondary text                                                                                                                                                                                                                                                                                          | each native host and control; each theme in light and dark; iOS Default with Increase Contrast                                                                                                                                                      | A missing name, role, state, or announcement, a wrong focus order, a target below the platform minimum, text that ignores the text-size setting, motion that ignores reduced motion, secondary text under 4.5:1 on the page, a surface, a card, a popover, a muted fill, or the grouped page in a theme other than iOS Default, or iOS Default secondary text other than iOS's own `secondaryLabel`                                                                                                                                                                                                                                                                |
| FR20     | Dependency check of every Astryx component and `create` template; a generated app, an Expo app, and an app with its own native projects built with the core only; the build's size table                                                                                                                                                                                                                                                | each component and template; each of the three kinds of app; each capability                                                                                                                                                                        | A component or template that needs a third-party library, a native capability in the package that serves no interface and that no Astryx component or template uses, app-shell pieces in an app with its own native projects or missing from a generated app, or a size table that lacks a capability                                                                                                                                                                                                                                                                                                                                                              |
| FR23     | Review of where the stack navigator, `Screen`, `useScreenScrollProps()`, and each counterpart of a web Lab component are exported, in lab and out of it; the CI lane of a pull request that changes the lab folder                                                                                                                                                                                                                      | the stack navigator's names and `TabBar`, in lab and out of it; a pull request that changes only `packages/react-native/lab/`; a web component leaving Lab                                                                                          | A lab folder or an `./unstable/*` entry while the package is in lab; once it leaves lab, a counterpart of a web Lab component outside `./unstable/*` while its web counterpart is in Lab, or still there after it leaves; or a lab pull request on the Lab-only lane                                                                                                                                                                                                                                                                                                                                                                                               |
| DEC-10   | A source check that every `Intl` read has a fallback; Avatar initials rendered under a runtime without `Intl`                                                                                                                                                                                                                                                                                                                           | each `Intl` read in the package's own code; a name with combining marks and an emoji; a number and a plural formatted without `Intl`                                                                                                                | An `Intl` read without a fallback, a component that does not render or work without `Intl`, initials without `Intl` that differ from `component:Avatar` FR3's, or a global `Intl` polyfill                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| FR11     | A development-warning test under an unsupported `Platform.OS`                                                                                                                                                                                                                                                                                                                                                                           | `Platform.OS` set to `macos` and to `windows`                                                                                                                                                                                                       | No warning, more than one warning, a warning that does not name the platform, or an icon or chart that draws empty without a warning                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

## Decision log

### DEC-1 — The platform is a layer for Astryx, below the library

**Reference:** `spec:AST-112/DEC-1`
**Decider:** imdreamrunner, 2026-11-09

The platform layer owns the native contract and first-class capability
objects; the library layer calls them directly and keeps the Astryx mapping.
Apps call the same objects for capabilities the library does not cover.
Dependencies point from the library layer to the platform layer only, so the
native API stays clean and the library can change without touching native
code.

### DEC-2 — One package with opt-in capabilities

**Reference:** `spec:AST-112/DEC-2`
**Decider:** imdreamrunner, 2026-11-09

An app installs one package and imports everything from it: the components
and the native platform layer. An app that stores data does not ship a camera
permission, a media service, or their frameworks: it links each device feature
only when it opts it in (DEC-13), and its generated native project carries the
opt-in and the declarations, so an app never edits a native project by hand.

### DEC-3 — Astryx's native code comes from the platform

**Reference:** `spec:AST-112/DEC-3`
**Decider:** imdreamrunner, 2026-11-09

The platform brings all of Astryx's native code, and generated native projects
are the default path, so an Astryx upgrade reaches every app through its
dependencies and no app carries Astryx native code that drifts from the
platform. Astryx writes that native code itself so that it follows the design
system: theme tokens reach native controls, a component keeps one API in every
presentation, and the package takes no third-party native dependency, as on
the web. An existing app that keeps its own native projects receives the same
declarations through `astryx rn apply`. An app's own native code and
third-party native packages are the app's: a declared tier that upgrades carry
through, so a JavaScript-only app stays the recommended path without being the
only one.

### DEC-4 — Results, never rejections

**Reference:** `spec:AST-112/DEC-4`
**Decider:** imdreamrunner, 2026-11-09

Every failure is data in one shape with a closed reason, so a caller handles it
with a type-checked branch, and a cancel is told apart from an error. A test
step is the exception: `./testing`'s `recordFrames` throws, so a failed test
stops at the step (`spec:AST-140/FR7`). While the package is in lab, the
result shape is an internal convention that may change in any canary
(`spec:AST-140/DEC-5`).

### DEC-5 — Build-system-neutral, not Expo Go

**Reference:** `spec:AST-112/DEC-5`
**Decider:** imdreamrunner, 2026-11-09

The host declarations are build-system-neutral data, so any native build can
carry the platform; the Expo package's shape is DEC-11's. Expo Go cannot load
the package's native code, and an API limited to what every Expo
module offers would cap the platform.

### DEC-8 — One release train, canary first

**Reference:** `spec:AST-112/DEC-8`
**Decider:** imdreamrunner, 2026-11-09

The library and platform layers change together, so they ship in one package
on one version. It stays on the canary channel until a platform is supported
under `spec:AST-082/FR15`, and then joins the release group.

### DEC-21 — The React Native packages are lab packages on core's canary version

**Reference:** `spec:AST-112/DEC-21`
**Decider:** imdreamrunner, 2026-12-08 21:33 PT

`@astryxdesign/react-native` and `@astryxdesign/react-native-expo` live at
`packages/react-native` and `packages/react-native-expo` and take lab status
from the same package metadata as `@astryxdesign/lab` and
`@astryxdesign/native`, so the repository's canary and stable publication
handle them with no rule of their own. Every canary carries core's
declared version, so an app installs one matching set of Astryx packages from
one canary, and the packages join the fixed package group when a platform is
supported (FR14).

### DEC-23 — iOS Default mirrors iOS's secondary label

**Reference:** `spec:AST-112/DEC-23`
**Decider:** imdreamrunner, 2026-11-12

The iOS Default theme exists to look like iOS, so its secondary text is iOS's
own `secondaryLabel`, as Apple's own apps draw it. A person who
needs more contrast turns on Increase Contrast, and the theme then takes
Apple's higher-contrast label, which meets 4.5:1. That theme is the
platform-mirror exception to the 4.5:1 secondary-text floor. Every
Astryx-designed theme keeps the floor, because its colors are Astryx's own
choice (FR19).

Rejected: raising iOS Default's secondary text to 4.5:1, which no longer
matches iOS.

### DEC-9 — Astryx owns navigation, routing included

**Reference:** `spec:AST-112/DEC-9`
**Decider:** imdreamrunner, 2026-11-09

Gestures, bars, safe areas, and routing meet in the native stack, so Astryx
owns all of it: the package's router, the platform's navigation hosts, part of the default-linked core, hold the native
stack and tab containers with their transitions and gestures, the core holds safe-area insets, and
every bar, header, button, and search field is the system's, through the
platform's hosts, or drawn by the library. The packages take no third-party navigation dependency, and an app that navigates with Astryx's router runs no
third-party native code for navigation.

An app may route with another router, such as Expo Router. Astryx components
work inside it, and the app keeps that router's own navigation, chrome, and
behavior.

Astryx owns its own recognizers and measures its own insets, and Astryx
components work beside third-party libraries in the same app (FR2,
`spec:AST-140/FR9`).

### DEC-10 — Importing the package changes no globals

**Reference:** `spec:AST-112/DEC-10`
**Decider:** imdreamrunner, 2026-11-10

An app's behavior does not depend on the order of its imports, and the package
runs in a runtime whose globals it does not control. The package's own code
calls its platform directly instead of relying on the global `crypto` or on
`fetch`'s redirect modes, and it installs no global. It does not depend on
`Intl` either: every component renders and works on a runtime without `Intl`,
and there output that needs it, such as locale-aware number and plural
formatting, falls back to a simpler form. A component may use the platform's
formatter through its native module where one exists; no component needs one
to render. No `Intl` polyfill is installed as a global. The testing surface's Jest
setup, the one module with side effects, follows `spec:AST-140/FR7`. How the
platform's native code reaches JavaScript is `spec:AST-140/FR1`'s.

### DEC-11 — The Expo package is a lightweight wrapper

**Reference:** `spec:AST-112/DEC-11`
**Decider:** cixzhang, 2026-11-18 13:13:22 PT

The Expo piece stays a thin wrapper, so the main package owns lifecycle
hookup through one neutral app-lifecycle entry that any native project calls.
`@astryxdesign/react-native-expo` holds the configuration plugin, which depends
on Expo's APIs, applies the declaration JSON, and writes the calls to that
entry into the generated `AppDelegate` and `MainApplication`; it carries no
native code. An app outside Expo installs no Expo code, and the package's peers
outside Astryx stay React and React Native.

### DEC-13 — The library's own native pieces link by default

**Reference:** `spec:AST-112/DEC-13`
**Decider:** imdreamrunner, 2026-11-17

A library component with a native half is complete only when that half links,
so the native half of every library component links in every app: controls,
navigation hosts, gestures and drag, surfaces, menus, icons, and layout and
keyboard. A device feature brings a permission, a usage string, or a
library's size that an app must choose to carry, so camera, media, photos,
and web stay opt-in. A component that uses an opt-in capability works without
it through the system's own picker or its fallback, as the file input's photo
source falls back to the system photo picker, which needs no permission.

### DEC-14 — Contracts grow by named features

**Reference:** `spec:AST-112/DEC-14`
**Decider:** imdreamrunner, 2026-11-17

A contract's baseline is its shape in the first release that carries it after
the package leaves lab. Behavior added after that baseline is a named
feature. A named feature says which behavior a binary has, so JavaScript asks
for the behavior it is about to use and an older binary answers with a fallback
or a loud refusal. A canary release is not
a baseline: while the package is in lab, a contract is not a frozen shape
and may change in any canary (`spec:AST-140/FR5`, FR14).

### DEC-16 — The package covers Astryx's own needs

**Reference:** `spec:AST-112/DEC-16`
**Decider:** imdreamrunner, 2026-11-17

No Astryx component needs a third-party library, so the package ships every
native piece that Astryx's components and `create` templates use (FR20).

### DEC-17 — Push notifications and background work are out of scope for v0

**Reference:** `spec:AST-112/DEC-17`
**Decider:** cixzhang, 2026-11-18 12:59:34 PT

Astryx React Native v0 covers the app's interface and its device features, so
push notifications and background work are out of scope for v0, and an app
gets them from its host platform or a third-party SDK.

### DEC-18 — Astryx Stage and Preview are separate tools

**Reference:** `spec:AST-112/DEC-18`
**Decider:** cixzhang, 2026-11-18 12:54:00 PT

Astryx Stage and Preview in the Astryx app are separate tools outside Astryx,
and Astryx specs, releases and docs don't require them.

### DEC-19 — The contracts are internal and built into each package

**Reference:** `spec:AST-112/DEC-19`
**Decider:** cixzhang, 2026-11-18 13:23:06 PT

Each package stays self-contained while every platform derives from one
contract. The contracts are a private workspace package, `packages/contracts`,
never published: Core's and React Native's types build them in, and the
generated Swift and Kotlin are committed with a CI drift check, so no published
package depends on it and web pages gain 0 bytes. `@astryxdesign/native` is
deprecated, since the shared contracts replace it.

Amended 2026-12-01 (**Decider:** `cixzhang`): contracts are generated only for
consumers that exist today, so only the Swift is generated and committed now.
Kotlin generation and its drift check wait for an Android package
(`spec:AST-082` DEC-7).

Superseded by `spec:AST-149` DEC-4 (2026-12-18), which generates the contract
props types into each target package, and by `spec:AST-149` DEC-1
(2026-12-16), under which generated Swift and Kotlin are built at install and
pack and never committed.

### DEC-20 — NavigationStack starts in the React Native lab

**Reference:** `spec:AST-112/DEC-20`
**Decider:** cixzhang, 2026-11-18 13:06:03 PT

Web's `NavigationStack` is still in Lab, so the React Native `NavigationStack`,
with `Screen`, `useScreenScrollProps()`, and the stack navigator, starts in the
React Native lab under `./unstable/*` and moves to `./navigation` when web's
`NavigationStack` leaves Lab.

### DEC-24 — No unstable entries while the package is in lab

**Reference:** `spec:AST-112/DEC-24`
**Decider:** imdreamrunner, 2026-12-14

While the package is in lab, every entry already may change in any canary, so
a separate unstable entry inside it says nothing more and treats like
components differently: web's `TabBar` is in Lab too, and the React Native
tabs sit in `./navigation` with the rest of the router. So while the package is
in lab it has no lab folder and no `./unstable/*` entry, and the stack
navigator is exported from `./navigation`. The web-parity rule applies once the
package leaves lab, and then covers the React Native counterpart of every
component in web's Lab alike (FR23). For the time the package is in lab, this
decision supersedes DEC-20.

### DEC-25 — UI capabilities ship as opt-in capabilities

**Reference:** `spec:AST-112/DEC-25`
**Decider:** imdreamrunner, 2026-12-15

The platform API is a complete native UI toolkit, so an app finds in one
package every native view and every device feature that Astryx owns and that
an app's interface uses. A UI capability that Astryx owns and that no Astryx
component or `create` template uses therefore ships in the package as an
opt-in capability, which an app links only when it opts in. Of the native code
Astryx owns, only code that serves no interface stays out of the package, in a
module package of its own (FR20); native code an app adds beside the package
stays the app's (FR4). DEC-16 keeps its rule that the
package ships every native piece Astryx's components and templates use.

## Open questions

- **OQ2 — What is the shared contracts' source-of-truth form?**
  (`human-api`) The contract props types are generated into each target
  package (`spec:AST-149` DEC-4); the form their source takes is open.
  Options: a language-neutral schema, from which TypeScript, Swift, and Kotlin
  are generated; TypeScript, from which Swift and Kotlin are generated; or the
  spec blocks that `spec:AST-149` FR1 generates the types from.
- **OQ3 — How does the package ship the contracts' generated Swift and
  Kotlin?** (`checkable`) Options: as source inside the platform layer, which
  the app's native build compiles; or as a prebuilt library per platform.
- **OQ7 — Where does a React Native–only component with no Core counterpart
  start?** (`human-api`) Options: in the React Native lab under `./unstable/*`,
  graduating once it has a Core contract; or in Core's Lab package with a core
  contract first.
- **OQ8 — Where do `@astryxdesign/native`'s non-contract parts live after its
  deprecation?** (`human-api`) The native theme definition
  (`defineNativeTheme`), the Swift binding, the public `ios`, `android`,
  `macos`, and `windows` type conditions that consumer configuration depends
  on (`spec:AST-082` FR5), and the `shared` condition (`spec:AST-082` FR6) need a published home once the contract props types are generated into each
  target package (`spec:AST-149` DEC-4). Options: a new
  published native package; `@astryxdesign/core`; or each platform package.
