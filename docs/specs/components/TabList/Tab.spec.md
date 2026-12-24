---
schema_version: 3
template_version: 7
kind: component
id: component:Tab
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-10-27
owners: [cixzhang]
review_triggers: [public-api, behavior, accessibility]
verified_by:
  [
    packages/core/src/TabList/TabList.test.tsx,
    packages/core/src/TabList/Tab.test.tsx,
    packages/core/src/TabList/__tests__/TabAudit.a11y.chromium.spec.ts,
    packages/core/src/TabList/__tests__/Tabs.a11y.test.tsx,
    packages/core/src/TabList/__tests__/TabDescription.test.tsx,
    packages/core/src/TabList/__tests__/Tabs.a11y.chromium.spec.ts,
    packages/core/src/TabList/__tests__/TabListTextSize.interaction.browser.spec.ts,
    packages/core/src/TabList/__tests__/TabStateLayer.a11y.chromium.spec.ts,
    apps/storybook/stories/TabList.stories.tsx,
    apps/storybook/rtl-audit/targets.json,
  ]
modules: []
families: [family:navigation-destinations]
design_specs: [design:reduced-motion]
architecture:
  [
    architecture:component-style-authoring,
    architecture:interaction-modality,
    architecture:public-component-api,
    architecture:component-theming-surface,
  ]
contributing: []
system_specs: []
---

# Tab component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                             |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Public contract         | `Tab` with `value`, `label`, `isLabelHidden`, `href`, `as`, `panelId`, `icon`, `selectedIcon`, and `endContent`; targets `tab`, with `selected` and `disabled` states, and `tab-indicator`, with a `selected` state.                                                                 |
| Behavior                | One TabList entry. In the navigation pattern it is a button or, with `href`, a link marked `aria-current` when selected; in the tabs pattern (`role="tablist"`) it is a `role="tab"` button that controls its panel. The strip has one tab stop, which starts on the selected entry. |
| End-user impact         | Users select a view or destination; keyboard users meet one tab stop for the whole strip; screen-reader users hear the selected entry and, in the tabs pattern, the panel it controls.                                                                                               |
| Builder impact          | None.                                                                                                                                                                                                                                                                                |
| Compatibility/readiness | Records shipped behavior; no public change. Two implementation gaps (see Current-state impact).                                                                                                                                                                                      |
| Review checks           | Reject more than one tab stop per strip, `aria-current="page"` on a navigation tab, a disabled tab that fires its handler or navigates, or a tabs-pattern tab that renders a link.                                                                                                   |
| Governing rules         | `component:TabList` (strip edge geometry); `family:navigation-destinations`; `architecture:interaction-modality`.                                                                                                                                                                    |

This table is a review projection; the body below is authoritative.

## Intent

Tab is one entry in a TabList. It owns its element and role in each TabList
pattern, its selected and disabled behavior, its icon swap, label sizing, and
its selection indicator. Consumer usage lives in `Tab.doc.mjs`.

## Compatibility and migration

- Released default preserved: `yes`
- Compatibility class: records shipped behavior; no public change
- Controlled/uncontrolled behavior: selection is the TabList's `value`
- Migration decision: none

Consumer migration instructions belong in consumer docs and release notes.

## Current-state impact

- **A hidden label twin reserves the selected width.** Each visible label
  renders a second, `aria-hidden` copy that reserves the label's selected
  weight so the tab does not shift. `architecture:component-style-authoring`
  INV7 has content render once and has CSS size or reserve it on the element
  that shows it.
- **Hover decoration is an element.** The hover fill is an `aria-hidden` span
  rather than a pseudo-element; `architecture:component-style-authoring` INV7
  has decoration without a semantic role carried by a pseudo-element.

## Ownership boundary

**Owns**

- The entry element and role per pattern, selection on activation, disabled
  handling, the tab stop, icon swap, label, end content, and indicator
  (FR1–FR8).

**Does not own / non-goals**

