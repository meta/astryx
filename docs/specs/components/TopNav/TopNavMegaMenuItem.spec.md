---
schema_version: 3
template_version: 7
kind: component
id: component:TopNavMegaMenuItem
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-10-25
owners: [cixzhang]
review_triggers: [public-api, behavior, accessibility]
verified_by:
  [
    packages/core/src/TopNav/TopNavMegaMenu.test.tsx,
    apps/storybook/rtl-audit/targets.json,
  ]
modules: []
families: [family:navigation-destinations]
design_specs: [design:reduced-motion]
architecture:
  [architecture:interaction-modality, architecture:component-theming-surface]
contributing: []
system_specs: []
---

# TopNavMegaMenuItem component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                         |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Public contract         | `TopNavMegaMenuItem` with `title`, `description`, `icon`, `href`, `onClick`, `hasCloseOnSelect` (`true`), and `as`; target `top-nav-mega-menu-item` with a `mode` state.                         |
| Behavior                | One destination in a mega menu: a rich tile in the desktop panel and a row in the drawer. A drawer row closes the drawer on activation, except a modified click on a link, which leaves it open. |
| End-user impact         | Users see a title, description, and icon per destination.                                                                                                                                        |
| Builder impact          | A keyboard, finger or pen pick closes the mega menu panel and returns focus to the trigger; `hasCloseOnSelect: false` keeps it open.                                                             |
| Compatibility/readiness | Records shipped behavior, except the close on a pick (FR1), a nonbreaking behavior change with the new `hasCloseOnSelect` prop. One implementation gap (see Current-state impact).               |
| Review checks           | Reject a drawer item that leaves the drawer open after an unmodified activation or drops caller props and styling.                                                                               |
| Governing rules         | `architecture:interaction-modality` INV4; WCAG 2.1.1; `component:TopNav` render modes.                                                                                                           |

This table is a review projection; the body below is authoritative.

## Intent

TopNavMegaMenuItem is one destination inside a TopNavMegaMenu. It renders itself
for the desktop panel or the mobile drawer from the TopNav render mode. Consumer
usage lives in `TopNavMegaMenuItem.doc.mjs`.

## Compatibility and migration

- Released default preserved: `no` — FR1 closes the panel on a keyboard, finger or pen pick and returns focus to the trigger. Decider: josephfarina, 2026-11-16: the close applies to keyboard, finger and pen picks; a mouse or trackpad pick keeps the shipped behavior.
- Compatibility class: nonbreaking behavior change; one new prop, `hasCloseOnSelect` (default `true`)
- Controlled/uncontrolled behavior: not applicable
- Migration decision: a builder who needs the panel to stay open after a pick sets `hasCloseOnSelect: false`

Consumer migration instructions belong in consumer docs and release notes.

## Current-state impact

- **Color transition under reduced motion.** The desktop tile's background color
  still animates when reduced motion is requested; `design:reduced-motion` DR2 allows only a short opacity change, under every pointer.

## Ownership boundary

**Owns**

- The item element in both modes, its content order, and drawer close on
  activation (FR1–FR4).

**Does not own / non-goals**

- Destination acceptance and blocking for every `href` this component renders —
  owned by `family:navigation-destinations`.
- Panel layout, grid, and the drawer group — owned by
  `component:TopNavMegaMenu`.
- Router link rendering — owned by `LinkProvider` and `as`.

## Public concepts

No component-local concept beyond the consumer props.

### Contract block

This record's contract, in the vocabulary of `architecture:component-contracts`. `pnpm check:contracts` validates it.

```astryx
component: TopNavMegaMenuItem
cites: [FR1, AV1, FR3, ORD1, FR2]
outcome:
  role: menu-item
  name: visible-label
  reachable: when-enabled
  sequential: confirm
parts:
  root: {}
props:
  title: {type: string, required: true, doc: Display title for the menu item.}
  description:
    type: string
    doc: Optional description text displayed below the title.
  icon: {type: content, doc: Optional icon element displayed to the left.}
  href: {type: string, doc: URL to navigate to when clicked.}
  onClick: {type: callback(), doc: Callback when item is clicked.}
  hasCloseOnSelect:
    type: boolean
    default: true
    doc: Whether picking the item with the keyboard, a finger or a pen closes the mega menu panel and returns focus to its trigger (a mouse pick leaves it open).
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
  destination:
    part: root
    bind: {inMenu: 'const:false', isLink: prop.href}
```

