---
schema_version: 4
template_version: 2
kind: system-spec
id: spec:AST-148
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
phase: proposed
owners: [imdreamrunner]
affects_architecture:
  [
    architecture:public-component-api,
    architecture:react-component-runtime,
    architecture:component-import-boundaries,
  ]
affects_families: []
affects_contributing: []
affects_consumer_docs: [Dialog, Spinner]
---

# Component events system spec

<!-- path-applicability:v1 -->

```json
{
  "paths": ["packages/core/src/Dialog/**", "packages/core/src/Spinner/**"]
}
```

<!-- Describe the system, not the project: present tense, what it does. No proposals, history, pull requests, research, or project status (what is built so far, what goes first) in the record. A requirement gap reads `<FR or INV id> gap: <observable mismatch>`; one line such as `Status: in progress` may say the record is still in progress. See docs/contributing/spec-writing.md and report its rubric results in the pull request. -->

## Intent

An app learns what a person sees in Astryx components: when a modal dialog
opens and closes, and while a loader shows, inside a dialog or not. Astryx
reports these moments as plain component events to a listener that the app
places in its React tree with a provider, and each provider hears only the part
of the tree it wraps. The app turns the events into whatever it needs, such as
interaction timing traces or usage analytics, and several listeners run side by
side without knowing about each other. Astryx names no tracing or analytics
system and holds no measurement policy. A page with no listener renders the
same DOM and carries only the small wiring cost that FR19 bounds.

## Non-goals

- What an app does with an event: the traces, metrics, logs or sampling it
  builds, and when it starts or ends a measurement (DEC-1).
- Marks in server-rendered HTML. Events describe what happens in the browser
  from hydration on (FR18).
- Listening without rendering. A listener reaches events only through a
  provider in the React tree that holds the components (FR7).
- Whether a loader blocks the content around it or refreshes it in the
  background (OQ1).
- Wrapping a surface's content in an app's own React context (OQ2).
- Visibility that CSS, the `hidden` attribute, scrolling or an app's own
  container decides. Only a closed Dialog hides what is inside it (FR17).
- Events from components other than Dialog and Spinner. A component reports
  events only when a requirement in this record names it (OQ4).
- Equivalent internal implementations remain valid when they satisfy this
  contract.
- Internal modules, files, function names, algorithms, data structures, storage
  layouts, manifests, journals, locks, transaction protocols, and CI job/workflow
  topology belong in architecture or implementation unless callers or
  interoperating systems intentionally depend on that exact mechanism as a public
  protocol. In that case, state who depends on it and why an equivalent
  implementation would not satisfy the contract.

## Requirements

### The listener

- **FR1 — A provider receives the events of its subtree.**
  `ComponentEventsProvider` takes `onEvent: (event: ComponentEvent) => void`,
  an optional `kinds` (FR2) and `children`, and renders its children and no
  element of its own. Every event that an Astryx component in its React subtree
  reports reaches `onEvent`, including a component whose DOM a portal renders
  elsewhere and a Dialog shown in the top layer. `ComponentEventsProvider`,
  `ComponentEventsProviderProps`, `createComponentEventsProvider` (FR7),
  `ComponentEvent`, `ComponentEventKind` and each event type in FR9 are stable
  exports of `@astryxdesign/core` (DEC-2).
- **FR2 — Every enclosing provider that takes the event's kind receives it,
  the innermost first.** In a subtree under two or more providers, each
  provider that takes the event's kind receives the event once, in order from
  the innermost provider to the outermost. A provider with no `kinds` takes
  every kind, including each kind the vocabulary gains (FR14); a provider with
  `kinds: ReadonlyArray<ComponentEventKind>` takes only the kinds it names. A
  provider receives no event from outside its subtree, apart from the Dialogs
  around it (FR8). Two listeners, such as one for tracing and one for
  analytics, are two providers, and neither sees, delays nor changes what the
  other receives. A provider keeps the `kinds` it mounted with; a development
  build warns once, in Core's `Component: message` form, when a mounted
  provider renders with a different set of `kinds`.
