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
affects_consumer_docs: [Dialog, Spinner, ComponentEventsProvider]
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

An app learns what Astryx components show: when a modal dialog opens and closes,
and while a loader is mounted to show, inside a dialog or not. Astryx reports
these moments as plain component events to a listener that the app places in its
React tree with a provider, and each provider hears the part of the tree it
wraps and the Dialogs around it (FR8), filtered by kind (FR2). The app turns the
events into whatever it needs, such as interaction timing traces or usage
analytics, and several listeners run side by side without knowing about each
other. Astryx names no tracing or analytics system and holds no measurement
policy. A page with no listener renders the same DOM and carries only the small
wiring cost that FR19 bounds.

## Non-goals

- What an app does with an event: the traces, metrics, logs or sampling it
  builds, and when it starts or ends a measurement (DEC-1).
- Marks in server-rendered HTML. Events describe what happens in the browser
  from hydration on (FR18).
- Listening without rendering. A listener reaches events only through a
  provider in the React tree that holds the components (FR7).
- Visibility that CSS, the `hidden` attribute, scrolling or an app's own
  container decides. Only a closed Dialog, and content React hides (FR17),
  hides what is inside it.
- Events from components other than Dialog and Spinner. A component reports
  events only when a requirement in this record names it.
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
  `ComponentEventsProvider` takes `onEvent: (event: ComponentEvent) => void`, an
  optional `kinds` (FR2) and `children`, and renders its children and no element
  of its own. Every event that an Astryx component in its React subtree reports
  reaches `onEvent`, subject to `kinds` (FR2) and to the copies of Core that FR6
  names, including a component whose DOM a portal renders elsewhere and a Dialog
  shown in the top layer. `ComponentEventsProvider`,
  `ComponentEventsProviderProps`, `createComponentEventsProvider` (FR7),
  `ComponentEventsProviderOptions`, `ComponentEvent`, `ComponentEventKind` and
  each event type in FR9 are stable exports of `@astryxdesign/core` (DEC-2).
- **FR2 — Every enclosing provider that takes the event's kind receives it,
  the innermost first.** In a subtree under two or more providers, each
  provider that takes the event's kind receives the event once, in order from
  the innermost provider to the outermost. A provider with no `kinds` takes
  every kind, including each kind the vocabulary gains (FR14); a provider with
  `kinds: ReadonlyArray<ComponentEventKind>` takes only the kinds it names. A
  provider receives no event from outside its subtree, apart from the Dialogs
  around it (FR8). Two listeners, such as one for tracing and one for
  analytics, are two providers, and neither sees nor changes what the other
  receives, nor the order in which it arrives. A provider keeps the `kinds` it
  mounted with; a development build warns once, in Core's `Component: message`
  form, when a mounted provider renders with a different set of `kinds`.
- **FR3 — Without a listener, nothing changes, and with one, nothing renders.**
  A component that no provider listens to calls no listener, registers with no
  provider, and, apart from a Dialog's open time, reads no clock. A modal Dialog
  still reads `performance.now()` each time it opens (FR9), so that a provider
  inside its content receives its `surface.open` with that `time` (FR8). Dialog
  and Spinner render the same DOM, with no added attribute, and as many times,
  with a provider as without one: reporting an event never renders a component.
  A provider renders no component again when its `onEvent` changes.
- **FR4 — A failing listener breaks nothing.** When `onEvent` throws, the
  component keeps working, the remaining providers still receive the event,
  the listener still receives later events, the matching end included, and
  the error goes to the page's global error reporting (`reportError`, or a
  rethrow from a microtask where an engine lacks it). The error never reaches
  React, so no error boundary catches it.
- **FR5 — Listeners run synchronously.** Astryx calls each listener at the
  moment the component reports the event (FR13), with nothing batched or
  deferred apart from a replay (FR8), and each event goes to the `onEvent` of
  the provider's latest commit. A listener may read the DOM or update React
  state; a state update renders after the event. FR5 limit: the time a listener
  takes adds to the commit or Effect that reports the event. An end reported
  while React removes or hides elements goes to the `onEvent` from before that
  commit, because React removes and hides a provider's content before that
  commit's `onEvent` takes effect.
