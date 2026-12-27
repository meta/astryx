---
schema_version: 1
template_version: 3
kind: architecture
id: architecture:component-import-boundaries
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-11-10
owners: [cixzhang]
applies_to: [packages/core/src/, packages/lab/src/]
verified_by:
  [
    scripts/touch-support-bundle.test.mjs,
    scripts/lazy-sheet-bundle.test.mjs,
    scripts/core-single-bundle.test.mjs,
    scripts/check-component-import-boundaries.mjs,
    scripts/check-component-import-boundaries.test.mjs,
  ]
deciding_specs:
  [
    spec:AST-116/DEC-12,
    component:Timestamp/DEC-1,
    component:BottomSheet/DEC-5,
    component:List/DEC-8,
    module:SelectableCard/labelField/DEC-1,
  ]
---

# Component import boundaries architecture

<!-- Describe the system, not the project: present tense, what it does. No proposals, history, pull requests, or research in the record; see docs/contributing/spec-writing.md and report its rubric results in the pull request. -->

<!-- review-applicability:v1 -->

```json
{
  "scope": "global",
  "concerns": {
    "deferred-load": {
      "names": ["createModuleLoader"],
      "patterns": [
        "(?<!typeof\\s)\\bimport\\((?!\\s*['\"`][^'\"`]*['\"`]\\s*\\)\\.[A-Z])",
        "(?<![\\w.])(?:React\\.)?lazy\\("
      ],
      "claims": ["INV1", "INV11", "DEC-6"]
    }
  }
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Governing contract      | None. No prop, type, or behavior a person sees changes; each surface's own record keeps what it shows and when.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| System behavior         | A public import carries what renders without interaction. Core loads its modules statically and cuts a module's cost before it defers its load. Only the surfaces INV1 lists load on demand: tooltips and layers that are not immediately visible, on first intent or at a moment their own record names (INV1–INV6). Core adds no other deferred load: none that waits for the first paint or for idle time, and none on intent, except `Item`'s deprecated swipe `import()` until CLN-0025 (INV1, INV11, DEC-6). Lab's emoji data `import()` is outside this scope: INV11 governs Core modules. A load through the shared module loader that fails is caught, and the `fallback` its loader call passes renders (INV6, DEC-8). Opt-in capabilities are reachable only through their own import (INV7). A failing check holds both per entry (INV9, DEC-3).                                                                                                                                                                                                   |
| End-user impact         | A page carries a listed layer's code only after intent or at a moment its own record names, and no capability it does not import. A page that does not import a feature's module carries none of its code: a Table that never windows carries no windowing code. The first open of a listed layer surface can wait for its module; the trigger, its name, and focus are there before it loads. When the module fails to load, the page keeps working: the trigger works without its surface, or a static fallback shows content a person must see (INV6).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Builder impact          | A component author imports Core modules statically. A large feature goes in its own module (INV7); an optional feature inside a component stays within 0.3 KB gzip where it is unused (INV10). Only the surfaces INV1 lists use the shared module loader. An app that wants to split its code wraps Core components in `React.lazy` and `Suspense` itself. A load-timing problem is solved by cutting cost first; only a tooltip or a layer that is not immediately visible may instead load on demand, by joining INV1's list (INV1, INV11, DEC-6). The check names the import chain that breaks a boundary.                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Compatibility/readiness | Additive and internal: no public API changes. Current-state impact lists today's crossings; the allowlist records each one until it is fixed.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Review checks           | Reject a static import of a listed surface's module (INV1) or a capability module from a public import outside the allowlist; any Core component's static import of the Tooltip or HoverCard path for its own tooltip or card passes (system model): Tooltip's static part is its trigger contract (INV1); a static import of another surface's module that exceeds INV10's budget with no allowlist row; an `import()`, `React.lazy`, or module-loader call in Core outside INV1's list, apart from `Item`'s deprecated swipe `import()`, kept until CLN-0025 removes it in 0.8.0; see INV11; a load through the shared module loader whose failure reaches an error boundary, an unhandled rejection or the page, or whose loader call passes no `fallback` (INV6); a load that waits for the first paint or for idle time, unless it is a listed surface's load at a moment its own record names; an `import()` of a touch module; a listed surface whose trigger loses its ARIA wiring, focus, or an early intent across the load; a layout shift on load. |
| Governing rules         | DEC-1 (narrowed by DEC-6), DEC-2, DEC-3, DEC-6, DEC-7, DEC-8; `module:LayerProvider/moduleLoader`; `architecture:react-component-runtime` INV13; `architecture:component-style-authoring` INV6; `spec:AST-080` DEC-5; `spec:AST-013` FR9.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

This table is a review projection; the body below is authoritative.

## Purpose

A public import of a component costs every page that uses it, whether or not a
person interacts with it. This record says which modules a public import may
reach eagerly. It keeps a capability nobody turned on out of the import (INV7), holds an
unused optional feature to 0.3 KB gzip (INV10), and lets only the surfaces
INV1 lists wait for intent.

## System model

Three kinds of code meet in a component's import:

- **Base code** renders what a person sees without interacting: the text, the
  button, the rows, plus the trigger contract of any surface the component
  offers.
- **A surface revealed by interaction** renders only after a person hovers,
  focuses, presses, or opens something: Tooltip, the truncation tooltip of
  Text and Heading, HoverCard, Popover and its sheet, DropdownMenu and
  ContextMenu menus, and any other layer a trigger opens. Its **surface
  module** holds the code only it needs: its layer, positioning, dismissal,
  content, and its own gesture glue; ContextMenu's trigger keeps its layer,
  its press-outside dismissal and its long press (INV1). Most surfaces load statically with their
  trigger. Only the surfaces INV1 lists load on demand, with two
  exceptions: `Item`'s deprecated `Swipe/SwipeActionsLayer` `import()`,
  kept until CLN-0025 removes it in 0.8.0 (INV11), and Lab's emoji data
  load, which is outside Core (INV1).
- **An opt-in capability** is behavior a caller turns on by importing and
  passing something: Table row virtualization and the shared windowing
  module (`architecture:list-windowing`), other Table plugins, `createSwipe`,
  `useSnapPaging`, and the Markdown remark adapter. Its **capability module**
  holds the code only it needs.

An **entry** is one public import, built with the esbuild options of the
pull-request size report (`.github/scripts/lib/component-size.js`): minified
ESM for the browser, code splitting on, production mode, and CSS left out.
The build makes React, React DOM, and StyleX external, which the size report
does not, so an entry's size counts only the code Astryx ships. The entry
chunk and every chunk it imports statically are eager. `import()` targets are
lazy. Sizes are gzip at the default level, and 1 KB is 1,024 bytes
(`architecture:component-style-authoring` INV6).