- **FR3 — Without a listener, nothing changes, and with one, nothing
  renders.** A component under no provider, or under providers none of which
  takes its kind, builds no event, creates no id and registers with nothing.
  Dialog and Spinner render the same DOM, with no added attribute, and as many
  times, with a provider as without one: reporting an event never renders a
  component. A provider renders no component again when its `onEvent`
  changes; each event goes to the `onEvent` of the provider's latest commit.
- **FR4 — A failing listener breaks nothing.** When `onEvent` throws, the
  component keeps working, the remaining providers still receive the event,
  the listener still receives later events, the matching end included, and
  the error goes to the page's global error reporting (`reportError`, or a
  rethrow from a microtask where an engine lacks it). The error never reaches
  React, so no error boundary catches it.
- **FR5 — Listeners run synchronously.** Astryx calls each listener at the
  moment the component reports the event (FR13), with nothing batched or
  deferred. A listener may read the DOM or update React state; a state update
  renders after the event. FR5 limit: the time a listener takes adds to the
  commit or Effect that reports the event.
- **FR6 — One provider serves every copy of Core.** A provider receives the
  events of Astryx components from every copy of `@astryxdesign/core` that
  renders under it on the same React, such as a component copied into the
  app's own source, and ids stay unique across those copies (FR10).

### Where the listener lives

- **FR7 — A listener is client code that a Server Component can place.**
  `ComponentEventsProvider` is a client component, and its `onEvent` is a
  function, which a Server Component cannot pass to a client component.
  `createComponentEventsProvider(onEvent, options?)`, whose `options.kinds`
  is FR2's `kinds`, returns a client component that takes only `children` and
  renders `ComponentEventsProvider` with that listener. Exported from a client
  module, that component is one a Server Component renders, with server
  children, and the Astryx components in those children report to it like any
  others. A listener created in module scope exists before React renders
  anything. Astryx reports nothing before a provider's first commit, and a
  provider commits with or before every component in its subtree, so a
  listener misses no event of its subtree, however early its code ran. FR7
  limit: code that renders no provider, such as a script outside React,
  receives no event, and a component rendered in a React root of its own
  reports only to providers inside that root. Content that a toast shows
  through Core's fallback toast viewport, which runs in its own root when the
  app renders no LayerProvider, reports to no provider of the app.
- **FR8 — A provider learns the Dialogs around it.** A provider that takes
  `surface` can sit in the content of an open Dialog. Before such a provider
  receives its subtree's first event while a Dialog around the provider is
  open, it receives that Dialog's `surface.open`, the outermost Dialog first,
  unless it has received it already, and it receives the matching
  `surface.close` when that Dialog closes. When the provider mounted after the
  Dialog opened, that `surface.open` is the event the Dialog reported, with its
  original `time`. So every `parentId` and `surfaceId` that a provider taking
  `surface` receives names a surface whose `surface.open` it has already
  received and whose `surface.close` it will receive.

### The events

- **FR9 — Events are plain, typed, frozen objects.** `ComponentEvent` is the
  union of:
  - `SurfaceOpenEvent`: `{type: 'surface.open', id, component, parentId, element, time}`;
  - `SurfaceCloseEvent`: `{type: 'surface.close', id, component, time}`;
  - `LoadingStartEvent`: `{type: 'loading.start', id, component, surfaceId, element, time}`;
  - `LoadingEndEvent`: `{type: 'loading.end', id, component, time}`.

  `ComponentEventKind` is `'surface' | 'loading'`, the part of `type` before
  the dot. `component` names the component that reports: `'Dialog'` for a
  surface event and `'Spinner'` for a loading event. `id`, `parentId` and
  `surfaceId` are strings, or `null` where FR10 says; `element` is an
  `HTMLElement` (FR12); `time` is the `performance.now()` value read when the
  component reports the event (FR13). An event carries no other field. Each
  event is a new frozen object, and every provider that receives it receives
  that same object.

