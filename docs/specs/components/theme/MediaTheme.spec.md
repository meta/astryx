---
schema_version: 3
template_version: 7
kind: component
id: component:MediaTheme
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-11-01
owners: [cixzhang]
review_triggers: [public-api, behavior, theming]
verified_by:
  [
    packages/core/src/theme/MediaTheme.dom.test.tsx,
    packages/core/src/hooks/useAutoMediaMode.test.ts,
  ]
modules: []
families: []
design_specs: []
architecture: [architecture:theme-application]
contributing: []
system_specs: []
---

# MediaTheme component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                        |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `MediaTheme` with a required `mode` (`dark`, `light`, `auto`, `off`), `fallback` (`dark`, `light`; default `dark`), and `children`.             |
| Behavior                | Marks a subtree as sitting on a dark or light surface so tokens switch to match, through a layout-neutral wrapper; `auto` measures the surface. |
| End-user impact         | Text and controls placed over images or video stay readable against that surface while keeping the app's theme.                                 |
| Builder impact          | None.                                                                                                                                           |
| Compatibility/readiness | Records shipped behavior; no public change. One implementation gap, listed under Current-state impact.                                          |
| Review checks           | Reject a wrapper that remounts children when the mode changes, a probe element left behind, or a surface mode that replaces the theme.          |
| Governing rules         | `architecture:theme-application` INV8.                                                                                                          |

This table is a review projection; the body below is authoritative.

## Intent

MediaTheme marks content that sits on a dark or light surface, such as text
over a photo, so compiled theme CSS switches its surface tokens while keeping
the active theme. Consumer usage lives in `MediaTheme.doc.mjs`.

## Compatibility and migration

- Released default preserved: `yes`
- Compatibility class: records shipped behavior; no public change
- Controlled/uncontrolled behavior: `mode` is caller-owned; `auto` measures
  the surface
- Migration decision: none

Consumer migration instructions belong in consumer docs and release notes.

## Current-state impact

- **A surface that stops being measurable keeps its old side.** With `auto`,
  once a surface has been measured, a later change that makes it unmeasurable,
  such as a new background image, keeps the last measured side instead of
  `fallback`. The consumer docs promise `fallback` whenever the backdrop is not
  knowable, so text can stay styled for the old surface (FR3).

## Ownership boundary

**Owns**

- The wrapper, its surface marker, and resolving `auto` with `fallback`
  (FR1–FR3).
- `packages/core/src/theme/MediaThemeSurface.tsx`: fixed-mode theme
  application, used by MediaTheme and Toast. It applies one side's
  surface marker, dark-page side and text color, and measures nothing. It is
  internal and not exported.

**Does not own / non-goals**

- What the surface marker does to tokens and component rules — owned by
  `architecture:theme-application` INV8 and the compiled theme CSS.
- The active theme and color mode — owned by `component:Theme`.

## Public concepts

| Concept  | Closed values or states        | Meaning                                                   | Availability by variant/orientation/state | Default  | Owner                  | Stability | Invalid-value behavior           |
| -------- | ------------------------------ | --------------------------------------------------------- | ----------------------------------------- | -------- | ---------------------- | --------- | -------------------------------- |
| Mode     | `dark`, `light`, `auto`, `off` | The surface the subtree sits on, measured, or no marker.  | Every MediaTheme.                         | required | `component:MediaTheme` | Stable    | TypeScript rejects other values. |
| Fallback | `dark`, `light`                | The side `auto` uses when the surface cannot be measured. | `auto` only.                              | `dark`   | `component:MediaTheme` | Stable    | TypeScript rejects other values. |

### Contract block

This record's contract, in the vocabulary of `architecture:component-contracts`. `pnpm check:contracts` validates it.

```astryx
component: MediaTheme
cites: [FR1, AR1, AV1, FR2, PR1, ORD1]
outcome:
  role: generic
  name: unnamed
  reachable: never
  sequential: read-then-actions
parts:
  root: {}
props:
  mode:
    type: named(MediaThemeMode:enum[dark,light,auto,off])
    required: true
    doc: 'Surface luminance context: dark for content over dark backgrounds (light text, white-tinted interactions), light for content over light backgrounds (dark text, black-tinted interactions), auto to decide from the painted surface (no media context when the ambient text already reads on the surface at 3:1, otherwise the side that reads better), and off to turn it off explicitly. The element renders either way, so a surface can switch contexts without remounting children.'
  fallback:
    type: enum[dark,light]
    default: dark
    doc: 'Which side auto uses when the surface cannot be measured: during SSR, on the first client frame, and whenever the backdrop is not knowable from CSS, most often a background-image, whose pixels need sampling (useImageMode) rather than a computed style. Ignored unless mode is auto.'
  children:
    type: content
    required: true
    doc: Content to render with inverted token context.
uses:
  media-mode:
    part: root
    bind: {mode: prop.mode, fallback: prop.fallback}
```