A **crossing** is the first static import, on a path through an entry's eager
graph, from a module of base code into a surface module or a capability
module. A static import of a touch module from a base module that defers a
surface is a crossing too (INV8). The walk stops at a crossing, so imports
inside a surface's or a capability's own graph are not crossings. Each pair
of a base module and the module it first crosses into is one crossing and
one allowlist row. A module that an `import()` targets is a surface module.

A surface folder, such as `Tooltip/`, `HoverCard/` or `ContextMenu/`, holds
surface modules only for the surfaces INV1 lists. A static import is the
default for every Core module (DEC-6). Any Core component may import the
Tooltip or HoverCard path statically for its own tooltip or card, and Table
imports the cell context menu statically. These crossings are allowed:
INV10 budgets each one where it is an optional feature. The check labels
their allowlist rows INV1 (INV9 gap), and the Current-state impact section
holds each one's INV10 cost.

Some modules in a surface or capability folder are base code: the trigger
contract a surface folder keeps for base imports
(`Tooltip/tooltipPresentInterest`, `Tooltip/tooltipTrigger`,
`Tooltip/tooltipDescription`, `Tooltip/tooltipIntentRecorder`,
`Layer/layerScopedContext`, `Layer/layerPositionMarker`), and a capability's own import (a Table plugin's folder index and the modules it
re-exports, and `SnapPaging/SnapPaging`). INV7's wiring lives in base code:
the component's own modules or the capability's own import. A wiring module
such as the Table's `tableColumnWindowing` stays base code while it imports
no engine code; its first static import of engine code is a crossing. A
virtualization hook carries its window in the capability value, so only the
hook's own import reaches the engine.

A tooltip's trigger part is `Tooltip/tooltipTrigger`: `useTooltip` as Core
components import it. It holds the trigger's ids, renders the hidden
description (`Tooltip/tooltipDescription`) and records the first
interaction. Text's truncation tooltip and the trigger part record that
interaction through one shared recorder, `Tooltip/tooltipIntentRecorder`,
which holds the rules a mounted tooltip uses for a hover, a completed tap and
focus. `Tooltip/tooltipPresentInterest` holds only the recorded interaction
that the loaded layer reads, so the rules that record it live in the
recorder.

The shared module loader (`utils/moduleLoader.ts`, `createModuleLoader`) holds
one pending load per module, caches a success, and resets after a failure. It
catches a failed load, and the host renders the `fallback` its loader call
passes (INV6).
`module:LayerProvider/moduleLoader` owns its contract.

## Boundaries and invariants

- **INV1 — Only listed tooltips and layers that are not immediately visible load on demand.** These surfaces load on demand. In Core: Timestamp's
  details card; ProgressBar's mark tooltips; the date range picker's popover Calendar and its touch counterpart, DateRangeInput's touch sheet (DEC-6); MobileNav's drawer; the touch sheets of DropdownMenu and
  ContextMenu, which share one menu sheet; ContextMenu's menu, its rows with
  their keyboard, pointer and dismissal handling, in both presentations; the sheets of Selector and
  MultiSelector, which share one selector sheet; the sheet presentations
  of Popover, Tokenizer, and PowerSearch; the toast viewport, with its
  cards and its swipe, which loads on the first toast or once the page has
  loaded and the browser is idle (`component:Toast` FR16); and every Core
  tooltip's layer and trigger behavior (`Tooltip/useTooltip`). The tooltip
  layer loads at the trigger's first intent (INV2) or at `show()`, and then
  answers the tooltip's first hover, focus, completed tap, `show()` or open
  request. The trigger's ids, intent listeners and hidden description load
  with the trigger (`component:Tooltip` AR1, PR2). In Lab: MediaPlayer's marker popover. These are the long-standing layer surfaces, the touch sheet that DEC-6's third amendment adds beside the popover Calendar, the tooltip layer that its fourth amendment admits, and ContextMenu's menu, which joins under the same amendment. Every other Core module loads statically, HoverCard code
  included. Text's truncation tooltip path loads statically too: the
  truncation tooltip of Text and Heading, the cut-text tooltip of Button and
  TableHeaderCell, and Lab's LineClamp (DEC-6). Only its tooltip's layer
  loads on demand, as every Core tooltip's layer does. The one exception is
  `Item`'s deprecated swipe path, which keeps one `import()` until CLN-0025
  removes it in 0.8.0; see INV11. A load-timing problem
  is solved by cutting cost first (INV11). A tooltip, or a layer that is not
  immediately visible, may join this list once cutting its cost has been
  weighed: the pull request that adds its load names the surface here and
  reports the payload work it weighed first (DEC-6, fourth amendment). No
  other module joins the list.
  INV11 governs Core modules; a Lab module's own data load, such as the
  emoji picker's data, is outside it. For a surface on this list, a public import reaches the
  deferred surface module only through `import()` behind the shared module
  loader or `React.lazy`; any Core component may import the same
  Tooltip or HoverCard module statically for its own tooltip or card (system
  model, INV10). The eager part of such an entry holds only
  the trigger contract: the ARIA attributes and ids INV3 requires, the intent
  listeners, and the loader call. ContextMenu's eager part also holds its
  layer (the cursor anchor, the placement and the open state), the sheet's
  sub-menu path, the press-outside dismissal, the document's input-modality
  tracking, and its long-press recognizer with the touch gesture counter: a
  long press is the only way to open a context menu on iOS, which sends no
  `contextmenu` event, so the trigger recognizes the hold before the menu
  loads, and the dismissal and modality tracking must judge that same
  press. A module inside a lazily loaded graph
  imports Core modules directly, never through a barrel
  (`scripts/core-single-bundle.test.mjs`). The list grows only by the rule above: a tooltip or a layer that is not immediately visible joins it in the pull request that adds its load, which reports the payload work first (DEC-6, fourth amendment).
  Every other surface, apart from Item's deprecated swipe layer above, loads
  statically with its trigger, and INV10 holds its cost where it is unused.
- **INV2 — Intent starts the load.** For a surface INV1 lists, the load
  starts at the trigger's first `pointerenter` from a mouse or pen, `focus`,
  `pointerdown` from any pointer, or open request (a controlled open, a
  keyboard shortcut, a context-menu invocation). The listeners use native
  events only; they recognize no gesture, apart from ContextMenu's long press
  (INV1). A tooltip's trigger part is the other exception: it records a
  completed tap through the shared tap recognizer (INV8), so the loaded layer
  can answer that tap. Its load still starts at the `pointerdown`. A listed
  surface's own record may
  start the load earlier, at a moment after the page's first render that the
  record names, such as a field that resolves to its sheet presentation, the
  page's first paint, or idle time. A surface's load at idle time starts
  through `lazyLoadWhenIdle` (`utils/lazySurface`), which waits for the
  page's own load and then for idle time (DEC-7). Outside a moment its own
  record names, no load waits for the page's first paint or for idle time
  (INV11, DEC-6). A load never starts during server render or the render that
  hydrates server markup (`spec:AST-013` FR9).
