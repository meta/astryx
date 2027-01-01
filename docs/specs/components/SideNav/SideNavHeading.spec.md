---
schema_version: 3
template_version: 7
kind: component
id: component:SideNavHeading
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
    apps/storybook/stories/SideNav.stories.tsx,
    apps/storybook/rtl-audit/targets.json,
    packages/core/src/SideNav/__tests__/SideNavHeadingHoverClick.interaction.browser.spec.ts,
    packages/core/src/SideNav/__tests__/SideNavHeadingAudit.a11y.chromium.spec.ts,
  ]
modules: []
families:
  [
    family:navigation-destinations,
    family:overlay-dismissal,
    family:action-groups,
  ]
design_specs: []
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

# SideNavHeading component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                           |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `SideNavHeading` with `icon`, `heading`, `superheading`, `subheading`, their `*Href` links, `headerEndContent`, `menu`, and `as`; target `side-nav-heading`.                                                                       |
| Behavior                | The product identity block at the top of SideNav. Which parts are links and which part opens the menu follows from the `*Href` props and `menu`; in a collapsed rail it is an icon-only link, menu button, or icon with a tooltip. |
| End-user impact         | Users reach product, suite, and account destinations and a product menu, in both the expanded and the collapsed rail; screen-reader users hear named links, a named trigger, and a named menu.                                     |
| Builder impact          | None.                                                                                                                                                                                                                              |
| Compatibility/readiness | Shipping FR5 delays the first hover-open for mouse and pen users, a hand-off included (see Current-state impact); no public API change. Eight implementation gaps (see Current-state impact).                                      |
| Review checks           | Reject a collapsed icon without a name, a menu popup wrapped in a modal dialog, a heading button inside `role="menu"`, or `headerEndContent` rendered inside the whole-heading link.                                               |
| Governing rules         | `architecture:public-component-api` INV5; `architecture:interaction-modality`; `family:navigation-destinations`.                                                                                                                   |

This table is a review projection; the body below is authoritative.

## Intent

SideNavHeading presents the product's icon and name, with optional suite and
account lines, at the top of SideNav. It owns how those parts become links or a
menu trigger, the product menu popover, and the collapsed-rail form. Consumer
usage lives in `SideNavHeading.doc.mjs`.

## Compatibility and migration

- Released default preserved: `no`; shipping FR5 delays the first hover-open
  for mouse and pen users
- Compatibility class: records shipped behavior except FR5's first-open delay
  and its hand-off gap (see Current-state impact); no public API change
- Controlled/uncontrolled behavior: the menu's open state is internal
- Migration decision: none

Consumer migration instructions belong in consumer docs and release notes.

## Current-state impact

- **Heading menu hand-off (FR5).** A move from another open menu in the same
  navigation still waits the 150 ms entry delay. FR5 opens it at once. The
  hand-off needs the shared hover recognizer's group
  (`architecture:interaction-modality` INV11), which has a recorded gap.

- **The open menu repeats the identity row.** While the menu is open, its
  heading button repeats the icon and text that stay mounted in the rail's block,
  so that content renders twice. `architecture:component-style-authoring` INV7
  has content render once.

- **Suite link under 24 px (AR3).** Above a heading with a menu, in the
  butter, stone and gothic themes, the suite link takes the pointer across
  20.75 to 23 px, and its 24 px circle meets the heading link.

- **Suite link of a heading with no menu (AR3).** The suite link takes the
  pointer across 13.25 to 15 px in every theme, and its 24 px circle meets the
  heading link. In neutral, chocolate, butter and stone, the heading link takes
  21 px, and its circle meets the suite link.

- **Subheading link (AR3).** The subheading link takes the pointer across
  13 to 15.75 px, and its 24 px circle meets the heading link. With a menu,
  matcha and y2k have the spacing. With no menu, in neutral, chocolate, butter
  and stone, the heading link takes 20 px, and its circle meets the subheading
  link.

- **Suite link in AppShell's top bar at a 390 px viewport (AR3).** In
  neutral, chocolate, butter, stone and gothic, the suite link takes the
  pointer across 16.5 to 17.5 px, and its 24 px circle meets the heading link.
  Matcha and y2k have the spacing.

