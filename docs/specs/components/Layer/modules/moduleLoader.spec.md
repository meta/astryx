---
schema_version: 3
template_version: 4
kind: module
id: module:LayerProvider/moduleLoader
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
owners: [cixzhang]
review_triggers: [behavior, accessibility, react-runtime]
verified_by:
  [
    packages/core/src/utils/moduleLoader.test.ts,
    packages/core/src/Selector/Selector.sheetLoadFailure.test.tsx,
    packages/core/src/DateRangeInput/DateRangeInput.calendarLoadFailure.test.tsx,
  ]
parent_component: component:LayerProvider
references:
  [
    architecture:component-import-boundaries/DEC-7,
    architecture:interaction-modality,
    architecture:knowledge-contracts,
  ]
---

# moduleLoader module contract

<!-- path-applicability:v1 -->

```json
{
  "paths": [
    "packages/core/src/utils/moduleLoader.ts",
    "packages/core/src/internal/module-loader.ts"
  ]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | None. `createModuleLoader` in `packages/core/src/utils/moduleLoader.ts` is internal: Core imports it by relative path, and Lab imports it from `@astryxdesign/core/internal/module-loader`, which is outside the public API.                                                                                                                                                                                                    |
| Behavior                | One shared load per module. The loader catches every failed load, so none reaches React rendering or the page. Each loader call passes a `fallback`: what renders in the surface's place while its module is unavailable, `null` for nothing. It renders until a later ask loads the module: the next intent, and for a non-null `fallback` also a reconnect or a short bounded backoff. Development builds warn once per load. |
| End-user impact         | A person whose connection drops a deferred chunk keeps a working page: the trigger works without its surface, or a static stand-in shows content they must see. In an engine that keeps a failed module, the surface stays unavailable until the page reloads.                                                                                                                                                                  |
| Builder impact          | None for apps. A Core or Lab author defers a module only through this loader (`architecture:component-import-boundaries` INV12). Each loader call passes its own `fallback` (DEC-1).                                                                                                                                                                                                                                            |
| Compatibility/readiness | Internal; no public API or default changes. Draft. FR2 gap, FR3 gap and FR5 gap below.                                                                                                                                                                                                                                                                                                                                          |
| Review checks           | Reject a deferred load outside this loader; a failure that reaches an error boundary, an unhandled rejection or an uncaught page error; a loader call with no `fallback`; a kept failure; a retry without an intent for a `null` fallback, or a backoff that does not stop; a second development warning for one load; a load the loader starts with no caller asking.                                                          |
| Governing rules         | `architecture:component-import-boundaries` INV6, INV12, DEC-7; `architecture:interaction-modality` INV7; `architecture:knowledge-contracts` DEC-22 (an internal module other components import needs a record).                                                                                                                                                                                                                 |

This table is a review projection; the body below is authoritative.

## Intent

A deferred load can fail: a dropped connection, a blocked request, or a
chunk a deploy removed. The shared module loader is the one place where Core
and Lab load a module on demand, so it is the one place that catches that
failure and renders what the page shows instead. A surface's own record says
what its `fallback` shows; this record says how the loader renders it and
asks again.

## Compatibility and migration

- Released default preserved: `yes`
- Compatibility class: internal; no API, default, or observable delta for an
  app
- Migration decision: `architecture:component-import-boundaries/DEC-7`

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The one pending load per module, the cached module, and the subscription
  that tells a host when a load completes (FR1).
- Catching each failed load (FR2), rendering the `fallback` each loader
  call passes (FR3), asking again after a failure (FR4), and the development
  warning (FR5).

**Does not own / non-goals**

- Which deferred loads exist, when each starts, and how a held intent
  replays — owned by `architecture:component-import-boundaries` INV1, INV2,
  INV4 and INV11.
- What a surface's `fallback` shows — owned by that surface's own
  record.
- Aggregate layer configuration and the toast viewport — owned by
  `component:LayerProvider`.

## Public API and concepts

| Concept    | Closed values or states                  | Meaning                                                                                                                    | Default                            | Owner                               | Stability    |
| ---------- | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- | ----------------------------------- | ------------ |
| load state | idle, pending, loaded, failed            | where one module's load is; `failed` lasts until the next ask                                                              | idle                               | `module:LayerProvider/moduleLoader` | stable       |
| `fallback` | a React node, or `null`                  | what renders in the surface's place while its module is unavailable after a failed load; `null` renders nothing (FR3)      | none; every loader call passes one | `module:LayerProvider/moduleLoader` | experimental |
| ask        | a caller's intent, open, or named moment | the event that starts a load or asks again after a failure; the loader asks by itself only for a non-null `fallback` (FR4) | none                               | `module:LayerProvider/moduleLoader` | stable       |

## Behavioral contract

| ID  | Candidate invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Basis                                                                           | Draft review state |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ------------------ |
| FR1 | One loader holds one pending load of its module. A second ask while it runs shares it. A success is kept, and the module is readable at once from then on, with no suspended render. Each completed load tells the loader's subscribers.                                                                                                                                                                                                                                                                                                                                                 | current behavior                                                                | settled            |
| FR2 | The loader catches every failed load. No failure leaves the loader as a thrown error or a rejected promise: none reaches a React render, an error boundary, an unhandled rejection, or an uncaught page error.                                                                                                                                                                                                                                                                                                                                                                           | `architecture:component-import-boundaries` DEC-7, INV6                          | human decision     |
| FR3 | Each loader call passes a `fallback`, the React node that renders in the surface's place while its module is unavailable after a failed load. A `null` fallback renders nothing: the trigger or host stays mounted and operable without the surface, a held intent is dropped, and any native behavior the trigger suppressed returns. A non-null fallback is static, built from modules the host already loads, and carries content a person must see or an action that is the only path to a task. The host keeps no surface open and shows no false state while the fallback renders. | DEC-1; `architecture:component-import-boundaries` DEC-7, INV6; current behavior | settled            |
| FR4 | A failed load is not kept. The next ask calls the import function again, and the `fallback` renders until a load succeeds. A caller's ask starts the first load. After a failure, a load whose `fallback` is `null` asks again only at the next intent. A load with a non-null `fallback` shows content that waits for no intent, so the loader also asks again when the browser reports a reconnect (`online`) and on a bounded backoff, such as 1 s and then 4 s, after which it stops; a later intent or reconnect still asks.                                                        | current behavior; `architecture:component-import-boundaries` INV2, INV6; DEC-7  | human decision     |
| FR5 | A development build warns once per loader, at its first failed load, and names the surface. A production build prints nothing.                                                                                                                                                                                                                                                                                                                                                                                                                                                           | `architecture:component-import-boundaries` INV6                                 | verify             |

FR4 limit: whether a new ask fetches the chunk again is the browser's, so an
intent, a reconnect, or a backoff retry recovers only in an engine that fetches
a failed URL again. In a
build that loads chunks as native ES modules, Chromium 159 and WebKit 27.2
fetch the chunk again and the load recovers; Chromium 149, Firefox 151 and
WebKit 26.5 keep the failed module for that URL, so the import fails with no
request and the `fallback` renders until the page reloads.

FR2 gap: `load()` returns a promise that rejects on a failure, and the menu
sheet's `React.lazy` wrappers pass that rejection into rendering
(`architecture:component-import-boundaries` INV6 gap).

FR3 gap: the loader takes no `fallback`. Each caller writes its own
failure path: Selector's and DateRangeInput's sheets, DateRangeInput's
Calendar, MobileNav's drawer, Lab's MediaPlayer marker popover, Text's
truncation tooltip and the cut-text module render nothing in the surface's
place; PowerSearch's value-only matches answer the query with its other
rows.

FR5 gap: the warning is the caller's `onLoadFailure` or its own catch, so
Text's truncation tooltip, the cut-text module and PowerSearch's value-only
matches warn nothing.

### Performance and resources

- **PR1 — Nothing at import.** Creating a loader starts no load, adds no
  listener, and holds one closure. The import function runs only at an ask.

## Accessibility contract

- **AR1 — A failure keeps the trigger.** With a `null` fallback, the trigger
  keeps its role, accessible name, tab stop and focus
  (`architecture:component-import-boundaries` INV3). A fallback for an
  essential action keeps it reachable from the interaction point that
  offered it (`architecture:interaction-modality` INV7).

## Design relationships

| Anatomy or state | Design requirement                                                                          | Representation authority | Module contract |
| ---------------- | ------------------------------------------------------------------------------------------- | ------------------------ | --------------- |
| `fallback`       | No visual representation is introduced; the surface's own record owns what a fallback shows | prescribed               | FR3, AR1        |

## Parent and system relationships

- `component:LayerProvider` is the record root for Core's layer machinery;
  the surfaces this loader defers are layers that a trigger opens.
- `architecture:component-import-boundaries` owns which loads exist and
  when they start (INV1, INV2, INV11), and requires this loader for every
  deferred load (INV12).

## Verification map

| Contract | Verification                                                                                                                                                                                                                                                                                                                                                                       | Representative states                                                                                                                 | Mutation or failure expectation                                                                                                                                                        |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1      | `moduleLoader.test.ts` shared-load case                                                                                                                                                                                                                                                                                                                                            | two asks at once; an ask after success                                                                                                | A second import call for one pending load, or a lost success, fails.                                                                                                                   |
| FR2      | `moduleLoader.test.ts` failure cases; per-surface tests with a rejecting import (`Selector.sheetLoadFailure.test.tsx`, `DateRangeInput.calendarLoadFailure.test.tsx`)                                                                                                                                                                                                              | a failed first ask; a failed ask while a host renders                                                                                 | A failure that rejects out of the loader, reaches an error boundary, or raises an unhandled rejection fails.                                                                           |
| FR3      | per-surface tests with a rejecting import, one with a `null` fallback and one with a non-null fallback                                                                                                                                                                                                                                                                             | a `null` fallback with a held tap; a non-null fallback for content a person must see                                                  | A surface left open, a dropped trigger, a missing fallback, or a held intent replayed after failure fails.                                                                             |
| FR4      | `moduleLoader.test.ts` ask-again case; fake-timer unit tests for a load with a non-null fallback: the backoff asks at each step and then stops, and an `online` event asks again; a load with a `null` fallback asks only at an intent; a real-browser test in Chromium, Firefox and WebKit that fails a chunk, then asks again, in a build that loads chunks as native ES modules | a failed ask then a new ask; a non-null fallback through its whole backoff; an `online` event; an engine that keeps the failed module | A kept failure, a retry with no intent for a `null` fallback, a backoff that never stops, or an `online` event that does not ask again fails; the per-engine result matches FR4 limit. |
| FR5      | a unit test that fails one loader twice in a development build and once in a production build                                                                                                                                                                                                                                                                                      | two failures of one loader; a production build                                                                                        | A second warning for one loader, or a production warning, fails.                                                                                                                       |
| AR1      | `architecture:component-import-boundaries` INV3 real-browser tests after a failed load                                                                                                                                                                                                                                                                                             | a failed load with a `null` fallback                                                                                                  | A trigger that loses its name, tab stop, or focus after a failure fails.                                                                                                               |

## Decision log

`architecture:component-import-boundaries` DEC-7 decides that every
deferred load goes through this loader and that the loader catches its
failure.

### DEC-1 — Each loader call passes its own `fallback`

**Reference:** `module:LayerProvider/moduleLoader/DEC-1`
**Decider:** `cixzhang`, `2026-12-09`

> "Lets avoid adding new vocabulary" — Owner decision, 2026-12-09 (Cindy),
> choosing that each component declares its load's failure behavior

Each component's loader call passes a `fallback`, a React node, as Suspense
and error boundaries take one; `null` renders nothing (FR3). The loader adds
no behavior names or module kinds. A load with a non-null `fallback` also
asks again at a reconnect and on a bounded backoff (FR4).

Rejected: the system setting each load's failure handling by the kind of
module it loads.

## Open questions

- None.

## Content boundary

This record does not duplicate which loads exist, when they start, or how a
held intent replays; `architecture:component-import-boundaries` owns them. A
surface's fallback content belongs to that surface's record.