- **INV3 — The trigger contract is complete before load.** The trigger's
  role, accessible name, and tab stop, and the ARIA its own record gives its
  closed state, are in server and hydrating markup and do not change when the
  module loads. That ARIA differs per trigger: `component:Timestamp` AR3
  gives its `time` no `aria-haspopup` or `aria-expanded` and sets
  `aria-controls` only while the card is open, as
  `component:DropdownMenuSubMenu` FR1 does for its surface. Every ARIA
  reference names an element in the document. A
  description a surface supplies (a tooltip on an icon-only button) is in the
  base markup as hidden text before load, or the trigger carries no reference
  to it. Focus stays where it is across the load, and the load remounts no
  content (`architecture:layer-runtime`, layer content boundary;
  `component:Timestamp` FR6).
- **INV4 — An intent made before load is honored once.** The latest intent
  made before the module loads is held and replayed once when it loads, by
  the surface's own rules. A hover waits the surface's delay, counted from the
  pointer's entry. A tap or open request opens at once. A focus opens only if
  focus is still on the trigger. A later intent replaces a held one
  (`architecture:interaction-modality` INV8). Leaving, blurring, a scroll, or a
  press elsewhere before load drops a held hover or focus. A replayed intent
  arms the surface's dismissal as the same intent does on a loaded surface.
- **INV5 — The load moves nothing.** Loading changes no box in the page: the
  trigger's size, position, and content are the same before and after. No
  closed surface paints during the load. The surface paints in the top layer
  or in a slot whose size is reserved before load. Nothing shows a false
  state (`spec:AST-013` FR9).
