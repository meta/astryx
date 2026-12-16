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

An app learns what a person sees in Astryx components: when a dialog opens
and closes, and while a loader shows. Astryx reports these moments as plain
component events to a listener that the app provides. The app turns them into
whatever it needs, such as timing traces or usage analytics. Astryx names no
tracing or analytics system, and an app with no listener sees no change.

## Non-goals

- What an app does with an event: the traces, metrics, logs or sampling it
  builds from it.
- Marks in server-rendered HTML. Events describe what happens in the browser
  after hydration (FR12).
- Wrapping a component's content in an app's own React context (OQ3).
- Whether a loader blocks the content around it or refreshes it in the
  background (OQ2).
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
  `ComponentEventsProvider` takes `onEvent: (event: ComponentEvent) => void`
  and `children`, and renders no element of its own. Every event that a
  component in its subtree reports reaches `onEvent`, including a component
  whose DOM renders into a portal or the top layer. `ComponentEventsProvider`,
  `ComponentEventsProviderProps`, `ComponentEvent` and each event type in FR5
  are stable exports of `@astryxdesign/core`.
- **FR2 — An event reaches every enclosing provider, the innermost first.** In a
  subtree under two or more providers, each provider's `onEvent` receives the
  event once, in order from the innermost provider to the outermost. A
  provider receives no event from outside its subtree.
- **FR3 — Without a provider, nothing changes.** A component with no provider
  above it builds no event, schedules no work for events, renders the same DOM,
  and renders no more times than without this record.
- **FR4 — A failing listener breaks nothing.** When `onEvent` throws, the
  component keeps working, the remaining providers still receive the event, and
  the error is reported through the global error reporting of the page
  (`reportError`) instead of being thrown into React.

### The events

- **FR5 — Events are plain, typed objects.** `ComponentEvent` is the union of:
  - `{type: 'dialog.open', id, parentId, element}`;
  - `{type: 'dialog.close', id}`;
  - `{type: 'loading.start', id, surfaceId, element}`;
  - `{type: 'loading.end', id}`.

  `id`, `parentId` and `surfaceId` are strings or `null` as FR6 says;
  `element` is an `HTMLElement`. An event carries no other field, and its
  object is not reused.

- **FR6 — Ids link a loader to the surface it shows in.** Each `dialog.open` and
  `loading.start` carries an `id` unique among the events of the page, and its
  matching `dialog.close` or `loading.end` carries the same `id`.
  `parentId` is the `id` of the open Dialog the opening Dialog renders inside,
  and `surfaceId` is the `id` of the open Dialog the loader shows in; each is
  `null` when there is none.
- **FR7 — Every start has one end.** Each `dialog.open` is followed by exactly one
  `dialog.close` with its `id`, and each `loading.start` by exactly one
  `loading.end`. Within one update, the `loading.end` of each loader in a Dialog
  precedes that Dialog's `dialog.close`, and a Dialog's `dialog.open` precedes
  the `loading.start` of each loader shown in it.
- **FR8 — `element` is the element the person sees.** The `element` of
  `dialog.open` is the Dialog's `<dialog>` element. The `element` of
  `loading.start` is the loader's root element. Each stays in the document
  until its matching close or end event.
- **FR9 — Events follow the commit.** A component reports an event after React
  commits the change it describes and before the browser paints that commit.
  A render that React discards reports nothing.

### Components that report events

- **FR10 — A modal Dialog reports its open and close.** A Dialog reports
  `dialog.open` when it opens as a modal and `dialog.close` when it closes or
  unmounts while open. A Dialog rendered with `isInline` reports no events, and
  loaders in its content report the surface around it in `surfaceId`.
- **FR11 — A Spinner reports while it shows.** A Spinner reports `loading.start`
  when it mounts outside any Dialog or inside an open one, and `loading.end`
  when it unmounts or the Dialog it shows in closes. A Spinner inside a closed
  Dialog reports nothing until that Dialog opens. A Spinner that another Astryx
  component renders, such as the busy indicator of a Button, reports in the
  same way.

### Server rendering

- **FR12 — Events begin at hydration.** `ComponentEventsProvider` renders on the
  server and receives nothing there. A Spinner present in server-rendered HTML
  reports `loading.start` when the page hydrates. Ids are created in the
  browser after the commit, so the server and client markup match.
  `ComponentEventsProvider` is a client component, so its `onEvent` function
  comes from client code. FR12 limit: Astryx reports nothing for the time
  between the first paint of server HTML and hydration.

### Cost

- **FR13 — The events cost a page little when no provider listens.** A page
  that renders Dialog and Spinner with no provider grows by no more than an
  unused optional feature may grow
  (`architecture:component-import-boundaries` INV10). The code that a Spinner
  needs for events stays separate from the code a Dialog needs, so a page whose
  first load has only loaders loads no Dialog event code.

### Platform support

