---
schema_version: 4
template_version: 2
kind: system-spec
id: spec:AST-143
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
phase: proposed
owners: [cixzhang]
affects_architecture: [architecture:react-component-runtime]
affects_families: []
affects_contributing: [contributing:api-conventions]
affects_consumer_docs: [useDevWarning, browser-support]
---

# Runtime checks and development diagnostics system spec

<!-- Describe the system, not the project: present tense, what it does. No proposals, history, pull requests, research, or project status (what is built so far, what goes first) in the record. A requirement gap reads `<FR or INV id> gap: <observable mismatch>`; one line such as `Status: in progress` may say the record is still in progress. See docs/contributing/spec-writing.md and report its rubric results in the pull request. -->

## Intent

People build with Astryx in TypeScript. Astryx Core and RichText add no
development check for a mistake their types already reject, and a production
build carries no development diagnostics. Runtime
checks stay only where a type cannot speak: a browser that lacks a feature,
server rendering, code and systems Astryx does not own, data a person types or
a server sends, and the few builder mistakes that compile but change what a
person sees or can do.

## Non-goals

- JavaScript callers that bypass the type contract. They get no development
  checks for that misuse (DEC-2).
- The public exports `devWarn`, `devError`, `warnOnce`, `formatDevMessage` and
  `useDevWarning` keep their names and signatures; this spec changes where Core
  uses them and what they cost in production.
- Turning prop combinations that a diagnostic reports into discriminated union
  types. That is a public API change for each component and its own decision.
- Lab, Charts, Vega and React Native.
- Equivalent internal implementations remain valid when they satisfy this
  contract.

## Requirements

- **FR1 — No development check repeats a type.** Core and RichText add no
  development-only check, warning, throw or stand-in for misuse that their
  TypeScript types already reject, such as a missing required prop or a value
  of the wrong declared type (DEC-2). How a component guards its own props at
  runtime, including whether it calls a callback only when present, is decided
  for each component in its own record (DEC-1). A value that caller code returns at runtime, such as a resolver's result, a plugin object or a callback's return value, is not a prop: it may be checked under FR2 reason 3 and reported under FR4 item 6.
- **FR2 — A runtime check names one of five reasons.** Shipped code checks a
  value at runtime only when one of these holds:
  1. **Browser capability.** The API or CSS feature is outside Baseline in one
     of the support tiers of `spec:AST-013` (FR1, FR6). The check detects the capability, except for a narrow engine workaround that `spec:AST-013` FR6 allows.
  2. **Server rendering.** The code can run where `window` or `document` does
     not exist (`spec:AST-013` FR9).
  3. **Code and systems Astryx does not own.** A caller's callback, plugin or
     search source, a lazily loaded chunk, media devices, the clipboard, a
     network request, or a browser call that can throw or reject. The check
     keeps the component's own state working when that code fails.
  4. **Untrusted data.** Text a person types, a URL, a date, time or time-zone
     string, a locale, JSON or Markdown source: values whose type is `string`
     but whose content the type cannot constrain.
  5. **A relation the type cannot state.** A value that must match the
     current state, such as a key that names a mounted item, a minimum that is
     at most its maximum, or a size the layout can honour.
- **FR3 — Capability checks follow the support floor.** An API that is
  Baseline in both `spec:AST-013` tiers is called directly. A test environment
  that lacks it supplies it in test setup; production code does not carry a
  check for a test environment.
- **FR4 — Diagnostics report what compiles but harms a person.** A
  development diagnostic exists only for a builder mistake that type checking
  of the props cannot catch and that changes what a person sees or can do:
  1. **Accessibility** — the values passed leave a control, dialog or image
     without an accessible name, or leave a control out of keyboard reach.
  2. **Composition** — a part is rendered outside the owner it needs, or two
     parts that must match do not.
  3. **Ignored props** — a prop has no effect in the combination given, or
     another prop overrides it.
  4. **Deprecation** — a deprecated prop is still in use, where the record that deprecates it requires a development warning.
  5. **Fallback** — a runtime value falls back: a date that does not parse, an
     unknown time zone, a missing translation, an unsupported calendar,
     windowing turned off.
  6. **Caller code output** — a value that caller code returns at runtime,
     such as a resolver's result, a plugin object or a callback's return
     value, is outside its contract, and the component ignores or replaces
     it (FR2 reason 3).

  A diagnostic names the component, the prop or value, and the fix, in the
  `Component: message` form, and repeats at most once for each mounted
  instance or key.