### Media mode module block

The behavior this component composes, in the vocabulary of `architecture:component-contracts`: the ports its contract binds and the host events the module takes. Only this component uses it.

```astryx
module: media-mode
ports:
  mode: {type: 'enum[auto,dark,light]', doc: The mode the component binds.}
  fallback: {type: 'enum[dark,light]', doc: The fallback the component binds.}
```

## Behavioral and layout contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Basis                    |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| FR1 | MediaTheme always renders one wrapper with `display: contents`, so switching to or from `off` never remounts its children.                                                                                                                                                                                                                                                                                                                                              | Current source and tests |
| FR2 | `dark` and `light` mark the wrapper with that surface and the primary text color; `off` renders no marker. The content colours inside a marked surface follow `architecture:theme-application` INV8.                                                                                                                                                                                                                                                                    | Current source and tests |
| FR3 | `auto` measures the surface behind the wrapper on each render and marks it dark or light, renders no marker when the surface's own text already reads on it at 3:1, and uses `fallback` when the surface cannot be measured; it leaves no probe element. `fallback` is ignored for explicit modes. Implementation gap: once a measurement has succeeded, a surface that becomes unmeasurable keeps the last measured side instead of `fallback` (Current-state impact). | Current source and tests |

### Allowed variation

- **AV1 — Content.** Children vary; components inside adapt through tokens.

### Representative states

| State                      | Required invariant                                                                                   | Allowed variation |
| -------------------------- | ---------------------------------------------------------------------------------------------------- | ----------------- |
| `dark` or `light`          | Surface marker set.                                                                                  | Content.          |
| `off`                      | No marker; children not remounted.                                                                   | Content.          |
| `auto`, unmeasured         | Marker from `fallback`; after an earlier measurement, the last measured side (Current-state impact). | Fallback.         |
| `auto`, measured           | Marker from the measured surface.                                                                    | Surface.          |
| `auto`, text already reads | No marker.                                                                                           | Surface.          |

### Transformation and precedence order

- **ORD1 — Mode.** An explicit mode wins; `auto` uses the measurement, then
  `fallback`.

### Performance and resources

- **PR1 — Measurement.** Only `auto` measures the surface.

## Accessibility contract

- **AR1 — No semantics.** The wrapper adds no role, name, or focus target.

## Design relationships

| Anatomy or state | Design requirement                               | Representation authority | Hierarchy role | Component contract |
| ---------------- | ------------------------------------------------ | ------------------------ | -------------- | ------------------ |
| Wrapper          | Carries the surface marker without a layout box. | Current source           | Supporting     | FR1, FR2           |

MediaTheme renders no themable part of its own, so no anatomy-theming map
applies.

## Family and system relationships

- `architecture:theme-application` INV8 owns what a surface marker changes and
  keeps the active theme.
- `component:Theme` owns the active theme and color mode.

## Verification map

| Contract | Verification                                                                                                                        | Representative states              | Mutation or failure expectation                                | Audit section               |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- | -------------------------------------------------------------- | --------------------------- |
| FR1, FR2 | `MediaTheme.dom.test.tsx` explicit-mode marker and `off` tests                                                                      | `dark`; `light`; `off`             | A wrong marker, a marker on `off`, or a missing element fails. | `audit:MediaTheme/behavior` |
| FR3      | `MediaTheme.dom.test.tsx` fallback, explicit-fallback, ignored-fallback, and probe tests                                            | `auto` unmeasured                  | A wrong fallback or a leftover probe fails.                    | `audit:MediaTheme/behavior` |
| FR3      | `useAutoMediaMode.test.ts` surface-picking tests, including "answers off for a chromatic surface its ambient text already reads on" | dark, light, and readable surfaces | A wrong side, or a marker where the text already reads, fails. | `audit:MediaTheme/behavior` |

Read from source, with no focused test yet:

- FR1: `display: contents`, and children not remounting when the mode
  switches to or from `off`.
- FR2: the primary text color.
- FR3: measuring again on each render.

## Decision log

No component-local decision is recorded.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables or examples, theme
authoring, token definitions, or compiler output. It links to their owners.