- **FR10 — Ids link an end to its start, a Dialog to its parent, and a loader
  to its Dialog.** Each start carries an `id`, an opaque string unique among
  the events of the page for the page's lifetime and across every copy of
  Core; its end carries the same `id`. A component that starts again (FR11)
  carries a new `id`. `parentId` is the `id` of the nearest open Dialog that
  the opening Dialog renders inside, in the React tree, and `surfaceId` is the
  `id` of the nearest open Dialog that the loader renders inside; each is
  `null` when there is none. A Dialog that opens over another open Dialog it
  is not rendered inside has `parentId: null`, and the events before it tell
  which Dialogs are open.
- **FR11 — Every start has one end, and starts and ends nest.** Each start is
  followed by exactly one end with its `id`, also when the component, the
  Dialog around it or the provider unmounts. Starts and ends nest like
  brackets: a Dialog's `surface.open` precedes the start of every component
  inside it, a nested Dialog's `surface.open` included, and each of their ends
  precedes its `surface.close`. A component that stays mounted while its
  Dialog closes ends before that close, and starts again, with a new `id`,
  after the Dialog's next `surface.open`. Events of components that do not
  contain one another come in no promised order, also within one commit.
  FR11 limit: a page that unloads reports no ends. Under React's StrictMode in
  development, each mount that React replays reports its own start and end,
  with its own `id`; a production build reports each change once.
- **FR12 — `element` is the element the person sees.** The `element` of
  `surface.open` is the Dialog's `<dialog>` element, in the top layer when the
  event is reported. The `element` of `loading.start` is the Spinner's root
  element, the one that receives its `ref`. Each element is in the document
  when its start is reported. When a component's root element changes, as a
  Spinner's does when it gains or loses a `label`, the end for the old element
  precedes the start for the new one, in the same commit. The element carries
  the attributes the app gives the component, such as `id`, an accessible name
  or its own `data-*` props, so an app tells components apart without an
  attribute from Astryx; Astryx adds no attribute for events
  (`architecture:public-component-api` DEC-2).
- **FR13 — Events follow the commit.** A component reports an event in the
  commit that makes the change the event describes: a Spinner when React
  inserts or removes its root element, and a Dialog right after it calls
  `showModal()` or `close()` on its `<dialog>`, in the Effect of that commit.
  A loader inside a Dialog that opens reports right after that Dialog's
  `surface.open`. No event waits for a timer, an animation frame or idle time,
  and a render that React discards reports nothing. FR13 limit: for an update
  that React does not treat as discrete input, React can paint a commit before
  it runs that commit's Effects, so a Dialog's event can follow the first frame
  that paints the commit.
- **FR14 — The vocabulary grows by kind and by component.** A component that
  joins the vocabulary reports an existing kind when its moment matches that
  kind, as a drawer or a popover that opens matches `surface` and a skeleton
  matches `loading`, and names itself in `component`. A moment that no kind
  describes adds a kind with its own start and end types, which FR10, FR11 and
  FR13 govern as well. Adding a kind, a `component` name or an event field is
  not a breaking change; renaming or removing one, or changing what one means,
  is (DEC-2). A provider with no `kinds` receives every kind the vocabulary
  gains; a provider with `kinds` receives only the kinds it names.

### Components that report events

- **FR15 — A modal Dialog reports its open and close.** A Dialog reports
  `surface.open` when it opens as a modal, including a Dialog open in server
  HTML, which opens after hydration (`component:Dialog` FR8), and a Dialog
  that `useImperativeDialog` renders. It reports `surface.close` when it
  closes, when it unmounts or switches to `isInline` while open, and when the
  Dialog around it closes; a Dialog still open when the Dialog around it opens
  again reports a new `surface.open`. A Dialog inside a closed Dialog reports
  nothing until that Dialog opens. A Dialog rendered with `isInline` reports
  nothing, and the components in its content take the surface around the
  inline Dialog.
