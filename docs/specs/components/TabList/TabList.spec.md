---
schema_version: 3
template_version: 5
kind: component
id: component:TabList
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-09-21
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, accessibility]
verified_by:
  [
    packages/core/src/TabList/TabList.test.tsx,
    packages/core/src/TabList/__tests__/TabListOverflow.interaction.browser.spec.ts,
    packages/core/src/TabList/__tests__/Tabs.a11y.chromium.spec.ts,
    apps/storybook/stories/TabList.stories.tsx,
    apps/storybook/rtl-audit/targets.json,
    scripts/check-knowledge.mjs,
  ]
modules: []
families: []
design_specs: []
architecture:
  [
    architecture:component-size-cascade,
    architecture:container-padding,
    architecture:public-component-api,
  ]
contributing: [contributing:api-conventions]
system_specs: [spec:AST-002/DEC-1, spec:AST-002/DEC-2, spec:AST-017/DEC-1]
---

# TabList component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Public contract         | `edge?: 'padded' \| 'outset' \| 'outsetStart' \| 'outsetEnd' \| 'bleed'` (default `'padded'`) from the shared `edge` vocabulary; `isFullBleed` is a deprecated alias of `edge="bleed"` and is removed in the next minor release.                                                                                                                                                                                                                                                                                                                                                                                                           |
| Behavior                | `padded` applies no edge compensation. `outset` moves the first tab's label and indicator, and the last tab's when the tabs reach the strip's end, out by that tab's own inset, capped at the host's padding, so the labels sit on the content line when that padding is at least that inset, while the box and divider stay on it (FR7). `bleed` takes the box and divider to the host's padding edge (FR1). No edge value moves paint past the host's padding edge. Both preserve tab interaction padding, focus-ring room, overflow controls, selection-indicator geometry, and the optional divider rail, and use List's edge amounts. |
| End-user impact         | A tab bar lines up with the heading above it and the content below it, and its edge tabs remain fully interactive without clipped focus, selection, overflow, or divider treatment.                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Builder impact          | One `edge` value replaces hand-written edge alignment. Existing `isFullBleed` callsites keep working during the deprecation window and migrate mechanically to `edge="bleed"`.                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Compatibility/readiness | `edge` is additive and the omitted default is unchanged, except that a theme `paddingInline`, `paddingInlineStart`, `paddingInlineEnd` or matching-side `padding` on `tab` or `tab-menu` also insets the selected indicator (FR8); removing the released legacy prop is a separately implemented breaking change in the next minor release (DEP-0019, CLN-0031).                                                                                                                                                                                                                                                                           |
| Review checks           | Reject a behavior change disguised as a rename, an `outset` amount taken from a spacing token instead of the tab's own inset, paint past the host's padding edge, `flush` without overflow/indicator proof, or early removal of the legacy prop.                                                                                                                                                                                                                                                                                                                                                                                           |
| Governing rules         | `architecture:container-padding/DEC-1`, `DEC-2`, `DEC-4`, `DEC-5`, `INV9–INV11`, `INV13`, `INV14`, `INV16`; `spec:AST-002/DEC-1–DEC-2`; `spec:AST-017/DEC-1`, `FR28`; `architecture:public-component-api/INV5–INV8`; `architecture:component-size-cascade/INV2–INV5`; `component:TabList/DEC-9`.                                                                                                                                                                                                                                                                                                                                           |

This table is a review projection; the body below is authoritative.

## Intent

TabList's edge treatments come from the shared `edge` vocabulary, whose
amounts `architecture:container-padding/DEC-1` defines, with the same math as
List (`component:List/FR4–FR5`). `padded` applies no compensation. `outset` moves the edge
tabs' label and indicator out by each tab's own inset, never past the host's
padding edge, so the labels sit on the content line when the host's padding is
at least each tab's own inset, while the box and divider stay on it, as for a TabList in a Toolbar's start slot (FR7). `bleed` consumes the full inherited host
inset, read from the container's published padding, moves visible edge-tab
content toward the surrounding content line, and retains Tab-owned interaction
padding plus TabList-owned divider, overflow, and indicator geometry. In both,
content reaches the host line only when that inset is at least the edge tab's
own inset. The released `isFullBleed` name is misleading because
the strip keeps a content line: its box reaches the host's padding edge while
its edge labels stay on the content line, which `architecture:container-padding`
names `bleed`.

## Compatibility and migration

- Released default preserved: `yes`; omission keeps current TabList geometry,
  except that a theme `paddingInline`, `paddingInlineStart`,
  `paddingInlineEnd` or a `padding` shorthand whose left and right match on
  `tab` or `tab-menu` also insets the selected indicator (FR8).
- Visual default: a theme that sets `paddingInline`, `paddingInlineStart`,
  `paddingInlineEnd` or a `padding` shorthand whose left and right match on
  `tab` or `tab-menu` also
  insets each selected indicator by that padding (FR8), and under `bleed` and
  `isFullBleed` each edge label follows its own stop's padding rather than the
  default tab inset, so it reaches the content line when the host's padding is
  at least it (FR1). Both are nonbreaking visual-default changes under
  `spec:AST-017/FR3`.
