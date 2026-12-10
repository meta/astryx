---
schema_version: 3
template_version: 7
kind: component
id: component:ToggleButtonGroup
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-10-25
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, accessibility]
verified_by:
  [
    packages/core/src/ToggleButton/ToggleButton.test.tsx,
    packages/core/src/ToggleButton/ToggleButtonGroupTracking.test.tsx,
    packages/core/src/ToggleButton/__tests__/ToggleButtonGroupTracking.interaction.browser.spec.ts,
    packages/core/src/ToggleButton/__tests__/ToggleButton.a11y.test.tsx,
    packages/core/src/ToggleButton/__tests__/ToggleButton.a11y.chromium.spec.ts,
    packages/core/src/ToggleButton/__tests__/ToggleButtonGroupWrap.a11y.chromium.spec.ts,
    packages/core/src/Layer/layerScopedContext.test.tsx,
    apps/storybook/rtl-audit/targets.json,
  ]
modules: []
families: [family:buttons]
design_specs: []
architecture:
  [
    architecture:component-size-cascade,
    architecture:component-theming-surface,
    architecture:public-component-api,
  ]
contributing: []
system_specs: [spec:AST-085, spec:AST-038]
---

# ToggleButtonGroup component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | None changes. ToggleButtonGroup takes `label`, `type` (`single` or `multiple`), a controlled `value` and `onChange`, `orientation`, `size`, `isDisabled`, `xstyle`, and `data-testid`.                                                      |
| Behavior                | A labelled `role="group"` of separate ToggleButtons. Valued members show the group's selection and ask the group to toggle; the group reports the next selection through `onChange`.                                                        |
| End-user impact         | People pick one or several options; a touch press can slide across, and only the lifted toggle toggles. Each member is its own Tab stop, and a disabled group's members keep theirs.                                                        |
| Builder impact          | None.                                                                                                                                                                                                                                       |
| Compatibility/readiness | No API change. A group with no `size` gives its members the nearest size provider's size, and a size provider between a sized group and a member wins over the group's `size` (FR7, `component:ToggleButton` DEC-3). One current-state gap. |
| Review checks           | Reject a group without a name, a member whose pressed state disagrees with `value`, a member Action started by group activation, a wrapper shadow, or connected surfaces.                                                                   |
| Governing rules         | `family:buttons` FR8, FR11, FR12, AV5; `spec:AST-085` FR1, FR7; `architecture:component-size-cascade` INV4, INV7.                                                                                                                           |

This table is a review projection; the body below is authoritative.

## Intent

ToggleButtonGroup owns single or multiple selection across a set of
ToggleButtons and lays them out as separate surfaces, as `family:buttons`
assigns. Consumer usage lives in `ToggleButtonGroup.doc.mjs`.

## Compatibility and migration

- Released default preserved: `no`; under the touch presentation a press
  gains the slide across the toggles, and inside a size provider a group with
  no `size` gives its members the provider's size instead of `md`, and a
  size provider between a sized group and a member gives that member the
  provider's size (`md` under a `null` provider) instead of the group's (FR7,
  `component:ToggleButton` DEC-3); `type="single"`,
  `orientation="horizontal"`, and `isDisabled={false}` stay the defaults
- Compatibility class: no public prop or export change; under the
  touch presentation the DOM gains the action-group item marker on each
  tracked toggle, the gesture host's `data-astryx-touch-action` marker on the
  group root and the hit layer's inset properties, and an enabled group's root
  is also `position: relative`, so absolutely positioned descendants resolve
  against it there
- Controlled/uncontrolled behavior: controlled only; the group holds no
  selection of its own
- Migration decision: none

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The group root: role, accessible name, layout, and the
  `toggle-button-group` target.
- Selection: which valued members are pressed, and the next selection a member
  activation requests.
- The default size and disabled state valued and unvalued members read.
- The press across members while it tracks a held pointer
  (`family:action-groups`): the press painted on the member under the
  pointer, the lift that runs only that member's click, and the hit layer that
  grows the members' touch targets toward 44 px.

**Does not own / non-goals**

- Each member's surface, `aria-pressed`, hover and selected paint, and
  disabled rendering — owned by `component:ToggleButton` and
  `component:Button`.
- Connected geometry and a shared elevation — not provided; members are
  separate surfaces (`family:buttons` FR12).