- **FR16 — A Spinner reports while it shows.** A Spinner reports
  `loading.start` when its root element enters the document outside any
  Dialog or inside an open one, and `loading.end` when it unmounts, when its
  root element changes (FR12), and when the Dialog it shows in closes. A
  Spinner inside a closed Dialog reports nothing until that Dialog opens. A
  Spinner that another Astryx component renders reports in the same way: the
  busy indicator of a Button and the loaders of Tokenizer and Typeahead. A
  busy Button whose ring appears after a delay, while a `clickAction` is
  pending or with `isInterruptible`, reports from when it renders its Spinner,
  at the start of the wait, not from when the ring appears. A Spinner that
  draws a theme's `spinner` indicator, or that a caller hides from assistive
  technology, reports the same.
- **FR17 — Events follow the React tree and the Dialog rule, not the DOM or
  CSS.** A component's surface is the nearest open Dialog around it in the
  React tree, wherever a portal puts its DOM: content that a portal moves into
  a Dialog's element, such as a toast hosted above an open modal, keeps the
  surface of the place it renders from. Apart from a closed Dialog, Astryx does
  not track whether CSS, the `hidden` attribute, scrolling or an app's
  container hides a component: a Spinner in a collapsed region reports while
  it is mounted.

### Server rendering

- **FR18 — The server reports nothing and keeps nothing.** On the server,
  `ComponentEventsProvider` renders its children, calls no listener, creates
  no id and keeps no state outside the render, so requests that one server
  renders at the same time share no event state. Ids and events exist only in
  the browser, after a commit, and never appear in markup, so the server and
  client markup match with a provider and without one. Events begin at
  hydration: a Spinner in server HTML reports `loading.start` in the commit
  that hydrates it, and a Dialog open in server HTML reports `surface.open`
  when it opens after hydration (`component:Dialog` FR8). FR18 limit: Astryx
  reports nothing for the time between the first paint of server HTML and
  hydration, and a start reported at hydration does not say how long its
  element was already on screen (OQ3).

### Cost

- **FR19 — The events cost a page little where no provider listens.** The code
  that builds, orders and delivers events, ids and the Dialog rules of FR8,
  FR11, FR15 and FR16 included, loads only with `ComponentEventsProvider`'s
  own import (`architecture:component-import-boundaries` INV7). Dialog and
  Spinner each carry only their own wiring, which reads the provider's context
  and hands it their element, so a page that renders only loaders carries
  none of Dialog's. A page that renders Dialog and Spinner and does not import
  the provider grows by no more than INV10 allows an unused optional feature,
  0.3 KB gzip of first-load JavaScript. FR19 limit: a page that imports the
  provider carries all of that code, whichever components it renders.

### Platform support

- Supported feature/engine floor: the repository's supported engines, and
  React 19, whose ref callbacks return a cleanup; no new DOM or CSS feature.
  `reportError` falls back to a rethrow from a microtask where an engine lacks
  it.
- Unsupported behavior: none. A server render reports no events (FR18).
- Browser evidence: event order, pairing and nesting in jsdom; the top layer,
  a portal into a modal, and hydration in a real browser; a Server Component
  render around a provider from `createComponentEventsProvider`; the
  reference-page size report for FR19.

## Current-state impact

- `architecture:public-component-api`: one provider component, its factory
  and the event types join the public API. The factory's component renders
  `ComponentEventsProvider` and nothing else, so the two are one API (INV21).
  Astryx adds no data attribute for events (DEC-2).
- `architecture:react-component-runtime`: Core adds no Effect for events. A
  Spinner reports from its root element's ref callback and that callback's
  cleanup (INV3a, INV6). A Dialog reports from the Effect that already
  synchronizes its `<dialog>` element with the top layer through `showModal()`
  and `close()`, and from that element's removal. The provider keeps its
  latest `onEvent` through Core's committed-ref hook (INV3). No handler of
  Dialog or Spinner causes the change an event reports, so INV2's rule for
  consumer callbacks leaves the report where the change happens.
- `architecture:component-import-boundaries`: FR19 takes INV7's route for the
  event code and sits inside INV10's budget for the wiring.