- Compatibility class: `edge` is additive while the released `isFullBleed` prop
  remains; removing that prop is a breaking change in the next minor release
  under `spec:AST-017/DEC-1`.
- Controlled/uncontrolled behavior: active-value control is unchanged.
- Migration decision: `component:TabList/DEC-1` and `component:TabList/DEC-4`
  (DEP-0019); `outset` needs no migration (`component:TabList/DEC-8`).

During the compatibility window:

- `edge="bleed"` is the canonical spelling, and omitted `edge` means `padded`;
- omitted `edge` plus `isFullBleed={true}` selects `bleed`;
- `isFullBleed` is deprecated and maintained examples use the canonical prop;
- if both props are supplied, explicit `edge` is canonical and the legacy
  boolean cannot override it.

The deprecating release ships an `astryx upgrade` codemod that rewrites
`isFullBleed` to `edge="bleed"` (`spec:AST-017/FR28`). The removal release MUST
include a `[breaking]` Changeset for `@astryxdesign/core` and consumer release
notes.

### DEP-0019 — Deprecate `isFullBleed` on TabList

| Field            | Value                                                                                                                                                                                                                                                                                                                                                                                         |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| id               | `DEP-0019`                                                                                                                                                                                                                                                                                                                                                                                    |
| cleanup          | `CLN-0031`                                                                                                                                                                                                                                                                                                                                                                                    |
| package          | `@astryxdesign/core`                                                                                                                                                                                                                                                                                                                                                                          |
| surface          | The `isFullBleed` prop on `TabList`                                                                                                                                                                                                                                                                                                                                                           |
| old contract     | `isFullBleed={true}` selects the `bleed` geometry of FR1–FR2; omitted or `false` selects `padded`                                                                                                                                                                                                                                                                                             |
| replacement      | `edge="bleed"` (FR3)                                                                                                                                                                                                                                                                                                                                                                          |
| direct authority | `component:TabList/DEC-4`. Owner: `cixzhang`                                                                                                                                                                                                                                                                                                                                                  |
| warning          | Static `@deprecated` metadata on the prop names `edge="bleed"` and `astryx upgrade`; consumer docs and the release notes name `DEP-0019`. No production runtime warning (`spec:AST-017` FR29, FR29a). When `edge` and `isFullBleed` are both given, `edge` wins (FR4), and a development-only diagnostic names the ignored prop (`spec:AST-017` FR29's coexistence case)                      |
| migration        | Mechanical: `isFullBleed` and `isFullBleed={true}` become `edge="bleed"`; `isFullBleed={false}` is removed; `isFullBleed` beside a fixed-string `edge` is removed                                                                                                                                                                                                                             |
| codemod          | An `astryx upgrade` codemod, available in the release that deprecates the prop (`spec:AST-017` FR28). It rewrites the static cases above and keeps `isFullBleed`, marked for the caller, where it cannot prove the result: a computed `edge`, a dynamic `isFullBleed` value, or a `TabList` that also spreads props. It leaves `ScrollableArea`'s and `Divider`'s own `isFullBleed` unchanged |
| downstream       | In the deprecating release, Core's docs, stories, templates, and examples teach only `edge` (`spec:AST-017` FR29b)                                                                                                                                                                                                                                                                            |
| transition       | no prior transition                                                                                                                                                                                                                                                                                                                                                                           |
| state            | `proposed`                                                                                                                                                                                                                                                                                                                                                                                    |
| target plan      | `CLN-0031` in 0.8.0, the next minor release                                                                                                                                                                                                                                                                                                                                                   |

### CLN-0031 — Remove `isFullBleed` from TabList

| Field       | Value                                                                                                     |
| ----------- | --------------------------------------------------------------------------------------------------------- |
| id          | `CLN-0031`                                                                                                |
| lifecycle   | `DEP-0019`                                                                                                |
| delta       | `TabList` no longer accepts `isFullBleed`; `edge="bleed"` is the only spelling of FR1–FR2's geometry      |
| replacement | `edge="bleed"` (FR3)                                                                                      |
| codemod     | 0.8.0's `astryx upgrade` runs DEP-0019's rewrite over any remaining site and reports what it cannot prove |
| rollback    | Restore the prop from the final-patch baseline                                                            |
| state       | `pending` — lands in 0.8.0, a declared minor, with its `[breaking]` Changeset                             |

## Ownership boundary

**Owns**

- The TabList-wide `padded`, `outset`, `outsetStart`, `outsetEnd`, and `bleed`
  edge treatments and the
  compatibility alias.
- The relationship between the outer TabList box, inner strip padding, edge tabs,
  focus-ring room, overflow controls, and selection indicator.
- The inset each Tab and TabMenu trigger keeps and corrects by at the strip's
  edges.
- Which logical edges are supported by the public modes.
- The strip's pattern element and its name and description, its keyboard
  axis, its overflow handling, its size, layout, and divider, and the root's
  ref, DOM props, and styling inputs (FR10–FR14).

**Does not own / non-goals**

- Host padding publication, nesting, or overlay resets — owned by
  `architecture:container-padding`.
- Button or List edge projections.
- The `flush` value without separate proof and owner approval.
- A toolbar's alignment of its own edge items, which `outset` defers to (FR9).
- Each Tab's element, selection marking, tab stop, activation, and disabled
  behavior, which `component:Tab` owns.
- A change by an edge treatment to the tab pattern, selection, keyboard
  behavior, or overflow handling (AR1).

## Public concepts

| Concept        | Closed values or states                                          | Meaning                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Availability by variant/orientation/state                                                              | Default                                        | Owner               | Stability  | Invalid-value behavior                       |
| -------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------- | ------------------- | ---------- | -------------------------------------------- |
| Edge treatment | omitted, `padded`, `outset`, `outsetStart`, `outsetEnd`, `bleed` | `bleed`: consume both inherited inline host insets and move edge-tab content toward the host lines while retaining local interaction and strip-owned geometry; `outset`: FR7's geometry, with the edge tabs' label and indicator moved out by each tab's own inset, capped at the host inset, and the box and divider on the content line; `outsetStart`, `outsetEnd`: `outset` on that logical edge only, with the other edge `padded`; `padded`: current default geometry, with no compensation | Navigation and tabs patterns across current layout/overflow states; `outset` equals `padded` under FR9 | omitted (`padded`)                             | `component:TabList` | accepted   | Other values are rejected by the public type |
| Pattern        | omitted, `"tablist"`, any other ARIA role                        | Omitted: a `<nav>` landmark that marks the current tab with `aria-current`; `"tablist"`: the WAI-ARIA tabs pattern on the strip; any other role passes through to the root                                                                                                                                                                                                                                                                                                                        | Every layout and overflow mode                                                                         | omitted (navigation)                           | `component:TabList` | accepted   | Any `AriaRole` string is accepted (FR10)     |
| Overflow       | `'auto'`, `'scroll'`, `'visible'`                                | `'auto'` and `'scroll'`: the strip scrolls with edge fades and pointer arrows; `'visible'`: no overflow handling                                                                                                                                                                                                                                                                                                                                                                                  | Every layout, pattern, and edge                                                                        | `'auto'`                                       | `component:TabList` | accepted   | Other values are rejected by the public type |
| Size           | `'sm'`, `'md'`, `'lg'`                                           | Element-size height of each stop and scroll arrow                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Every pattern                                                                                          | the nearest size provider's value, else `'md'` | `component:TabList` | accepted   | Other values are rejected by the public type |
| Layout         | `'hug'`, `'fill'`                                                | `'hug'`: each stop is as wide as its content; `'fill'`: stops share the row equally                                                                                                                                                                                                                                                                                                                                                                                                               | Every pattern; `fill` resolves an outset `edge` to `padded` (ORD1)                                     | `'hug'`                                        | `component:TabList` | accepted   | Other values are rejected by the public type |
| Divider        | `false`, `true`                                                  | A bottom rail under the strip with the selected indicator on it                                                                                                                                                                                                                                                                                                                                                                                                                                   | Every pattern and edge                                                                                 | `false`                                        | `component:TabList` | accepted   | —                                            |
| Legacy alias   | omitted, `false`, `true`                                         | Compatibility spelling for `padded` or `bleed`                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Until the next minor release (DEP-0019)                                                                | omitted/`false`                                | `component:TabList` | deprecated | `true` maps to `bleed`; explicit `edge` wins |

## Behavioral and layout contract

| ID   | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Basis                                                                                                | Status            |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ----------------- |
| FR1  | The current opt-in MUST remain the `bleed` treatment: the TabList box reaches the host's padding edge at each logical edge, and any `hasDivider` rail spans that width. Each edge stop's content, its label and selected indicator, reaches the host line only when the host's inline padding is at least that stop's own inset (FR8); otherwise it sits inside that line by the difference, without crossing the host boundary. This is List's `bleed` (`component:List/FR5`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `architecture:container-padding/DEC-1`; `component:TabList/DEC-1`                                    | Accepted contract |
| FR2  | Compensation MUST preserve Tab interaction padding, focus-ring room, overflow detection and controls, scroll access, selection-indicator geometry, and the optional divider rail's expanded inline span.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Current source plus owner direction                                                                  | Accepted contract |
| FR3  | `edge?: 'padded' \| 'outset' \| 'outsetStart' \| 'outsetEnd' \| 'bleed'` MUST be the canonical API, with `bleed` selecting FR1–FR2 geometry, `outset` selecting FR7 geometry, `outsetStart` and `outsetEnd` selecting FR7 geometry on that logical edge only with the other edge `padded`, and `padded` the omitted default, without changing any of them except, under a theme `paddingInline`, `paddingInlineStart`, `paddingInlineEnd` or a `padding` shorthand whose left and right match on `tab` or `tab-menu`, FR8's indicator inset and, under `bleed` and `isFullBleed`, FR1's edge labels, which follow each edge stop's own padding rather than the default tab inset.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | `architecture:container-padding/INV10`; `component:TabList/DEC-1`; `component:TabList/DEC-8`         | Accepted contract |
| FR4  | During the deprecation window, omitted `edge` plus `isFullBleed={true}` MUST produce the canonical `bleed` behavior. Explicit `edge` MUST remain authoritative when both props are supplied.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Compatibility decision; `component:TabList/DEC-4`                                                    | Accepted contract |
| FR5  | `isFullBleed` MUST be removed in the next minor release only after maintained docs/examples use `edge`, both paths have compatibility evidence, and the removal includes a `[breaking]` Changeset. The `astryx upgrade` codemod that rewrites existing usage ships with the deprecation (DEP-0019, CLN-0031).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `component:TabList/DEC-1`; `component:TabList/DEC-4`; `spec:AST-017/DEC-1`, `FR28`                   | Accepted contract |
| FR6  | `flush` MUST remain rejected until overflow, clipping, scroll-control, focus-ring, indicator, direction, and theme-padding evidence receives owner approval.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Shared edge vocabulary and TabList boundary                                                          | Accepted boundary |
| FR7  | Under `edge="outset"` the first tab's content, its label and selected indicator, and the last tab's when the tabs reach the strip's end, MUST move outward by the smaller of that tab's own inline inset (FR8) and the host's inline padding, so the label sits on the content line when the host's padding is at least that inset and otherwise that difference inside it. That tab's hover and focus paint reach into the host's padding by the same amount and never past its padding edge (`architecture:container-padding/INV13`). The TabList box and any `hasDivider` rail MUST stay on the content line, and nothing MUST clip the first or last tab's hover and focus paint where it reaches into the host's padding. `outset` reaches into the host padding by the edge tab's inset, capped at the padding, on the named side(s); nothing outside the TabList takes presses there. The reach is the TabList's own, only on the edges its value names, so `outsetStart` leaves the end side untouched and content at the end stays fully clickable. The first and last tab's label position, indicator position and width, and paint reach MUST equal those of the same TabList in a Toolbar's start slot. Under `edge="bleed"` the TabList box and its divider reach the host's padding edge, and each edge stop's paint reaches it only when the host's inline padding is at most that stop's own inset (FR1). Scroll fades and scroll controls cap the strip's own edges. | `architecture:container-padding/DEC-1`, `INV13`; `component:TabList/DEC-8`, `DEC-6`                  | Accepted contract |
| FR8  | Each Tab and TabMenu trigger's inline padding, its selection indicator's inline inset, and its `outset` and `bleed` amount MUST follow that stop's own inline inset, which the theme's padding on the base `tab` target sets for every tab, and a theme's `tab-menu` padding, or a state- or size-variant `tab` padding, sets for that stop only. A theme's `paddingInline` on `tab` or `tab-menu` also sets the edge tabs' start and end insets (`architecture:container-padding/DEC-2`). No public theme member or prop sets it, and the amount never reads a spacing token. FR1 and FR7 place an edge label and its indicator by its stop's own inset.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `architecture:container-padding/INV9`, `INV14`, `DEC-1`, `DEC-2`; `component:TabList/DEC-5`, `DEC-6` | Accepted contract |
| FR9  | The omitted `edge` MUST stay `padded` standalone, and in a Toolbar or Banner slot while that slot signals no default (`architecture:container-padding` INV16 gap), where the slot keeps aligning a default TabList exactly as today. `outset`, `outsetStart` and `outsetEnd` are opt-in, and a TabList with an explicit `edge` in a Toolbar or Banner slot is compensated once, never by both the slot and itself. `outset` geometry MUST equal `padded` geometry when the host publishes no inline inset and when `layout` is `fill`. A nested TabList MUST NOT read an enclosing TabList's host inset.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `architecture:container-padding/INV11`; `component:TabList/DEC-8`                                    | Accepted contract |
| FR10 | Omitted `role` MUST render the root as a `<nav>` named by `aria-labelledby`, else `aria-label`, else the localized "Tabs" (`@astryx.tabList.label`), carrying the caller's other `aria-*` attributes. `role="tablist"` MUST render the root as a `<div>` and give the strip `role="tablist"` with that name and every caller `aria-*` attribute except `aria-hidden`, which stays on the root, and `aria-orientation`; in development a warning names the first child of the strip that is not a `role="tab"`. Any other role renders on the `<nav>` root with the name. Neither the root nor the strip carries a caller's `aria-orientation`, because the tablist is horizontal.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | `architecture:public-component-api/INV5`; current source and tests                                   | Accepted contract |
| FR11 | The inline arrows MUST move focus to the next or previous enabled stop in reading order, and Home and End to the first and last. Under the navigation pattern ArrowDown and ArrowUp also move it to the next and previous stop; under `role="tablist"` they stay with the page. Movement wraps at both ends, skips disabled stops, and stays inside the nearest TabList or popover. The single tab stop and where it starts belong to `component:Tab/FR3`. A caller `onKeyDown` runs first and cancels the built-in movement with `preventDefault()`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | `architecture:public-component-api/INV7`; current source and tests                                   | Accepted contract |
| FR12 | Under `overflow` `'auto'` or `'scroll'` a strip narrower than its stops MUST scroll on the inline axis with no scrollbar, fade each edge that has hidden stops, and show a scroll arrow at that edge only for a hover-capable pointer. An arrow is `aria-hidden`, out of the tab order, and takes no focus on press; a press scrolls 80% of the visible strip toward that edge in reading order. The strip reveals the selected tab on mount, when `value` changes, and when the TabList is resized, and reveals a focused stop that is partly hidden (DEC-9). Under `'visible'` the strip does not scroll, fade, show arrows, or reveal.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `component:TabList/DEC-9`; current source and tests                                                  | Accepted contract |
| FR13 | `size` MUST set each stop's and arrow's element-size minimum height (`sm`, `md`, `lg`); with `size` unset, a TabList MUST take the nearest size provider's value, else `md` (`architecture:component-size-cascade` INV3–INV5). `layout="fill"` makes the TabList as wide as its container and the stops share the row equally. `hasDivider` draws a `--color-border` rail under the strip, keeps a `--spacing-1` gap between the stops and the rail, and draws the selected indicator on the rail.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `architecture:component-size-cascade/INV2`–`INV5`, `INV9`; current source and tests                  | Accepted contract |
| FR14 | The root MUST carry the `tab-list` target with the `size` visual prop, take the `ref`, and receive the caller's other DOM props, with the `aria-*` attributes where FR10 places them; `className`, `style`, and `xstyle` compose with the TabList's own styles. The strip carries `tab-strip` and each scroll arrow `tab-scroll-button`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `architecture:public-component-api/INV5`, `INV6`, `INV8`; current source and tests                   | Accepted contract |

FR7 gap: a Toolbar's start slot moves its edge item by a different amount
(`architecture:container-padding` INV14 gap), so a TabList there and an `outset`
TabList place their first tab differently.

FR7 gap: an edge tab whose state, size or TabMenu padding is wider than the base
inset lands short of the content line.

FR8 gap: a theme's `paddingLeft` or `paddingRight` on `tab` or `tab-menu`, or
a `padding` shorthand whose left and right differ, reaches neither TabList's
edge treatment nor the selected indicator. They then follow an inline padding
that another rule of the theme sets on that stop, else the default tab inset. `paddingInline`, `paddingInlineStart`, `paddingInlineEnd` and a `padding`
shorthand whose left and right match reach all three, on the base block and in
its color-mode blocks.

FR9 gap: an explicit `outset` on a TabList in a Toolbar or Banner slot looks
as `padded` does, because the slot aligns it.

### Allowed variation

- Layout, size, role, selected value, labels, tab content, and overflow mode may
  vary while each edge treatment keeps its meaning.
- Any technique within `architecture:container-padding/DEC-5`'s bound (a
  negative margin from CSS variables, from the one internal edge-compensation
  module) that satisfies FR1–FR2 and FR7–FR9.
