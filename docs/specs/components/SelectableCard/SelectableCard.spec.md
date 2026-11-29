---
schema_version: 3
template_version: 7
kind: component
id: component:SelectableCard
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-10-28
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, theming, accessibility]
verified_by:
  [
    packages/core/src/CheckboxInput/__tests__/Checkbox.a11y.test.tsx,
    packages/core/src/CheckboxInput/__tests__/Checkbox.a11y.chromium.spec.ts,
    packages/core/src/__tests__/CardPress.a11y.chromium.spec.ts,
    packages/core/src/__tests__/FocusRingOwner.a11y.chromium.spec.ts,
    packages/core/src/__tests__/ReducedMotionPress.a11y.chromium.spec.ts,
    .github/visual-baseline/manifest.json,
    packages/core/src/SelectableCard/SelectableCard.test.tsx,
    packages/core/src/SelectableCard/__tests__/SelectableCardAudit.a11y.chromium.spec.ts,
    packages/core/src/theme/themingTargets.test.ts,
    apps/storybook/stories/SelectableCard.stories.tsx,
    scripts/check-knowledge.mjs,
  ]
modules: []
families: []
design_specs: []
architecture:
  [
    architecture:component-theming-surface,
    architecture:interaction-modality,
    architecture:public-component-api,
  ]
contributing: []
system_specs: [spec:AST-009, spec:AST-020, spec:AST-085]
---

