---
schema_version: 3
template_version: 7
kind: component
id: component:ToggleButton
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-10-25
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, theming, accessibility]
verified_by:
  [
    packages/core/src/ToggleButton/ToggleButton.test.tsx,
    packages/core/src/ToggleButton/__tests__/ToggleButton.a11y.test.tsx,
    packages/core/src/ToggleButton/__tests__/ToggleButton.a11y.chromium.spec.ts,
  ]
modules: []
families: [family:buttons]
design_specs: [design:reduced-motion]
architecture:
  [
    architecture:component-size-cascade,
    architecture:component-style-authoring,
    architecture:component-theming-surface,
    architecture:public-component-api,
  ]
contributing: []
system_specs: [spec:AST-085]
---

# ToggleButton component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | None changes. ToggleButton takes `label`, `isPressed`, `onPressedChange`, `pressedChangeAction`, `icon`, `pressedIcon`, `isIconOnly`, `children`, `size`, `elevation`, `isDisabled`, `isLoading`, `tooltip`, and `value`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Behavior                | A ghost Button with `aria-pressed`. Standalone, it requests the next pressed value from the caller and may run an interruptible Action with an optimistic pressed state. As a valued ToggleButtonGroup member, the group owns both.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| End-user impact         | People see and hear whether a toggle is on. A pending toggle shows its new state at once and can be reversed by clicking again. The label does not shift width when pressed. A disabled toggle stays in the tab order.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Builder impact          | A theme styles a toggle inside a group through the `grouped` state.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Compatibility/readiness | A cut label ends in an ellipsis and shows in full on keyboard focus (FR15), a nonbreaking behavior change; a toggle inside a ToggleButtonGroup reflects `data-grouped` (FR12, DEC-1); a toggle with no `size` and no group size takes the nearest size provider's size, and a member of a sized group inside a nearer size provider takes that provider's size (`md` under a `null` provider) instead of the group's (FR10, DEC-3); no prop change. Button's reduced-motion gaps apply; the toggle reads no size provider; a pre-prevented click skips the Action; caller pressed attributes override ToggleButton's own; the label renders twice; consumer docs promise a tooltip that does not exist. All are listed under Current-state impact. |
| Review checks           | Reject a toggle without `aria-pressed`, a caller `onClick` that replaces the toggle request, an Action that runs after a prevented callback, a re-click derived from a stale committed value, or pressed state that shifts outer size.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Governing rules         | `family:buttons` FR1–FR11, AV1–AV4; `component:Button`; `spec:AST-085` FR1, FR4; `design:reduced-motion` DR1, DR2; `architecture:public-component-api` INV5; `architecture:component-style-authoring` INV7; `architecture:component-size-cascade` INV2–INV6.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |

This table is a review projection; the body below is authoritative.

## Intent

ToggleButton is the family's persistent-press control. It reuses Button's
surface and adds a controlled pressed state, pressed-state paint, an optional
pressed icon, and an interruptible pressed Action, as `family:buttons`
assigns. Consumer usage lives in `ToggleButton.doc.mjs`.

## Compatibility and migration

- Released default preserved: `no`; a cut label ends in an ellipsis and
  shows in full in a tooltip on keyboard focus (FR15, DEC-2). Unpressed,
  `size="md"`, and `elevation="none"` stay the defaults outside a size
  provider; inside one, a toggle with no `size` and no group size takes the
  provider's size, and a member of a sized group inside a nearer size provider takes that provider's size (`md` under a `null` provider) instead of the group's (FR10, DEC-3)
- Compatibility class: nonbreaking behavior change (FR15); a toggle inside a
  ToggleButtonGroup reflects `data-grouped` (FR12, DEC-1); inside a size
  provider, a toggle with no `size` and no group size takes the provider's size, and a member of a sized group inside a nearer size provider takes that provider's size (`md` under a `null` provider) instead of the group's
  (FR10, DEC-3). No prop or export change
- Controlled/uncontrolled behavior: controlled only. `isPressed` (default
  `false`) is the committed value; ToggleButton holds no committed state of its
  own, only an optimistic value while an Action is pending