- **FR6 — One provider serves the copies of Core that share its protocol.** A
  provider receives the events of Astryx components from every copy of
  `@astryxdesign/core` that renders under it on the same React and shares its
  event protocol version, such as a component copied into the app's own source
  (`spec:AST-110` FR3), and ids stay unique across those copies (FR10). FR6
  limit: a copy on another event protocol version, or one without component
  events, reports to no provider of this copy.

### Where the listener lives

- **FR7 — A listener is client code that a Server Component can place.**
  `ComponentEventsProvider` is a client component, and its `onEvent` is a
  client function: a Server Component passes a client component only
  serializable props and Server Functions, and a Server Function runs on the
  server through a request, so it cannot be a listener (FR5). Astryx ignores a
  value that `onEvent` returns.
  `createComponentEventsProvider(onEvent, options?)`, whose `options` is a
  `ComponentEventsProviderOptions`
  (`Pick<ComponentEventsProviderProps, 'kinds'>`), returns a client component
  that takes only `children` and renders `ComponentEventsProvider` with that
  listener (OQ5). Exported from a client module, that component is one a
  Server Component renders, with server children, and the Astryx components in
  those children report to it like any others. A listener created in module
  scope exists before React renders anything. Astryx reports nothing before a
  provider's first commit, and a provider commits with or before every
  component in its subtree, so a listener misses no event of its subtree,
  however early its code ran. FR7 limit: code that renders no provider, such
  as a script outside React, receives no event, and a component rendered in a
  React root of its own reports only to providers inside that root. Content
  that a toast shows through Core's fallback toast viewport, which runs in its
  own root when the app renders no LayerProvider, reports to no provider of
  the app. A toast's content reports to the providers around the
  LayerProvider that hosts the toast, not around the code that shows it, so a
  provider inside LayerProvider hears no toast.
- **FR8 — A provider learns the Dialogs around it.** A provider that takes
  `surface` can sit in the content of an open Dialog. Before such a provider
  receives its subtree's first event while a Dialog around the provider is open,
  it receives that Dialog's `surface.open`, the outermost Dialog first, unless
  it has received it already, and it receives the matching `surface.close` when
  that Dialog closes. A provider that unmounts while that Dialog stays open
  receives no `surface.close` for it. When the provider mounted after the Dialog
  opened, that `surface.open` carries the `time` of that opening (FR9), whether
  or not a provider around the Dialog listens to it, and it is the same object
  that every provider receives (FR9). So every `parentId` and `surfaceId` that a
  provider taking `surface` receives names a surface whose `surface.open` it has
  already received, and whose `surface.close` it receives unless it unmounts
  first. When that Dialog closes, a provider inside its content receives its
  `surface.close` before the providers around it.

### The events

- **FR9 — Events are plain, typed, frozen objects.** `ComponentEvent` is the
  union of:
  - `SurfaceOpenEvent`: `{type: 'surface.open', id, component, parentId, element, time}`;
  - `SurfaceCloseEvent`: `{type: 'surface.close', id, component, time}`;
  - `LoadingStartEvent`: `{type: 'loading.start', id, component, surfaceId, element, time}`;
  - `LoadingEndEvent`: `{type: 'loading.end', id, component, time}`.

  `ComponentEventKind` is `'surface' | 'loading'`, the part of `type` before the
  dot. `component` names the component that reports: `'Dialog'` for a surface
  event and `'Spinner'` for a loading event. `id`, `parentId` and `surfaceId`
  are strings, or `null` where FR10 says. `element` is an `HTMLElement` of the
  document the component renders into, possibly another window's (FR12). `time`
  is a value of the page's `performance.now()`. For a `surface.open`, it is the
  moment the Dialog opens: the moment its `<dialog>` becomes modal or, for an
  open that FR11, FR15 or FR17 names while the `<dialog>` is already modal (a
  StrictMode replay, the Dialog around it opening, React showing it again), the
  moment of that open. For any other event, it is the moment the component
  reports the event (FR13). FR9 limit: a Dialog that becomes modal in the same
  commit as the Dialog around it does so first, so its `time` can be slightly
  earlier than that Dialog's, though its `surface.open` comes after. An event
  carries no other field. Each event is a new frozen object, every provider that
  receives it receives that same object, and a replay (FR8) delivers that same
  object.

