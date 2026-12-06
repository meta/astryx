---
schema_version: 3
template_version: 7
kind: component
id: component:StatusDot
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-10-25
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, theming, accessibility]
verified_by:
  [
    packages/core/src/StatusDot/StatusDot.test.tsx,
    packages/core/src/theme/themingTargets.test.ts,
    packages/core/src/theme/extensibleAxes.test.ts,
    apps/storybook/stories/StatusDot.stories.tsx,
    scripts/check-knowledge.mjs,
  ]
modules: []
families: []
design_specs: []
architecture:
  [
    architecture:component-theming-surface,
    architecture:public-component-api,
    architecture:theme-tokens,
  ]
contributing: []
system_specs: [spec:AST-009, spec:AST-094]
---

# StatusDot component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | A fixed 8px status dot with a required theme-extensible `variant` and a required `label`, plus optional `isPulsing`, `tooltip`, and `icon`.                                                                                                                                                                                                                                                                                                                                            |
| Behavior                | The dot is an image named by `label`; a renderable `icon` paints inside it in the variant's ink and is hidden from assistive technology; a standalone dot with a tooltip is its own focus stop, so hover, keyboard focus, or a tap shows the tooltip, and it has no action, so a click passes to its container; inside a button, link, menu item, or option, the dot adds no focus stop, previews its tooltip on hover, and the host's accessible name carries the tooltip text (FR5). |
| End-user impact         | Screen-reader users hear the status without hover; keyboard users reach a standalone dot's tooltip; sighted users see a color signal, optionally pulsing and optionally carrying a non-color mark. Inside a button, link, menu item, or option, sighted touch and keyboard users see no tooltip, and the host's accessible name carries the status for screen readers (FR5).                                                                                                           |
| Builder impact          | StatusDot decides by placement. A standalone dot with a tooltip is a focus stop that never captures a click; inside a button, link, menu item, or option, the host carries the status in its accessible name, so a control never nests another focus stop (FR5). A host named by `aria-label`, such as a Tab with `isLabelHidden`, takes no name from its content, so its caller includes the status in that label.                                                                    |
| Compatibility/readiness | No API or default change. A standalone dot with a tooltip gains a focus stop, and a dot with a tooltip inside an Astryx button, link, menu item, or option hands its tooltip text to the host's accessible name (FR5, DEC-1). Gap: a standalone dot with a tooltip has no coarse-pointer hit area (AR2). Two gaps are listed under Current-state impact.                                                                                                                               |
| Review checks           | Reject a dot without an accessible name, a dot without a tooltip that adds its own tab stop, a dot with a tooltip that takes the button role or captures a click, a dot inside a control that adds a tab stop, an icon exposed to assistive technology, a pulse that ignores reduced motion, or a second target.                                                                                                                                                                       |
| Governing rules         | `architecture:component-theming-surface/INV2,INV6,INV14`; `architecture:public-component-api/INV5,INV6,INV8`; `architecture:theme-tokens/INV11`; WCAG 2.2 2.1.1.                                                                                                                                                                                                                                                                                                                       |

This table is a review projection; the body below is authoritative.

## Intent

StatusDot renders a compact painted status signal — presence, health, or
severity — beside content that explains it. It owns the dot's size, tones,
optional pulse, optional inner mark, and its accessible name.

## Compatibility and migration

- Released default preserved: `yes`
- Compatibility class: no public prop or default change. FR2's status dots
  (`success`, `warning`, `error`) repaint from the strong status fill to the
  status icon role, with the surface as ink, a visible color change in every
  theme whose icon and fill roles differ; with a
  `tooltip`, a standalone dot gains a focus stop and stays an image named by
  `label`, and a dot inside a control adds no focus stop and its tooltip text
  joins the control's accessible name (FR5, DEC-1). The dot emits only the canonical `status-dot`
  target; the `statusdot` alias is not emitted
- Controlled/uncontrolled behavior: not applicable; StatusDot holds no state
- Migration decision: none