- Under `outset`, the strip's scroll area may reach into the host's padding, no
  further than its padding edge, while the labels stay where FR7 puts them.
- A host may be painted or bounded only where TabList's component-specific
  evidence proves the outer box, clipping, focus, and indicator behavior safe.

### Representative states

| State                                            | Required invariant                                                                                                                                                | Allowed variation                                                                                       |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Default/omitted                                  | Current TabList box, strip, and tab geometry are unchanged, except FR8's indicator inset under a theme `tab` or `tab-menu` padding.                               | Any current layout, role, or overflow mode.                                                             |
| Canonical `bleed`                                | Outer box consumes each host inset; edge content reaches the host line only when that inset is at least the edge stop's own inset.                                | Host inset smaller than, equal to, or larger than an edge stop's own inset; asymmetric insets; LTR/RTL. |
| Canonical `outset`                               | FR7's geometry: each edge label on the content line when the host inset is at least that tab's own inset; the box and rail on the line; edge-tab paint unclipped. | Host inset smaller than, equal to, or larger than an edge stop's own inset; asymmetric insets; LTR/RTL. |
| Host inset smaller than an edge stop's own inset | Under `outset` and `bleed`, that stop's paint stops at the host's padding edge and its label keeps the rest of its own inset (FR1, FR7).                          | Either logical edge independently.                                                                      |
| `outset` without a move                          | Geometry equals `padded`.                                                                                                                                         | No published host inset; `layout="fill"`.                                                               |
| Default in a Toolbar                             | A default TabList looks exactly as it does in a Toolbar today; an opted-in `edge` is applied once (FR9).                                                          | Start or end slot; LTR/RTL.                                                                             |
| `outset` beside other content                    | Nothing outside the TabList takes presses in the host's padding; content next to the TabList stays fully clickable (FR7).                                         | A TabList that shares a row with other content.                                                         |
| `outset` and a Toolbar's start slot              | The first and last tab's label position, indicator position and width, and paint reach equal those of the same TabList in a Toolbar's start slot (FR7).           | Card and Section hosts; LTR/RTL.                                                                        |
| Theme tab inset                                  | Edge content and each selected indicator follow the tab's own inset.                                                                                              | A theme `paddingInline`, its logical longhands or a matching-side `padding` on `tab` or `tab-menu`.     |
| Divider                                          | Under `bleed`, the `hasDivider` rail spans the expanded outer inline width; under `outset`, it stays on the content line (FR1, FR7).                              | Fitting or overflowing strips.                                                                          |
| Legacy alias                                     | `isFullBleed={true}` matches canonical `bleed` geometry during the compatibility window.                                                                          | The canonical prop may also be present.                                                                 |
| Overflowing strip                                | Scroll access, edge fades, controls, and selected-tab reveal remain correct.                                                                                      | Start/end overflow independently.                                                                       |
| Focused edge tab                                 | The focus ring remains visible and local to the tab.                                                                                                              | Keyboard or pointer focus.                                                                              |

