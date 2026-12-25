---
schema_version: 3
template_version: 7
kind: component
id: component:Section
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-10-28
owners: [cixzhang]
review_triggers: [public-api, layout, theming, accessibility]
verified_by:
  [
    packages/core/src/Layout/overlayPaddingReset.test.tsx,
    packages/core/src/Layout/layoutReset.test.tsx,
    packages/core/src/AppShell/AppShell.test.tsx,
    .github/visual-baseline/manifest.json,
    packages/core/src/serverSafeComponents.test.ts,
    packages/core/src/Section/Section.test.tsx,
    packages/core/src/Section/__tests__/SectionPaint.a11y.browser.spec.ts,
    apps/storybook/stories/Section.stories.tsx,
    packages/core/src/theme/themingTargets.test.ts,
    scripts/check-knowledge.mjs,
  ]
modules: []
families: [family:layout-regions]
design_specs: []
architecture:
  [
    architecture:component-theming-surface,
    architecture:container-padding,
    architecture:public-component-api,
  ]
contributing: []
system_specs: []
---

# Section component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                              |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | A generic page region with `variant`, selected `dividers`, `padding` with axis and edge overrides, box sizing, and `isScrollable`.                                                                                                                    |
| Behavior                | An outer wrapper takes sizing and caller inputs and escapes a parent's inset; an inner container paints the variant and dividers and publishes its padding; with `isScrollable` the inner container scrolls its own overflow, padding included (FR6). |
| End-user impact         | Readers see related content grouped in a region whose edges and spacing line up with the surrounding layout.                                                                                                                                          |
| Builder impact          | Section gains `isScrollable` (DEC-1); without it nothing changes.                                                                                                                                                                                     |
| Compatibility/readiness | Adds the optional `isScrollable` (minor `[feat]`); without it no default, DOM, or output changes.                                                                                                                                                     |
| Review checks           | Reject physical left/right dividers or padding, edge padding that does not move its matching container variable, or a nested Section that loses its escape.                                                                                           |
| Governing rules         | `family:layout-regions/FR2,FR4,FR5,FR7–FR9`; `architecture:container-padding`; `architecture:public-component-api/INV5,INV6,INV8`.                                                                                                                    |

This table is a review projection; the body below is authoritative.

## Intent

Section is the generic painted region of the layout-regions family. It owns
its variant, selected divider edges, component padding, and how a nested
Section escapes its parent's inset.

## Compatibility and migration

- Released default preserved: `yes` (without `isScrollable`, nothing changes)
- Compatibility class: additive; one new optional prop, `isScrollable` (FR6,
  DEC-1). Without it, no prop default, DOM, styling, or target changes
- Controlled/uncontrolled behavior: not applicable
- Migration decision: none

Consumer migration instructions belong in consumer docs and release notes.

## Current-state impact

None; `isScrollable` is new in FR6.

## Ownership boundary

**Owns**

- The outer wrapper and the inner painted container with its `section` target.
- Variant paint, selected divider edges, component padding and its publication,
  and the nested escape.
- `Section/SectionFrame` (internal, not exported): Section's render without
  the scroll region. Public `Section` is SectionFrame plus the scroll region
  (FR6, PR1). Toolbar and the Selector sheet import it from
  `../Section/SectionFrame`, so their pages load no scroll-region code. Its
  props are Section's plus an internal `renderScrollSurface` that only Section
  passes. No existing module serves this: the scroll region is the client
  component StackItem shares, and rendering Section itself would bring it into
  every page with a Toolbar.

**Does not own / non-goals**

- Caller content inside the section.
- Slot arrangement — owned by `component:Layout` and its regions.
- Landmark semantics and responsive substitution: not provided by Section
  (`family:layout-regions` FR8, FR9). Scrolling only with `isScrollable`
  (FR6).

## Public concepts