- Which value is selected, the pattern (`role`), size, layout, arrow-key
  movement, and overflow scrolling — owned by TabList and uncontracted here;
  strip edge geometry — owned by `component:TabList`.
- Destination acceptance and blocking — owned by
  `family:navigation-destinations`.
- The panel a tab controls — owned by the caller.

## Public concepts

| Concept | Closed values or states | Meaning                                                   | Availability by variant/orientation/state | Default    | Owner   | Stability | Invalid-value behavior |
| ------- | ----------------------- | --------------------------------------------------------- | ----------------------------------------- | ---------- | ------- | --------- | ---------------------- |
| Pattern | navigation, tabs        | Set by the TabList `role`; decides element and semantics. | Every tab.                                | navigation | TabList | Stable    | Not settable on Tab.   |

### Contract block

This record's contract, in the vocabulary of `architecture:component-contracts`. `pnpm check:contracts` validates it.

```astryx
component: Tab
cites: [FR2, FR6, FR7, AR3, FR5, ORD1, ORD2, FR1]
outcome:
  role: button
  name: visible-label
  reachable: when-enabled
  sequential: confirm
  states: [disabled]
parts:
  root:
    reflects:
      selected:
        all:
          - {set: prop.is_selected}
          - is: [prop.pattern, tabs]
      current:
        all:
          - {set: prop.is_selected}
          - not:
              is: [prop.pattern, tabs]
    role_by:
      source: prop.pattern
      roles: {tabs: tab, navigation: null}
  content: {}
  icon: {filled_by: icon}
  label text:
    filled_by: label
    marks: [labels]
  end content: {filled_by: endContent}
  indicator: {}
props:
  value: {type: string, required: true, doc: This tab's value.}
  label: {type: text, required: true, doc: Names the tab; visible unless hidden.}
  isLabelHidden:
    type: boolean
    default: false
    doc: 'Icon only: the label only names (FR6).'
  href: {type: destination, doc: A navigation tab goes here (FR1).}
  panelId: {type: string, class: web, doc: The panel this tab controls (FR2).}
  icon: {type: icon, doc: An icon before the label.}
  selectedIcon: {type: icon, doc: Replaces the icon while selected (FR6).}
  endContent: {type: content, doc: Trailing content (a count).}
  aria-disabled:
    type: boolean
    class: web
    doc: 'Disables the tab: it keeps its focus stop but does not select or navigate (FR5).'
reads:
  choice:
    selected: is_selected
    tabStop: is_tab_stop
    focused: is_focused
    index: index
    select: on_select
    pattern: pattern
offers:
  activation: [direct-press, focus-activate, spoken-name]
  press-feedback:
    - hover-overlay+press-overlay
    - press-overlay
    - press-invert
    - activate-flash
    - earcon
  focus-indication: [focus-ring-on-keys, focus-invert, no-focus-indication]
axes:
  - label: activation
    role: activation
    allow:
      confirmation: [no-confirm]
      select-on: [on-activate]
  - {label: press feedback, role: press-feedback}
  - {label: focus, role: focus-indication}
```