- **Suite link in AppShell's navigation drawer at a 390 px viewport (AR3).**
  In neutral, chocolate, butter, stone and gothic, the suite link takes the
  pointer across 15.5 to 16.5 px, and its 24 px circle meets the heading link.
  Matcha and y2k have the spacing.

- **Some linked lines are small targets (DEC-1).** A link under 24 px tall
  that touches another target does not meet WCAG 2.2 SC 2.5.8 (Target Size,
  Minimum), which `spec:AST-020` FR1 makes Core's baseline. In the
  independent-links configuration (FR2) with a linked heading, each
  superheading or subheading link, about 13–18 px tall across shipped themes,
  touches the heading link, so it misses. The heading link misses too where the body text is 14 px:
  about 20 px tall in the neutral, stone, chocolate, and butter themes, except
  on a coarse pointer below `lg`. With a 16 px body it is 24 px tall and meets
  the size rule. In the links-plus-trigger configuration, the subheading link,
  about 13–18 px tall across shipped themes, touches the heading link and
  misses except in matcha and y2k. A superheading or subheading
  link that touches no other target meets the rule's spacing exception.

## Ownership boundary

**Owns**

- The identity block and its link and trigger configurations (FR1–FR4,
  FR11).
- The product menu popover (FR5–FR7).
- The collapsed-rail form (FR8) and the focus outline (FR9).

**Does not own / non-goals**

- Destination acceptance and blocking — owned by
  `family:navigation-destinations`.
- Menu content — owned by the caller (typically NavHeadingMenu).
- The rail's collapsed state — owned by SideNav.

## Public concepts

| Concept       | Closed values or states                                                                              | Meaning                                          | Availability by variant/orientation/state | Default | Owner                      | Stability | Invalid-value behavior |
| ------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ----------------------------------------- | ------- | -------------------------- | --------- | ---------------------- |
| Configuration | plain, whole link, whole link with end content, independent links, whole trigger, links plus trigger | Derived from the `*Href` props and `menu` (FR2). | Expanded rail.                            | Plain   | `component:SideNavHeading` | Stable    | Not applicable.        |

## Behavioral and layout contract