| Concept   | Closed values or states                              | Meaning                                                                               | Availability by variant/orientation/state | Default          | Owner               | Stability | Invalid-value behavior                                                                                  |
| --------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------- | ----------------------------------------- | ---------------- | ------------------- | --------- | ------------------------------------------------------------------------------------------------------- |
| Variant   | `section`, `transparent`, `muted`; theme additions   | Region background.                                                                    | Always                                    | `section`        | `component:Section` | Stable    | A theme-added value with no matching theme rule renders no Section background and keeps `data-variant`. |
| Dividers  | any of `top`, `bottom`, `start`, `end`               | Which edges draw a 1px border.                                                        | Always                                    | none             | `component:Section` | Stable    | TypeScript rejects other values.                                                                        |
| Padding   | Spacing steps uniform, per axis, or per logical edge | Inner padding, published to descendants.                                              | Always                                    | resolved per FR3 | `component:Section` | Stable    | TypeScript rejects other values.                                                                        |
| Sizing    | `width`, `height`, `maxWidth`, `minHeight`           | The wrapper's box size.                                                               | Always                                    | unset            | `component:Section` | Stable    | Strings pass through as CSS.                                                                            |
| Scrolling | `isScrollable` on or off                             | The painted container scrolls its own overflow; its padding scrolls with the content. | Always                                    | off              | `component:Section` | Stable    | TypeScript rejects non-boolean values.                                                                  |

## Behavioral and layout contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Basis                                    |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| FR1 | Section renders an outer `div` wrapper holding an inner `div` that carries the `section` target, reflects `variant`, and holds the children. The inner container fills the wrapper's height, both a set `height` and a `minHeight` the wrapper reaches; with `minHeight`, the inner container also contains its children's margins and floats.                                                                                                                                                                                                                                                                                                                                                                                                 | Current source and tests                 |
| FR2 | `section` paints `--color-background-surface`, `transparent` paints nothing, and `muted` paints `--color-background-muted`; a theme-added variant with no matching theme rule paints no background and still reflects `data-variant` (`architecture:component-theming-surface` INV14). Each selected divider draws a 1px solid `--color-border` border on that edge; `start` and `end` are logical inline edges.                                                                                                                                                                                                                                                                                                                               | Current source and tests                 |
| FR3 | An omitted `padding` resolves per edge from the theme's per-edge and per-axis section padding, then the nearest ancestor Section's explicit `padding`, then the theme's single section padding, then spacing step 4. A step sets uniform padding and publishes it as the container-padding variables for descendants, and nested Sections without `padding` inherit it, except across an overlay boundary or a layout root, such as AppShell's root, where the inherited value stops (`architecture:container-padding` INV5, `component:AppShell` FR18, `component:Layout` FR8). `paddingInline` and `paddingBlock` override one axis, and an edge prop overrides its edge alone; each override moves the matching container-padding variable. | Current source, tests, and family record |
| FR4 | The wrapper escapes its parent's published container padding: always on both inline edges, and on the block-start edge only as a first child and the block-end edge only as a last child. The inner container resets the inherited padding variables before publishing its own.                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Current source and family record         |
| FR5 | `ref`, `className`, `style`, `xstyle`, sizing, and DOM, data, ARIA, and event props reach the outer wrapper; numbers in sizing props are pixels. The inner painted container takes none of them; Toolbar relies on the wrapper routing. With `isScrollable`, the caller's `role`, `aria-label` and `aria-labelledby` go to the scrolling surface instead (AR2).                                                                                                                                                                                                                                                                                                                                                                                | Current source and tests                 |
| FR6 | With `isScrollable`, Section's painted container scrolls its own overflow, and its padding scrolls with the content; the outer wrapper takes the flex minimum-size reset, so a Section inside a Stack scrolls instead of growing. Without `isScrollable` nothing changes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | DEC-1                                    |

### Allowed variation

- **AV1 — Theme paint.** A theme may restyle `section` per `variant` and set
  the section padding.
- **AV2 — Content.** Any caller content fills the region.

### Representative states

| State         | Required invariant                                                          | Allowed variation |
| ------------- | --------------------------------------------------------------------------- | ----------------- |
| Default       | Surface paint; theme section padding; no dividers.                          | Content.          |
| Divided       | 1px borders on selected logical edges.                                      | Edges.            |
| Edge override | Only the named edge changes, with its container variable.                   | Step.             |
| Nested        | Inner Section escapes the outer inset inline and at first/last block edges. | Variant.          |

### Transformation and precedence order

- **ORD1 — Padding per edge.** Edge prop → axis prop → `padding` → theme
  per-edge and per-axis section padding → nearest ancestor Section's explicit
  `padding`, not across an overlay boundary or a layout root → theme single
  section padding → spacing step 4.