Consumer migration instructions belong in consumer docs and release notes.

## Current-state impact

- **Theme-added variant without paint (FR2).** `StatusDotVariantMap` admits
  theme-added values, but a value the active theme does not paint renders a
  transparent dot with no visible signal. The accessible name still carries
  the status. `architecture:component-theming-surface` INV14 requires an
  extensible visual axis to have a safe theme-independent baseline.
- **Dots inside other Core controls (FR5).** Selector options and its
  trigger, MultiSelector, Typeahead, and CommandPalette options, TabList tabs,
  TreeList items, NavHeadingMenuItem, SideNavItem, Token links, and the
  Collapsible trigger do not provide the inside-a-control signal. A dot with a
  tooltip inside one of them is its own focus stop nested in that control, and
  its tooltip text stays out of the control's accessible name; its `label`
  still names it.

## Ownership boundary

**Owns**

- The painted dot, its `status-dot` theming target, and its fixed size.
- The variant's plate and ink pairing.
- The pulse and its reduced-motion suppression.
- The assistive-technology-hidden wrapper that places optional icon content
  inside the dot.
- The dot's image role, its focus stop when it is standalone with a tooltip,
  and its accessible name.

**Does not own / non-goals**

- The artwork supplied through `icon` — owned by the caller.
- The tooltip surface and its open triggers when `tooltip` is supplied — owned
  by Tooltip.
- A built-in icon per variant — the default dot stays childless.
- The visible label or surrounding text that explains the status — owned by
  the product callsite.
- The status dot overlaid on an avatar — owned by `component:AvatarStatusDot`.

## Public concepts

| Concept          | Closed values or states                                             | Meaning                                                                                                                                             | Availability by variant/orientation/state | Default  | Owner                 | Stability | Invalid-value behavior                                                                                                                      |
| ---------------- | ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | -------- | --------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Tone (`variant`) | `success`, `warning`, `error`, `accent`, `neutral`; theme additions | Selects the plate color and the ink an icon paints with.                                                                                            | All dots                                  | Required | `component:StatusDot` | Stable    | A theme-added value is reflected on `status-dot` and keeps a safe theme-independent baseline (FR2); TypeScript rejects unregistered values. |
| Pulse            | resting; pulsing                                                    | Signals ongoing activity by fading the dot in and out.                                                                                              | All tones                                 | resting  | `component:StatusDot` | Stable    | —                                                                                                                                           |
| Status icon      | present when `icon` is renderable; absent                           | Adds a non-color mark inside the dot.                                                                                                               | All tones                                 | absent   | `component:StatusDot` | Stable    | `false`, `true`, `null`, `undefined`, and `''` render no icon wrapper.                                                                      |
| Tooltip          | present when `tooltip` is a non-empty string; absent                | Explains the status; a standalone dot is a focus stop whose tooltip hover, focus, or a tap shows; inside a control the host carries the text (FR5). | All tones                                 | absent   | `component:StatusDot` | Stable    | An empty string renders no tooltip.                                                                                                         |