| ID   | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Basis                      |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| FR1  | In an expanded rail the block carries `side-nav-heading` and shows the icon, a text column (superheading, a heading row, subheading; plain-text lines and the menu-configuration heading link stay on one line with ellipsis, while lines rendered through the Link component wrap), and `headerEndContent`. With `menu`, the heading row holds the heading then the chevron button; without `menu` there is no chevron.                                                                                                                                                                                                                                                                              | Current source and tests   |
| FR2  | `headingHref` alone without `menu` makes the icon and text one link; with `headerEndContent` that content sits beside the link, not inside it. Other `*Href` props without `menu` make each line with an href its own link, and a linked icon is named by `heading`. `menu` without hrefs makes the whole block, apart from `headerEndContent` and any nested control that Core's shared nested-control list recognizes (such as one in `icon`), open the menu; `menu` with hrefs makes each line with an href its own link, and the chevron button and the rest of the block, apart from `headerEndContent` and any such nested control, open the menu.                                              | Current source and tests   |
| FR3  | The icon link, the whole-heading link, and the menu-configuration heading link use the `as` component, else the `LinkProvider` link, else `<a>`. Supporting lines, and the heading line in the independent-links configuration, use the Link component, which does not receive `as`.                                                                                                                                                                                                                                                                                                                                                                                                                  | Current source and tests   |
| FR4  | The chevron button is named by `@astryx.sideNav.heading.openMenu` and is the popover's trigger.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Current source and tests   |
| FR5  | On a hover-capable pointer, a first hover-open waits the menu hover delay (150 ms by default, as in `TopNavMenu`), and moving to it from another open menu in the same navigation opens it at once (`architecture:interaction-modality` INV11; owner decision, Nov 6 2026 (Cindy); proposed in `design:motion` DEC-1). A hover-open does not move focus. A click opens it and moves focus to the first menu item; a click within 500 ms of a hover-open keeps it open; Escape closes it and returns focus to the trigger. A trigger brought under a still mouse opens nothing until the mouse moves (`module:DropdownMenu/useMenuHover` FR13).                                                        | Cindy, 2026-11-06          |
| FR6  | The menu is a non-modal popover below the block, aligned to its start; in the expanded rail it overlaps the block. It contains a heading button that closes the menu and holds no link (see Current-state impact for its content), then a `role="menu"` named by `heading` that holds `menu`; a NavHeadingMenu there is no menu of its own, so this one `menu` holds its items.                                                                                                                                                                                                                                                                                                                       | Current source and tests   |
| FR7  | Only the collapsed menu form gives `menu` descendants the close action NavMenu items call on selection; the expanded menu forms do not.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Current source             |
| FR8  | In a collapsed rail, without `icon` it renders nothing. With `icon`: `headingHref` makes an icon-only link named by `heading`; else `menu` makes an icon-only button named by `heading` that is the native invoker of its menu popover; else the icon renders alone. Each form shows a tooltip with `heading` at the inline end; `headerEndContent` and the chevron are hidden.                                                                                                                                                                                                                                                                                                                       | Current source and tests   |
| FR9  | Every focusable part paints the shared focus outline.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Current source and tests   |
| FR10 | In the product menu's `role="menu"` region, a press (finger, pen or mouse) that lands on an enabled item and slides across the items acts on the one it lifts on, once, through that item's own activation, with the highlight following the pointer; a lift outside acts on nothing, and a mouse released outside closes the menu. The menu adopts `module:DropdownMenu/useMenuPress` for this (`family:action-groups` FR1–FR5; `module:DropdownMenu/useMenuPress` DEC-7). A press on caller content that is not an item, and a Ctrl-, Cmd- or Shift-click or a middle click on a link item, stays that content's or the browser's own, and keyboard and assistive-technology behavior is unchanged. | Current source and tests   |
| FR11 | In both menu configurations, the chevron button's accessible name contains the visible `heading`, so a person who identifies the control by the product or workspace name they see hears that name (`family:buttons` FR1; WCAG 2.2 Label in Name). The name is one translated message, `@astryx.sideNav.heading.openMenu`, that takes `heading`: "Acme, Open menu" in English for the heading "Acme". Every shipped locale's message carries `{heading}` unchanged.                                                                                                                                                                                                                                   | Current source and tests   |
| FR12 | In both rail forms, ArrowDown on the menu trigger (the chevron button in an expanded rail, the icon-only button in a collapsed one) opens the menu and moves focus to its first enabled item, as a click does; Escape closes it and returns focus to that trigger. ArrowDown opening is a named exception to `spec:AST-020` FR15 (DEC-2), and it is not a hover-open, so the menu hover delay (FR5) does not apply to it.                                                                                                                                                                                                                                                                             | DEC-2; `spec:AST-020` FR15 |

### Allowed variation

- **AV1 — Lines.** Any combination of lines may be present; the block keeps its
  order.

### Representative states

| State                       | Required invariant                                | Allowed variation |
| --------------------------- | ------------------------------------------------- | ----------------- |
| Whole link with end content | End content beside the link.                      | —                 |
| Menu, no hrefs              | Whole block triggers; named chevron button.       | Menu content.     |
| Menu with hrefs             | Links; chevron and the rest of the block trigger. | —                 |
| Collapsed with menu         | Named icon button; flyout menu; tooltip.          | —                 |
| Collapsed without icon      | Nothing renders.                                  | —                 |

### Transformation and precedence order

- **ORD1 — Collapsed form.** `headingHref`, then `menu`, then plain icon.

### Performance and resources

- No resource rule.

## Accessibility contract

- **AR1 — Named icons.** A linked or button icon without visible text is named
  by `heading`.
- **AR2 — Menu semantics.** The popup is not a modal dialog; `role="menu"` wraps
  only the menu content.