### Performance and resources

- **PR1 — Static render.** Section holds no state and uses no hooks. With
  `isScrollable` it renders its scrolling surface through a small client
  component, as StackItem does, so Section itself stays server-safe. Toolbar
  and the Selector sheet render SectionFrame (Ownership boundary), so they load
  none of it.

## Accessibility contract

- **AR1 — No semantics added.** Section adds no role, name, landmark, or tab
  stop (`family:layout-regions` FR8); callers supply a role and label when the
  context needs one. The one exception is a scrolling Section (AR2).
- **AR2 — A scrolling Section is named and keyboard-scrollable.** With
  `isScrollable`, the caller's `role`, `aria-label` and `aria-labelledby` go to
  the scrolling surface, so the element that scrolls is the one named (FR5).
  While it scrolls, a surface with no caller `role` has `role="group"` and the
  caller's name or the translated fallback, as a scrolling StackItem does
  (`component:Stack` AR2). A caller `role` keeps the caller's name; with no
  caller name it takes the translated fallback while it is a Tab stop
  (`spec:AST-025` FR12), except `role="main"`, which stays unnamed. While
  it overflows it is a Tab stop, whatever its role, so a pane whose content
  holds nothing focusable can still be scrolled from the keyboard. Once it
  stops overflowing it keeps `tabindex="-1"` while it holds focus, so focus
  never falls to the page.

## Design relationships

| Anatomy or state  | Design requirement                                     | Representation authority | Hierarchy role    | Component contract |
| ----------------- | ------------------------------------------------------ | ------------------------ | ----------------- | ------------------ |
| Section container | The painted region with optional dividers and padding. | Current source and docs  | Supporting        | FR1–FR4            |
| Consumer content  | Caller content inside the region.                      | Caller-supplied content  | Context-dependent | AR1                |

### Theming anatomy

<!-- anatomy-theming:v1 -->

```json
{
  "Section container": {"target": "section"},
  "Consumer content": {
    "none": {
      "reason": "intentional: caller content keeps its own theming ownership; Section applies no content target."
    }
  }
}
```

The outer wrapper is implementation structure and carries no target.

## Family and system relationships

- `family:layout-regions` names Section the generic region and a container
  publisher; FR2–FR4 apply its logical direction, padding, and boundary rules.
- `architecture:container-padding` owns the inset protocol Section publishes
  and escapes.
- `architecture:public-component-api` owns caller-input routing; FR5 names
  the outer wrapper as the element that receives caller inputs and `ref`
  under INV5 and INV8.

## Verification map