- **FR10 — Ids link an end to its start, a Dialog to its parent, and a loader
  to its Dialog.** Each start carries an `id`, an opaque string unique among
  the events of the page for the page's lifetime and across the copies FR6
  names; its end carries the same `id`. A component that starts again (FR11)
  carries a new `id`. `parentId` is the `id` of the nearest open Dialog that
  the opening Dialog renders inside, in the React tree, and `surfaceId` is the
  `id` of the nearest open Dialog that the loader renders inside; each is
  `null` when there is none. A Dialog that opens over another open Dialog it
  is not rendered inside has `parentId: null`, and the events before it tell
  which Dialogs are open. A Dialog that an event names has an `id` also when
  no provider around it takes `surface`: a Spinner in an open Dialog under a
  provider with `kinds: ['loading']` carries that Dialog's `id` in
  `surfaceId`.
- **FR11 — Every start has one end, and starts and ends nest.** Each start is
  followed by exactly one end with its `id`, also when the component or the
  Dialog around it unmounts or hides; a provider that unmounts with a
  component receives that component's end before it stops (FR8 names the one
  start a provider receives without its end). Starts and ends nest like
  brackets: a Dialog's `surface.open` precedes the start of every component
  inside it, a nested Dialog's `surface.open` included, and each of their ends
  precedes its `surface.close`. A component that stays mounted while its
  Dialog closes ends before that close, and starts again, with a new `id`,
  after the Dialog's next `surface.open`. Events of components that do not
  contain one another come in no promised order, also within one commit.
  FR11 limit: a page that unloads reports no ends. Under React's StrictMode in
  development, each mount that React replays reports its own start and end,
  with its own `id`; a production build reports each change once.
- **FR12 — `element` is the component's own element.** The `element` of
  `surface.open` is the Dialog's `<dialog>` element, in the top layer when the
  event is reported. The `element` of `loading.start` is the Spinner's root
  element, the one that receives its `ref`. Each element is in the document
  when its start is reported. When a component's root element changes, as a
  Spinner's does when it gains or loses a `label`, the end for the old element
  precedes the start for the new one, in the same commit. A ref change that
  keeps the same element, such as a new callback `ref` on each render or a
  Dialog that gains an `aria-label` while open, reports nothing. The element
  carries the attributes the app gives the component, such as `id`, an
  accessible name or its own `data-*` props, so an app tells components apart
  without an attribute from Astryx; Astryx adds no attribute for events
  (`architecture:public-component-api` DEC-2).
- **FR13 — Events follow the commit.** A component reports an event in the
  commit that makes the change the event describes. A Spinner reports, when FR16
  says it does, in the commit that inserts, removes, hides or shows its root
  element, or that opens or closes the Dialog it shows in. A Dialog reports each
  `surface.open` and `surface.close` that FR11, FR15 and FR17 name in the commit
  that makes that change, and a `surface.open` only once its `<dialog>` is
  modal. A Dialog or a loader inside a Dialog that opens in the same commit
  reports right after that Dialog's `surface.open`, and a component inside a
  Dialog that closes, unmounts or hides ends before its `surface.close`,
  whatever order React runs refs and Effects in. No event waits for a timer, an
  animation frame or idle time, and a render that React discards reports
  nothing. FR13 limit: a Dialog becomes modal in an Effect, and for an update
  that React does not treat as discrete input, React can paint a commit before
  it runs that commit's Effects, so a Dialog's event can follow the first frame
  that paints the commit.
- **FR14 — The vocabulary grows by kind and by component.** A component that
  joins the vocabulary reports an existing kind when its moment matches that
  kind, as a drawer or a popover that opens matches `surface` and a skeleton
  matches `loading`, and names itself in `component`. A moment that no kind
  describes adds a kind with its own start and end types, which FR10, FR11 and
  FR13 govern as well. Adding a kind, a `component` name or an event field is
  not a breaking change (`spec:AST-017` FR1): the declarations and the consumer
  doc mark `ComponentEvent`, `ComponentEventKind` and `component` as unions that
  grow. FR14 limit: code that treats these unions as closed, such as an
  exhaustive `switch` without a default branch, can stop compiling when the
  vocabulary grows. Renaming or removing one, or changing what one means, is a
  breaking change (DEC-2).