- **INV6 — A failed load leaves the page working.** When a deferred module
  loaded through the shared module loader fails to load, the loader catches
  the failure: it reaches no error boundary and raises no unhandled rejection
  or uncaught page error. The `fallback` the loader call passes then renders
  in the surface's place (`module:LayerProvider/moduleLoader` FR3). A `null`
  fallback renders nothing: the trigger and the page stay mounted and
  operable, the held intent is dropped, and any native behavior the trigger
  suppressed returns (the browser's own context menu). Development builds
  warn once per loader. A later intent asks the loader again, and the
  fallback renders until a load succeeds. The loader asks by itself at no
  other time; a surface's own record may name more asks, as
  `component:Toast` FR16 names timed and reconnect retries for its viewport
  (DEC-8). Whether an ask fetches the chunk again is the browser's, so a
  later intent recovers only where the engine fetches a failed URL again: in
  a build that loads chunks as native ES modules, Chromium 159 and WebKit
  27.2 fetch it again and the surface recovers, while Chromium 149, Firefox
  151 and WebKit 26.5 keep the failed module for that URL, so the fallback
  renders until the page reloads. A surface that loads through DEC-7's
  lazy-surface boundary gets the behavior that boundary gives (DEC-7). Any
  other deferred load keeps the trigger and the page mounted, drops the held
  intent, warns once in development, and imports again at a later intent.
- **INV7 — Opt-in capabilities are reachable only through their own
  import.** A capability's code lives in modules that only its own public
  import (its hook, constructor, or plugin factory) reaches. The component it
  extends imports none of them, statically or with `import()`. The component
  reaches the capability through the value the caller passes or through an
  implementation the capability's import registers. An entry that does not
  import the capability carries at most 0.3 KB gzip of its wiring: identity
  checks and the branch that reads the registration. This is the route
  `architecture:public-component-api` INV19 gives a large feature, as
  `createSwipe` (`spec:AST-057` FR10) and `useSnapPaging`
  (`component:Carousel` FR8) take it. `architecture:list-windowing` owns the
  windowing module itself (INV1); this record owns which imports carry it.
- **INV8 — A deferred surface takes touch code from the shared touch
  modules.** A surface module that needs touch behavior imports the shared
  internal touch modules statically (`architecture:react-component-runtime`
  INV13). The bundler keeps one copy per page, whether a base import or a
  loaded surface brings them. `import()` targets a surface module, never a
  touch module. Apart from the tap recognizer that a tooltip's trigger part
  shares with Text's truncation tooltip (INV2), and ContextMenu's trigger,
  which keeps its long-press recognizer and the gesture counter statically
  (INV1), INV2's listeners recognize no gesture, so a base import that defers
  its surface carries no other touch code for it. Telling a tap from a
  scroll belongs to the loaded surface, which reads the `click` that follows
  a tap.
- **INV9 — A check holds the boundaries per entry.** A CI check builds each
  entry in the entry list (Text, Heading, Button, IconButton, Link, Table,
  List, CheckboxList, Selector, DropdownMenu, and each entry an owner adds)
  and walks its eager graph. For Text, Heading, Button, IconButton, Link and
  Table, it finds every crossing the entry reaches and names the import chain
  that brings each one. The crossings of List, CheckboxList, Selector and
  DropdownMenu are not checked against the allowlist; the "Must not reach"
  table below holds them.
  A crossing listed in the allowlist below passes, with its gzip cost
  printed. A crossing not listed fails (DEC-3), except a crossing the system
  model allows: a Core component's static import of the Tooltip or HoverCard
  path for its own tooltip or card, or
  Table's static cell context menu. INV10
  holds that import's cost, and it passes without a row. A listed crossing that no
  longer occurs fails until its row is removed. The check also prints each
  entry's eager gzip size, base against head. Adding a row to the allowlist
  needs the owner's approval in this record.

  The check also holds each entry's whole eager graph, crossings included,
  against the "Must not reach" table below. It fails when an entry reaches a
  module its row lists, names the chain that brings it, and prints that
  module's gzip cost to the entry. Against the base, it reports each row, row
  entry or module a pull request removes.

- **INV10 — An optional feature costs nothing where it is unused.** An
  optional feature is behavior a caller turns on through a prop, an option or
  a plugin, that is off by default, and that is not part of a family contract
  every member carries. A field's `status`, with its on-field status icon, is
  such a contract (`family:input-fields` FR8 sets the placements every member
  offers, and `component:TextInput` FR9 the icon they show), so every field
  that takes it loads the icon with the field, as TextInput does. TextInput,
  NumberInput, TextArea, FileInput, the date and time inputs,
  ComplexSelector, Tokenizer, Typeahead and PowerSearch draw the icon with the
  shared `useInputStatusIcon` hook; Selector and MultiSelector draw their own.
  A field that moves focus to
  its input on a press anywhere in it (Tokenizer, Typeahead) tells a press on
  the status info-tip from other presses with Core's internal
  `hooks/statusButtonPress`, so the tip keeps focus. An optional feature adds at most 0.3 KB gzip (KB as the
  boundary check prints it, 1,024 bytes) of
  first-load JavaScript to a page that renders its component without it, the
  same wiring allowance as INV7. A larger feature takes INV7's route (its own
  import). It does not take a deferred load unless it is a tooltip or a layer that is not immediately visible, through INV1's list (INV1, INV11, DEC-6). A pull request that adds or grows
  an optional feature reports that page's first-load gzip delta. A pull
  request that grows a shared module reports the first-load gzip delta, for
  apps that do not use the new code, on the four reference pages. Each
  reference page is a production app bundle of the built packages that
  imports exactly these Core components: the docs page Text, Heading, Link,
  Card, Divider and List; the form page Button, IconButton, TextInput,
  CheckboxInput, Text, Heading and Card; the menu page DropdownMenu,
  ContextMenu, Button and Text; and the table page Table, Text and Button. A
  pull request whose shared module none of these pages reaches adds a page
  that imports a component that reaches it. Default behavior, CSS (`spec:AST-080` DEC-4 governs it),
  tests, stories, docs and generated files are outside this rule (DEC-5).

  Named entry: the shared theme lookup Spinner reads for a theme's `spinner`
  indicator (`Indicator/useThemeIndicator` through `theme/useTheme` and
  `theme/themeRegistry`) costs under 0.5 KB gzip on a page that renders only
  Spinner, and under 0.1 KB on one that renders only TreeList.
  It is not an unused feature: a page that renders an indicator a theme can
  replace uses theming, and the lookup is how the theme reaches it
  (`component:Indicator` DEC-1).

  Named entry: `usePopover`'s `tabBehavior: 'pageOrder'` costs under 0.5 KB
  gzip on a page whose popovers do not use it. It is an unused optional
  feature, and an engineering owner accepts its cost over the allowance
  (`spec:AST-116` DEC-12).

  Named entry: Timestamp's link (`href`) costs under 0.8 KB gzip on a page
  that renders only Timestamp, and under 0.3 KB on a page that also renders
  Link and Avatar. It is an unused optional feature, and an engineering owner
  accepts its cost over the allowance (`component:Timestamp` DEC-1).

  Named entry: AppShell's hidden-region code (`hiddenRegions`,
  `component:AppShell` FR19–FR21) loads with AppShell, TopNav and MobileNav
  on every page that renders them. On a page that hides no region it costs
  under 1.4 KB gzip with AppShell, TopNav and SideNav, under 3.4 KB with
  AppShell alone, under 0.6 KB with TopNav alone and under 0.5 KB with
  MobileNav alone. It is an unused optional feature, and the owner,
  `cixzhang`, accepts its cost over the allowance.

  Named entry: NumberInput's `isLoading` and `changeAction` cost under 1.1 KB
  gzip on a page that renders only NumberInput, and under 0.2 KB on a page that
  also renders TextInput. They are unused optional features, and the owner,
  `cixzhang`, accepts their cost over the allowance (`component:NumberInput`
  DEC-3).

  Named entry: BottomSheet's asking before a close (`renderConfirmation`, its
  wait at the peek and its confirmation layer) costs under 1.6 KB gzip on a
  page that renders only BottomSheet. It is a core BottomSheet capability that
  every sheet that edits a draft needs, so it ships with the sheet; the
  engineering owner accepts its cost, 2026-12-07 (`component:BottomSheet`
  DEC-5).

  Named entry: the lazy-surface boundary (`utils/lazySurface`), which keeps
  the page mounted when a surface that loads through `React.lazy` fails to
  import (INV6), costs at most 409 B gzip on a page that renders DropdownMenu
  or ContextMenu without its bottom sheet, on a page that renders Timestamp
  without its details card, and on the table page. The table page reaches it
  through the `Table/tableContextMenu` → `ContextMenu/ContextMenu` allowlist
  row (INV10)
  and through Tokenizer, which Table's filtering plugin uses. It is an unused
  optional feature, and an engineering owner accepts its cost over the
  allowance (DEC-7).

  Named entry: List's row tracker (`List/listLayoutTracker.ts`), which an
  `animatedLayout` handle's row motion uses, costs under 2.1 KB gzip on a page
  whose List or ListInput has no handle; ListInput reports its records through
  List's layout updates. It is an unused optional feature there, and an
  engineering owner accepts its cost over the allowance, so the shared handle
  carries no List code (`component:List` DEC-8).

  Named entry: TextInput's support for a SelectableCard `labelField` (the host
  read and a one-line field's trim at each size) costs under 0.4 KB gzip on a
  page that renders TextInput without a `labelField`. It is an unused optional
  feature, and an engineering owner accepts its cost over the allowance
  (`module:SelectableCard/labelField` DEC-1).

  Named entry: SegmentedControl's scrolling overflow (`overflow="scroll"`, its
  track reveal and the selected surface's slide while the track scrolls) costs
  at most 435 B gzip on a page that renders SegmentedControl without it, and at
  most 415 B on a page that renders DateTimeInput. It cannot sit inside the
  allowance: the reveal that scrolls only the track and the slide inside a
  scrolling track load with every SegmentedControl. Its own import (INV7)
  would replace the approved `overflow="scroll"` prop, and a track visible at
  first paint cannot load on demand (INV1). It is an unused optional feature,
  and the owner, `cixzhang`, accepts its cost over the allowance, 2026-12-23
  (`component:SegmentedControl`, Scrolling overflow).

  Named entry: Section's scroll region (`isScrollable`: the client component
  StackItem shares and its shared overflow observer) costs at most 3 KB
  gzip on a page whose only Core component is Section. Toolbar and the
  Selector sheet render Section's frame without it (a Toolbar page grows
  115 B), and the four reference pages render no Section. A server-rendered page that never sets
  `isScrollable` ships none of it. It is an unused optional feature, and the
  owner, `cixzhang`, accepts its cost over the allowance, 2026-12-24
  (`component:Section` DEC-1).

- **INV11 — Core defers no load outside INV1's list.** Outside INV1's list, a Core
  module reaches every module it uses through a static import. Core has no
  `import()`, `React.lazy`, or shared module-loader call outside that list.
  No Core module load waits for the page's first paint or for idle time,
  except a listed surface's load at a moment its own record names (INV2), and
  no module outside the list loads on intent. A feature keeps its cost down by
  slimming: it lives in its own module, which a page that does not import it
  does not pay for (INV7), or it stays within INV10's allowance. An app that
  wants to split its code wraps Core components in `React.lazy` and
  `Suspense` itself; Core does not split code for the app. One exception:
  `Item`'s deprecated swipe path keeps one `import()` of its gesture code
  until CLN-0025 removes it in 0.8.0 (`spec:AST-057` DEP-0017, FR10;
  `architecture:react-component-runtime` INV13). A load-timing problem is
  solved by cutting cost: a per-module gzip breakdown, removing
  duplication and unused code, smaller implementations, and splitting
  shared modules. Deferring a load is not the first tool: only a tooltip or
  a layer that is not immediately visible may load on demand, and only by
  joining INV1's list (DEC-6, fourth amendment).