- `component:Dialog`, `component:Spinner` and `component:Button`: their records
  link FR15 and FR16; Button's for its busy Spinner.
- Consumer docs: the Dialog and Spinner docs name the events they report, and
  `ComponentEventsProvider` has its own doc, which shows a Server Component
  placing a provider made with `createComponentEventsProvider`.
- FR1 gap: `@astryxdesign/core` exports no `ComponentEventsProvider`,
  `createComponentEventsProvider` or event types.
- FR15 gap: Dialog reports no events.
- FR16 gap: Spinner reports no events.

## Verification

| Contract | Verification                                                                   | Representative states                                                                                                                                                                                                                                                         | Mutation or failure expectation                                                                                                                                                                                                                                                                                     |
| -------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1–FR3  | jsdom provider cases with render counts                                        | one provider; two nested providers; a provider with `kinds={['surface']}` around a Spinner; a component under no provider; a Dialog whose content renders into a portal; an `onEvent` that changes every render; `kinds` that change after mount                              | An event missing from a provider, delivered twice, delivered outer-first, or delivered to a provider outside its subtree; a Spinner that builds an event under a provider that does not take `loading`; a DOM or render-count difference with a provider or without one; no development warning for changed `kinds` |
| FR4–FR5  | jsdom error and timing cases                                                   | a listener that throws, under a second provider; a listener that throws on a start and later receives its end; a listener that sets React state                                                                                                                               | A thrown error that unmounts the component, reaches an error boundary, stops the second provider's delivery, drops the end, or is not reported; a listener called after a timer or an animation frame                                                                                                               |
| FR6      | jsdom two-copy case                                                            | a Dialog and a Spinner from a second copy of Core under a provider from the first                                                                                                                                                                                             | No event from the second copy; an id that repeats across copies                                                                                                                                                                                                                                                     |
| FR7      | Server Component render with a client listener module, then hydration          | a provider from `createComponentEventsProvider` around server children that hold a Dialog and a Spinner; a listener created in module scope                                                                                                                                   | A server render that needs a function prop; a listener that misses an event of its subtree                                                                                                                                                                                                                          |
| FR8      | jsdom late-provider cases                                                      | a provider mounted inside an open Dialog, with a Spinner; a provider inside a Dialog that closes and opens again; a provider with `kinds={['loading']}` inside an open Dialog                                                                                                 | A `surfaceId` that names a surface the provider received no open for; a replayed open with a new `time` or a new object; a missing close; a surface event for a provider that does not take `surface`                                                                                                               |
| FR9–FR13 | jsdom event-log cases; a real browser for the top layer                        | open then close; a Spinner in an open Dialog; a Dialog that opens inside an open Dialog; an outer Dialog that closes while an inner one stays open, then opens again; unmount while open; a Spinner whose `label` toggles; a discarded render; a Dialog over a sibling Dialog | A start with no end or two ends; an end after the end of the Dialog around it; a wrong `parentId` or `surfaceId`; a start whose element is not in the document, or whose `<dialog>` is not in the top layer; an event from a discarded render; an event object that changes or differs between providers            |
| FR14     | Type tests on the event union; jsdom kind-filter cases                         | `type` narrowing each event to its fields; a provider with no `kinds` and one with `kinds={['loading']}`, both around a Dialog that holds a Spinner                                                                                                                           | An event whose fields `type` does not narrow; a provider with no `kinds` that misses a kind; a provider with `kinds` that receives a kind it does not name                                                                                                                                                          |
| FR15     | jsdom Dialog cases; a real browser for `showModal()`                           | a modal open and close; `isInline`; a switch to `isInline` while open; unmount while open; an open Dialog inside a closed Dialog; `useImperativeDialog`; an open Dialog in server HTML                                                                                        | An inline Dialog that reports; a modal Dialog that does not; a Dialog inside a closed Dialog that reports before it opens                                                                                                                                                                                           |
| FR16     | jsdom Spinner cases                                                            | a Spinner alone; in an open Dialog; in a closed Dialog that then opens; a Button with `isLoading`; a Button with a pending `clickAction`; the loaders of Tokenizer and Typeahead; a theme's `spinner` indicator                                                               | A Spinner in a closed Dialog that reports; a composed Spinner that does not report; a delayed ring that reports only when it appears                                                                                                                                                                                |
| FR17     | jsdom portal case; a real browser                                              | a Spinner in a toast hosted inside an open modal; a Spinner in a region that CSS hides                                                                                                                                                                                        | A `surfaceId` taken from the DOM instead of the React tree; a Spinner that stops reporting because CSS hides it                                                                                                                                                                                                     |
| FR18     | Server render plus hydration in a real browser; two concurrent server renders  | a page with a Spinner and an open Dialog in its server HTML; two requests rendered at the same time                                                                                                                                                                           | A listener call or an id on the server; a hydration mismatch; no `loading.start` after hydration; event state shared between requests                                                                                                                                                                               |
| FR19     | The reference-page size report, with Dialog-and-Spinner and Spinner-only pages | no provider on each page; the provider imported on each page                                                                                                                                                                                                                  | A page over INV10's budget without the provider; Dialog event code on a Spinner-only page; event-building code that a page reaches without the provider's import                                                                                                                                                    |