### Components that report events

- **FR15 — A modal Dialog reports its open and close.** A Dialog reports
  `surface.open` when it opens as a modal, including a Dialog open in server
  HTML, which opens after hydration (`component:Dialog` FR8), and a Dialog
  that `useImperativeDialog` renders, under the providers around where the
  caller renders its `element`. It reports `surface.close` when it closes,
  when it unmounts or switches to `isInline` while open, when React hides it
  (FR17), and when the Dialog around it closes; a Dialog still open when the
  Dialog around it opens again reports a new `surface.open`. A Dialog inside a
  closed Dialog reports nothing until that Dialog opens. A Dialog rendered
  with `isInline` reports nothing, and the components in its content take the
  surface around the inline Dialog. A Dialog that another Astryx component
  renders reports in the same way, with `component: 'Dialog'`: AlertDialog,
  CommandPalette, and the confirmations of the Tokenizer and PowerSearch
  sheets.
- **FR16 — A Spinner reports while it is mounted outside a closed Dialog and content React hides.** A
  Spinner reports `loading.start` when its root element enters the document, or
  React shows it again (FR17), outside any Dialog or inside an open one, and
  `loading.end` when it unmounts, when React hides it (FR17), when its root
  element changes (FR12), and when the Dialog it shows in closes. A Spinner
  inside a closed Dialog reports nothing until that Dialog opens. Every Spinner
  that another Astryx component renders reports in the same way, with
  `component: 'Spinner'`, such as the busy indicators of Button, TextInput,
  Selector, Switch, CheckboxInput, FileInput and DateInput, the loaders of
  Tokenizer, Typeahead and CommandPalette, Chat's loading indicators and
  Thumbnail's upload overlay. A busy Button whose ring appears after a delay,
  while a `clickAction` is pending or with `isInterruptible`, reports from when
  it renders its Spinner, at the start of the wait, not from when the ring
  appears. A Spinner that draws a theme's `spinner` indicator, or that a caller
  hides from assistive technology, reports the same.
- **FR17 — Events follow the React tree, the Dialog rule and React's hiding,
  not the DOM or CSS.** A component's surface is the nearest open Dialog
  around it in the React tree, wherever a portal puts its DOM: content that a
  portal moves into a Dialog's element, such as a toast hosted above an open
  modal, keeps the surface of the place it renders from. When React hides
  content that has already shown, as Suspense does when it shows its fallback
  again and as Activity does in `hidden` mode, each Dialog and Spinner in that
  content ends as at unmount, inner first; when React shows the content again,
  each starts again with a new `id`, an open Dialog included. A subtree that
  unmounts while hidden reports nothing more, because it ended when it hid.
  Apart from a closed Dialog and content React hides, Astryx does not track
  whether CSS, the `hidden` attribute, scrolling or an app's container hides a
  component: a Spinner in a collapsed region reports while it is mounted.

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
  element was already on screen (OQ3). A Suspense fallback in server HTML,
  such as a route's loading Spinner, reports nothing: React does not hydrate
  a fallback that the server rendered, and replaces it when the boundary's
  content arrives.

### Cost

- **FR19 — The events cost a page little where no provider listens.** The code
  that builds, orders and delivers events, ids and the Dialog rules of FR8,
  FR11, FR15 and FR16 included, loads only with `ComponentEventsProvider`'s own
  import (`architecture:component-import-boundaries` INV7). Dialog and Spinner
  each carry only their own wiring, a Dialog's open time included (FR3), so a
  page that renders only loaders carries none of Dialog's. A page that renders
  Dialog and Spinner and does not import the provider grows by no more than
  INV10 allows an unused optional feature, 0.3 KB gzip of first-load JavaScript.
  FR19 limit: a page that imports the provider carries all of that code,
  whichever components it renders.

### Platform support