### Allowlist

| Crossing (base module → module it imports statically) | Entries that reach it                          | Cost, gzip                  | Invariant  | Row leaves when                                                                                                         |
| ----------------------------------------------------- | ---------------------------------------------- | --------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------- |
| `Text/TruncationTooltip` → `Layer/gestureCounter`     | Text, Heading, Button, IconButton, Link, Table | 1.4 KB (Text, Heading)      | INV1, INV8 | Text's truncation tooltip path loads statically, so its touch code serves no deferred surface                           |
| `Tooltip/tooltipTrigger` → `Layer/gestureCounter`     | Button, IconButton                             | 0.0 KB (Button, IconButton) | INV1, INV8 | a tooltip's trigger part no longer recognizes the tap that loads its layer (INV1, INV8)                                 |
| `Link/Link` → `Tooltip`                               | Link                                           | 3.7 KB                      | INV1       | Text's truncation tooltip path stops loading the Tooltip component on demand (INV11 gap), so the component is base code |
| `Table/tableContextMenu` → `ContextMenu/ContextMenu`  | Table                                          | 29.6 KB                     | INV10      | cells without actions reach no menu module                                                                              |

Costs are the check's own printout in CI: each crossing's removal from the
entry with every other crossing kept, in the entry build above. A local run
on another platform or Node version can print gzip sizes a few tenths of a KB
apart. Rows share modules, so they do not add up. The truncation tooltip's touch code costs Button,
IconButton, Link, and Table nothing on its own, because another of their
crossings brings the same module. Table carries 70.2 KB eager.

### Must not reach

Each row names modules an entry never reaches eagerly, because they belong to
an optional feature the entry does not turn on (INV10). A module ending in `/`
names a folder; any other name covers that module and the folder of that
name. A folder match leaves out the base modules that live in surface folders
(INV1). A row names only modules that exist in the source. A row joins the table only when it holds on `main`. Removing a row, or
an entry or a module from one, needs the owner's approval in this record, as
an allowlist row does.

| Entry                  | Modules it must not reach eagerly (under `packages/core/src`) | Owning optional feature                         | Invariant | Since      |
| ---------------------- | ------------------------------------------------------------- | ----------------------------------------------- | --------- | ---------- |
| Text, Heading          | `gestures/`                                                   | Touch gestures (drag, swipe, pan, long press)   | INV10     | 2026-11-14 |
| Text, Heading          | `motion/animator`                                             | The motion animator (animated presentation)     | INV10     | 2026-11-14 |
| List, CheckboxList     | `List/listReorderEngine`                                      | Reordering (`createReorderable`)                | INV10     | 2026-11-14 |
| List, CheckboxList     | `gestures/`                                                   | Touch gestures (reorder drag, swipe actions)    | INV10     | 2026-11-14 |
| Selector, DropdownMenu | `gestures/`                                                   | Touch gestures (drag-to-dismiss sheets, swipes) | INV10     | 2026-11-14 |
| Table                  | `hooks/useMenuPress`, `Layer/inputHold`                       | Cell context menus (`contextMenuActions`)       | INV10     | 2026-12-16 |

## Current-state impact

- INV10 gap: Text's and Heading's imports carry the shared touch tap
  recognizer (`useTapRecognizer` in `Layer/gestureCounter`) through the
  truncation tooltip, 1.4 KB gzip each, on pages whose text never
  truncates. The crossing is an allowlist row (INV1, INV8), not one of the
  system model's allowed crossings. This 1.4 KB is over INV10's allowance on
  a page that renders only Text. Button, IconButton, Link, and Table reach it the same way
  through Text.
- INV10 gap: Button's and IconButton's imports reach the tooltip trigger
  part (`Tooltip/tooltipTrigger`), 2.3 KB gzip, with or without a `tooltip`
  prop. The tooltip's layer loads on demand (INV1).
- INV10 gap: Link's import reaches the Tooltip component and its trigger
  part, 3.7 KB gzip, with or without a `tooltip` prop. The tooltip's layer
  loads on demand (INV1).
- INV10 gap: Table's import reaches the cell context menu's trigger,
  29.6 KB gzip, for cells with no actions, while `component:TableCell` PR1
  says a cell without actions reaches no menu module. The menu itself loads
  on demand (INV1).
- INV3 gap: no record says how a tooltip's description reaches assistive
  technology before its surface loads, for the triggers whose tooltip is
  their description.
- INV6 gap: a menu holding an essential action has no path to that action
  when its module fails to load (`architecture:interaction-modality` INV7):
  no menu renders a `fallback`.
- INV6 gap: after a failed import, ProgressBar's mark tooltip does not load
  again until the page reloads.
- INV6 gap: Text's truncation tooltip, the cut-text module, PowerSearch's
  value-only matches, and Lab's EmojiPicker data drop a failed load with no
  development warning.
- INV9 gap: the check does not measure INV7's wiring allowance. An entry's
  wiring for a capability it does not import can exceed 0.3 KB gzip, and the
  check does not fail.
- INV9 gap: the check holds no capability boundary for swipe recognition,
  which has no module of its own.
- INV11 gap: some Core modules load code on intent or at first use outside
  INV1's list: PowerSearch's value-only matches. Text's truncation tooltip
  path loads the Tooltip module on demand: once text is truncated, and
  after the first paint for text that measures on interest. The cut-text
  module loads after the first paint.

- INV2 gap: Timestamp's details card and ProgressBar's mark tooltips render
  a `React.lazy` component with no intent gate, so their import starts at
  render, server render and hydration included.
- INV2 gap: a Popover with a render-function trigger, whose presentation
  resolves to the sheet, mounts the closed sheet at render, so the BottomSheet
  module loads with no intent. The trigger's `aria-controls` always names
  the sheet, so the sheet stays in the document, and `component:Popover`
  DEC-8 names no such moment.
- INV9 gap: the check does not fail when a module newly calls an existing
  module-loader function, which starts a listed load from a new place, or when
  a change adds an `import()` together with its own `DEFERRED_LOADS` row; it
  reports that row against the base for review, and review decides it. It treats every module in
  its seven surface folders as a surface module, except the base modules
  the system model names (`Tooltip/tooltipPresentInterest`,
  `Tooltip/tooltipTrigger`, `Tooltip/tooltipDescription`,
  `Tooltip/tooltipIntentRecorder`, `Layer/layerScopedContext`,
  `Layer/layerPositionMarker`). The seven folders are `Tooltip/`, `HoverCard/`,
  `Popover/`, `DropdownMenu/`, `ContextMenu/`, `BottomSheet/`, and `Layer/`.
  It labels the allowed Tooltip-path and cell-menu crossings INV1, not
  INV10, and it fails an allowed crossing that has no row. The bundle and
  after-paint tests expect the deferred loads.

## Change coupling