### Transformation and precedence order

- **ORD1 — Public input.** Resolve explicit `edge`; otherwise map
  `isFullBleed={true}` to `bleed` during the compatibility window; otherwise use
  the default a holding container signals (FR9,
  `architecture:container-padding` INV16); otherwise use `padded`.
  `outset` with `layout="fill"` resolves to `padded`.
- **ORD2 — Host geometry.** Use the host's padding at each logical edge, with a
  missing value meaning zero.
- **ORD3 — Component geometry.** Move each edge tab by its own inset (FR8),
  capped at the host's padding, and preserve interaction padding and owned
  affordances.

### Performance and resources

- **PR1 — CSS-first geometry.** The edge treatments MUST add no observer,
  listener, state, Effect, or render pass. Existing overflow measurement remains
  unchanged.

## Accessibility contract

- **AR1 — Interaction remains stable.** The `outset` and `bleed` treatments MUST
  NOT change the tab/nav pattern, accessible names, selected state, keyboard
  movement, tab stop, focus target, or controlled value behavior.
- **AR2 — Overflow remains reachable.** `outset` and `bleed` geometry MUST NOT
  clip or hide a focus ring, selected indicator, visible tab content, or an
  overflow control required to reach offscreen tabs. Every tab's focus ring
  draws inside the tab, so no tab's ring is cut by its container (DEC-7).