- **FR5 — Diagnostics cost nothing in production.** A production build of a
  product drops every diagnostic: its message, the work that builds the
  message and decides whether to show it, and any hook or effect that exists
  only to show it. The public `useDevWarning` hook does no work in production.
  A report of a real runtime failure, such as a caller's plugin that threw, is not a diagnostic. It follows the record of the component that reports it, as Markdown plugin failures follow `spec:AST-036` FR29; where no record decides, `devError` reports it in production.
- **FR6 — A runtime check that a type makes impossible is a defect.** A
  condition, optional chain or nullish default that the declared types make
  always true, always false or never used is removed, unless FR2 names its
  reason. A component's guards on its own props follow its record instead
  (DEC-1).

### Platform support

- Supported feature/engine floor: [Browser Support guide](../../../packages/cli/assets/docs/browser-support.doc.mjs), as `spec:AST-013` FR1–FR3 define it.
- Unsupported behavior: an API outside Baseline in a tier keeps its capability
  check and the reduced fallback of `spec:AST-013` FR7–FR8.
- Browser evidence: a production build of a page that uses every Core
  component, in each bundler Core supports, contains no diagnostic message.

## Current-state impact

- `architecture:react-component-runtime` gains the rule that a hook which
  exists only for a diagnostic does no work in production (FR5).
- The `useDevWarning` consumer doc says the hook is free in production.
- Contributing guidance for API conventions names the FR2 reasons and the FR4
  diagnostic kinds.
- Under FR1, `spec:AST-111` FR1 and the calendar rows of `component:InternationalizationProvider`, `component:Calendar`, `component:DateInput`, `component:DateRangeInput` and `component:DateTimeInput`, `family:input-fields` FR10, `component:TextInput` FR13, `component:Heading` FR1, `component:Theme`, `component:Popover`'s Tab behavior, `component:Icon` FR1 and `spec:AST-116` FR12 keep their runtime fallbacks for values
  the types reject and carry no development warning for them.

## Verification

| Contract | Verification                                                                                                                                                                              | Representative states                                                           | Mutation or failure expectation                                        |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| FR1      | A lint ban on development checks of typed props (`devPropError`-style throws, missing-value stand-ins)                                                                                    | a missing required prop, a wrong-typed value                                    | adding such a check fails lint                                         |
| FR6      | Type-aware lint `@typescript-eslint/no-unnecessary-condition` over Core and RichText source, with a baseline that may only shrink; prop guards that a component record decides are exempt | an optional chain on a non-nullable value, a nullish default that never applies | adding such a condition outside a record-decided prop guard fails lint |
| FR2, FR3 | Lint of `typeof <api> === 'function'` checks against the list of APIs Baseline in both tiers, generated with the Browser Support rows                                                     | a check of `getAnimations`, `matchMedia`, `requestAnimationFrame`               | a check of a both-tier API fails lint; a check of a newer API passes   |
| FR4      | Review: a new diagnostic names its FR4 kind in the pull request; CodeBunny flags a diagnostic that repeats a type                                                                         | a missing-name warning, a malformed resolver result, a required-prop warning    | a diagnostic for a typed required prop is a review finding             |
| FR5      | A production-build test over every Core component in each supported bundler that searches the bundle for diagnostic messages                                                              | Vite, webpack, esbuild and Next production builds                               | any surviving diagnostic message fails the test                        |
| FR5      | A unit test that `useDevWarning` schedules no effect when built for production                                                                                                            | production and development builds                                               | an effect in production fails                                          |

## Decision log

### DEC-1 — Callback props are decided for each component

**Reference:** `spec:AST-143/DEC-1`
**Decider:** cixzhang, 2026-12-02

The owner decided that Core has no shared rule for callback props: each
component decides whether a callback is required, and its record says so. This
spec does not add a Core-wide callback rule.

### DEC-2 — TypeScript is the supported way to build with Astryx

**Reference:** `spec:AST-143/DEC-2`
**Decider:** cixzhang, 2026-11-30

The owner said, verbatim: "i feel like of ots an agent thing it should be
using typescript and theres no wxpectations for js" Development checks for misuse that the types
already reject, written for JavaScript callers who skip them, are not part of
the product.

### DEC-3 — Runtime checks need a named reason, and diagnostics stay out of production

**Reference:** `spec:AST-143/DEC-3`
**Decider:** cixzhang, 2026-12-02

Shipped code avoids defensive checks: a runtime check needs one of the five
reasons of FR2, a diagnostic is one of the six kinds of FR4, and neither costs
a product anything in production.

## Open questions

- **OQ1 — Hostile-input hardening in Markdown plugins** (`human-design`):
  should the Markdown plugin protocol keep its guards against values whose
  `then` accessor throws and other hostile shapes, given that plugins are
  caller code (FR2 reason 3) but such values do not arise from TypeScript
  callers?