- Roving focus — not provided; each member is a Tab stop (`family:buttons`
  AV5).
- Requiring a selection in single mode — not provided; the active member
  deselects.

## Public concepts

| Concept     | Closed values or states      | Meaning                          | Availability by variant/orientation/state                                               | Default                                         | Owner                         | Stability | Invalid-value behavior                                                   |
| ----------- | ---------------------------- | -------------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------- | ----------------------------- | --------- | ------------------------------------------------------------------------ |
| Type        | `single`, `multiple`         | How many members may be pressed. | Always; fixes the `value` shape.                                                        | `single`                                        | `component:ToggleButtonGroup` | Stable    | TypeScript rejects a `value` or `onChange` that does not match the type. |
| Value       | `string \| null`, `string[]` | The selected member values.      | Always; required.                                                                       | required                                        | `component:ToggleButtonGroup` | Stable    | A value no member carries selects nothing visible.                       |
| Orientation | `horizontal`, `vertical`     | Row or column layout.            | Always.                                                                                 | `horizontal`                                    | `component:ToggleButtonGroup` | Stable    | TypeScript rejects other values.                                         |
| Size        | `sm`, `md`, `lg`             | Default member size.             | Always; a member's own `size` and a size provider between the group and the member win. | The nearest size provider's, else members' `md` | `family:buttons`              | Stable    | TypeScript rejects other values.                                         |
| Disabled    | off, on                      | Every member is disabled.        | Always.                                                                                 | off                                             | `component:ToggleButtonGroup` | Stable    | Not applicable.                                                          |

## Behavioral and layout contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Basis                                                                     |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| FR1 | The root is one element with `role="group"` and `aria-label` set to `label`, carrying `astryx-toggle-button-group`, `data-testid`, and `xstyle`. It exposes no orientation or disabled attribute of its own.                                                                                                                                                                                                                                                                                                                                                                                             | `family:buttons` FR11; current source and tests                           |
| FR2 | Members sit in a row (or a column when vertical) separated by the `--spacing-1` gap. Labels never shrink below their own width; a row wider than its container wraps onto more rows instead, keeping DOM order. Only a single member wider than the whole container truncates its label. The wrapper paints no surface and no shadow; each member keeps its own surface and elevation.                                                                                                                                                                                                                   | `family:buttons` FR8, FR12; current source and tests                      |
| FR3 | A member whose `value` is in the selection renders pressed; every other valued member renders unpressed.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | `family:buttons` FR11; current tests                                      |
| FR4 | Single mode: activating an unpressed member calls `onChange` with its value; activating the pressed member calls `onChange(null)`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Current tests                                                             |
| FR5 | Multiple mode: activating an unpressed member calls `onChange` with the current values plus its value appended; activating a pressed member calls it with that value removed.                                                                                                                                                                                                                                                                                                                                                                                                                            | Current tests                                                             |
| FR6 | Member activation only requests a selection. The pressed state changes when the caller passes the new `value`, never earlier, and no member Action or Action-pending state runs (`component:ToggleButton` FR6).                                                                                                                                                                                                                                                                                                                                                                                          | `family:buttons` FR11; current tests                                      |
| FR7 | A group's `size` is a size scope for its ToggleButtons: a member without its own `size` reads it, unless a size provider sits between the group and the member. A group with no `size` adds no scope, so its members read the nearest size provider (`architecture:component-size-cascade` INV4, INV7; `component:ToggleButton` FR10). Members read the group's disabled state. While disabled, every member MUST be disabled under `component:ToggleButton` FR7: focusable with `aria-disabled` and inert (`spec:AST-085` FR1, FR7); an enabled group does not re-enable a member that disables itself. | `family:buttons` FR3, FR11; `component:ToggleButton` DEC-3; current tests |
| FR8 | Each member is its own Tab stop in DOM order; the group adds no arrow-key handling.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | `family:buttons` AV5; current source                                      |
| FR9 | The group's selection, size, and disabled context does not reach ToggleButtons rendered inside a layer opened from a member (`spec:AST-038` FR7, FR8).                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Current source                                                            |

### Allowed variation

- **AV1 — Members.** Members are ToggleButtons; a member without `value` reads
  only the group's size and disabled state and otherwise behaves standalone.

### Representative states