## Behavioral and layout contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Basis                           |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| FR1 | StatusDot always renders one inline-flex `span` dot, 8 by 8 CSS pixels, fully rounded, that does not shrink in a flex row, carrying the `status-dot` target and only that target.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Current source and tests        |
| FR2 | `success`, `warning`, and `error` are status marks on the page: under `architecture:theme-tokens` INV11 each paints its status icon role, `--color-icon-<status>`, with the surface color as ink, and keeps a visible `CanvasText` border in forced-colors mode. `accent` paints `--color-accent` with `--color-on-accent` ink, and `neutral` paints `--color-icon-secondary` with the surface color as ink; these two are not INV11 status roles, but they keep the same `CanvasText` border in forced-colors mode, so every dot stays visible as a shape (`spec:AST-020`, WCAG 2.2 1.4.11). The target reflects `variant` for every value, and an extensible tone has a safe theme-independent baseline (`architecture:component-theming-surface` INV14). Implementation gap: a theme-added value the active theme does not paint receives no component plate or ink, leaving a transparent 8px box (Current-state impact).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Current source and tests        |
| FR3 | `isPulsing` animates the dot's opacity from 1 to 0.5 and back over 2 seconds, ease-in-out, indefinitely; under `prefers-reduced-motion: reduce` the animation is removed and the dot rests.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Current source and tests        |
| FR4 | A renderable `icon` renders in a wrapper centered inside the dot and filling its 8px field; it paints from `currentColor`, the variant's ink. A non-renderable value leaves the dot childless.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Current source and tests        |
| FR5 | A non-empty `tooltip` renders by placement; without one, no tooltip renders. A standalone dot with a tooltip keeps `role="img"` and its `label` name and is its own focus stop (`tabIndex` 0, with the focus ring), so hover, keyboard focus, or a tap shows the tooltip, and keyboard users reach it (WCAG 2.2 2.1.1, 1.4.13). A focusable image is a deliberate choice (DEC-1): the dot has no action to announce as a button, and some screen reader and browser pairs announce a focusable image less clearly than a button. It has no action: it takes no button role, does not pin the tooltip, and passes every click to its container, as DEC-1 sets for a host with no action of its own. A dot inside an interactive element (a button, link, menu item, or option) adds no focus stop, because a control cannot hold another focus stop: its tooltip previews on hover only, and its tooltip text joins the host's accessible name instead of describing the dot, so the host carries the status for screen readers (`architecture:interaction-modality` INV4). A tooltip text equal to `label` is not repeated. The internal module `packages/core/src/internal/interactiveHost.ts` carries the signal: Button, a Link with `href` or `onClick`, and an Item row whose root is a link, whose role is in the shared interactive role list (`INTERACTIVE_ROLES`), or whose label sits in its invisible button or anchor provide `InteractiveHostContext`, and StatusDot reads it through `useIsInsideInteractiveHost()`. A context decides this rather than a DOM match on `INTERACTIVE_SELECTORS`, because the dot needs the answer in its first render, before an element exists to match, so server and client markup agree. The package does not export the module, and an app's own raw control around a dot does not provide the signal. Implementation gap: other Core controls do not provide it (Current-state impact). A host named by `aria-label` takes no name from its content, so its caller includes the status in that label. | Current source and tests; DEC-1 |
| FR6 | `ref` reaches the dot. Supported DOM, ARIA, data, and event props reach the dot after its role and name; `xstyle`, `className`, and `style` merge in that order after component styles.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Current source and tests        |

### Allowed variation

- **AV1 — Theme paint.** A theme may change the dot's visual properties per
  `variant` through `status-dot` without changing its size, name, or anatomy.
- **AV2 — Icon artwork.** Caller-supplied artwork may vary without creating a
  separate target.

### Representative states

| State            | Required invariant                                                                                                                                                      | Allowed variation |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| Plain dot        | Childless image named by `label`; not focusable.                                                                                                                        | Tone.             |
| With icon        | Icon inside an `aria-hidden` wrapper; the dot keeps its role and name.                                                                                                  | Artwork.          |
| Pulsing          | Opacity pulse runs; with reduced motion requested, it does not.                                                                                                         | Tone.             |
| With tooltip     | A standalone dot is a focus stop, still an image named by `label`; hover, focus, or a tap shows the tooltip; a click reaches the container; Tooltip owns the surface.   | Tooltip text.     |
| Inside a control | Inside a button, link, menu item, or option, the dot is an image with no tab stop; the tooltip previews on hover; the host's accessible name includes the tooltip text. | Host component.   |

### Transformation and precedence order

- **ORD1 — Dot attributes.** `role="img"` → `aria-label` → `tabIndex` 0 for a
  standalone dot with a tooltip → component class and `data-variant` →
  component styles → `xstyle` → `className` → `style` → caller props.