## Design relationships

| Anatomy or state  | Design requirement                                                                                                                                                           | Representation authority                             | Hierarchy role | Component contract    |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | -------------- | --------------------- |
| Outer TabList box | Under `bleed`, consumes the full inherited inline host inset, and its `hasDivider` rail spans that expanded width. Under `outset`, it and its rail stay on the content line. | `component:TabList/DEC-1`; `component:TabList/DEC-8` | Supporting     | FR1–FR3, FR7          |
| Inner strip       | Owns scrolling and fades; under `outset`, nothing clips the edge tabs' paint in the host's padding.                                                                          | `component:TabList/DEC-1`; `component:TabList/DEC-8` | Structural     | FR1–FR2, FR7          |
| Edge Tab          | Retains interaction padding and visible focus/selection treatment, and moves by its own inset.                                                                               | Tab composition                                      | Prominent      | FR1–FR2, FR8, AR1–AR2 |

## Family and system relationships

- `architecture:container-padding` owns host publication, the shared `edge`
  vocabulary, logical-edge semantics, and overlay reset.
- `architecture:public-component-api` and `spec:AST-002` own public API
  admission; `spec:AST-017/DEC-1` owns the breaking classification and migration
  evidence required when the released alias is removed.
- `component:List` uses the same `outset` and `bleed` amounts, which
  `architecture:container-padding/DEC-1` defines for every edge-compensation
  API.
