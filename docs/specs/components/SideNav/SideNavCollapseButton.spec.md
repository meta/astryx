---
schema_version: 3
template_version: 7
kind: component
id: component:SideNavCollapseButton
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-10-25
owners: [cixzhang]
review_triggers: [public-api, behavior, accessibility]
verified_by:
  [
    packages/core/src/SideNav/SideNav.test.tsx,
    packages/core/src/SideNav/SideNavCollapseButton.test.tsx,
    apps/storybook/stories/SideNavCollapseOwnership.stories.tsx,
    apps/storybook/rtl-audit/targets.json,
  ]
modules: []
families: []
design_specs: [design:bidirectionality, design:reduced-motion]
architecture:
  [architecture:public-component-api, architecture:react-component-runtime]
contributing: []
system_specs: []
---

# SideNavCollapseButton component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                   |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `SideNavCollapseButton` with `collapsible` (`{isCollapsed, onCollapsedChange}`), `handleRef` (deprecated), `label`, `size`, and `children` (replacement icon).                                                                                                             |
| Behavior                | An icon-only ghost Button that toggles the SideNav rail between expanded and collapsed, inside SideNav or anywhere else on the page, and reports the rail state with `aria-expanded`. It renders nothing when collapse is unavailable or AppShell is in its mobile layout. |
| End-user impact         | Users collapse and expand the side rail with one named button whose chevron points the right way in either writing direction.                                                                                                                                              |
| Builder impact          | None.                                                                                                                                                                                                                                                                      |
| Compatibility/readiness | Adds `aria-expanded` and `aria-controls` to the button; no prop change. One implementation gap (see Current-state impact).                                                                                                                                                 |
| Review checks           | Reject a caller `onClick` that replaces the toggle, a button rendered in AppShell's mobile layout, or a chevron that does not mirror in right-to-left.                                                                                                                     |
| Governing rules         | `architecture:public-component-api` INV7; `architecture:react-component-runtime` INV4, INV17; `design:bidirectionality` DR4; `component:Button`.                                                                                                                           |

This table is a review projection; the body below is authoritative.

## Intent

SideNavCollapseButton is the control that collapses and expands the SideNav
rail. It owns where its collapse state comes from, its name, and its chevron.
Consumer usage lives in `SideNavCollapseButton.doc.mjs`.

## Compatibility and migration

- Released default preserved: `yes`
- Compatibility class: additive accessibility attributes; no prop change
- Controlled/uncontrolled behavior: reads state from `collapsible`, else the
  deprecated `handleRef`, else the enclosing SideNav (FR1)
- Migration decision: none

Consumer migration instructions belong in consumer docs and release notes.

## Current-state impact

- **Reduced motion changes at once.** Under reduced motion the chevron's
  rotation changes at once on every pointer; `design:reduced-motion` DR2 has it
  cross-fade within 200 ms.

## Ownership boundary

**Owns**

- The state source, visibility, name, toggle, and chevron (FR1–FR5).

**Does not own / non-goals**

- The rail's collapse, resize, and persistence behavior — owned by SideNav.
- Button rendering, sizes, and focus ring — owned by `component:Button`.

## Public concepts

| Concept      | Closed values or states                                    | Meaning                                   | Availability by variant/orientation/state | Default           | Owner                             | Stability                      | Invalid-value behavior |
| ------------ | ---------------------------------------------------------- | ----------------------------------------- | ----------------------------------------- | ----------------- | --------------------------------- | ------------------------------ | ---------------------- |
| State source | `collapsible`, `handleRef` (deprecated), enclosing SideNav | Where collapse state is read and toggled. | Everywhere.                               | Enclosing SideNav | `component:SideNavCollapseButton` | Stable; `handleRef` deprecated | Not applicable.        |

### Contract block

This record's contract, in the vocabulary of `architecture:component-contracts`. `pnpm check:contracts` validates it.