Review against this record when a change:

- adds or alters a static import from a public import's graph to a surface
  module or a capability module;
- adds an `import()`, a `React.lazy` call, a module loader, or an intent
  listener that starts one (INV11 allows none in Core outside INV1's list,
  apart from `Item`'s deprecated swipe `import()`, kept until CLN-0025 removes it in 0.8.0; see INV11);
- adds or changes a deferred load's `fallback`, or the shared module
  loader's handling of a failed load (INV6);
- adds a surface revealed by interaction, or an opt-in capability; or
- adds or removes an entry, an allowlist row, or a "Must not reach" row.

## Owning code

- `packages/core/src/utils/moduleLoader.ts` — the shared module loader
  (`module:LayerProvider/moduleLoader`).
- `packages/core/src/Text/TruncationTooltip.tsx` — the truncation tooltip's
  intent tracking and load.
- `packages/core/src/Tooltip/`, `packages/core/src/HoverCard/`,
  `packages/core/src/Popover/`, `packages/core/src/DropdownMenu/`,
  `packages/core/src/ContextMenu/` — surfaces and their triggers.
- `packages/core/src/Table/plugins/` — Table's opt-in capabilities.
- `.github/scripts/lib/component-size.js` — the esbuild options and gzip
  measure INV9's entry build shares with the size report.

## Deciding specs

### DEC-1 — Surfaces revealed by interaction load on first intent

**Reference:** `architecture:component-import-boundaries/DEC-1`
**Decider:** `cixzhang`, `2026-11-09`

> "any tooltips, hovercards, and layers that appear on interaction should be
> lazy loaded"

Most people never open most surfaces on a page, so their code loads when a
person shows intent, and an intent made while it loads still counts (INV1–INV6).
This defers a surface, not a touch primitive: touch code stays in the shared
touch modules that `spec:AST-080` DEC-5 requires, imported statically by the
surface that uses it (INV8).

Rejected: loading each surface with its trigger, because every page pays for
surfaces people never open.

Amended for tooltips and hover cards by DEC-4. Narrowed by DEC-6: the rule
covers only the surfaces INV1 lists. A tooltip or a layer that is not
immediately visible joins them in the pull request that adds its load, which
reports the payload work first (DEC-6, fourth amendment).

### DEC-2 — Opt-in capabilities ship only through their own import

**Reference:** `architecture:component-import-boundaries/DEC-2`
**Decider:** `cixzhang`, `2026-11-09`

The window is an import of the virtualizer, so people pay for it only when
they virtualize. A caller who does not import a capability carries none of it (INV7).

Rejected: loading a capability with `import()` from the component, because
the capability then goes live only after the component paints and needs an
exception to `architecture:react-component-runtime` INV13 (`spec:AST-057` DEC-8).

### DEC-3 — A failing check holds the boundaries, with an allowlist of today's crossings

**Reference:** `architecture:component-import-boundaries/DEC-3`
**Decider:** `cixzhang`, `2026-11-10`

> "a failing check now, with a recorded allowlist of today's crossings until
> each is fixed" — Owner decision, 2026-11-10 (Cindy)

The check fails on any crossing not in the allowlist. Each crossing that
exists today is a row in the allowlist, and its row leaves when its fix
lands; a row whose crossing no longer occurs fails (INV9). A new crossing
cannot merge, and no change is blocked by a crossing already listed.

Amended by DEC-6: the static Tooltip-path and cell-menu crossings that the
system model allows pass without a row. INV10 holds their cost (INV9).

Rejected: a warn-only check that starts failing per entry once its rows are gone, because a new crossing can merge while its entry only warns.
Rejected: rules held by review alone, because a crossing shows only in the built import graph, not in the changed lines.

### DEC-4 — Tooltip and hover-card code loads after first paint on every page

**Reference:** `architecture:component-import-boundaries/DEC-4`
**Superseded by:** `architecture:component-import-boundaries/DEC-6`, `2026-12-02`
**Decider:** `cixzhang`, `2026-11-13`

> "After first paint, on every page" — Owner decision, 2026-11-13 (Cindy)

Tooltip and hover-card code loads in the background once the page has painted,
so the page shows first and the first hover usually finds the code already
loaded. This covers every Tooltip surface, including the truncation tooltip of
Text and Heading and the `tooltip` of Button and Link, and the HoverCard
surface. No input starts the load sooner or hurries it. A hover during the
loading window still waits the surface's hover delay, counted from the
pointer's entry, and shows when the load lands if the pointer is still on the
trigger, or at the next hover (INV2, INV4). Other surfaces keep DEC-1.

Rejected: loading on the first hover or focus, because the first hover then
waits for the fetch.
Rejected: loading with the page, because every page pays for code before
anyone hovers.

Superseded by DEC-6, which changes each tooltip clause above: no tooltip
code outside INV1's list waits for the first paint, and a listed tooltip
loads at its first intent or at a moment its own record names (INV2); the
`Tooltip` and `HoverCard` surfaces
outside INV1's list load statically, every component's own tooltip
included; and Text's truncation tooltip path loads statically with the
page (DEC-6 and its second 2026-12-03 amendment).

### DEC-5 — Unused optional features cost almost nothing

**Reference:** `architecture:component-import-boundaries/DEC-5`
**Decider:** `cixzhang`, `2026-11-13`

> "Both rules" — Owner decision, 2026-11-13 (Cindy), on the size rules for
> unused features and shared behavior code

An app pays for an optional feature only when it uses it, and pays the least
the feature can cost. A prop, option or plugin that is off by default, and that
no family contract makes part of every member, adds no more than INV7's
wiring allowance to a page that does not turn it on, and a
growing shared module states what it costs the apps that do not use the new
code (INV10).

Rejected: keeping public-component-api INV19's advice to weigh resource cost,
without a budget or a report, because a feature's cost to other apps then
stays invisible.

Amended: `spec:AST-116` DEC-12 accepts one optional feature over this
allowance, `usePopover`'s `tabBehavior: 'pageOrder'`. INV10 names it.

Amended: `component:Timestamp` DEC-1 accepts Timestamp's link (`href`) over
this allowance. INV10 names it.

Amended: `component:BottomSheet` DEC-5 accepts BottomSheet's asking before a
close over this allowance. INV10 names it.

Amended: DEC-7 accepts the lazy-surface boundary over this allowance. INV10
names it.

Amended: `component:List` DEC-8 accepts List's row tracker over this
allowance. INV10 names it.

Amended: `module:SelectableCard/labelField` DEC-1 accepts TextInput's support
for a SelectableCard `labelField` over this allowance. INV10 names it.

### DEC-6 — Core loads statically; only listed tooltips and layers that are not immediately visible load on demand

**Reference:** `architecture:component-import-boundaries/DEC-6`
**Decider:** `cixzhang`, `2026-12-02`

> "Yeah maybe we focus on skimming instead and remove all deferred load" —
> Owner direction, 2026-12-02 21:10 PT (Cindy)

> "I think we’ve had them for layers for some time and those are ok" —
> Owner direction, 2026-12-02 21:12 PT (Cindy)

> "imgenerally i think thats how we should fix them" — Owner direction,
> 2026-12-02 21:18 PT (Cindy), on fixing a feature's cost by slimming

The second direction narrows the first, and it takes precedence. The third
confirms slimming as the fix. Core keeps
its size down by slimming, not by deferred loads. A feature's code lives in
its own module, so a page that does not import it pays nothing (INV7). An
optional feature inside a component adds at most 0.3 KB gzip where it is
unused (INV10). Core loads its modules statically. The surfaces INV1 lists
load on demand, and the list grows only by the fourth amendment's rule below
(INV1); Item's deprecated swipe `import()` stays until CLN-0025 (INV11).
Core adds no deferred load outside that list: none on intent, and none that
waits for the first paint or for idle time. A listed surface loads at its
first intent or at a moment its own record names, which may be the first
paint or idle time (INV2, INV11). An app that wants to split its code wraps
Core components in `React.lazy` and `Suspense` itself. The third amendment
below adds DateRangeInput's touch sheet to the list. The fourth amendment
below sets how the list grows: a tooltip or a layer that is not immediately
visible joins it in the pull request that adds its load, which reports the
payload work first.

This supersedes DEC-4 and the INV2 and INV4 clauses DEC-4 added for tooltip
and hover-card surfaces; INV10's deferred-load route for a larger feature;
`component:Text` PR1's after-paint load of the Tooltip module; and the
after-paint load of the cut-text module in `component:Text`'s Owns list. It narrows DEC-1 and INV1–INV6 to
the surfaces INV1 lists. Tooltip and hover-card code outside INV1's list
loads statically, and none of it waits for the first paint to load; a listed
surface loads at its first intent or at a moment its own record names (INV2,
INV11).

Rejected: removing the listed layer surfaces' deferred loads too, because
the owner keeps them.
Rejected: keeping DEC-4's after-paint load, because the owner removes
deferred loads outside the existing layers.

**Amendment decider:** `cixzhang`, `2026-12-03 04:29:35 PT`

> "Load on first hover, tap or focus" — Owner decision, 2026-12-03 04:29:35
> PT (Cindy), on when Text's truncation tooltip loads

Text's shared truncation tooltip path, Lab's LineClamp included, loads at
the first hover, completed tap or focus of truncated text, or, for cut
text, at the first keyboard focus of its anchor, and no load of it waits
for the first paint (INV1, INV2). Truncated text measures in eager code and
loads only the Tooltip. Cut text loads its measure and tooltip together at
that first keyboard focus, then measures, so its measure adds nothing to a
page's first load. A completed tap is the one the shared touch tap recognizer (`useTapRecognizer` in `Layer/gestureCounter`) reports (INV8).
Narrowed by the second amendment below: the path loads statically with the
page.

**Second amendment decider:** `cixzhang`, `2026-12-03`

> "Start with improving the resource size without changing loading please we
> already banned deferred loading" — Owner direction, 2026-12-03 15:45:56 PT
> (Cindy)

> "Dont ask me again for those decisions make all of them reassess how we can
> cut the codt and impact instead of defer or lazy loading" — Owner
> direction, 2026-12-03 15:46:27 PT (Cindy)

> "I think we’ve had them for layers for some time and those are ok" —
> Owner direction, 2026-12-02 21:12 PT (Cindy)

Only the long-standing layer surfaces INV1 lists load on demand, and
`Item`'s deprecated swipe path keeps its one `import()` until CLN-0025
removes it in 0.8.0 (INV1, INV11). Every other Core module loads
statically, Text's truncation tooltip path included, and a load-timing problem is
solved by cutting cost, never by deferring (INV1, INV11). Narrowed by the
third amendment below, which adds DateRangeInput's touch sheet to the list.

**Third amendment decider:** `imdreamrunner`, `2026-12-08`

DateRangeInput's touch sheet joins INV1's list as the touch counterpart of
the date range picker's popover Calendar, which the list already holds.
Under a coarse pointer the sheet takes the popover Calendar's place, so the
field keeps one surface that loads on demand for each pointer, and the
field's first load keeps only the wiring the popover Calendar already needs
(`component:DateRangeInput` FR15, PR2). The sheet loads as every listed
surface does (INV2–INV6). The list grows only by an owner decision recorded
in DEC-6. Rejected: loading the sheet with the field, which adds its months,
its list windows, and BottomSheet's touch runtime to the first load of every
page that renders the field.

**Fourth amendment decider:** `cixzhang`, `2026-12-09 09:32:23 PT`

> "I think my decision is more nuanced: we don't use deferred load as a first
> tool but instead consider reducing the payload itself. For the tooltip though
> and any layers that are not immediately visible deferred load is fine as a
> strategy" — Owner direction, 2026-12-09 09:32:23 PT (Cindy)

Deferred load is not the first tool: a load-timing problem is first solved by
reducing the payload (INV11). For a tooltip, and for a layer that is not
immediately visible, deferred load is an allowed strategy. Such a surface joins
INV1's list in the pull request that adds its load, which reports the payload
work it weighed first. A listed surface loads at its first intent or at a
moment its own record names (INV2). Every other Core module loads statically
(INV11). This narrows the second amendment's ban on deferring to modules that are
neither tooltips nor layers that are not immediately visible, and it replaces
the third amendment's rule that the list grows only by an owner decision
recorded in DEC-6 with this rule.

### DEC-7 — The lazy-surface boundary's cost on pages that do not use it

**Reference:** `architecture:component-import-boundaries/DEC-7`
**Decider:** `cixzhang`, `2026-12-10 07:57 PT`

> "approve `utils/lazySurface` as an interim internal module";
> "accept up to +409 B on the five pages listed" — Owner decision, 2026-12-10
> 07:57 PT (Cindy), the option she chose, on the lazy-surface module and its
> cost

A surface that loads through `React.lazy` throws its failed import while React
renders. Without a boundary, the error reaches the root, and React unmounts
the whole app, against INV6. `utils/lazySurface` puts an error boundary around
each such surface. The boundary shows the surface's fallback, closes an open
sheet, gives one right-click or long press back to the browser after a failed
ContextMenu sheet, and lets the next intent import again. On pages that do not
use these surfaces it costs, in gzip: 391 B on the menu page, 383 B on the
table page, 409 B on a page that renders only ContextMenu, 332 B on a page
that renders only DropdownMenu, and 358 B on a page that renders only
Timestamp, each over INV10's 307 B allowance and at most 409 B; and 305 B on a
page that renders only Item or only Selector, within it. The cost belongs to
surfaces that load through `React.lazy`; a surface that loads through the
shared module loader needs no boundary. Rejected: dropping INV6 behavior (the
sheet close, the browser's own menu or callout after a failed ContextMenu
sheet, or the retry on the next intent) to fit the allowance.

Amended: `cixzhang`, `2026-12-21 14:27 PT`, the option she chose on where the
idle-load helper lives: `utils/lazySurface` also exports `lazyLoadWhenIdle`.
It is one helper for any listed surface whose record names idle time, and it
is not specific to sheets (INV2). Rejected: a copy of the wait in each
surface.

### DEC-8 — The shared loader catches a failed load, and each call declares its fallback

**Reference:** `architecture:component-import-boundaries/DEC-8`
**Decider:** `cixzhang`, `2026-12-09 15:53 PT`; answer `2026-12-09 18:52 PT`

Owner direction, 2026-12-09 15:53 PT: every lazy or deferred load also
catches its failure and decides what a failed load does, as specified
behavior governed by a shared module.

Owner direction, 2026-12-09 15:54 PT: weigh the impact on call sites, a call
site setting up its own deferred load against the system doing it.

Owner decision, 2026-12-09 18:52 PT: no new vocabulary; each component
states its own failure behavior through the shared loader.

The shared module loader catches each failed load, so a failed load through
it never reaches React rendering or the page (INV6). Each component declares
what renders when its load fails, in existing vocabulary: its loader call
passes a `fallback`, a React node, and `null` renders nothing
(`module:LayerProvider/moduleLoader` FR3, DEC-1). The loader adds no behavior
names, module kinds or retry modes: a later intent asks again, and the
fallback renders until a load succeeds (FR4). In an engine that keeps a
failed module, it renders until the page reloads (INV6).

Rejected: the loader asking again by itself, at a reconnect or on a timer,
which would add a retry mode to every load; a surface whose own record names
such asks makes them itself.

## Open questions

- **OQ1 — Is 0.3 KB the right wiring allowance for INV7?** Proposed from the
  smallest residue measured for Table's windowing; the owner sets it.
- **OQ2 — How does a surface open on first render load?** A controlled open
  or default open surface has no intent before hydration. Proposed: it loads
  with the first client render, and its closed frame is the state the server
  markup already shows.

## Verification

| Invariant  | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Failure signal                                                                                                                                                                                                                                                                                                                                   |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| INV1, INV7 | The entry-boundary check (INV9) with a positive control per kind: a fixture entry that imports a listed surface statically, and one that imports a capability                                                                                                                                                                                                                                                                                                                                                                    | An entry whose crossings are checked reaches a listed surface's module or a capability module statically outside the allowlist, other than a Core component's static import of the Tooltip or HoverCard path for its own tooltip or card; a component reaches a capability module with `import()`; a positive control passes                     |
| INV2       | Unit tests per listed surface: no load before intent; one load per intent kind (mouse or pen enter, focus, pointer down, open request); none during server render or hydration; outside a moment the surface's record names, no load that waits for the first paint or for idle time, and none without intent; `utils/lazySurface.idle.test.ts` for the wait for the page's load and for idle time                                                                                                                               | A load before intent, during server render, or during hydration; an intent that starts no load; a gesture recognizer in the pre-load listeners other than the tap recognizer a tooltip's trigger part shares (INV2); a load that waits for the first paint or for idle time outside a moment the surface's record names                          |
| INV3       | Server render then hydrate, plus real-browser tests (Chromium and WebKit) with axe before and after load                                                                                                                                                                                                                                                                                                                                                                                                                         | Closed-state trigger ARIA differs between server, hydration, and after load; an ARIA reference names a missing element; focus moves or content remounts on load                                                                                                                                                                                  |
| INV4       | Tests with a deferred loader: hover, tap, focus, and open request before load; leave, blur, and a later intent before load                                                                                                                                                                                                                                                                                                                                                                                                       | A held intent lost or replayed twice; a hover delay restarted at load; a stale intent opening after a newer one; a replayed tap without outside dismissal                                                                                                                                                                                        |
| INV5       | Real-browser layout test: trigger box before and after load; no paint of a closed surface                                                                                                                                                                                                                                                                                                                                                                                                                                        | Any trigger box change; a closed surface painted; a false state during load                                                                                                                                                                                                                                                                      |
| INV6       | `utils/moduleLoader.test.ts`; tests with a rejecting loader per listed surface, one with a `null` fallback and one with a non-null fallback (`Selector.sheetLoadFailure.test.tsx`, `DateRangeInput.calendarLoadFailure.test.tsx`); a real-browser test in Chromium, Firefox and WebKit that fails a deferred chunk, then makes a second intent, in a build that loads chunks as native ES modules                                                                                                                                | The page unmounts or the trigger stops working; a failure reaches an error boundary or raises an unhandled rejection or uncaught page error; a loader call passes no `fallback`; a held intent survives; a suppressed native behavior does not return; a later intent does not ask the loader again; a second development warning for one loader |
| INV8       | `scripts/touch-support-bundle.test.mjs` extended over lazy chunks: two deferred surfaces and one base component on one page                                                                                                                                                                                                                                                                                                                                                                                                      | A second copy of a touch module on one page; an `import()` whose target is a touch module; a touch module in an entry's eager graph only for a deferred surface                                                                                                                                                                                  |
| INV9       | The check's own tests: a stale allowlist row, an unlisted crossing, an allowed Tooltip-path or cell-menu crossing with no row, and the printed import chain                                                                                                                                                                                                                                                                                                                                                                      | A crossing outside the allowed set passes unlisted; an allowed crossing fails; a stale row passes; a failure without its import chain                                                                                                                                                                                                            |
| INV10      | The per-page first-load report from `pnpm size:pages` on INV10's four reference pages (docs, form, menu, table, each defined by its component set), base against head, for a page that renders each changed component without its optional feature; the entry-boundary check (INV9) against the "Must not reach" table, with its own tests: a fixture entry that reaches a listed module, a row for an entry the check does not build, and a removed row reported against the base                                               | An unused optional feature with no named entry adds more than 0.3 KB gzip of first-load JavaScript, a named entry adds more than its stated bound, or a pull request that grows a shared module reports no per-page delta; an entry reaches a module its "Must not reach" row lists and the check passes; a removed row is not reported          |
| INV11      | The entry-boundary check's closed list of `import()` calls in Core source (`DEFERRED_LOADS`), with its own tests: a call outside the list fails, a listed call that is gone fails, and a row the base revision's list lacks is reported. Evidence gap: no check fails on a new `import()` added with its own list row (the report goes to review), on a new call to an existing module-loader function, or on a load that waits for the first paint or for idle time outside a listed surface's named moment; review holds those | A deferred load outside INV1's list and INV11's Item exception merges; a new list row merges without being reported; a load waits for the first paint or for idle time outside a listed surface's named moment                                                                                                                                   |