- `spec:AST-017/FR28` owns the form of DEP-0019 and CLN-0031.
- TabList owns its specialized host, overflow, focus, and indicator projection.

## Verification map

| Contract         | Verification                                                                                                                                                  | Representative states                                                                                                                                                                                                                                                                                                                                                                                  | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                                                            | Audit section            |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------ |
| FR1–FR4, FR7–FR9 | `TabList.test.tsx` and type/docs tests                                                                                                                        | omitted, `outset`, `outsetStart`, `outsetEnd`, `bleed`, legacy, both props, `layout="fill"`, a default and an explicit `edge` in a Toolbar, and `hasDivider`                                                                                                                                                                                                                                           | Alias drift, changed defaults, wrong precedence, a host inset read in a toolbar or fill strip, or lost divider span fails                                                                                                                                                                                                                                                                  | `audit:TabList/api`      |
| FR1–FR9, AR1–AR2 | Real-browser TabList geometry and interaction evidence: the `FullBleedGeometry` and `EdgeOutsetGeometry` story play functions in real Chromium                | LTR/RTL; `outset`, `outsetStart` and `outsetEnd`; host inset smaller/equal/larger than an edge stop's own inset; an edge stop whose inset differs from the base `tab` padding; the same TabList in a Toolbar's start slot once the FR7 gap closes; asymmetric/zero inset; divider; fitting/overflowing; a wider theme tab inset; fill; toolbar; a TabList beside an action; selected/focused edge tabs | Wrong bounded movement, clipped focus/indicator/divider, inaccessible overflow, a first label off the content line or a box or rail that moves under `outset`, a first or last tab that differs from the same TabList in a Toolbar's start slot, the first or last tab's hover or focus paint clipped by the strip where it reaches into the container padding, or scroll regression fails | `audit:TabList/visual`   |
| FR10, FR14       | `TabList.test.tsx` ARIA pattern suites (`role="tablist"`, no role, any other role) and the `TabList root` suite                                               | each pattern; a caller name, labelled-by, described-by and other `aria-*` attributes, and `aria-hidden`; the default name; `ref`, `id`, `data-*`, `className`, `style`, and `xstyle`                                                                                                                                                                                                                   | A caller `aria-*` attribute other than `aria-hidden` and `aria-orientation` on an element without the widget role, a missing default name, a dropped DOM prop or ref, or a styling input that replaces the TabList styles fails                                                                                                                                                            | `audit:TabList/api`      |
| FR11             | `TabList.test.tsx` keyboard suite, the `role="tablist"` page-arrow test, and the Tabs accessibility inventory in real Chromium (`Tabs.a11y.chromium.spec.ts`) | both patterns; LTR and RTL; a disabled stop; both ends; a caller `onKeyDown` that cancels                                                                                                                                                                                                                                                                                                              | A wrong axis, no wrap, a focused disabled stop, or a built-in move after a cancelled key fails                                                                                                                                                                                                                                                                                             | `audit:TabList/a11y`     |
| FR12             | `TabList.test.tsx` overflow suite, `TabListOverflow.interaction.browser.spec.ts`, and the RTL audit D3 target on `TabList / Overflow`                         | fitting and overflowing strips; start, end, and both edges; LTR and RTL; selected tab out of view; `overflow="visible"`                                                                                                                                                                                                                                                                                | A focusable or exposed arrow, an arrow that scrolls the wrong way, a fade at an edge with nothing hidden, or a selected tab left out of view fails                                                                                                                                                                                                                                         | `audit:TabList/behavior` |
| FR13             | `TabList.test.tsx` size, size-provider and divider tests, and the `Divider Gap` and `Fill Layout` stories                                                     | `sm`, `md`, `lg`; `hug` and `fill`; with and without a divider                                                                                                                                                                                                                                                                                                                                         | A missing divider style, a selected indicator that unmounts under the divider, or a size not taken from the prop, else the nearest provider, else `md`, fails. The indicator's place on the rail and the fill widths have rendered frames only                                                                                                                                             | `audit:TabList/visual`   |
| FR5 and docs     | `TabList.doc.mjs`, Storybook, `[breaking]` Changeset, `astryx upgrade` codemod tests, and `scripts/check-knowledge.mjs`                                       | canonical examples, deprecated alias, and removal migration                                                                                                                                                                                                                                                                                                                                            | Missing migration guidance, wrong Changeset class, missing codemod rewrite, or stale canonical usage fails                                                                                                                                                                                                                                                                                 | `audit:TabList/docs`     |