```astryx
component: SideNavCollapseButton
cites: [FR3, FR4, AR1, AR2, AV1, ORD2, ORD1]
outcome:
  role: button
  name: label-prop
  reachable: when-enabled
  sequential: confirm
  states: [expanded]
parts:
  root: {}
  primary:
    primary: true
    element:
      is view:form link: link
      is view:form button: button
      always: inline
    reflects:
      current: {set: view.current}
      disabled: {set: view.disabled}
props:
  collapsible:
    type: runtime(SideNavControlledCollapsible)
    class: web
    doc: The same controlled collapsible config passed to SideNav, with all its keys.
  handleRef:
    type: runtime(React.RefObject<SideNavImperativeCollapseHandle | null>)
    class: web
    doc: Deprecated.
  label:
    type: string
    doc: Accessible name for the icon-only button, used in both states.
  size: {type: 'named(ElementSize:enum[sm,md,lg])', doc: Button size.}
  children:
    type: content
    doc: Replaces the chevron icon; the button stays icon-only and keeps its name.
offers:
  activation: [direct-press, focus-activate, spoken-name]
  press-feedback:
    - hover-overlay+press-overlay
    - press-overlay
    - press-invert
    - activate-flash
    - earcon
  focus-indication: [focus-ring-on-keys, focus-invert, no-focus-indication]
availability:
  runtimes: [web, react-native/ios, react-native/android]
uses:
  collapse-source:
    part: root
    bind: {}
```

### Collapse source module block

The behavior this component composes, in the vocabulary of `architecture:component-contracts`: the ports its contract binds and the host events the module takes. Only this component uses it.

```astryx
module: collapse-source
doc: Collapsible, then the handleRef SideNav, then the enclosing SideNav.
ports: {}
```

## Behavioral and layout contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                          | Basis                    |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| FR1 | State comes from `collapsible` when given (always collapsible; toggling calls `onCollapsedChange` with the opposite of `isCollapsed`), else from the SideNav that the deprecated `handleRef` points at, else from the enclosing SideNav. Through `handleRef` it follows each state that SideNav commits, controlled or uncontrolled, and never reads the ref while rendering (`architecture:react-component-runtime` INV4, INV17). | Current source and tests |
| FR2 | It renders nothing when the state source is not collapsible or AppShell reports its mobile layout.                                                                                                                                                                                                                                                                                                                                 | Current source and tests |
| FR3 | It renders an icon-only ghost Button named by `label`, else by the translated `@astryx.sideNavCollapseButton.collapseSidebar` or `.expandSidebar` for the current state, at `size`, with the forwarded `ref` and other props.                                                                                                                                                                                                      | Current source and tests |
| FR4 | A caller `onClick` runs, then the toggle; a caller `onClick` that calls `preventDefault()` cancels the toggle for that click.                                                                                                                                                                                                                                                                                                      | Current source and tests |
| FR5 | The default icon is a chevron pointing toward the inline start while expanded and turned while collapsed; it mirrors in right-to-left; its rotation animates only without a reduced-motion preference; under reduced motion it MUST cross-fade within 200 ms under every pointer (`design:reduced-motion` DR2). Implementation gap: it changes at once on every pointer. `children` replace it.                                    | Current source           |

### Allowed variation

- **AV1 — Icon.** `children` may replace the chevron.

### Representative states

| State                  | Required invariant                                                                          | Allowed variation |
| ---------------------- | ------------------------------------------------------------------------------------------- | ----------------- |
| Inside SideNav         | Toggles that SideNav.                                                                       | —                 |
| Outside with handleRef | Toggles the referenced SideNav and follows its committed state, controlled or uncontrolled. | —                 |
| Controlled             | Calls `onCollapsedChange`; state follows the prop.                                          | —                 |
| Mobile layout          | Not rendered.                                                                               | —                 |

### Transformation and precedence order

- **ORD1 — State source.** FR1's order.
- **ORD2 — Name.** `label`, then the state-dependent default.

### Performance and resources

- No resource rule.

## Accessibility contract