- **AR3 — Target size.** Each link and button in the heading is at least 24 by
  24 CSS pixels or has the spacing WCAG 2.2 2.5.8 allows. Implementation gaps:
  above a heading with a menu, in the butter, stone and gothic themes, the
  suite link takes the pointer across 20.75 to 23 px; above a heading with
  no menu, the suite link takes 13.25 to 15 px; a subheading link takes 13
  to 15.75 px; and in AppShell's top bar and navigation drawer at a 390 px
  viewport, in neutral, chocolate, butter, stone and gothic, the suite link
  takes 15.5 to 17.5 px. Each 24 px circle meets the heading link (see
  Current-state impact).

## Design relationships

| Anatomy or state | Design requirement                              | Representation authority       | Hierarchy role | Component contract |
| ---------------- | ----------------------------------------------- | ------------------------------ | -------------- | ------------------ |
| Icon             | Leading product mark; alone when collapsed.     | Current source and public docs | Prominent      | FR1, FR8           |
| Heading lines    | Superheading, heading, subheading.              | Current source and public docs | Prominent      | FR1                |
| Menu popover     | Overlaps the block; a heading button closes it. | Current source                 | Supporting     | FR6                |

`SideNavHeading.doc.mjs` declares no anatomy of its own, so no anatomy-theming
map is recorded.

## Family and system relationships

- `family:overlay-dismissal` owns Escape and close-request ordering for this
  component's popover.
- `family:navigation-destinations` owns the accept/block decision for each
  `href`.
- NavHeadingMenu items close this menu where the close action is provided
  (FR7).

## Verification map

| Contract     | Verification                                                                                                                                                                                                                                                              | Representative states                                                                                                                                                                                                                                                  | Mutation or failure expectation                                                                                                                                                                                                                                                                             | Audit section                        |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| FR1–FR4, AR1 | `SideNav.test.tsx` SideNavHeading and headerEndContent suites; `SideNavHeading.test.tsx` "menu trigger area"; `SideNavHeading.test.tsx` "long heading lines"                                                                                                              | Each configuration; long lines                                                                                                                                                                                                                                         | Wrong element, unnamed link, or misplaced end content fails.                                                                                                                                                                                                                                                | `audit:SideNavHeading/behavior`      |
| INV5         | `SideNavHeading.test.tsx` "DOM props"                                                                                                                                                                                                                                     | Each form, expanded and collapsed; the chevron button                                                                                                                                                                                                                  | A prop that misses the root (the link beside end content), or a caller handler that replaces or misses the menu's, fails.                                                                                                                                                                                   | `audit:SideNavHeading/api`           |
| FR5          | `SideNav.test.tsx` SideNavHeading hover/click guard suite; `SideNavHeading.test.tsx` "first hover-open delay"; `SideNavHeadingHoverClick.interaction.browser.spec.ts` (clicks on the open panel after a hover-open). Evidence gap: the hand-off (INV11 gap)               | Hover, first-open delay, click, late click, Escape                                                                                                                                                                                                                     | Lost guard or focus return fails.                                                                                                                                                                                                                                                                           | `audit:SideNavHeading/behavior`      |
| FR6, AR2     | `SideNav.test.tsx` menu popover semantics suite; `SideNavHeading.test.tsx` "open menu heading button"                                                                                                                                                                     | Whole trigger; mixed; collapsed                                                                                                                                                                                                                                        | A dialog wrapper or misplaced menu role fails.                                                                                                                                                                                                                                                              | `audit:SideNavHeading/accessibility` |
| FR8          | `SideNav.test.tsx` SideNavHeading collapsed suite                                                                                                                                                                                                                         | Link, menu, plain, no icon                                                                                                                                                                                                                                             | Missing name, tooltip, or invoker fails.                                                                                                                                                                                                                                                                    | `audit:SideNavHeading/behavior`      |
| FR9          | `SideNav.test.tsx` focus ring suite                                                                                                                                                                                                                                       | Whole-heading link, collapsed link, menu trigger                                                                                                                                                                                                                       | A missing shared ring class fails.                                                                                                                                                                                                                                                                          | `audit:SideNavHeading/accessibility` |
| FR10         | `SideNav.test.tsx` SideNavHeading menu-popover suite (touch and mouse slides)                                                                                                                                                                                             | Touch and mouse slides across items; a caller button and link; a release outside                                                                                                                                                                                       | Removing the adoption fails the slide tests.                                                                                                                                                                                                                                                                | —                                    |
| FR11         | `SideNav.test.tsx` SideNavHeading cases "includes the visible heading in the menu trigger name without hrefs", "includes the heading in the translated menu trigger name" (Korean catalog), and "renders chevron as separate trigger when menu and hrefs are provided"    | Whole trigger; links plus trigger; a translated locale                                                                                                                                                                                                                 | A name without the heading, or a translated name that drops it, fails.                                                                                                                                                                                                                                      | `audit:SideNavHeading/accessibility` |
| AR3          | `SideNavHeadingAudit.a11y.chromium.spec.ts` links-menu cases: each target's hit region sampled every 0.25 px, and the WCAG 2.2 2.5.8 24 px circle of each target under 24 px                                                                                              | Suite header in neutral (both directions, light and dark), butter and gothic; stone's line heights and clearances match butter's, and chocolate's match neutral's; the suite header in AppShell's top bar at a 390 px viewport in matcha, whose clearances y2k's match | A target under 24 px whose circle meets another target fails, apart from the recorded suite-link gap in butter and gothic, which must match exactly. Gap: no automated check covers the gaps of a heading with no menu, a subheading link, or AppShell's top bar and navigation drawer in the other themes. | `audit:SideNavHeading/accessibility` |
| RTL relation | RTL audit curated D2 and D8 targets (`apps/storybook/rtl-audit/targets.json`) on `SideNav / Default`                                                                                                                                                                      | Heading icon and title, with 0px start and 8px end padding; LTR and RTL                                                                                                                                                                                                | An icon that is not at the inline start of the title, or an end padding that stays on the same physical side in RTL, fails D2 or D8.                                                                                                                                                                        | `audit:SideNavHeading/i18n-rtl`      |
| FR12         | `SideNav.test.tsx` SideNavHeading "opens and focuses the first item on ArrowDown from the menu button" cases (expanded chevron, with and without links) and "opens on the first enabled item on ArrowDown from the collapsed menu button, and Escape returns focus to it" | Expanded and collapsed; a disabled first item                                                                                                                                                                                                                          | A trigger that ignores ArrowDown, focus not on the first enabled item, a hover delay before it, or focus not back on the trigger after Escape fails.                                                                                                                                                        | `audit:SideNavHeading/accessibility` |