- Migration decision: none

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The effective pressed state, `aria-pressed`, and the next-state request.
- Callback, caller `onClick`, and Action ordering for a standalone toggle.
- The optimistic pressed value while an Action is pending.
- Pressed paint, the pressed icon swap, the pressed label weight, and a
  stable outer size while pressed.
- The `toggle-button` target and its `isPressed` and `elevation` reflection.
- How a valued member defers to its ToggleButtonGroup.

**Does not own / non-goals**

- The surface, naming rules, size heights, pending presentation, disabled
  rendering, tooltip, link mode, and feedback — owned by `component:Button`.
- Group selection state, single or multiple mode, and group layout — owned by
  `component:ToggleButtonGroup`.
- On/off settings — owned by `component:Switch`.
- Size inheritance precedence and `null` reset — owned by
  `architecture:component-size-cascade` (FR10).

## Public concepts

| Concept        | Closed values or states      | Meaning                                         | Availability by variant/orientation/state                         | Default                                                                   | Owner                    | Stability | Invalid-value behavior                        |
| -------------- | ---------------------------- | ----------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------ | --------- | --------------------------------------------- |
| Pressed        | pressed, unpressed           | The retained on/off state.                      | Standalone from `isPressed`; valued group members from the group. | unpressed                                                                 | `component:ToggleButton` | Stable    | Not applicable.                               |
| Pressed Action | absent, idle, pending        | Async work run for a standalone toggle.         | Standalone only; ignored for valued group members.                | absent                                                                    | `component:ToggleButton` | Stable    | Not applicable.                               |
| Pressed icon   | caller node                  | The icon shown while pressed.                   | When pressed; falls back to `icon`.                               | `icon`                                                                    | `component:ToggleButton` | Stable    | Not applicable.                               |
| Group value    | string                       | Identifies the member to its ToggleButtonGroup. | Inside a ToggleButtonGroup.                                       | none                                                                      | `component:ToggleButton` | Stable    | Without `value`, a member behaves standalone. |
| Size           | `sm`, `md`, `lg`             | Control height.                                 | Always.                                                           | The nearest size scope (a size provider or the group's `size`), else `md` | `family:buttons`         | Stable    | TypeScript rejects other values.              |
| Elevation      | `none`, `low`, `med`, `high` | Resting shadow depth.                           | Standalone and inside a ToggleButtonGroup.                        | `none`                                                                    | `family:buttons`         | Stable    | TypeScript rejects other values.              |

## Behavioral and layout contract

| ID   | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Basis                                                                                                            |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| FR1  | ToggleButton renders one Button with the `ghost` variant and Button's interruptible pending mode, and sets `aria-pressed` to the effective pressed value. Other supplied props reach Button.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `family:buttons` FR2, FR6, AV3; current source                                                                   |
| FR2  | The effective pressed value is the group's selection for a valued member inside a ToggleButtonGroup, otherwise `isPressed` (default `false`); while a standalone Action is pending, the optimistic value replaces it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | `family:buttons` FR6, FR11; current tests                                                                        |
| FR3  | Standalone activation: a caller `onClick` runs first. If that `onClick` calls `preventDefault()`, nothing else runs. Otherwise `onPressedChange(next, event)` runs synchronously, where `next` is the inverse of the effective value. If it calls `preventDefault()`, the Action does not run. A click already prevented before the caller `onClick` ran still calls `onPressedChange`, and `pressedChangeAction` MUST then run (`family:buttons` FR5). Implementation gap: Button skips its `clickAction` for any click already prevented, so `pressedChangeAction` does not run and an Action-only toggle ignores that click.                                                           | `family:buttons` FR5; current tests                                                                              |
| FR4  | With `pressedChangeAction`, a standalone activation sets the optimistic value to `next` and runs the Action through Button's `clickAction`; the Button is pending until it settles. The Action runs with or without `onPressedChange`. A re-click while pending is accepted and derives `next` from the optimistic value. When it settles, the committed `isPressed` shows.                                                                                                                                                                                                                                                                                                               | `family:buttons` FR4–FR6; current tests                                                                          |
| FR5  | Without `pressedChangeAction`, activation is synchronous and reports no pending state.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `family:buttons` FR5; current tests                                                                              |
| FR6  | A valued member inside a ToggleButtonGroup asks the group to toggle its value on every enabled activation, after any caller `onClick` and whether or not that `onClick` prevented default. It never calls its own `onPressedChange` or `pressedChangeAction` and never reports Action pending.                                                                                                                                                                                                                                                                                                                                                                                            | `family:buttons` FR11; current tests                                                                             |
| FR7  | Disabled when its own `isDisabled` or its group's `isDisabled` is true; an enabled group never re-enables a member that disables itself. A disabled toggle never requests a state change and follows `component:Button` FR10.                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `family:buttons` FR3; current tests                                                                              |
| FR8  | While pressed, the surface paints the pressed overlay color; under forced colors it paints `Highlight` with `HighlightText`. The visible label renders semibold while pressed, and pressing MUST NOT change outer size. Content MUST render once, with no hidden twin to reserve width (`architecture:component-style-authoring` INV7). Implementation gap: a labelled toggle wraps its label in a span beside a hidden semibold copy that reserves the width, so the label renders twice and `children` mount twice. Icon-only toggles render no copy.                                                                                                                                   | `family:buttons` FR7, FR9; current source and tests; `architecture:component-style-authoring` INV7               |
| FR9  | While pressed and `pressedIcon` is supplied, the icon slot shows `pressedIcon`; otherwise it shows `icon`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | `family:buttons` AV2; current tests                                                                              |
| FR10 | Size is the explicit `size`, then the nearest size scope, then `md`. A size provider and a ToggleButtonGroup with a `size` are size scopes (`component:ToggleButtonGroup` FR7): a provider inside the group is nearer than the group, and the group is nearer than a provider outside it. A nearest `null` provider resets the inherited value, so the toggle is `md` (`architecture:component-size-cascade` INV3–INV6; DEC-3).                                                                                                                                                                                                                                                           | Owner decision (DEC-3); `family:buttons` FR7; `architecture:component-size-cascade` INV2–INV6                    |
| FR11 | `elevation` paints Button's shadow standalone and inside a ToggleButtonGroup.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `family:buttons` FR8, FR12; current tests                                                                        |
| FR12 | The root carries both `astryx-button` and `astryx-toggle-button`, reflects `data-is-pressed` as `"true"` or `"false"`, reflects `data-elevation`, and reflects `data-grouped="grouped"` inside a ToggleButtonGroup (none alone). A caller `className` is kept alongside them. A caller `data-is-pressed` MUST NOT replace the reflected value. Implementation gap: caller props spread last, so a caller `aria-pressed` or `data-is-pressed` overrides ToggleButton's own.                                                                                                                                                                                                                | `family:buttons` FR10; `architecture:component-theming-surface`; tests; `architecture:public-component-api` INV5 |
| FR13 | Visible content is `children` when supplied, else `label`; icon-only shows no visible text. When `label` is non-empty it is the accessible name, because Button sets it as `aria-label` (`component:Button` ORD4).                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | `family:buttons` FR1; current tests                                                                              |
| FR14 | Pending presentation and press feedback follow `component:Button` FR8 and FR15: ToggleButton is a standalone Button inside or outside a ToggleButtonGroup, so it takes the press scale, which MUST NOT apply under reduced motion (`design:reduced-motion` DR1), and its interruptible Spinner waits the medium delay and MUST cross-fade in within 200 ms under reduced motion (DR2). Implementation gap: the press scale still applies under reduced motion, content that paints its own colors stays visible beside the Spinner, and the Spinner's reduced-motion fade runs on `--duration-fast`, which a theme's `tempo` above about 1.14 lengthens past 200 ms (`spec:AST-108` FR4). | `component:Button`; `design:reduced-motion`; current source                                                      |
| FR15 | A labelled toggle's visible label stays on one line and shrinks with the Button. A label too long for the row is cut with an ellipsis, as Button's label is (`component:Button` FR5). The ellipsis clip leaves 2px for glyph edges that paint past the label box; Button's own label box still clips at its edge. Implementation gap: in Safari and iOS Safari, which do not support `overflow-clip-margin`, the ellipsis clip cuts glyph edges. Keyboard focus on a toggle whose label is cut shows the full label in a tooltip (`component:Button` FR18).                                                                                                                               | Owner decision (DEC-2); `component:Button` FR5, FR18; current source                                             |

### Allowed variation

- **AV1 — Pressed paint.** Themes may restyle the pressed state through
  `toggle-button[data-is-pressed="true"]`; pressed must stay distinguishable
  from unpressed, including under forced colors.
- **AV2 — Icons.** Any caller node may fill `icon` and `pressedIcon`.

### Representative states

| State                 | Required invariant                                                     | Allowed variation |
| --------------------- | ---------------------------------------------------------------------- | ----------------- |
| Unpressed             | `aria-pressed="false"`; ghost surface; regular weight.                 | Icon.             |
| Pressed               | `aria-pressed="true"`; pressed paint; semibold label; same outer size. | Pressed icon.     |
| Action pending        | Optimistic pressed value; Spinner and `aria-busy`; still operable.     | Spinner delay.    |
| Valued group member   | Pressed from the group; activation calls the group; no Action.         | Elevation.        |
| Disabled with tooltip | `aria-disabled`; focusable; no state request.                          | —                 |
| Disabled, no tooltip  | Focusable with `aria-disabled`; no state request.                      | —                 |

### Transformation and precedence order

- **ORD1 — Effective pressed.** Group selection for a valued member, then the
  pending optimistic value, then `isPressed`, then `false`.
- **ORD2 — Standalone activation.** Caller `onClick`, then `onPressedChange`,
  then the Action; a newly prevented event stops the steps after it. A click
  prevented before the caller `onClick` still reaches `onPressedChange`
  (FR3 gap for the Action).
- **ORD3 — Disabled.** Group disabled or own disabled; either is enough.

### Performance and resources

- **PR1 — Width reservation.** A labelled toggle renders three elements where
  its label text would do: a wrapper, the visible label, and a hidden copy;
  with `children` the children subtree mounts twice. No measurement runs. This
  cost is the FR8 gap.

## Accessibility contract

- **AR1 — State.** `aria-pressed` MUST reflect the effective pressed value
  (FR2), including the optimistic value while pending, and a caller prop MUST
  NOT replace it (`architecture:public-component-api` INV5). Implementation
  gap: caller props spread last, so a caller `aria-pressed` overrides it.
- **AR2 — Name.** A non-empty `label` is the accessible name (FR13); the
  width-reservation copy (FR8 gap) is hidden from assistive technology.
- **AR3 — Forced colors.** The pressed state stays visible under forced colors
  (FR8), as WCAG 1.4.11 requires.
- **AR4 — Visible hint.** An icon-only toggle shows a tooltip only when the
  caller sets `tooltip`.
- **AR5 — Everything else.** Keyboard, focus indicator, loading announcement,
  busy and disabled exposure, and target size follow `component:Button`
  AR2–AR6.

## Design relationships

| Anatomy or state | Design requirement                                                              | Representation authority | Hierarchy role | Component contract |
| ---------------- | ------------------------------------------------------------------------------- | ------------------------ | -------------- | ------------------ |
| Icon             | Leading icon; replaced by Pressed icon while pressed.                           | Current source and tests | Supporting     | FR9                |
| Pressed icon     | Alternate icon while pressed.                                                   | Current source and tests | Supporting     | FR9                |
| Label            | Visible text, semibold while pressed, at a stable width (FR8 gap: hidden copy). | Current source and tests | Prominent      | FR8, FR13          |
| Spinner          | Button's Spinner over hidden content while an Action runs.                      | Current source           | Supporting     | FR4                |
| Pressed surface  | Pressed overlay fill; `Highlight` under forced colors.                          | Current source and tests | Prominent      | FR8                |

`design:reduced-motion` governs the inherited press scale and Spinner reveal
(FR14); no other design record governs ToggleButton. The root carries `toggle-button` (and
Button's `button`); Icon, Pressed icon, and Label take color from them, and the
Spinner is a Spinner instance. The consumer anatomy names no root part, so this
record carries no anatomy-theming map.

## Family and system relationships

- `family:buttons` owns persistent-press semantics, callback and Action order,
  and group ownership of valued members (FR5, FR6, FR11); ToggleButton adopts
  them. The family's elevation axis is shipped on ToggleButton (FR11).
- `component:Button` owns the rendered surface and pending, disabled, and
  tooltip behavior.
- `component:ToggleButtonGroup` owns selection for valued members.
- `spec:AST-085` applies through Button.

## Verification map

| Contract            | Verification                                                                                                                                                        | Representative states                                         | Mutation or failure expectation                                                                                                                                                                                                                            | Audit section                      |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| FR1, FR2, ORD1, AR1 | `ToggleButton.test.tsx`; `ToggleButton.a11y.chromium.spec.ts` standalone and group states                                                                           | Unpressed, pressed, icon-only, composed label                 | Missing or stale `aria-pressed` fails.                                                                                                                                                                                                                     | `audit:ToggleButton/accessibility` |
| FR3–FR5, ORD2       | `ToggleButton.test.tsx` callback, Action, and caller-`onClick` suites                                                                                               | Callback only, Action only, both, prevented, pending re-click | Order flips, a prevented callback still runs the Action, or callback-only reports pending fails. Evidence gap: no test runs `pressedChangeAction` on a click prevented before the toggle's handler.                                                        | `audit:ToggleButton/behavior`      |
| FR6                 | `ToggleButton.test.tsx` group-ownership cases                                                                                                                       | Member with standalone handlers; member with `onClick`        | A member that runs its own handler or skips the group toggle fails.                                                                                                                                                                                        | `audit:ToggleButton/behavior`      |
| FR7, ORD3           | `ToggleButton.test.tsx` disabled suite; `ToggleButton.a11y.test.tsx` and `ToggleButton.a11y.chromium.spec.ts` disabled states                                       | Member and group disabled; tooltip-bearing disabled           | A disabled toggle that toggles, or an enabled group re-enabling a member, fails.                                                                                                                                                                           | `audit:ToggleButton/accessibility` |
| FR8, FR9, AR3       | `ToggleButton.test.tsx` width-reservation, pressed-icon, and forced-colors cases                                                                                    | Labelled and icon-only; pressed and unpressed                 | A wrong icon or no forced-colors pressed paint fails. The width-reservation case asserts the hidden copy, matching the FR8 gap.                                                                                                                            | `audit:ToggleButton/visual`        |
| FR11, FR12          | `ToggleButton.test.tsx` elevation and className cases                                                                                                               | Standalone and grouped elevation; caller className            | A lost elevation, missing target, or dropped caller class fails. Evidence gap: no test reads the painted shadow or passes a caller `aria-pressed` or `data-is-pressed`.                                                                                    | `audit:ToggleButton/theming`       |
| FR8 (outer size)    | Evidence gap: no test measures that pressing keeps the outer size                                                                                                   | Labelled toggle pressed and unpressed                         | —                                                                                                                                                                                                                                                          | `audit:ToggleButton/layout`        |
| FR8, FR12 (gaps)    | Evidence gap: no test asserts the pressed overlay paint, the semibold pressed label, or `data-is-pressed`                                                           | Pressed and unpressed                                         | —                                                                                                                                                                                                                                                          | `audit:ToggleButton/theming`       |
| FR14                | Evidence gap: no ToggleButton test presses or loads under reduced motion, or loads self-colored content; the shipped scale fails the reduced-motion clause          | Mouse and touch press; pending Action with a fine pointer     | A computed transform other than `none` or `scale(1)` during a press, or a Spinner fade longer than 200 ms after it appears.                                                                                                                                | `audit:ToggleButton/behavior`      |
| FR15                | Evidence gap: no test asserts the ellipsis on a cut toggle label or the cut-label tooltip on a toggle                                                               | Cut and fitting toggle labels                                 | A cut label without an ellipsis, or a cut toggle label with no tooltip on keyboard focus                                                                                                                                                                   | `audit:ToggleButton/layout`        |
| FR10                | Evidence gap: no test of ToggleButton size precedence, provider inheritance, or a `null` provider reset                                                             | —                                                             | —                                                                                                                                                                                                                                                          | `audit:ToggleButton/layout`        |
| FR13, AR2           | `ToggleButton.test.tsx` children, icon-only, and width-reservation cases; `ToggleButton.a11y.chromium.spec.ts` state-inventory check for the rendered visible label | Labelled; custom children; icon-only                          | A labelled toggle without its visible label, children that do not replace it, an icon-only toggle without `aria-label`, or a width copy not hidden from assistive technology fails. Evidence gap: no jsdom test asserts `aria-label` on a labelled toggle. | `audit:ToggleButton/accessibility` |
| AR5                 | `ToggleButton.a11y.test.tsx` and `ToggleButton.a11y.chromium.spec.ts` operable and focusable facts                                                                  | Standalone and grouped                                        | A toggle that is not operable or that Tab does not reach fails. Evidence gap: no test asserts the focus indicator or the target size.                                                                                                                      | `audit:ToggleButton/accessibility` |
| AR4, PR1            | Evidence gap: no test asserts the absence of an automatic tooltip or the cost of the width copy                                                                     | —                                                             | —                                                                                                                                                                                                                                                          | `audit:ToggleButton/behavior`      |

## Current-state impact

- **FR10 gap: no provider size.** ToggleButton resolves its own `size`, then
  its group's `size`, then `md`, and passes that size to Button, so a toggle
  inside a size provider with neither set is `md`, and a size provider inside
  a ToggleButtonGroup with a `size` does not apply to its members.
- **Duplicated label (FR8, PR1).** A labelled toggle renders a hidden semibold
  copy of its label to reserve width, so `children` mount twice, against
  `architecture:component-style-authoring` INV7.
- **Pre-prevented click (FR3).** A click already prevented before the toggle's
  handler calls `onPressedChange` but not `pressedChangeAction`, so an
  Action-only toggle ignores it, against `family:buttons` FR5.
- **Reduced motion (FR14).** A ToggleButton scales to 0.98 on a press when the person prefers reduced
  motion, against `design:reduced-motion` DR1, as `component:Button` FR15
  records.
- **Self-colored content while pending (FR14).** Content that paints its own
  colors stays visible beside the Spinner, as `component:Button` FR8 records.
- **Consumer docs.** `ToggleButton.doc.mjs` says an icon without children makes
  the toggle icon-only, and that icon-only adds an automatic tooltip from the
  label; its anatomy rows and the `isIconOnly` JSDoc in `ToggleButton.tsx`
  promise the same automatic tooltip. Icon-only depends on `isIconOnly` alone,
  and no tooltip appears without `tooltip` apart from a cut label's tooltip on
  keyboard focus (FR13, FR15, AR4).
- **Caller pressed attributes (FR12, AR1).** A caller `aria-pressed` or
  `data-is-pressed` replaces ToggleButton's own, against
  `architecture:public-component-api` INV5.
- **Family adoption table.** `family:buttons` lists ToggleButton elevation as an
  adoption gap; the axis is shipped (FR11).

## Decision log

- **DEC-1 — `data-grouped` marks a toggle inside a ToggleButtonGroup.** A theme
  styles a pressed toggle in a group apart from a lone pressed toggle, as a
  state on the existing `toggle-button` target rather than a new target
  (`architecture:component-theming-surface` INV6). It is public because a theme
  selects on it (`architecture:public-component-api` DEC-2).
- **DEC-2 — A cut toggle label ends in an ellipsis.** A toggle label too long
  for its row reads as cut, the same as a Button label, and keyboard focus
  shows it in full (FR15). Decider: `cixzhang`, `2026-12-04`.
- **DEC-3 — ToggleButton joins the size cascade.** A toggle with no `size`
  takes the size of its nearest size scope, a size provider such as a
  ButtonGroup or a Toolbar, or its ToggleButtonGroup's `size`, so it is the
  same height as the Buttons beside it (FR10; `architecture:component-size-cascade`
  INV2, INV4). Decider: pending owner approval. Rejected: `md` inside
  every provider, because a toggle then differs in height from the Buttons in
  the same row.

ToggleButton applies `family:buttons` and `component:Button`.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables/examples, current audit
results, implementation steps, or family/system rules. It links to their owners.