## Decision log

### DEC-1 — Components report neutral events, and the app decides what they mean

**Reference:** `spec:AST-148/DEC-1`
**Decider:** `imdreamrunner`, `2026-12-16`

Astryx reports what a person sees, in component terms, and holds no policy
about what an app measures. Whether a nested Dialog starts its own trace or
joins its parent's, when a measurement ends, which loaders count toward it,
and which opens an app ignores are the app's choices, made from the ids, order
and times that FR10, FR11 and FR13 give it. One event vocabulary serves
tracing, analytics and any other use.

Rejected: a tracer contract that Core calls to start, join and cancel an app's
measurements, or whose attributes Core renders on loaders, because it puts the
app's measurement policy into Core.

### DEC-2 — The events are stable API

**Reference:** `spec:AST-148/DEC-2`
**Decider:** `imdreamrunner`, `2026-12-16`

`ComponentEventsProvider`, `createComponentEventsProvider`, their props and
options, and the event types follow the stable compatibility promise
(`spec:AST-017`). Renaming or removing an event type, a kind, a `component`
name or a field, or changing what one means, is a breaking change; FR14 names
what grows without one.

Rejected: `_experimental` names outside the stable promise (`spec:AST-017`
FR21), because apps build lasting measurements on these names.

## Open questions

- **OQ1 — Does a loader say whether it blocks the content?** (`human-api`)
  Every Spinner reports the same events, so a background refresh looks like
  blocking work. Options: a Spinner prop, reported as a field of
  `loading.start`, that a component composing a Spinner sets for its own (a
  busy Button blocks its action); a field set only by the Core component that
  owns the wait (Button, Tokenizer, Typeahead), with a standalone Spinner left
  unmarked; or no field, where an app marks its own Spinners with its own
  attribute and reads it from `element`, and a composed Spinner stays unmarked.
- **OQ2 — Does a surface wrap its content in an app's React context?**
  (`human-api`) Some app libraries read their own React context inside the
  content they measure, and events cannot provide it. Options: no slot, where
  the app wraps the Dialog content it already writes; or a render slot on
  `ComponentEventsProvider` that every Dialog under it renders around its
  content, on the server and in the browser, which sees no event `id` because
  ids exist only after a commit.
- **OQ3 — Does a start reported at hydration say its element was in the server
  HTML?** (`human-api`) Options: no field, where an app dates such a start from
  its own reading of the page's navigation timing; or a boolean on
  `loading.start` and `surface.open` that is true for a start the hydrating
  commit reports, which costs the provider a read of the hydration state.
- **OQ4 — Which other components report events, and under which kind?**
  (`human-design`) Candidates are Drawer, BottomSheet, Popover and HoverCard
  under `surface`; Skeleton and ProgressBar under `loading`; and a Button's
  pending action and Typeahead's search, which need a kind of their own.