Read from source, with no focused test yet:

- FR1: the forwarded `ref`, the `side-nav-heading` target, and the order of
  parts.
- FR2: that the rest of the block opens the menu in the links-plus-trigger
  configuration.
- FR3: `as` on the icon and menu-configuration heading links, and the Link
  component for the other lines.
- FR5: the click guard, Escape, and focus return.
- FR6: the popover's placement and the menu's name.
- FR7; FR8's tooltip placement at the inline end; and FR9 on the popover's
  heading button and the linked icon.

## Decision log

### DEC-1 — Linked heading lines keep today's spacing

**Reference:** `component:SideNavHeading/DEC-1`
**Decider:** `cixzhang`, `2026-12-04`, choosing "Keep the layout; record the gap" (07:30:32 PT)

The block keeps today's layout in every configuration: no space is added
between linked lines. A link that misses the target size is a recorded gap
(see Current-state impact). A change that grows a link's target without moving
any line keeps this layout.

Rejected: an 8 px gap between linked lines only, or in every configuration.

### DEC-2 — ArrowDown opens the heading menu

**Reference:** `component:SideNavHeading/DEC-2`
**Decider:** `cixzhang`, `2026-12-24` (review of this pull request)

Navigation menus that open from a menu button through the shared menu hover hook open on ArrowDown and move focus to the first enabled item, as Enter does: SideNavHeading (expanded and collapsed), TopNavHeading and TopNavMenu. It is a named exception to `spec:AST-020` FR15, as in `component:DropdownMenu` DEC-9, and stays outside the menu hover delay. TabMenu is not covered, because ArrowDown already moves between its tabs.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables, examples, or popover
mechanics. It links to their owners.