- **AR1 — Named control.** The button always has a name describing its action
  (FR3).
- **AR2 — Disclosure state.** The button carries `aria-expanded`, true while
  the rail is expanded, in every state source and with or without `label`.
  Inside its SideNav or through `handleRef` it also carries `aria-controls`
  with the rail's id. Under its own `collapsible` config it cannot know the
  rail, so it names no controlled element. The state-dependent default names
  stay (ORD2). Basis: the WAI-ARIA Authoring Practices disclosure pattern and
  WCAG 2.2 success criterion 4.1.2 (Name, Role, Value).

## Design relationships

| Anatomy or state | Design requirement                    | Representation authority | Hierarchy role | Component contract |
| ---------------- | ------------------------------------- | ------------------------ | -------------- | ------------------ |
| Chevron          | Points toward the collapse direction. | Current source           | Supporting     | FR5                |

`SideNavCollapseButton.doc.mjs` declares no anatomy of its own, so no
anatomy-theming map is recorded.

## Family and system relationships

- `component:Button` renders the control.
- `design:bidirectionality` DR4 governs the chevron's mirroring.

## Verification map

| Contract       | Verification                                                                                                                       | Representative states                                                                               | Mutation or failure expectation                                                                                              | Audit section                               |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| FR1, FR2       | `SideNav.test.tsx` handleRef, outside-button, and collapse-ownership tests                                                         | Inside, handleRef, controlled                                                                       | A stale or wrong state source fails.                                                                                         | `audit:SideNavCollapseButton/behavior`      |
| FR1, FR3, ORD2 | `SideNav.test.tsx` outside-button and controlled-collapsible tests                                                                 | Own `collapsible`; `label` override; expanded and collapsed default names                           | A wrong state source, an ignored `label`, or a stale default name fails.                                                     | `audit:SideNavCollapseButton/accessibility` |
| FR4            | `SideNav.test.tsx` consumer onClick test                                                                                           | Outside with handleRef                                                                              | A replaced toggle fails.                                                                                                     | `audit:SideNavCollapseButton/behavior`      |
| FR1, FR5       | `SideNavCollapseButton.test.tsx` handleRef state-source tests                                                                      | Uncontrolled SideNav through `handleRef`, toggled twice; a SideNav that starts collapsed            | A name or chevron that keeps the old state after a toggle, or ignores a collapsed start, fails.                              | `audit:SideNavCollapseButton/behavior`      |
| FR2, FR3, FR4  | `SideNavCollapseButton.test.tsx` visibility, name and props, and click order tests                                                 | Outside a SideNav; a SideNav that cannot collapse; mobile layout; forwarded `ref`; caller `onClick` | Rendering where FR2 forbids it, a dropped `ref`, or a caller `onClick` that runs after the toggle or cannot cancel it fails. | `audit:SideNavCollapseButton/behavior`      |
| AR2            | `SideNavCollapseButton.test.tsx` disclosure state tests                                                                            | Inside a SideNav, through `handleRef`, own `collapsible` config with `label`                        | A missing or inverted `aria-expanded`, an `aria-controls` that does not name the rail, or one under its own config fails.    | `audit:SideNavCollapseButton/accessibility` |
| FR3            | `SideNav.test.tsx` footer icon row sizing tests                                                                                    | Built-in button; explicit `size` outside the nav                                                    | A Button-default size or an ignored explicit size fails.                                                                     | `audit:SideNavCollapseButton/behavior`      |
| RTL relation   | RTL audit automatic D1 on `SideNav / Collapsible sidebar`, routed by a route-only entry in `apps/storybook/rtl-audit/targets.json` | The collapse button's chevron; LTR and RTL                                                          | A chevron that does not mirror fails D1.                                                                                     | `audit:SideNavCollapseButton/i18n-rtl`      |

Read from source, with no focused test yet:

- FR3: the ghost variant.
- FR5: the mirroring and the rotation timing.

## Decision log

No component-local decision is recorded.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables or examples. It links to their
owners.