## Decision log

### DEC-1 — TabList migrates from full-bleed wording to edge compensation

**Reference:** `component:TabList/DEC-1`

**Decider:** cixzhang, 2026-09-21

TabList's current mode consumes the full inherited inline host inset, keeps an
optional divider across that expanded width, and restores only the portion of
content inset not already supplied by edge-tab padding. The user-facing intent is
therefore edge compensation, not a promise that tab content itself reaches an
outer edge. DEC-2 sets the canonical spelling; `isFullBleed` remains a
compatibility alias until its `[breaking]` next-minor removal, with the required
codemod and release evidence.

### DEC-2 — TabList spells its mode with the shared edge vocabulary

**Reference:** `component:TabList/DEC-2`

**Decider:** cixzhang, 2026-10-16

`architecture:container-padding` names TabList's geometry `bleed`: paint reaches
the host's padding edge and content stays on the host content line, or at the
edge tab's own padding when the host inset is smaller. `edge="bleed"` is the
canonical spelling, so TabList and List share one prop name and one value set.

### DEC-4 — `isFullBleed` is deprecated in favour of `edge="bleed"`

**Reference:** `component:TabList/DEC-4`

**Decider:** cixzhang, 2026-12-03 04:17:39 PT: "We can deprecate isfullbleed"

`isFullBleed` is deprecated in the release that ships `edge`: its declaration
carries `@deprecated`, maintained docs teach `edge="bleed"`, and an
`astryx upgrade` codemod rewrites static usage (DEP-0019). It keeps FR1–FR2
geometry until CLN-0031 removes it in the next minor release. One name then
spells each geometry TabList supports, and every edge treatment reads from one
prop.