# SelectableCard component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | A Card that toggles a controlled `isSelected` through `onChange`, named by a required `label`, with `isDisabled` and Card's `variant`, `elevation`, `padding`, and sizing.                                                                                                                                                                                                                                                                                                                        |
| Behavior                | A visually hidden native checkbox carries the role, name, and checked state; the whole surface toggles; selection draws an inset ring without moving layout.                                                                                                                                                                                                                                                                                                                                      |
| End-user impact         | Screen-reader users hear a named checkbox and its state; pointer users click anywhere on the card; disabled cards stay discoverable by keyboard.                                                                                                                                                                                                                                                                                                                                                  |
| Builder impact          | At the next minor, a click inside an open layer inside the card (e.g. a Tooltip or HoverCard surface) no longer reaches the caller's `onClick`; a handler that needs those presses moves to the layer content. A theme's exit duration and easing set the touch press release (FR4).                                                                                                                                                                                                              |
| Compatibility/readiness | Additive: the `selectable-card` target reflects `disabled` as a theming state; no prop, event or DOM-structure change. One `[breaking]` behavior change is staged for the next minor: `onClick` stops receiving clicks inside an open layer. The current source still delivers them. One implementation gap is listed under Current-state impact. FR4 gap: a mouse or pen press that starts on a nested control still paints the card. The touch press release changes (FR4, `spec:AST-094` FR5). |
| Review checks           | Reject a toggle that fires twice for one press, a disabled card that toggles or leaves the tab order, a ring that shifts layout, or a nested control that toggles the card.                                                                                                                                                                                                                                                                                                                       |
| Governing rules         | `spec:AST-085/FR1,FR2,FR5,FR6`; `spec:AST-020/FR9`; `architecture:interaction-modality/INV3`; `architecture:component-theming-surface/INV6,INV14`; `architecture:public-component-api/INV5,INV6,INV7,INV8`; `component:SelectableCard/FR4` (the touch press release); `spec:AST-094/FR5` (the press release's exit tokens).                                                                                                                                                                       |

This table is a review projection; the body below is authoritative.

## Intent

SelectableCard turns a Card into one checkbox option for multi-select card
groups; each card is a checkbox, so single-select groups are out of scope. It owns the hidden checkbox semantics, whole-surface
toggling, and the selection ring; the caller owns the selection state.

## Compatibility and migration

- Released default preserved: `no` for the touch press release: it fades on
  the theme's exit duration and easing, as FR4 and `spec:AST-094` FR5. A
  mouse press keeps the card's desktop press timing; where any press paints
  follows FR4 for every pointer (`architecture:press-feedback` INV7).
  Otherwise `yes` until the next minor; then `no` for the caller `onClick`
  (FR2).
- Compatibility class: no public prop, default or DOM-structure changes;
  the `selectable-card` target reflects `disabled` as an additive theming
  state; the touch press release is a nonbreaking behavior change; one behavior change staged as `[breaking]` for the next minor
  (`CLN-0026`): a click inside an open layer inside the card (e.g. a Tooltip
  or HoverCard surface) stops at the layer root and no longer reaches the
  caller's `onClick` (`architecture:layer-runtime` INV17). Until then the
  caller's `onClick` still runs for those clicks, during capture, so before
  the layer's own handlers.
- Controlled/uncontrolled behavior: controlled only; `isSelected` and
  `onChange` are required
- Migration decision: at the next minor, a caller `onClick` handler that
  needs presses inside an open layer moves to the layer content

Consumer migration instructions belong in consumer docs and release notes.

### CLN-0026 — A click inside an open layer no longer reaches SelectableCard's `onClick`

| Field     | Value                                                                                                                                                                                |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| id        | `CLN-0026`                                                                                                                                                                           |
| lifecycle | No deprecation: the staged `[breaking]` change for FR2 (`architecture:layer-runtime` INV17)                                                                                          |
| delta     | Remove the card root's capture-phase handler that calls the caller's `onClick` for a click that starts inside an open layer within the card; that click then stops at the layer root |
| rollback  | Restore the capture-phase handler from the final-patch baseline                                                                                                                      |
| state     | `pending` — lands in a declared minor with its `[breaking]` Changeset                                                                                                                |

## Current-state impact

- **Caller `onClick` still receives clicks inside an open layer (FR2).** A
  click inside an open layer inside the card (a Tooltip or HoverCard surface)
  reaches the caller's `onClick` from a capture-phase handler on the card
  root, so before the layer's own handlers, because the layer boundary
  (`architecture:layer-runtime` INV17) stops it before the bubble phase; its
  `stopPropagation()` does not keep the press from the layer, its
  `preventDefault()` cancels only the browser's default and not the controls
  inside the layer, and a popover the caller writes without a layer root is
  not a layer. It does not toggle. At the next minor, staged as `[breaking]` (`CLN-0026`),
  that handler is removed and callers move a handler that needs those presses
  to the layer content.

## Ownership boundary

**Owns**

- The hidden native checkbox, its name, checked state, and disabled state.
- Toggling from the card surface, the checkbox, and Enter, and suppressing
  toggles from nested interactive content.
- The selection ring, the selected border color, hover and pressed overlays,
  the delegated focus indicator, and the disabled treatment.
- The `selectable-card` target and the public `--selectable-card-ring-color`
  variable.
- Internal note: through an internal channel, Lab's SelectableCardGroup can
  render the card's hidden input as a radio in a native radio group. No public
  prop exposes this; single-select stays outside the public contract until the
  group is promoted to Core.

**Does not own / non-goals**

- Card surface paint, padding, radius, elevation, and sizing — owned by
  `component:Card`.
- Group semantics and which options are selected — owned by the product
  callsite. Single-select groups need a radio pattern, which SelectableCard
  does not provide.
- Navigation and one-shot actions — owned by `component:ClickableCard`.

## Public concepts

| Concept   | Closed values or states        | Meaning                                                                             | Availability by variant/orientation/state | Default   | Owner                      | Stability | Invalid-value behavior                                                                                               |
| --------- | ------------------------------ | ----------------------------------------------------------------------------------- | ----------------------------------------- | --------- | -------------------------- | --------- | -------------------------------------------------------------------------------------------------------------------- |
| Selection | selected; unselected           | Controlled checked state, reflected as `data-selected`.                             | Always                                    | Required  | `component:SelectableCard` | Stable    | —                                                                                                                    |
| Disabled  | enabled; disabled              | Blocks toggling while keeping the checkbox focusable, reflected as `data-disabled`. | Always                                    | enabled   | `component:SelectableCard` | Stable    | —                                                                                                                    |
| Variant   | Card variants; theme additions | Card paint and the matching selection ring color.                                   | Always                                    | `default` | `component:Card`           | Stable    | A theme-added variant rings in `--selectable-card-ring-color` (default `--color-accent`) and keeps its border color. |

## Behavioral and layout contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Basis                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1 | SelectableCard renders `component:Card` with the given `variant`, `elevation`, `padding`, and sizing. The root also carries the `selectable-card` target reflecting `variant`, `selected`, and, while disabled, `disabled`, and the first child is a visually hidden native `input type="checkbox"` named by `label` with `checked` equal to `isSelected`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Current source and tests                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| FR2 | While enabled, a click on the card surface, a click or Space on the checkbox, or Enter on the checkbox calls `onChange(!isSelected)` exactly once. A click that belongs to nested interactive content, an open Tooltip or HoverCard surface (`component:Tooltip` FR11), or selected text does not toggle. A caller `onClick` runs after the toggle for a surface click, before it for a click or Space on the checkbox, and not at all for Enter; it also runs for clicks that do not toggle, including a click inside an open Tooltip or HoverCard surface. At the next minor, staged as `[breaking]`, a click inside an open layer stops at the layer root and the caller `onClick` no longer receives it (`architecture:layer-runtime` INV17); implementation gap: the current source still delivers that click to `onClick`. A caller `onMouseUp` runs after the card's own handling. | Current source and tests                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| FR3 | Selection adds a 2px inset ring through Card's ring variable, so layout does not move, and composes with any elevation shadow. `default`, `transparent`, and `muted` ring in `--color-accent`; each palette variant rings in its `--color-border-<name>`; a theme-added variant rings in `--selectable-card-ring-color`. Selection also colors the border in the ring color where Card draws one, which is only the `default` variant.                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Current source and tests Under forced colors, which drop the ring's shadow and repaint the border, a selected card, enabled or disabled, draws a 2px border in the system `Highlight` color on its own edge instead, so the selection stays visible, also when a fixed-height card scrolls; an unselected card draws none. That border takes its own space: selecting a card under forced colors adds up to 2px on each side (1px on `default`, which already draws a 1px border), so a card sized by its content grows and a fixed-size card's content area shrinks by that much. A theme that sets the border color on the `selectable-card` or `card` target owns that color under forced colors too, as it owns the border elsewhere. |
| FR4 | While enabled, the surface paints the shared hover overlay under a hover-capable pointer and the pressed overlay for mouse and touch presses; a press from any pointer that starts on a nested interactive element shows no pressed paint on the card, since it does not activate the card (`architecture:press-feedback` INV7). A touch press shows at once. Under the touch presentation, its release fades on the theme's exit motion tokens (`--duration-exit`, `--ease-exit`), per `spec:AST-094` FR5; a mouse press keeps the card's desktop press styling. Keyboard focus on the hidden checkbox shows one indicator on the card root (`architecture:interaction-modality` INV3).                                                                                                                                                                                                  | Current source and tests                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| FR5 | `isDisabled` dims the card to half opacity, removes the card's own click and mouseup handling and the caller's `onClick` and `onMouseUp` (other caller event props still reach the root) and the hover and pressed overlays (`spec:AST-085` FR6), and keeps the checkbox focusable with `aria-disabled="true"`; no click, Space, or Enter calls `onChange`. The disabled state is reflected on the owning target as `data-disabled` (`architecture:component-theming-surface` INV6).                                                                                                                                                                                                                                                                                                                                                                                                      | Current source and tests                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| FR6 | `ref` reaches the Card root. Supported DOM, ARIA, data, and event props reach the root; `xstyle`, `className`, and `style` merge after the component's interactive styles.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Current source and tests                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

### Allowed variation

- **AV1 — Content.** Caller content, including nested controls, keeps its own
  semantics and interaction.
- **AV2 — Theme paint.** A theme may restyle `selectable-card` per `variant`,
  `selected`, and `disabled`, and set the ring color for an added variant.

### Representative states

| State          | Required invariant                                                                                                                        | Allowed variation |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| Unselected     | Unchecked named checkbox; no ring.                                                                                                        | Variant.          |
| Selected       | Checked; inset ring in the variant's color, and a matching border on `default`; a `Highlight` ring under forced colors; layout unchanged. | Elevation.        |
| Keyboard focus | Focus outline on the card root.                                                                                                           | —                 |
| Disabled       | Focusable checkbox with `aria-disabled`; no toggle; half opacity.                                                                         | Selection.        |
| Nested control | Activating the nested control does not toggle the card.                                                                                   | Control type.     |

### Transformation and precedence order

- **ORD1 — Toggle.** Disabled → nothing runs, caller `onClick` and
  `onMouseUp` included; nested interactive target or selection → no toggle,
  caller handlers still run; otherwise one `onChange(!isSelected)`, with a
  caller `onClick` after it for a surface click, before it for a click or
  Space on the checkbox, and not at all for Enter.
- **ORD2 — Ring color.** Built-in variant mapping → `--selectable-card-ring-color`
  for a theme-added variant.

### Performance and resources

- **PR1 — Shared resources only.** SelectableCard installs the shared press
  controller on mount and marks its root as a press surface only while
  enabled; it adds no listener, observer, or timer of its own. PR1 gap: when
  a caller `onClick` calls `preventDefault()` on a click inside an open layer
  in the card, the card adds a document listener that removes itself on that
  click.

## Accessibility contract

- **AR1 — Native checkbox.** The hidden checkbox supplies the role, name, and
  checked state; the card root adds no role or tab stop of its own, except
  that a fixed-height card whose content overflows is a scroll container that
  browsers may make an unnamed tab stop (`component:Card` AR1).
- **AR2 — Delegated focus indicator.** Keyboard focus on the hidden checkbox is
  shown on the visible card root (`architecture:interaction-modality` INV3); a
  focused nested control shows only its own outline.
- **AR3 — Focusable disabled.** A disabled card keeps its tab stop, exposes
  `aria-disabled`, and blocks every toggle path (`spec:AST-085` FR1, FR2, FR5).
- **AR4 — Persistent selection.** Selection changes the
  checked state for assistive technology and draws a ring (and, on `default`,
  a border) that persists under hover and press, which still paint their
  overlays.
- **AR5 — Pointer cancellation.** A press that slides off the card before the
  lift does not toggle it (`spec:AST-020` FR9; WCAG 2.2 2.5.2).

## Design relationships

| Anatomy or state | Design requirement                                | Representation authority | Hierarchy role | Component contract |
| ---------------- | ------------------------------------------------- | ------------------------ | -------------- | ------------------ |
| Container        | Interactive card with an inset ring on selection. | Current source and docs  | Prominent      | FR1, FR3–FR5       |
| Content          | Caller content inside the card.                   | Current source and docs  | Prominent      | FR2, AV1           |

### Theming anatomy

<!-- anatomy-theming:v1 -->

```json
{
  "Container": {"target": "selectable-card"},
  "Content": {
    "none": {
      "reason": "intentional: caller content keeps its own styling and has no component-owned paint target"
    }
  }
}
```

## Family and system relationships

- `component:Card` supplies paint, padding, and the ring and elevation
  variables SelectableCard sets.
- `spec:AST-085` owns focusable disabled controls; AR3 records conformance.
- `spec:AST-020` FR9 excludes SelectableCard from the slide-off exception;
  AR5 applies it.
- `architecture:component-theming-surface` sets the rules the
  `selectable-card` target follows and requires a safe baseline for the
  extensible `variant`, which `--selectable-card-ring-color` satisfies.

## Verification map

| Contract            | Verification                                                                                                                                                                                                     | Representative states                                                                                                                                             | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                                | Audit section                   |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| FR1, FR2            | `SelectableCard.test.tsx` surface, checkbox, Enter, and Space tests                                                                                                                                              | Unselected, selected                                                                                                                                              | A missed toggle, a wrong `onChange` value, or a doubled toggle from Space fails. Target-reflection and handler-order tests fail on a lost target, variant, selection, or disabled reflection, or a changed order of `onChange` and a caller `onClick`. Gap: no test asserts the order of an enabled caller `onMouseUp`.                                        | `audit:SelectableCard/behavior` |
| FR3                 | `SelectableCard.test.tsx` elevation tests; stable visual baseline `core-selectablecard--single-select`; `SelectableCard.stories.tsx`                                                                             | Selected with elevation; one selected default card beside unselected ones                                                                                         | A lost elevation while selected fails; a changed default ring or border comes back changed for review. Gap: palette and theme-added ring colors have no automated check.                                                                                                                                                                                       | `audit:SelectableCard/theming`  |
| FR3 (forced colors) | `SelectableCard.test.tsx` forced-colors test; `SelectableCardForcedColors.a11y.chromium.spec.ts` on the multi-select, color-variants and disabled stories, a scrolled fixed-height card, and a zero-padding card | Selected and unselected cards under forced colors; a scrolled fixed-height selected card; a selected card with zero padding; the same cards outside forced colors | A selected card without a 2px `Highlight` border on its edge under forced colors, a scrolled card whose top or bottom edge loses it, a zero-padding card without it, an unselected card with one, or the border outside forced colors fails.                                                                                                                   | `audit:SelectableCard/a11y`     |
| FR4                 | `SelectableCard.test.tsx` touch-press test; `CardPress.a11y.chromium.spec.ts` on `core-selectablecard--single-select`                                                                                            | Rest; desktop hover and mouse press; touch press                                                                                                                  | A hover that does not paint over rest, a mouse press that does not paint over hover, or a touch press that does not match the desktop press or fade fails. `FocusRingOwner.a11y.chromium.spec.ts` fails if a focused nested button shows other than exactly one ring.                                                                                          | `audit:SelectableCard/design`   |
| FR5, AR3            | `SelectableCard.test.tsx` disabled tests; `Checkbox.a11y.chromium.spec.ts` `card-disabled` state                                                                                                                 | Disabled click, Enter, Space                                                                                                                                      | A toggle while disabled, or a disabled card that leaves keyboard reach, fails. `SelectableCardAudit.a11y.chromium.spec.ts` fails on a lost half opacity, a hover overlay on a disabled card, or a missing `data-disabled`. Gap: no test asserts the absent pressed overlay on a disabled card.                                                                 | `audit:SelectableCard/a11y`     |
| FR2 (nested)        | `SelectableCard.test.tsx` nested-button test; `SelectableCardAudit.a11y.chromium.spec.ts` on `core-selectablecard--with-nested-button`                                                                           | Card with a nested control or selected text                                                                                                                       | A click on a nested button that toggles the card fails. Gap: no test covers selected-text suppression.                                                                                                                                                                                                                                                         | `audit:SelectableCard/behavior` |
| Theming anatomy map | `scripts/check-knowledge.mjs`                                                                                                                                                                                    | Consumer anatomy and current target                                                                                                                               | Missing, extra, or stale mappings fail repository validation.                                                                                                                                                                                                                                                                                                  | `audit:SelectableCard/theming`  |
| AR1, AR2, AR4       | `SelectableCard.test.tsx` checkbox tests; `Checkbox.a11y.test.tsx` and `Checkbox.a11y.chromium.spec.ts` SelectableCard states                                                                                    | Unchecked, checked, disabled (`card-unchecked`, `card-checked`, `card-disabled`)                                                                                  | A lost checkbox role or name, a wrong checked state, or a disabled card that is not exposed as unavailable or not reachable fails, including at the accessibility tree. The passthrough test fails if the root gains a role or tab stop; `SelectableCardAudit.a11y.chromium.spec.ts` fails on a missing root focus outline or a ring that changes under hover. | `audit:SelectableCard/a11y`     |
| FR6, PR1            | `SelectableCard.test.tsx` passthrough test; source review                                                                                                                                                        | Ref; caller props                                                                                                                                                 | A `ref`, `data-*`, `className`, or `style` that stops reaching the root fails. Gap: no test asserts `xstyle` or the merge order of the styling inputs, or fails if SelectableCard adds its own listener or timer.                                                                                                                                              | `audit:SelectableCard/behavior` |
| AR5                 | `Checkbox.a11y.chromium.spec.ts` aborted-press check on the SelectableCard states                                                                                                                                | Press that slides off the card before the lift                                                                                                                    | A toggle after a slide-off lift fails.                                                                                                                                                                                                                                                                                                                         | `audit:SelectableCard/a11y`     |

## Decision log

None recorded.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables/examples, current audit
results, implementation steps, or family/system rules. It links to their owners.