- Supported feature/engine floor: the repository's supported engines; no new
  DOM or CSS feature. `reportError` falls back to a deferred rethrow where an
  engine lacks it.
- Unsupported behavior: none. A server render reports no events (FR12).
- Browser evidence: event order and pairing in jsdom; a hydration case in a
  real browser; the reference-page size report for FR13.

## Current-state impact

- `architecture:public-component-api`: one provider component and its event
  types join the public API. Astryx adds no data attribute for events.
- `architecture:react-component-runtime`: each Effect that reports an event
  syncs the component with the app's listener, an external system, and its
  Effect note names it.
- `architecture:component-import-boundaries`: FR13 sits inside INV10's budget
  for an unused optional feature.
- `component:Dialog` and `component:Spinner`: their records link FR10 and FR11.
- Consumer docs: the Dialog and Spinner docs name the events they report, and
  `ComponentEventsProvider` has its own doc.
- FR1 gap: `@astryxdesign/core` exports no `ComponentEventsProvider`.
- FR10 gap: Dialog reports no events.
- FR11 gap: Spinner reports no events.

## Verification

| Contract | Verification                                                                  | Representative states                                                                                                                                                                      | Mutation or failure expectation                                                                                                                                         |
| -------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1–FR3  | jsdom provider cases                                                          | one provider; two nested providers; a component outside a provider; a Dialog whose content renders into a portal                                                                           | An event missing from a provider, delivered twice, delivered outer-first, or delivered to a provider outside the subtree; extra renders or DOM changes with no provider |
| FR4      | jsdom error case                                                              | a listener that throws, under a second provider                                                                                                                                            | A thrown error that unmounts the component, stops the second provider's delivery, or is not reported                                                                    |
| FR5–FR9  | jsdom event-log cases                                                         | open then close; a Spinner in an open Dialog; a Dialog that opens inside an open Dialog; an outer Dialog that closes while an inner one stays open; unmount while open; a discarded render | A start with no end or two ends; a close before the ends of its loaders; a wrong `parentId` or `surfaceId`; an event from a discarded render                            |
| FR10     | jsdom Dialog cases                                                            | a modal open and close; `isInline`; unmount while open                                                                                                                                     | An inline Dialog that reports; a modal Dialog that does not                                                                                                             |
| FR11     | jsdom Spinner cases                                                           | a Spinner alone; in an open Dialog; in a closed Dialog that then opens; a Button's busy Spinner                                                                                            | A Spinner in a closed Dialog that reports; a composed Spinner that does not                                                                                             |
| FR12     | Server render plus hydration in a real browser                                | a page with a Spinner in its server HTML                                                                                                                                                   | An event on the server; a hydration mismatch; no `loading.start` after hydration                                                                                        |
| FR13     | The reference-page size report, with Dialog-and-Spinner and loader-only pages | no provider on each page                                                                                                                                                                   | A page over INV10's budget; a loader-only page that loads Dialog event code                                                                                             |

## Decision log

### DEC-1 — Components report neutral events, and the app decides what they mean

**Reference:** `spec:AST-148/DEC-1`
**Decider:** `imdreamrunner`, `2026-12-16`

Astryx reports what a person sees, in component terms, and holds no policy about
what an app measures. Whether a nested Dialog starts its own trace, when a
measurement ends, and which opens an app ignores are the app's choices, made
from the ids and order that FR6 and FR7 give it. One listener serves tracing,
analytics and any other use.

Rejected: a tracer contract that Core calls to start, join and cancel an app's
measurements, because it puts the app's measurement policy into Core.

### DEC-2 — The events are stable API

**Reference:** `spec:AST-148/DEC-2`
**Decider:** `imdreamrunner`, `2026-12-16`

`ComponentEventsProvider`, its props and the event types follow the stable
compatibility promise. A change to an event name or field is a breaking change.

Rejected: `_experimental` names outside the stable promise, because apps build
lasting measurements on these names.

## Open questions

- **OQ1 — Does a provider or a page-wide subscription deliver the events?**
  (`human-api`) A provider (FR1) is scoped to a subtree, safe when one server
  renders many requests, and testable without global state; a Server Component
  cannot pass it a function. A page-wide subscription reaches code that runs
  before the first render, outside React, and holds page-wide state.
- **OQ2 — Does a loader say whether it blocks the content?** (`human-api`) Every
  Spinner reports the same events, so a background refresh looks like blocking
  work. A prop on Spinner, or a field set by the component that renders it,
  would tell the two apart.
- **OQ3 — Does a surface offer a slot that wraps its content?** (`human-api`)
  Some app libraries read their own React context inside the content they
  measure. Events cannot provide it; a render slot on the provider can.
- **OQ4 — Which other components report events?** (`human-design`) Candidates
  are Popover, HoverCard, Drawer, BottomSheet, Skeleton, ProgressBar, a Button's
  action, and Typeahead's search.