- Supported feature/engine floor: the repository's supported engines, and
  React 19, whose ref callbacks return a cleanup; no new DOM or CSS feature.
  Activity applies on React 19.2 and later. `reportError` falls back to a
  rethrow from a microtask where an engine lacks it.
- Unsupported behavior: none. A server render reports no events (FR18).
- Browser evidence: event order, pairing and nesting in jsdom, including
  Suspense and Activity hiding; the top layer, a portal into a modal, and
  hydration in a real browser; a Server Component render around a provider
  from `createComponentEventsProvider`; the reference-page size report for
  FR19.

## Current-state impact

- `architecture:public-component-api`: one provider component, its factory,
  the factory's options type and the event types join the public API.
  `createComponentEventsProvider` does one job the provider cannot: a Server
  Component places the component it returns, because that component takes no
  function prop. It renders `ComponentEventsProvider` and nothing else (OQ5).
  Astryx adds no data attribute for events (DEC-2).
- `architecture:react-component-runtime`: events add no Effect to Core (INV3a,
  INV16). A Spinner reports from the commit that inserts, removes, hides or
  shows its root element, or opens or closes its Dialog, and a Dialog from the
  commit that makes a change FR11, FR15 or FR17 names; a ref change that keeps
  the element reports nothing (INV6). React tears a subtree down parent first,
  so reports follow FR11's nesting, not teardown order. The provider keeps its
  latest `onEvent` through Core's committed-ref hook (INV3), which takes the new
  `onEvent` after React removes and hides the provider's content in the same
  commit (FR5). No handler of Dialog or Spinner causes the change an event
  reports, so INV2's rule for consumer callbacks leaves the report where the
  change happens.
- Dialog, Spinner and each component that reports events import one internal,
  unexported module that holds the event context and the hand-off a component
  makes when its element is inserted, removed, hidden or shown, and when a
  Dialog opens or closes (FR15, FR17). It is base code
  (`architecture:component-import-boundaries`): it imports none of the
  provider's event code, which the provider's import supplies through the
  context value (INV7), and it holds no Effect. This record defines it under
  `architecture:knowledge-contracts` DEC-22: one hand-off keeps ordering, ids
  and the Dialog rules in one place, and the layer stack cannot carry them
  because it orders layers per document, while events follow the React tree and
  each provider.
- `architecture:component-import-boundaries`: FR19 takes INV7's route for the
  event code and sits inside INV10's budget for the wiring.
- `component:Dialog` and `component:Spinner` link FR15 and FR16;
  `component:Spinner` records that a Spinner reports wherever another component
  renders it (FR16); `component:Button` links FR16 for its delayed busy ring;
  `component:AlertDialog` and `component:CommandPalette` link FR15.
- Consumer docs: the Dialog and Spinner docs name the events they report, and
  `ComponentEventsProvider` has its own doc, which shows a Server Component
  placing a provider made with `createComponentEventsProvider` and marks the
  event unions as growing (FR14).
- FR1 gap: `@astryxdesign/core` exports no `ComponentEventsProvider`,
  `createComponentEventsProvider` or event types.
- FR15 gap: Dialog reports no events.
- FR16 gap: Spinner reports no events.

## Verification