| Contract            | Verification                                                                                                                                                                                                                                                                          | Representative states                                                                                                                                                                                                                                                                                     | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Audit section           |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------- |
| FR1, FR2            | `Section.test.tsx` structure and variant tests; `SectionPaint` browser variant-paint, divider, height, minHeight, and containment cases; stable visual baseline `core-section--default`                                                                                               | Variants; selected logical dividers; a set `height`, with and without taller content; a fixed and a percentage `minHeight`; a zero-padding Section with a margined or floated child; default section                                                                                                      | A lost two-div structure, a lost `section` target on the inner `div`, or a lost variant reflection fails; a variant that paints the wrong token, a divider on an unselected or physical edge, a painted container shorter than a set `height` or a fixed or percentage `minHeight`, a painted container stretched by content taller than a set `height`, a child margin that no longer collapses out of a Section without `minHeight`, or a margin or float that escapes the painted container of a Section with `minHeight` fails in the browser; a changed default surface comes back changed for review. Gap: a theme-added variant with no matching rule has no focused test.                                                                                                                                                                                                                                                                                                                                                                                                                | `audit:Section/anatomy` |
| FR3, ORD1           | `Section.test.tsx` padding, propagation, and edge-override tests; `overlayPaddingReset.test.tsx`; `layoutReset.test.tsx`; the `AppShell.test.tsx` "AppShell layout root (FR18)" suite; `Section.stories.tsx` NestedPaddingInheritance; `SectionPaint` browser padding-precedence case | Uniform, axis, edge, nested; inside an overlay; AppShell inside a padded Section; axis over uniform and edge over axis on the start edges, in both directions                                                                                                                                             | Axis-as-two-edges drift, edge over axis on the end edges, a lost propagated value for nested Sections, an ancestor Section's padding that crosses an overlay boundary or a layout root, or a container variable (inline or block) that does not move with an edge override fails. Axis over uniform, edge over axis on the start edges, or a published variable that does not match the applied padding on either path fails in the browser. Gap: the theme per-edge and per-axis padding ahead of the inherited value has no check.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `audit:Section/layout`  |
| FR4                 | `SectionPaint` browser nested-escape cases; `Section.stories.tsx` nested fixtures                                                                                                                                                                                                     | Nested sections; stacked nested sections as first, middle and last child                                                                                                                                                                                                                                  | A nested Section that does not reach its parent's painted edges inline, or that escapes the block-start edge when not first or the block-end edge when not last, fails in the browser.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | `audit:Section/layout`  |
| FR5                 | `Section.test.tsx` ref, className, style, passthrough, sizing, and `xstyle` routing tests                                                                                                                                                                                             | Caller inputs                                                                                                                                                                                                                                                                                             | A `ref`, `className`, `style`, `xstyle` class, sizing value, or DOM, data, ARIA, or event prop that misses the outer wrapper or reaches the painted container fails.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `audit:Section/api`     |
| FR6                 | `Section.test.tsx` isScrollable tests; `Section.stories.tsx` Scrollable and MultiPane                                                                                                                                                                                                 | Scrollable with a set height, inside a Stack, with `minHeight`; unset                                                                                                                                                                                                                                     | A scrollable Section whose painted container does not scroll, whose padding stays put, whose outer wrapper lacks the minimum-size reset, or a Section without `isScrollable` that changes, fails.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | `audit:Section/api`     |
| AR2                 | `useScrollRegionProps.test.tsx` "a scrollable Section"                                                                                                                                                                                                                                | Overflowing and not; with and without `aria-label`; not scrollable; caller `role` and `aria-labelledby` moved to the surface; Tab stop with a caller role; a caller `role` with no label takes the translated fallback while it is a Tab stop; `role="main"` stays unnamed; focus kept when overflow ends | A scrolling surface with no group role, no name or no Tab stop while it overflows, a caller `aria-label` left on the outer wrapper, or a name or Tab stop on a Section that does not scroll, fails.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `audit:Section/a11y`    |
| AR1, PR1            | `serverSafeComponents.test.ts`; source review                                                                                                                                                                                                                                         | Every state                                                                                                                                                                                                                                                                                               | A React API on the check's client-API list fails `serverSafeComponents.test.ts`, with or without a client directive, when Section's source, or a module it reaches through static extensionless relative imports short of a client island, imports it by name from `react` or reads it as `React.<name>` on an `import React` or `import * as React` binding; so does any value import from `react-dom`. Gap: without a client directive, a client-only API the check does not see passes: one off that list (a class component, a newer React API, a hook from a package other than `react` or `react-dom`), a listed one read another way (destructured, read with brackets, read through another binding such as `import {default as React}` or a local alias, or re-exported straight from `react` or `react-dom` by a local module), or one in a module the walk does not follow (a relative path with a file extension, a dynamic `import()`, a package specifier, or anything behind a client island). Gap: no automated check fails if Section adds a role, name, landmark, or tab stop. | `audit:Section/a11y`    |
| Theming anatomy map | `scripts/check-knowledge.mjs`                                                                                                                                                                                                                                                         | Consumer anatomy and current target                                                                                                                                                                                                                                                                       | Missing, extra, or stale mappings fail repository validation.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `audit:Section/theming` |

## Decision log

### DEC-1 — Section takes `isScrollable`

**Reference:** `component:Section/DEC-1`
**Decider:** `cixzhang`, `2026-12-24` (review of this pull request)

Section takes `isScrollable`, as LayoutContent, LayoutPanel, Stack and
StackItem do, for multi-pane layouts. It stays server-safe: only a scrolling
Section renders a small client component, which names the region and keeps a
text-only pane keyboard-scrollable, and its padding scrolls with the content.
Section is split into an internal SectionFrame and the scroll region so that
Toolbar and the Selector sheet, which render Section's frame, don't load the
scroll region: a Toolbar page grows 115 B instead of 1.3 KB.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables/examples, current audit
results, implementation steps, or family/system rules. It links to their owners.