Rejected: `isFullBleed` as a permanent synonym of `edge="bleed"`, because two
spellings of one geometry split docs and review.

### DEC-5 — TabList owns its tab inset, and theme padding sets it

**Reference:** `component:TabList/DEC-5`

**Decider:** cixzhang, 2026-12-03 04:54:29 PT: "Hmm this setting seems bad"; 04:54:46 PT: "We should not have it in themes"; 04:55:28 PT: "The pattern should be that we set an internal only var on tab list side based on the passing, then passing adjustments on theme side should be expanded into the internal var"

TabList follows `architecture:container-padding/DEC-2`: each tab's inline inset
is the inset that the theme's padding on the base `tab` target sets for
every tab, and a theme's `tab-menu` padding, or a state- or size-variant `tab`
padding, sets for that stop only (FR8). Each edge stop's `outset` and `bleed`
amount reads its own inset, capped under
`architecture:container-padding/INV13`.

Rejected: a separate theme-authoring name for the per-side tab inset, because
the ordinary padding override already carries it.

### DEC-6 — `outset` clears the tab button's inset, as Toolbar does

**Reference:** `component:TabList/DEC-6`

**Decider:** `cixzhang`, `2026-12-03` 15:41 PT: "The inner padding to clear is the button's"; 15:43 PT: "the way the edge offset works for tablist should match closely with toolbar with tablist"; 15:44 PT: "get kenton's intended outcome and our own api requirements and avoid exposing new theme param"

The inset `outset` clears is the tab button's own inset. The edge tabs' labels and indicators sit on the container's content line when
its padding is at least each tab's own inset, the box and divider stay on it, and the result equals the same TabList in a Toolbar's start slot (FR7).
The amount is each edge tab's own inset (FR8, `architecture:container-padding`
INV14). `edge` is `padded`, `outset`, `outsetStart`, `outsetEnd` or `bleed`, `isFullBleed` stays
deprecated (DEP-0019), no public theme member or prop is added, and no edge
value moves paint past the container's padding edge.

Rejected: moving the TabList box and divider with the edge tabs, because the
amount to clear is the tab button's, not the strip's.

### DEC-7 — Under `outset`, the host's padding stays clickable, and every tab's ring draws inside it

**Reference:** `component:TabList/DEC-7`

**Decider:** `cixzhang`, `2026-12-04` 10:23 PT: "We dont' spec anything that can't be implemented by the system"; 10:38:14 PT: "yeah consistent is better"; 10:53:52 PT: "yeah the negative margin it should be on the tablist, but outsetStart avoids things on the right side of the tab list from getting caught"; 10:58:58 PT: "Can we do inward ring always? Why only some rings outset?"

Under `outset`, the reach into the host's padding is the TabList's own, only on
the edges its value names, and nothing outside the TabList takes presses there, so
content next to a TabList stays fully clickable (FR7). Every tab's focus ring
draws inside the tab, so no tab's ring is cut by its container and every ring
looks the same (AR2).

Rejected: asking callers to leave space beside a TabList for its paint, because
a record states what the system does, not what callers must arrange; an inward
ring on the edge tabs only, because rings then differ from tab to tab.

### DEC-8 — TabList admits `outset`

**Reference:** `component:TabList/DEC-8`

**Decider:** cixzhang, 2026-12-03 04:24:57 PT: "outset minus the inner padding"; 04:27:55 PT: "outset needs spec too"

A tab bar usually sits between a heading and content that share one content
line, and `padded` starts its first label one tab inset after that line. `outset`
puts the edge labels on that line, when the host's padding is at least each
tab's own inset, while the box and divider stay on it (FR7,
`architecture:container-padding/DEC-1`, `INV13`), as List's `outset` does for
rows. A scrolled strip's last label also reaches the end line. It stays
opt-in, because a theme whose resting tab paints a box, such as a tray or a
filled selected tab, aligns that box, not the label.

Rejected: `outset` as the omitted default.

### DEC-9 — TabList's tab reveal is shared with DateRangeInput's preset chips

**Reference:** `component:TabList/DEC-9`

**Decider:** imdreamrunner, 2026-12-04

TabList brings a focused or selected tab inside its strip's scroll padding by
scrolling the strip alone, at once. `utils/revealInScrollport.ts` holds that
reveal inside Core; it is not public API. Usage:
`revealInScrollport(scroller, element)` scrolls only `scroller`, so `element`
shows inside its inline scroll padding, or shows its reading start when it is
wider than that space. DateRangeInput's sheet needs the same reveal for a
focused preset chip (`component:DateRangeInput` FR13), because a browser
scrolls a focused element into view only when it is fully hidden. No existing
module serves: `scrollIntoView` also scrolls the element's ancestors. Rejected:
a copy of the reveal in each component.

## Open questions

None.

## Content boundary

This contract does not duplicate each Tab's own contract (`component:Tab`),
TabMenu's (`component:TabMenu`), consumer examples, implementation steps, or
List/Button projections. Those remain with their named owners.