| State                   | Required invariant                                            | Allowed variation       |
| ----------------------- | ------------------------------------------------------------- | ----------------------- |
| Single, none selected   | Every member unpressed; activating one requests its value.    | Orientation.            |
| Single, one selected    | That member pressed; activating it requests `null`.           | —                       |
| Multiple, some selected | Each selected member pressed; activation adds or removes one. | —                       |
| Member disabled         | That member inert; others selectable.                         | Tooltip present or not. |
| Group disabled          | Every member focusable and inert.                             | —                       |

### Transformation and precedence order

- **ORD1 — Member pressed state.** For a valued member, the group's selection;
  the member's own `isPressed` is ignored.
- **ORD2 — Member size.** Member `size`, then the nearer of the group's `size`
  and a size provider, then `md` (`component:ToggleButton` FR10).
- **ORD3 — Member disabled.** Group disabled or member disabled.

### Performance and resources

- **PR1 — Layout reads and listeners only for press tracking.** Every group, a
  disabled one too, reads the touch presentation through
  `useTouchPresentation`, which listens to two media queries. Only an enabled
  group under the touch presentation tracks presses and watches its hit area.
  Any other group reads no box. When a press begins, the tracker reads the
  group's box once. It reads each enabled toggle's box three times for a
  finger, which picks the nearest target, and twice for a pen. A finger's
  press also reads each disabled toggle's box once. It also reads, once, the
  box of each member the group does not track, such as a toggle without a
  value. A finger's press on the group's own box or hit layer first reads each
  member's box once more. The group takes it only where a toggle's target
  holds it. A press reads no box outside the group. Nothing is read per move
  or at the lift. The hit-area watch (`utils/hitArea.ts`) reads the enabled
  tracked toggles' boxes when the group's layout changes, not at a press. It
  listens to the `(pointer: coarse)` query once per page. It sizes each side
  of the hit layer as far as the toggles on that edge grow, against the page's
  interactive elements. It ends at the outer toggles' targets, even where the
  group's box reaches past them. The layer exists while the group tracks
  presses; with no growth it covers nothing. The group adds no other observer
  or listener beyond the press tracking `family:action-groups` FR5 gives it.

## Accessibility contract

- **AR1 — Group name.** The group exposes `role="group"` with `label` as its
  name; members keep their own names and `aria-pressed`.
- **AR2 — Keyboard.** Tab moves through members in order (FR8); each member
  activates with Enter and Space as a Button does.
- **AR3 — Disabled.** Members expose disabled per `component:Button` AR5; the
  group root carries no disabled state.

## Design relationships

| Anatomy or state | Design requirement                               | Representation authority | Hierarchy role | Component contract |
| ---------------- | ------------------------------------------------ | ------------------------ | -------------- | ------------------ |
| Members          | Separate ToggleButton surfaces with a small gap. | Current source           | Prominent      | FR2                |
| Group wrapper    | Layout only; no paint or shadow.                 | Current source           | Supporting     | FR2                |

No design record governs ToggleButtonGroup. Its root carries the
`toggle-button-group` target with no reflected visual props.

## Family and system relationships

- `family:buttons` assigns selection ownership, spaced layout, no wrapper
  elevation, and the toggle group's own keyboard model (FR11, FR12, AV5);
  ToggleButtonGroup adopts them.
- `component:ToggleButton` defers its pressed state and requests to the group
  for valued members (`component:ToggleButton` FR6).
- `spec:AST-085` FR7 applies to group disablement.
- `spec:AST-144` FR4: single mode already clears (FR4), so it is the toggle
  form of a single choice that can be cleared and takes no `isClearable`.

## Verification map