## Behavioral and layout contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                  | Basis                    |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| FR1 | In the navigation pattern a Tab is a `<button type="button">`, or with `href` the `as` component, else the `LinkProvider` link, else `<a>`. The selected Tab carries `aria-current="true"`, never `"page"`.                                                                                                                                                | Current source and tests |
| FR2 | In the tabs pattern a Tab is a `<button>` with `role="tab"`, `aria-selected`, and `aria-controls` from `panelId` (else a caller `aria-controls`). `href` is ignored, and development warnings name an ignored `href`, a missing panel, or a `panelId` outside the tabs pattern.                                                                            | Current source and tests |
| FR3 | The strip has one tab stop. It starts on the selected Tab (`tabIndex=0`, every other entry `-1`), and moves to whichever entry the arrow keys, Home, or End focus, without selecting it. Where the stop starts when no entry is selected, or the selected one is disabled, is uncontracted here; the Tabs accessibility inventory leaves that policy open. | Current source and tests |
| FR4 | Activation runs the caller `onClick`, then selects the Tab's `value` through the TabList unless the caller cancelled the event.                                                                                                                                                                                                                            | Current source and tests |
| FR5 | A Tab with `aria-disabled="true"` does not run `onClick`, does not select, and, as a link, renders a plain `<a>` without `href`; it gets no hover or pressed treatment.                                                                                                                                                                                    | Current source and tests |
| FR6 | `isLabelHidden` names the Tab by `label` through `aria-label` and hides the text; the visible label reserves its selected (semibold) width so selection does not shift layout. `selectedIcon` replaces `icon` while selected.                                                                                                                              | Current source and tests |
| FR7 | Every Tab renders an indicator carrying `tab-indicator`, visible only when selected; the root carries `tab` with `selected` and, while disabled, `disabled`. The pressed overlay paints on the tab surface.                                                                                                                                                | Current source and tests |
| FR8 | The root forwards the `ref` and other DOM props, merges `className`, `style`, and `xstyle` after component styles, and paints the shared focus outline.                                                                                                                                                                                                    | Current source and tests |

### Allowed variation

- **AV1 — Size and layout.** The TabList size sets each Tab's minimum
  height; a Tab grows with a larger text size so its label is never clipped
  (`spec:AST-102` FR4). `fill` layout stretches Tabs.
- **AV2 — Theme styling.** Themes restyle `tab` per selected and disabled state,
  and `tab-indicator` per selected state.

### Representative states

| State             | Required invariant                              | Allowed variation  |
| ----------------- | ----------------------------------------------- | ------------------ |
| Navigation button | `aria-current="true"` when selected.            | Icon, end content. |
| Navigation link   | Link; `aria-current="true"` when selected.      | Router renderer.   |
| Tabs pattern      | `role="tab"`, `aria-selected`, `aria-controls`. | —                  |
| Icon only         | Named by `label`.                               | Icon.              |
| Disabled          | No selection, handler, or navigation.           | Muted styling.     |

### Transformation and precedence order

- **ORD1 — Element.** Tabs pattern → button; else `href` → link (disabled →
  plain `<a>`); else button.
- **ORD2 — Controls.** `panelId`, then caller `aria-controls`.

### Performance and resources

- No resource rule.

## Accessibility contract

- **AR1 — Pattern semantics.** FR1 and FR2.
- **AR2 — One tab stop.** FR3.
- **AR3 — Names.** Visible label or, when hidden, `aria-label` from `label`.
- **AR4 — Help text describes the tab.** A tab's help text is a Tooltip
  anchored on the Tab through its forwarded ref, so the description lands on
  the tab and the Tooltip renders outside the strip; `endContent` holds only
  non-interactive content (FR2).

## Design relationships

| Anatomy or state | Design requirement                                   | Representation authority       | Hierarchy role | Component contract |
| ---------------- | ---------------------------------------------------- | ------------------------------ | -------------- | ------------------ |
| Tab              | Icon, label, end content; stable width on selection. | Current source and public docs | Prominent      | FR6                |
| Indicator        | Selected-only underline.                             | Current source                 | Supporting     | FR7                |

`Tab.doc.mjs` declares no anatomy of its own, so no anatomy-theming map is
recorded. Edge and indicator geometry across the strip is `component:TabList`
FR1–FR2, FR7, and FR8.

## Family and system relationships

- TabList supplies pattern, value, size, layout, and keyboard movement;
  `component:TabList` contracts its edge geometry.
- `family:navigation-destinations` owns the accept/block decision for `href`.

## Verification map