| Contract | Verification                                                                                                                                                                                                                                      | Representative states                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FR1–FR3  | jsdom provider cases with render counts                                                                                                                                                                                                           | one provider; two nested providers; a provider with `kinds={['surface']}` around a Spinner; a component under no provider; a Dialog whose content renders into a portal; an `onEvent` that changes every render; `kinds` that change after mount                                                                                                                                                                                                                                                                                                                                                         | An event missing from a provider, delivered twice, delivered outer-first, or delivered to a provider outside its subtree; a Spinner that reads `performance.now()` or calls a listener under no provider that takes `loading`; a DOM or render-count difference with a provider or without one; no development warning for changed `kinds`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| FR4–FR5  | jsdom error and timing cases                                                                                                                                                                                                                      | a listener that throws, under a second provider; a listener that throws on a start and later receives its end; an engine without `reportError`; a listener that sets React state; an `onEvent` that changes in the commit that unmounts a Spinner                                                                                                                                                                                                                                                                                                                                                        | A thrown error that unmounts the component, reaches an error boundary, stops the second provider's delivery, drops the end, or is not reported; a listener called after a timer or an animation frame; an end reported while React removes or hides elements that reaches the new `onEvent` instead of the one from before that commit, or reaches none                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| FR6      | jsdom two-copy cases                                                                                                                                                                                                                              | a Dialog and a Spinner from a second copy of Core under a provider from the first; a copy on another protocol version                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | No event from a copy on the same protocol version; an id that repeats across copies; a copy on another protocol version that reads this copy's provider                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| FR7      | Server Component render with a client listener module, then hydration; jsdom toast cases                                                                                                                                                          | a provider from `createComponentEventsProvider` around server children that hold a Dialog and a Spinner; a listener created in module scope; a toast with a Spinner, with the provider around and inside LayerProvider; an `onEvent` that returns a promise                                                                                                                                                                                                                                                                                                                                              | A server render that needs a function prop; a listener that misses an event of its subtree; a toast's event delivered to a provider that does not wrap its LayerProvider; a returned value that changes delivery                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| FR8      | jsdom late-provider cases                                                                                                                                                                                                                         | a provider mounted inside an open Dialog, with a Spinner; a provider inside an open Dialog that no provider wraps; that Dialog under a provider with `kinds={['loading']}`; a provider inside a Dialog that closes and opens again; a provider that unmounts while its Dialog stays open; a provider with `kinds={['loading']}` inside an open Dialog; a provider that unmounts with an open Dialog and a Spinner inside it                                                                                                                                                                              | A `surfaceId` that names a surface the provider received no open for; a `null` `surfaceId` inside an open Dialog; a replayed open whose `time` is not the open time, or that is a new object; a missing close; a `surface.close` for a provider that unmounted first; a surface event for a provider that does not take `surface`; an end missing from a provider that unmounts with its component; a provider around the Dialog that receives its `surface.close` before a provider inside its content                                                                                                                                                                                                                                                                                                                                                                              |
| FR9–FR13 | jsdom event-log cases; a real browser for the top layer                                                                                                                                                                                           | open then close; a Spinner in an open Dialog; a Dialog that opens inside an open Dialog; an inner Dialog opened while its outer Dialog is closed, then the outer opens; outer and inner Dialogs mounted open in one commit; an outer Dialog that closes while an inner one stays open, then opens again; unmount while open; a Dialog holding a Spinner unmounted in one commit; each of these under StrictMode; a Spinner whose `label` toggles; a Spinner and an open Dialog given a new callback `ref` every render; a Dialog in another document; a discarded render; a Dialog over a sibling Dialog | A start with no end or two ends; a `surface.close` before a `loading.end` inside it; an inner open before its outer; a StrictMode replay that breaks nesting or reuses an `id`; a label toggle whose new start precedes the old end; an end and a new start while the element stays in the document; a wrong `parentId` or `surfaceId`; a start whose element is not in the document, or whose `<dialog>` is not in the top layer; an event from a discarded render; an event object that changes or differs between providers; a `surface.open` after the Dialog around it opens again, or after React shows it again, that carries the `time` of an earlier opening; that inner Dialog's first `surface.open` carrying a `time` from before its outer Dialog opened; an `element` from a document other than the one the Dialog renders into, or a `time` from that window's clock |
| FR14     | Type tests on the event union; jsdom kind-filter cases; consumer-doc check                                                                                                                                                                        | `type` narrowing each event to its fields; a provider with no `kinds` and one with `kinds={['loading']}`, both around a Dialog that holds a Spinner                                                                                                                                                                                                                                                                                                                                                                                                                                                      | An event whose fields `type` does not narrow; a provider with no `kinds` that misses a kind; a provider with `kinds` that receives a kind it does not name; declarations or a doc that do not mark the unions as growing                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| FR15     | jsdom Dialog cases; a real browser for `showModal()`                                                                                                                                                                                              | a modal open and close; `isInline`; a switch to `isInline` while open; unmount while open; an open Dialog inside a closed Dialog; a `useImperativeDialog` element under a provider; an open Dialog in server HTML; AlertDialog; CommandPalette; a sheet confirmation                                                                                                                                                                                                                                                                                                                                     | An inline Dialog that reports; a modal Dialog that does not; a Dialog inside a closed Dialog that reports before it opens; a composed Dialog that reports another `component`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| FR16     | jsdom Spinner cases                                                                                                                                                                                                                               | a Spinner alone; in an open Dialog; in a closed Dialog that then opens; a Button with `isLoading`; a Button with a pending `clickAction`; the Spinners of TextInput, Selector, Switch, CheckboxInput, FileInput, DateInput, Tokenizer, Typeahead, CommandPalette, Chat and Thumbnail; a theme's `spinner` indicator                                                                                                                                                                                                                                                                                      | A Spinner in a closed Dialog that reports; a composed Spinner that does not report, or reports another `component`; a delayed ring that reports only when it appears                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| FR17     | jsdom portal and hiding cases; a real browser                                                                                                                                                                                                     | a Spinner in a toast hosted inside an open modal; a Spinner in a region that CSS hides; a Spinner and an open Dialog in a Suspense boundary that shows its fallback again, then resolves; the same under Activity `hidden`, `visible`, then unmounted while hidden; a Suspense boundary that unmounts while it shows its fallback again                                                                                                                                                                                                                                                                  | A `surfaceId` taken from the DOM instead of the React tree; a Spinner that stops reporting because CSS hides it; an open Dialog with no close while hidden; a start with no end after an unmount while hidden; a restart that reuses an `id`; a second end from a subtree that unmounts while hidden                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| FR18     | Server render plus hydration in a real browser; two concurrent server renders; a streamed server render                                                                                                                                           | a page with a Spinner and an open Dialog in its server HTML; two requests rendered at the same time; a Suspense fallback Spinner in streamed server HTML                                                                                                                                                                                                                                                                                                                                                                                                                                                 | A listener call or an id on the server; a hydration mismatch; no `loading.start` after hydration; event state shared between requests; a server-rendered fallback that reports                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| FR19     | The reference-page size report on INV10's four reference pages (docs, which reaches Spinner through ListItem's read-only task checkbox, and form, menu and table, which reach it through Button), plus a page with Dialog and a Spinner-only page | each page with and without the provider imported                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | A page over INV10's budget without the provider; Dialog event code on a Spinner-only page; event-building code that a page reaches without the provider's import                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

## Decision log

### DEC-1 — Components report neutral events, and the app decides what they mean

**Reference:** `spec:AST-148/DEC-1`
**Decider:** `imdreamrunner`, `2026-12-16`

Astryx reports what its components show, in component terms, and holds no
policy about what an app measures. Whether a nested Dialog starts its own trace
or joins its parent's, when a measurement ends, which loaders count toward it,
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
  owns the wait, with a standalone Spinner left unmarked; or no field, where an
  app marks its own Spinners with its own attribute and reads it from
  `element`, and a composed Spinner stays unmarked.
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
- **OQ5 — Does Core keep `createComponentEventsProvider`?** (`human-api`) A
  Server Component cannot pass a client function, so FR7 adds a factory that
  turns a listener into a provider a Server Component places. Options: keep it,
  as FR7 states, at the cost of one more stable export, so that a Server
  Component app places a listener with one line in a client module; or drop it,
  and the provider's doc shows the three-line client component that renders
  `ComponentEventsProvider` with the app's listener, so Core keeps one fewer
  API.
- **OQ6 — What is the listener prop called?** (`human-api`) Callbacks follow
  the shared naming grammar (`architecture:public-component-api` INV2), and the
  contributor API conventions name a synchronous callback `on<Verb>`, as
  `onChange`; the name is permanent once released.
  Options: `onEvent`, as FR1 states; `onComponentEvent`, longer and clearer
  beside other `on…` props; or another name.
- **OQ7 — Does a provider with `kinds` narrow the event type its listener
  receives?** (`human-api`) Options: yes, so that with `kinds` the type of the
  event `onEvent` receives lists only those kinds, and a kind the vocabulary
  gains never breaks that listener's code, at the cost of a generic type; or
  no, as FR1 states, so that every listener receives `ComponentEvent`, the
  declarations mark it as a union that grows (FR14), and a listener keeps a
  default branch.