| Contract                     | Verification                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Representative states                                                             | Mutation or failure expectation                                                                                                                                                                                                                                                       | Audit section                           |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| FR1, AR1                     | `ToggleButton.test.tsx` group role and label cases                                                                                                                                                                                                                                                                                                                                                                                                                                        | Single and multiple                                                               | A missing name or role fails. Evidence gap: no test asserts the root target, `data-testid`, or `xstyle`.                                                                                                                                                                              | `audit:ToggleButtonGroup/accessibility` |
| FR3–FR5, ORD1                | `ToggleButton.test.tsx` single and multiple suites                                                                                                                                                                                                                                                                                                                                                                                                                                        | Select, switch, deselect, add, remove                                             | A wrong pressed member or a wrong `onChange` payload fails.                                                                                                                                                                                                                           | `audit:ToggleButtonGroup/behavior`      |
| FR6                          | `ToggleButton.test.tsx` group-ownership cases                                                                                                                                                                                                                                                                                                                                                                                                                                             | Members with standalone handlers and `onClick`                                    | A member Action runs, or pressed state moves before `value`, fails.                                                                                                                                                                                                                   | `audit:ToggleButtonGroup/behavior`      |
| FR7, ORD3, AR3               | `ToggleButton.test.tsx` disabled suite; `ToggleButton.a11y.test.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                      | Member disabled; group disabled; tooltip-bearing member                           | A disabled member that toggles, or a re-enabled member, fails.                                                                                                                                                                                                                        | `audit:ToggleButtonGroup/accessibility` |
| FR2                          | `ToggleButton.test.tsx` grouped elevation case; `ToggleButtonGroupWrap.a11y.chromium.spec.ts` at 320px and 390px                                                                                                                                                                                                                                                                                                                                                                          | Member with its own elevation; a labeled group wider than a phone                 | A member losing its elevation inside the group fails; a cut label, a group past the viewport, or members out of DOM or Tab order across a row break fails. Evidence gap: no test asserts the spacing or the unpainted wrapper. Evidence gap: no test reads a member's painted shadow. | `audit:ToggleButtonGroup/layout`        |
| FR9 (selection)              | `layerScopedContext.test.tsx` "ends ancestor selection and callbacks while honoring explicit toggle props"                                                                                                                                                                                                                                                                                                                                                                                | Member inside a fixed Layer and an inline Dialog                                  | A member inside a layer that follows the outer group's selection or callbacks fails.                                                                                                                                                                                                  | `audit:ToggleButtonGroup/behavior`      |
| FR8, FR9 (size and disabled) | Evidence gap: no test of member Tab order, or of size and disabled scoping at a layer                                                                                                                                                                                                                                                                                                                                                                                                     | —                                                                                 | —                                                                                                                                                                                                                                                                                     | `audit:ToggleButtonGroup/accessibility` |
| FR7 (size), ORD2             | Evidence gap: no test asserts the group size default, member size precedence, a group size from an outer provider, or a provider inside the group                                                                                                                                                                                                                                                                                                                                         | —                                                                                 | —                                                                                                                                                                                                                                                                                     | `audit:ToggleButtonGroup/behavior`      |
| PR1                          | `ToggleButtonGroupTracking.test.tsx` "marks each toggle as a tracked action, and marks none while the group is disabled", the once-per-press case and the count case "reads each box a fixed number of times as a press begins (PR1)", and the band case "draws each tracked toggle's touch band on the group's hit layer: a tracked toggle draws none of its own, and a toggle without a value keeps its own"; `ToggleButtonGroupTracking.interaction.browser.spec.ts` 44 px target case | Group tracking under a finger and a pen; group disabled; a toggle without a value | A disabled group that tracks, a toggle whose target does not reach 44 px under a finger, another number of reads as a press begins, a box read per move, or a tracked toggle with a touch band of its own fails. Evidence gap: no test counts the touch presentation's listeners.     | `audit:ToggleButtonGroup/behavior`      |
| AR2                          | `ToggleButton.a11y.test.tsx` and `ToggleButton.a11y.chromium.spec.ts` operable and focusable facts for the single- and multiple-group states                                                                                                                                                                                                                                                                                                                                              | Group members                                                                     | A group member that is not operable or that Tab does not reach fails.                                                                                                                                                                                                                 | `audit:ToggleButtonGroup/accessibility` |
| RTL relation                 | RTL audit curated D2 target (`apps/storybook/rtl-audit/targets.json`) on `ToggleButton / Group single`                                                                                                                                                                                                                                                                                                                                                                                    | Two adjacent toggle buttons; LTR and RTL                                          | An earlier button that is not at the inline start of the next fails D2.                                                                                                                                                                                                               | `audit:ToggleButtonGroup/i18n-rtl`      |

## Current-state impact

- **FR7 gap: no provider size.** A group with no `size` passes no size to its
  members, and they read no size provider, so inside a size provider they are
  `md` (`component:ToggleButton` FR10 gap).

## Decision log

No component-local decision. ToggleButtonGroup applies `family:buttons`.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables/examples, current audit
results, implementation steps, or family/system rules. It links to their owners.