| Contract                 | Verification                                                                                                                                      | Representative states                                                                                                                                                                                   | Mutation or failure expectation                                                                                                                                                                                       | Audit section             |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| FR1, FR2                 | `TabList.test.tsx` aria-current, polymorphic link, and tabs-pattern tests; `Tabs.a11y.test.tsx`; `Tabs.a11y.chromium.spec.ts` for `aria-selected` | Navigation, link, tabs                                                                                                                                                                                  | Wrong role or state fails.                                                                                                                                                                                            | `audit:Tab/accessibility` |
| FR3                      | `TabList.test.tsx` single tab stop and roving tabindex tests                                                                                      | Selected                                                                                                                                                                                                | Extra tab stops, or a wrong starting stop, fail.                                                                                                                                                                      | `audit:Tab/accessibility` |
| FR4, FR5                 | `TabList.test.tsx` onChange and disabled tests                                                                                                    | Click, disabled button                                                                                                                                                                                  | Selection when disabled fails.                                                                                                                                                                                        | `audit:Tab/behavior`      |
| FR6, FR7                 | `TabList.test.tsx` icon, icon-only, and pressed-overlay tests                                                                                     | Icon, selected icon, hidden label                                                                                                                                                                       | Wrong icon, name, or overlay fails.                                                                                                                                                                                   | `audit:Tab/behavior`      |
| FR7 (paint order)        | `TabStateLayer.a11y.chromium.spec.ts` (real Chromium, opaque hover overlay)                                                                       | A hovered or held tab's label and a hovered TabList menu trigger's chevron, under an opaque overlay                                                                                                     | A layer above the label or chevron leaves no visible glyph pixels and fails.                                                                                                                                          | `audit:Tab/behavior`      |
| FR6 wrapped              | `TabWrappedLabel.interaction.browser.spec.ts` at 320 and 390 px                                                                                   | A label that wraps through `xstyle`, unselected and selected                                                                                                                                            | A label off the center of its cell, or one that moves on selection, fails.                                                                                                                                            |                           |
| AV1 text size            | `TabListTextSize.interaction.browser.spec.ts` at a 200% and 250% default font size                                                                | Default, size variants, with menu                                                                                                                                                                       | A tab or tab strip that clips its label, or a label outside its tab, fails.                                                                                                                                           | `audit:Tab/behavior`      |
| RTL relation             | RTL audit curated D2 target (`apps/storybook/rtl-audit/targets.json`) on `TabList / With icons`                                                   | Tab icon and label; LTR and RTL                                                                                                                                                                         | An icon that is not at the inline start of its label fails D2.                                                                                                                                                        | `audit:Tab/i18n-rtl`      |
| AR4                      | `TabDescription.test.tsx`                                                                                                                         | A Tooltip anchored on a Tab with an info glyph in `endContent`                                                                                                                                          | A tab without the tooltip's `aria-describedby`, a focusable element inside the tab, a tooltip inside the strip, or a development warning fails.                                                                       | `audit:Tab/accessibility` |
| FR1, FR3, FR4, FR7, FR8  | `Tab.test.tsx`                                                                                                                                    | A button tab in a form; the stop under arrow, Home, and End; a caller `onClick`, cancelled or not; the `tab` and `tab-indicator` targets, disabled included; a ref, DOM props, `className`, and `style` | A tab that submits a form, a stop that stays put or a selection that moves with it, selection before the caller `onClick` or after a cancelled click, a lost target or state, or a dropped ref, prop, or class fails. | `audit:Tab/behavior`      |
| FR5, FR6, reduced motion | `TabAudit.a11y.chromium.spec.ts` (real Chromium; runs on Tab audit pull requests)                                                                 | A disabled tab under the pointer; a selection change; reduced motion with a fine and a touch pointer                                                                                                    | A disabled tab that paints hover or press, a tab that moves or resizes when the selection changes, or a transition under reduced motion other than the indicator's cross-fade of 200 ms or less fails.                | `audit:Tab/behavior`      |

Read from source, with no focused test: FR8's `xstyle` merging after the
component styles.

## Decision log

No component-local decision is recorded.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables, examples, or TabList strip
behavior. It links to their owners.