## Behavioral and layout contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Basis                    |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| FR1 | Outside the drawer the item is the `as` component, else the `LinkProvider` link, else `<a>` when `href` is set, a `<button type="button">` when it has `onClick` and no `href`, and a `div` otherwise. It shows an icon box, then the title and the description, carries `top-nav-mega-menu-item`, and runs `onClick` on click. Inside a TopNavMegaMenu panel, activating a link or `onClick` item runs `onClick`, then closes the panel and returns focus to the trigger unless `hasCloseOnSelect` is `false`, for a keyboard, finger or pen pick; a mouse or trackpad pick leaves the panel open. | Current source and tests |
| FR2 | In `drawer` mode the item is a link when `href` is set and a `<button type="button">` otherwise, carries `data-mode="drawer"`, and on activation runs `onClick` and then closes the AppShell drawer, except that a Ctrl-, Cmd-, Shift- or Alt-click on a link runs `onClick` and leaves it open for the next one, unless `onClick` cancels the click.                                                                                                                                                                                                                                               | Current source and tests |
| FR3 | Both modes forward the `ref`, `tabIndex`, other DOM props, and event handlers, and merge `className`, `style`, and `xstyle` after component styles.                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Current source and tests |
| FR4 | Both modes paint the shared focus outline on keyboard focus and use the shared press feedback.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Current source and tests |

### Allowed variation

- **AV1 — Optional parts.** Icon and description may be absent.

### Representative states

| State         | Required invariant                                                                               | Allowed variation |
| ------------- | ------------------------------------------------------------------------------------------------ | ----------------- |
| Desktop link  | Link tile with title and description.                                                            | Icon.             |
| Drawer link   | Row link; activation closes the drawer, except a modified click on a link, which leaves it open. | —                 |
| Drawer action | Button row; activation closes the drawer.                                                        | —                 |

### Transformation and precedence order

- **ORD1 — Link element.** `as`, then `LinkProvider`, then `<a>`.

### Performance and resources

- No resource rule.

## Accessibility contract

- **AR1 — Drawer actions are buttons.** A drawer item without `href` is a native
  button.
- **AR2 — Link names.** A link item's name is its title and description text.

## Design relationships

| Anatomy or state | Design requirement                         | Representation authority       | Hierarchy role | Component contract |
| ---------------- | ------------------------------------------ | ------------------------------ | -------------- | ------------------ |
| Tile             | Icon box, title, description.              | Current source and public docs | Supporting     | FR1                |
| Drawer row       | Nav-row styling with optional description. | Current source                 | Supporting     | FR2                |

`TopNavMegaMenuItem.doc.mjs` declares no anatomy of its own, so no
anatomy-theming map is recorded.

## Family and system relationships

- `family:navigation-destinations` owns the accept/block decision for each
  destination this component renders.
- `component:TopNavMegaMenu` places items in its panel grid and drawer group.

## Verification map

| Contract     | Verification                                                                                                            | Representative states                                     | Mutation or failure expectation                               | Audit section                            |
| ------------ | ----------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------- | ---------------------------------------- |
| FR1, FR2     | `TopNavMegaMenu.test.tsx` TopNavMegaMenuItem (including the desktop `onClick`-only native button) and drawer-item tests | Desktop link, button, and placeholder; drawer link/button | Wrong element or lost description fails.                      | `audit:TopNavMegaMenuItem/behavior`      |
| FR3          | `TopNavMegaMenu.test.tsx` TopNavMegaMenuItem pass-through tests                                                         | Both modes                                                | Dropped props or styling fails.                               | `audit:TopNavMegaMenuItem/behavior`      |
| FR4          | `TopNavMegaMenu.test.tsx` drawer focus-ring test                                                                        | Drawer item                                               | Missing shared ring classes fail.                             | `audit:TopNavMegaMenuItem/accessibility` |
| RTL relation | RTL audit curated D2 target (`apps/storybook/rtl-audit/targets.json`) on `TopNavMenu / Mega menu` (panel opened)        | Item icon and text; LTR and RTL                           | An icon that is not at the inline start of its text fails D2. | `audit:TopNavMegaMenuItem/i18n-rtl`      |

Read from source, with no focused test yet: the drawer button's `type="button"` (FR2); a desktop item's `onClick` and icon box (FR1); press feedback (FR4); the `div` for a desktop item without `href` (FR1); the desktop item's forwarded `tabIndex` (FR3); the forwarded `ref` and the `top-nav-mega-menu-item` target and its `mode` state (FR1–FR3); the `as` and `LinkProvider` precedence (FR1, ORD1); closing the drawer on activation (FR2) and the desktop focus outline (FR4).

## Decision log

No component-local decision is recorded.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables or examples. It links to their
owners.