### Performance and resources

- **PR1 — CSS-only motion.** The pulse is a CSS animation; StatusDot registers
  no listener, observer, or timer of its own beyond the shared hit-area watch
  AR2 requires for a standalone dot with a tooltip.

## Accessibility contract

- **AR1 — Name without hover.** The dot exposes `role="img"` with `label` as its
  accessible name for every variant, with or without an icon or tooltip; inside
  an interactive element its tooltip text joins the host's accessible name
  (FR5). A caller `role` or `aria-label` replaces them (FR6).
- **AR2 — Tab stop.** A dot without a tooltip is a static image and adds no
  tab stop of its own. A standalone dot with a tooltip is one tab stop whose
  focus shows the tooltip (FR5), and a dot inside an interactive element never
  adds a tab stop. Under a coarse pointer, a standalone dot with a tooltip reaches 44 px
  through an invisible hit area from the shared hit-area watch where its
  neighbors leave room: the hit area never overlaps a neighbor's target and is
  clamped to half the gap between close neighbors (`spec:AST-094` FR42);
  implementation gap: a standalone dot has no such hit area. A caller `tabIndex`
  passes through (FR6).
- **AR3 — Decorative icon.** The icon wrapper is `aria-hidden`, so the label
  alone names the status.
- **AR4 — Color is not the only carrier.** The accessible name carries the
  status for assistive technology. Visually, the default dot is a color-only
  signal; a non-color mark comes from a per-status `icon` or from the
  surrounding UI, which the callsite owns.
- **AR5 — Reduced motion.** The pulse stops when the reader asks for reduced
  motion (FR3).

## Design relationships

| Anatomy or state | Design requirement                                        | Representation authority       | Hierarchy role | Component contract |
| ---------------- | --------------------------------------------------------- | ------------------------------ | -------------- | ------------------ |
| Dot              | Presents the painted semantic-status signal.              | Current source and public docs | Supporting     | FR1–FR3, AR1, AR2  |
| Status icon      | Presents optional caller-supplied artwork inside the dot. | Current source and tests       | Supporting     | FR4, AR3           |

### Theming anatomy

<!-- anatomy-theming:v1 -->

```json
{
  "Dot": {"target": "status-dot"},
  "Status icon": {"inherits": "status-dot"}
}
```

## Family and system relationships

- `architecture:component-theming-surface` owns anatomy qualification,
  inheritance, canonical target naming, and the extensible `variant` axis; FR2
  records the unthemed fallback.
- `architecture:public-component-api` owns ref, passthrough, and styling-input
  rules; FR6 applies them to the dot.
- `architecture:theme-tokens` INV11 owns the status color roles and their
  forced-colors border, which FR2's status plates follow.

## Verification map

| Contract            | Verification                                                                                                                                                | Representative states                                                                                                     | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                                                                                                                              | Audit section             |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------- |
| FR1, FR6            | `StatusDot.test.tsx` render, ref, test-id, and target suites                                                                                                | Every tone                                                                                                                | Removing the dot, a lost ref or test id, or a second target fails. Gap: the 8px size test asserts presence only, and no test fails if the styling order (ORD1) changes; size is visible in `StatusDot.stories.tsx`.                                                                                                                                                                                                                                          | `audit:StatusDot/anatomy` |
| FR2                 | `StatusDot.test.tsx` variant-ink suite; `extensibleAxes.test.ts`                                                                                            | Status plates and ink; every variant in forced colors; map wiring                                                         | Dropping `variant` reflection fails. The variant-ink test pins each status's `--color-icon-<status>` plate with the surface ink, the forced-colors tests assert the compiled `CanvasText` outline and that every variant, accent and neutral included, carries it, and the `StatusDotAudit` forced-colors frame checks a solid 1px outline on all five dots in Chromium. Gap: other tones' paint and the unthemed fallback have no automated check.          | `audit:StatusDot/theming` |
| FR3, AR5            | `StatusDot.stories.tsx` in a browser, with and without reduced motion                                                                                       | Resting and pulsing                                                                                                       | Gap: the pulsing unit tests assert presence only; a missing pulse or reduced-motion rule is visible only in the rendered fixture.                                                                                                                                                                                                                                                                                                                            | `audit:StatusDot/motion`  |
| FR4, AR3            | `StatusDot.test.tsx` custom-icon suite                                                                                                                      | Icon, falsy values                                                                                                        | Exposing the icon or rendering a wrapper for a falsy value fails.                                                                                                                                                                                                                                                                                                                                                                                            | `audit:StatusDot/anatomy` |
| FR5, AR1, AR2       | `StatusDot.test.tsx` focusability, accessible-name, and tooltip-placement suites; `StatusDotAudit.a11y.chromium.spec.ts` tooltip and inside-a-control cases | Every tone, with and without tooltip; a standalone dot with a tooltip; a dot inside a Button, a menu item row, and a Link | A missing name, a tab stop on a dot without a tooltip, or a name that depends on the tooltip fails. A standalone dot with a tooltip that is not a focus stop, takes the button role, or keeps a click from its container fails. A dot inside a Button, menu item, or Link that adds a tab stop, or whose host's accessible name lacks the tooltip text, fails. Gap: no test covers a caller `role` or `aria-label` override, or the coarse-pointer hit area. | `audit:StatusDot/a11y`    |
| Theming anatomy map | `scripts/check-knowledge.mjs`                                                                                                                               | Canonical anatomy and current target                                                                                      | Missing, extra, prefixed, stale, or alias-backed mappings fail repository validation.                                                                                                                                                                                                                                                                                                                                                                        | `audit:StatusDot/theming` |
| AR4, PR1            | Source review; `StatusDot.stories.tsx`                                                                                                                      | Plain dot, dot with icon                                                                                                  | Gap: no automated check covers the non-color mark guidance or fails if StatusDot adds its own listener, observer, or timer.                                                                                                                                                                                                                                                                                                                                  | `audit:StatusDot/a11y`    |
| AR1, AR3            | Accessibility-tree evidence (`spec:AST-009` FR3)                                                                                                            | Every tone, with icon and tooltip                                                                                         | Gap: no accessibility-tree check proves the image role and name or the hidden icon; the unit tests query the DOM.                                                                                                                                                                                                                                                                                                                                            | `audit:StatusDot/a11y`    |

## Decision log

### DEC-1 — A dot with a tooltip has no action

**Reference:** `component:StatusDot/DEC-1`
**Decider:** `cixzhang`, `2026-12-04`, choosing "Approve the internal signal" (16:49:46 PT)

A dot whose only job is a tooltip has no action. Standalone, it is one focus
stop whose focus shows the tooltip, and a click passes to its container. It
stays an image on focus, named by its `label`, because a button role would
announce an action the dot does not have. Inside
an Astryx control, an internal signal tells the dot it is inside that control,
so it adds no focus stop and its tooltip text joins the control's accessible
name. The owner chose the internal signal for the inside case, then set the
standalone case: "if there's no actual interaction it shouldn't block clicks"
(16:51:52 PT), and "we can just close the PR related to making tooltips and
badges into buttons when there are tooltips" (16:57 PT).

```tsx
<Button
  label="Ana"
  onClick={openProfile}
  endContent={<StatusDot variant="warning" label="Busy" tooltip="In a meeting" />}
/>
// The button is named "Ana Busy In a meeting"; the dot adds no tab stop.

<div onClick={selectRow}>
  Build 812
  <StatusDot variant="success" label="Passed" tooltip="Passed in 4 min" />
</div>
// The dot is a tab stop that shows its tooltip; a click selects the row.
```

Rejected: a standalone dot as a button whose press pins the tooltip, and
naming every dot by its tooltip text.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables/examples, current audit
results, implementation steps, or family/system rules. It links to their owners.
