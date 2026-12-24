---
schema_version: 3
template_version: 7
kind: component
id: component:AppShell
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-10-24
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, theming, accessibility]
verified_by:
  [
    packages/core/src/AppShell/AppShell.test.tsx,
    packages/core/src/AppShell/AppShellSafeArea.test.tsx,
    packages/core/src/MobileNav/MobileNavCloseEdgeCases.test.tsx,
    apps/storybook/stories/AppShell.stories.tsx,
    scripts/check-knowledge.mjs,
  ]
modules: []
families: [family:layout-regions]
design_specs: [design:reduced-motion/DR2]
architecture:
  [architecture:component-theming-surface, architecture:theme-application]
contributing: []
system_specs: [spec:AST-012, spec:AST-027, spec:AST-025/FR12, spec:AST-105/FR8]
---

# AppShell component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `AppShell` with `topNav`, `sideNav`, `banner`, `children`, `mobileNav` (`false`, a config object, or a node), `height` (`fill`, `auto`), `variant` (`wash`, `surface`, `section`, `elevated`), `contentPadding`, and `hiddenRegions` (`topNav`, `sideNav`; FR19–FR21); targets `app-shell`, `app-shell-header`, `app-shell-sidenav`.                                                                                                                                                                                                                                                                                                         |
| Behavior                | One page frame: skip link, then a header region, an inline side region, and one `main` region. Below the mobile breakpoint the side nav leaves the page and AppShell composes a mobile drawer from the nav slots, unless `mobileNav` disables or replaces it. AppShell is a layout root: layout values from its ancestors stop at its root (FR18).                                                                                                                                                                                                                                                                                           |
| End-user impact         | Keyboard users get a skip link to the main region; screen-reader users get one banner and one main landmark; phone-width users reach the side nav through a toggle and drawer while page content, its input values, and focus survive the layout switch. When the side nav collapses or expands, the content's old and new wrap swap on the rail's clock instead of re-wrapping in one frame (FR17).                                                                                                                                                                                                                                         |
| Builder impact          | Callers fill slots and choose height, variant, content padding, and mobile behavior, and can hide the top nav or side nav with `hiddenRegions` while they stay mounted.                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Compatibility/readiness | Records shipped behavior and adds the FR3 and FR4 safe area for pages that set `viewport-fit=cover`; adds the optional `hiddenRegions` prop (FR19–FR21); no default or export changes. Six current-state gaps, listed under Current-state impact: page-level stacking values, a banner pinned against its docs, an unmeasured late header, a raw `content` drawer the toggle cannot reach, landscape side insets that reach neither the content's sides nor an inline SideNav, and no top inset in a shell with no header region or phone top bar. The hidden-region code on every AppShell page is an owner-accepted cost that INV10 names. |
| Review checks           | Reject a second `main` or banner landmark from AppShell, a skip link that is not the first focusable element or does not move focus to `main`, a breakpoint that treats equality as mobile, or remounting page content when the breakpoint changes. Also reject a content area that animates its width during a side nav collapse or expand (FR17), and a shell whose regions move, clip, or change inset because of a Layout, Card, Section, or other layout host around it (FR18).                                                                                                                                                         |
| Governing rules         | `spec:AST-012` FR8 (width points), `family:layout-regions` FR9, `architecture:theme-application` INV10, `spec:AST-027` FR1–FR5 (local stacking), `architecture:component-theming-surface`; `component:SideNav` FR6 and `spec:AST-105` FR8 (the content swap); `architecture:container-padding` and `component:Layout` FR2 and FR5 (the layout root, FR18).                                                                                                                                                                                                                                                                                   |

This table is a review projection; the body below is authoritative.

## Intent

AppShell is the outermost frame of an application page. It places top
navigation, side navigation, an announcement banner, and the page's main
content; it owns the page-level skip link and the banner and main landmarks; and
it switches the navigation between an inline desktop layout and a mobile drawer
at a theme-resolved width point. Consumer usage lives in `AppShell.doc.mjs`.

## Compatibility and migration

- Released default preserved: `yes`, except FR17: `no`, since every AppShell with
  an inline collapsible SideNav swaps its content wrap on a collapse or expand,
  with no prop to keep the earlier instant re-wrap; FR18: `no`, since an
  AppShell inside a padded container or a Layout lays out as it does at the
  page root instead of escaping the host's padding and taking its layout values;
  and FR3 and FR4: `no` on a page that sets `viewport-fit=cover`, since the
  header region pads its items by the device's safe-area insets and main adds
  the bottom inset to its block end, with no prop to keep the earlier placement
- Compatibility class: records shipped behavior, including FR17, a nonbreaking
  motion addition, FR18, a layout correction for a shell placed inside a
  layout host, and FR3 and FR4, a nonbreaking safe-area layout addition for
  pages that set `viewport-fit=cover`; `hiddenRegions` (FR19–FR21) is a new
  optional prop, a patch `[feat]`; no other public prop, default, target, or
  export changes
- Controlled/uncontrolled behavior: the mobile drawer's open state is
  uncontrolled by default and controlled when `mobileNav.isOpen` is defined
  (FR11)
- Migration decision: none

Consumer migration instructions belong in consumer docs and release notes.

## Current-state impact

- **Shell stacking values are page-level, not local.** The AppShell root is not
  an isolation owner. In `height="auto"` the sticky header paints at
  `z-index: 1`, and the focused skip link paints at `z-index: 9999`, both
  ordered against unrelated page content rather than inside an isolated shell
  surface. `spec:AST-027` FR2–FR4 require local values inside a surface-owned
  isolation boundary and no page-wide bands.
- **The banner stays pinned in `auto`.** The `banner` prop's API docs say it
  scrolls away with the page in `auto`; the shipped header, which holds both the
  banner and the top nav, is sticky, so the banner stays pinned (FR6).
- **A header region that first renders after mount is not measured.** In
  `auto`, AppShell measures, and re-measures on resize, only a header region
  present when `auto` takes effect; a header region that first renders later,
  such as a banner or top nav on a page that had neither, is never measured, so
  the side region sticks at the top edge and its first rows slide under the
  sticky header.
- **A raw `content` drawer leaves the toggle pointing at nothing.**
  `mobileNav.content` accepts raw children; AppShell renders them as given while
  the auto toggle still renders, so its `aria-controls` names no element and its
  presses open nothing. WCAG 4.1.2 requires a control's relationships and state
  to be programmatically correct.
- **In landscape the side insets reach neither the content's sides nor an
  inline SideNav.** Under `viewport-fit=cover`, only the header region and the
  sidenav-only mobile top bar take the side safe-area insets (FR3), so in
  landscape a notch or a rounded screen corner can cover the edge of the
  content and of an inline side nav.
- **A shell with no header region or phone top bar takes no top inset.** Under
  `viewport-fit=cover`, only the header region and the sidenav-only mobile top
  bar take the top safe-area inset (FR3), so in a shell with neither the first
  line of the content sits under the status bar. That is content only, or a
  side nav with no top nav or banner while the phone top bar does not render:
  above the mobile breakpoint, with `mobileNav={false}`, or with
  `mobileNav={{hasToggle: false}}`.
- **Every AppShell page carries the hidden-region code.** The code for
  FR19–FR21 (the hide state, the focus handoff, the drawer held shut, the edge
  motion, the effects pause and the kept scroll) loads with AppShell whether
  or not a page hides a region. It adds under 1.4 KB gzip to a page with
  AppShell, TopNav and SideNav, under 3.4 KB to a page with AppShell alone,
  under 0.6 KB to a page with TopNav alone, under 0.5 KB to a page with
  MobileNav alone, and under 0.1 KB to a page with DropdownMenu. The owner
  accepts this cost over the 0.3 KB allowance; INV10 names it
  (`architecture:component-import-boundaries`).

## Ownership boundary

**Owns**

- The page frame: the root element, the order of skip link, header region,
  inline side region, and main region, and the slot-presence rule (FR1–FR4).
- The skip link and its focus move to the main region (FR5, AR2).
- The content area's swap during a side nav collapse or expand (FR17).
- The banner landmark around the header region and the main landmark around
  `children` (FR3, FR4, AR1).
- Height modes, including sticky header and sticky side region in `auto` (FR6).
- Variant backgrounds for the frame, header, side region, and content area, and
  the elevated content corner (FR7, FR16).
- The mobile breakpoint switch and what each nav slot renders on each side of it
  (FR8–FR10, FR12).
- The mobile drawer's open state and the mobile context AppShell provides to its
  subtree (FR11, FR13).
- Content continuity across the breakpoint switch (FR14).
- The layout-root reset at the shell's root (FR18).
- `appShellDrawerFocus.ts`, which AppShell provides and MobileNav and TopNav
  read: where focus goes when the drawer closes after a hidden region empties
  it (FR20). The public mobile context (`useAppShellMobile`) cannot carry it
  without changing a public hook's return, and no other focus module spans the
  shell and its nav children.
- `TopNav/topNavDrawerItems.ts`, which TopNav fills and AppShell reads:
  whether the top nav brings drawer items of its own, read from a `TopNav`
  element's props during render (FR19). AppShell needs the answer before it
  renders the drawer, so the mobile-bar context TopNav reads
  (`TopNavMobileContentContext`) cannot carry it back; the module keeps
  AppShell from importing TopNav, and every copy of Core shares its set
  (`spec:AST-110` FR3).
- `appShellActivity.tsx`, the Activity boundary AppShell pauses its mobile
  nav and its hidden regions with, and TopNav its own drawer items while the
  top nav is hidden. AppShell and TopNav both pause content with it, and
  React's Activity is absent before React 19.2, so one module gives both the
  same fallback.
- Hiding the top nav and the side nav while keeping their state, the focus
  handoff and the one motion it plays (FR19–FR21); the scroll restore runs
  through `motion/scrollOffsets.ts`.

AppShell's `.doc.mjs` documents no inline `components:` entries; this record is
the only component record in the AppShell root.

**Does not own / non-goals**

- How TopNav renders in its full, mobile-bar, and drawer modes — owned by
  TopNav and uncontracted here. AppShell only selects the mode.
- How SideNav renders in its inline, top-bar, drawer, and drawer-content modes,
  and the rail's own collapse motion — owned by SideNav (`component:SideNav`
  covers its row geometry and its rail motion, FR6). AppShell selects the mode
  and owns the content area's motion during a collapse or expand (FR17).
- The drawer dialog itself: modal presentation, focus containment and return,
  backdrop dismissal, slide motion, and its close delay — owned by MobileNav and
  uncontracted here; Escape and close-request ordering — owned by
  `family:overlay-dismissal`. The hamburger control is MobileNav's
  `MobileNavToggle`.
- Layout regions, their padding, and region scrolling — owned by
  `family:layout-regions`; keyboard access to an overflowing region — owned by
  `spec:AST-025`.
- The width-breakpoint vocabulary and the effective width map — owned by
  `spec:AST-012` and `architecture:theme-application`.
- The `useAppShellMobile` hook's public contract — an uncontracted module; this
  record covers only the values AppShell provides (FR13).
- Navigation landmark names inside the TopNav and SideNav slots — owned by
  TopNav (its `label` prop) and SideNav (its translated name); in the phone
  drawer, the landmark is MobileNav's and takes the drawer's name
  (`component:MobileNav` FR14).
- The page heading — owned by the caller; AppShell renders no heading.
- Replacing a region's content or padding: slot props and `contentPadding`
  already do that.
- Hiding the banner or `children`: one main landmark stays.
- SideNav's rail collapse. SideNav gets no hidden value; a SideNav used
  outside AppShell is hidden by its caller (unmount or styling).
- Focus Mode's toggle, shortcut and exit control: the app owns them.
- Plugins, region transforms, presets or modes, and provider wrapping.
- The browser Fullscreen API, print and kiosk modes.

## Public concepts

| Concept         | Closed values or states                                                      | Meaning                                                                                                           | Availability by variant/orientation/state                                                                                                           | Default                           | Owner                | Stability | Invalid-value behavior                                                                                                         |
| --------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- | -------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Height mode     | `fill`, `auto`                                                               | Viewport-height frame with internal scrolling, or a page that grows.                                              | All layouts.                                                                                                                                        | `fill`                            | `component:AppShell` | Stable    | Another value gets the `auto` minimum height without sticky regions; TypeScript rejects it.                                    |
| Variant         | `wash`, `surface`, `section`, `elevated`, augmented values                   | Background treatment of nav areas against content (FR7).                                                          | All layouts; reflected on all three targets.                                                                                                        | `elevated`                        | `component:AppShell` | Stable    | An augmented value reflects on the targets and paints the `elevated` frame background.                                         |
| Mobile nav mode | disabled (`false`), config object, node                                      | Selects auto drawer, tuned auto drawer, or a caller-owned drawer.                                                 | Below the breakpoint, except a node (FR12).                                                                                                         | Auto                              | `component:AppShell` | Stable    | A non-element object is read as a config object.                                                                               |
| Breakpoint      | `sm`, `md`, `lg`, `xl`, `2xl`, `none`                                        | Width point below which the mobile layout applies.                                                                | Config object only.                                                                                                                                 | `md`                              | `spec:AST-012`       | Stable    | TypeScript rejects other names.                                                                                                |
| Content padding | Spacing steps `0`–`10`                                                       | Inset of the main region.                                                                                         | All layouts.                                                                                                                                        | `0`                               | `component:AppShell` | Stable    | TypeScript rejects other steps.                                                                                                |
| Hidden regions  | `topNav`, `sideNav` (`hiddenRegions?: ReadonlyArray<'topNav' \| 'sideNav'>`) | Regions the app hides for now: out of layout, out of the tab order and the accessibility tree, state kept (FR19). | All layouts. `topNav` and `sideNav` cover their full, mobile-bar, drawer and drawer-content presentations. The banner and content cannot be hidden. | None hidden (`undefined` or `[]`) | `component:AppShell` | Stable    | TypeScript rejects other values. At runtime an unknown entry is ignored with a development warning, and duplicates count once. |

### Contract block

This record's contract, in the vocabulary of `architecture:component-contracts`. `pnpm check:contracts` validates it.

```astryx
component: AppShell
cites: [FR1, FR2, FR3, FR4, AV1, AV3, FR6, FR15, ORD2, PR1, PR2]
outcome:
  role: generic
  name: unnamed
  reachable: never
  sequential: read-then-actions
parts:
  root: {}
  page shell: {}
  skip link: {}
  banner: {}
  top navigation: {}
  side navigation: {}
  main content: {}
  mobile nav drawer: {}
props:
  children:
    type: content
    required: true
    doc: Main content area, rendered inside a <main> element.
  contentPadding:
    type: named(SpacingStep:number-set[0,0.5,1,1.5,2,3,4,5,6,8,10])
    default: 0
    doc: Padding for the main content area.
  topNav: {type: content, doc: 'Top navigation slot, typically TopNav.'}
  sideNav: {type: content, doc: 'Side navigation slot, typically SideNav.'}
  mobileNav:
    type: union[boolean,named(MobileNavConfig:record{hasToggle?:boolean,isOpen?:boolean,onOpenChange?:callback(boolean),content?:content,breakpoint?:named(AppShellBreakpoint:union[enum[none],host-data]),defaultIsMobile?:boolean}),content]
    doc: Mobile navigation configuration.
  banner:
    type: content
    doc: Banner slot for system-wide announcements, placed above the topNav.
  height:
    type: enum[fill,auto]
    default: fill
    doc: 'Height behavior: ''fill'' makes the shell fill the viewport (100dvh) with independent scroll containers; ''auto'' lets the shell grow with content and uses sticky positioning for nav.'
  variant:
    type: open-enum[wash,surface,section,elevated]
    default: elevated
    doc: Navigation background style controlling how nav areas contrast with content.
```

## Behavioral and layout contract

| ID   | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Basis                                                                          |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| FR1  | The root element carries `app-shell`, the forwarded `ref`, `data-testid`, and other DOM props, and contains, in order: the skip link, the Layout frame (header region, inline side region, content region), then any mobile drawer.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Current source and tests                                                       |
| FR2  | A slot is present when its value is renderable: not `null`, `undefined`, a boolean, or an empty string. A component that renders nothing still counts as present.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Current source and public types                                                |
| FR3  | The header region renders only when `topNav` or `banner` is present; it carries `app-shell-header` and `role="banner"`, places `banner` above `topNav`, and is never inside another landmark. The sidenav-only mobile top bar (FR9) also carries `app-shell-header` and takes `role="banner"` only when no header region renders. AppShell renders at most one banner landmark. The header region pads its items by the top safe-area inset at the block start (`env(safe-area-inset-top, 0px)`, corrected on an unfolded iPhone Duo as `architecture:layer-runtime` Viewport inset says) and the physical `env(safe-area-inset-left/right, 0px)` on its inline sides (swapped in right-to-left), while its background still reaches under the status bar and to the screen's sides; the sidenav-only mobile top bar takes the same insets when no header region renders, and only the side insets below one. In `auto`, the sidenav-only mobile top bar below a header region sticks at that same top inset, not at the block start (FR6).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Current source and tests                                                       |
| FR4  | `children` render in one region with `role="main"` and an id: `astryx-app-shell-main` for the first mounted shell on the page, and a generated unique id for each other shell, so a page has no duplicate ids; programmatically focusable so the skip link can move focus to it; programmatic focus on it draws no focus ring. Its padding is `contentPadding`, default `0`, and its block-end padding adds `env(safe-area-inset-bottom, 0px)`, in the page or in main's own scroller. The region stays border-box, and the inset it publishes to its descendants stays `contentPadding` alone, so a bleed child subtracts only `contentPadding` and the safe area survives below it. Whether it is a sequential tab stop is keyboard access to a scroll region (`spec:AST-025` FR12). Focus that Tab moves onto it while it is a stop draws the standard focus ring, inset, until focus leaves it; in `elevated` with both navs the region takes the surface's rounded top-start corner while that ring shows.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | `architecture:container-padding`; current source and tests                     |
| FR5  | The skip link is the first focusable element in the shell. It links to its own main region's id (FR4), shows the translated `@astryx.appShell.skipToContent` text, is visually hidden until focused, and on activation moves focus to the main region and leaves the URL unchanged, so a router that reads the hash stays on its page.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | WCAG 2.4.1; current source and tests                                           |
| FR6  | `fill` sizes the root to `100dvh` and the inline side region and main region scroll on their own. `auto` gives the root a `100dvh` minimum, makes the header sticky at the block start, keeps the inline side region sticky below the measured height of a header present when the shell mounts in `auto`, with its own scrolling, and lets the page scroll. Header height is measured only in `auto`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Current source and tests                                                       |
| FR7  | Variant backgrounds: `wash` paints body background on the frame, nav areas, and content; `surface` paints surface on all three; `section` paints surface on the frame and divides the nav areas from content, and in `auto` the header paints surface itself; `elevated` paints body background on the frame and nav areas and surface on content (FR16 for the corner).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Current source and tests                                                       |
| FR8  | The mobile layout follows `mobileNav.breakpoint` under `spec:AST-012` FR8 and `architecture:theme-application` INV10; the breakpoint defaults to `md`, and `defaultIsMobile` is ignored when it is `none`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `spec:AST-012` FR8; tests                                                      |
| FR9  | In the mobile layout the side nav leaves the inline region. A present `topNav` renders in TopNav's mobile-bar mode, given the side nav content for its drawer, unless `mobileNav` is `false` or a node. With `sideNav`, no `topNav`, `mobileNav` not `false`, and `hasToggle` not `false`, a mobile top bar renders the side nav in SideNav's top-bar mode in a navigation region named by `@astryx.appShell.mobileNavigation`; the auto toggle beside it renders only while mobile navigation is enabled (FR11), so with a drawer node the top bar has no toggle.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Current source and tests                                                       |
| FR10 | The auto drawer renders only in the mobile layout and only when `mobileNav` is not `false`, not a node, and has no `content`. Without `topNav` it is SideNav in drawer mode; with `topNav` it is TopNav in drawer mode carrying the side nav content; with a heading-only TopNav the side nav items render exactly once. It stays mounted while closed and, after a close, is not hidden before MobileNav's close delay has elapsed (hidden at once under reduced motion); an open is visible in the commit that carries it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Current source and tests                                                       |
| FR11 | The drawer is closed by default and AppShell owns its state unless `mobileNav.isOpen` is defined. Every requested change calls `mobileNav.onOpenChange`. Open and toggle requests do nothing unless mobile navigation is enabled: a nav slot is present, `mobileNav` is not `false`, `mobileNav` is not a node, and, while a region is hidden, the drawer has something left to show (FR19).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Current source and tests                                                       |
| FR12 | `mobileNav={false}` renders no drawer and no toggle; in the mobile layout the side nav then renders neither inline nor in a drawer. A node (element or string) renders as given at every width, replaces the auto drawer, and leaves TopNav in its full mode. A config object's `content` replaces the auto drawer in the mobile layout when a nav slot is present. `hasToggle: false` removes the auto toggle.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Current source and tests                                                       |
| FR13 | AppShell provides its subtree with: whether the mobile layout applies, whether the drawer is open, one drawer id that the toggle's `aria-controls` names and that the auto drawer, or a MobileNav passed as `content` or as the node, applies as its `id`, open, close, and toggle actions, whether mobile navigation is enabled, and whether auto toggles are enabled (`hasToggle` is not `false`; true at every width unless `hasToggle` is `false`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Current source and tests                                                       |
| FR14 | Main content stays mounted across the breakpoint (`family:layout-regions` FR9); in addition, input values and focus inside `children` survive in both directions.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Current source and tests                                                       |
| FR15 | `className`, `style`, and `xstyle` merge onto the root after component styles.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Current source                                                                 |
| FR16 | With `elevated`, a present `topNav`, and an inline side nav, the content area is a raised surface whose block-start, inline-start corner uses the page radius; otherwise the content wrapper creates no layout box.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Current source and stories                                                     |
| FR17 | While the side nav collapses or expands, the content area swaps its old wrap for its new one in place: the old wrap slides and fades out while the new wrap slides and fades in, on the side nav's one clock, `spec:AST-105` FR4's one shared motion, the theme's curve tokens, never a spring (`component:SideNav` FR6). Before the side nav's first paint, a change it did not make with its own toggle lands at once, and the content area lands with it. So the initial state never animates. The old wrap is one transient copy, inert and hidden from assistive technology, removed when the swap ends (`architecture:component-style-authoring` INV7). When the old wrap is not copied, such as on a page too large to copy, no visible gap opens between the rail and the content during an expand. The content area never animates its width. Under reduced motion the swap cross-fades under every pointer (`design:reduced-motion` DR2).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | `spec:AST-105` FR8; `component:SideNav` FR6                                    |
| FR18 | AppShell is a layout root: at its root it applies Layout's `layoutReset` (`component:Layout` FR8), resetting every layout value its ancestors pass down, so its header, side, and main regions lay out the same inside a padded card, inside a Layout, or at the page root. The published container padding (`--container-padding-inline-start`, `--container-padding-inline-end`, `--container-padding-block-start`, `--container-padding-block-end`) resets to zero, so AppShell's Layout escapes nothing (`component:Layout` FR2). The Layout inset and region values (`--layout-padding-outer-x`, `--layout-padding-outer-y`, `--layout-padding-own-outer-x`, `--layout-padding-own-outer-y`, `--layout-padding-inner-x`, `--layout-padding-inner-y`, `--layout-content-width`, `--layout-alignment-width`, `--_layout-flush-block-start`, `--_layout-flush-block-end`), Section padding propagation (`--_section-padding-propagated`), and the container height cap (`--container-max-height`) reset to unset, as at the page root. The Layout area, slot, and divider-default contexts (`LayoutAreaContext`, `LayoutSlotsContext`, `LayoutDividerContext`, `LayoutContainerContext`) reset to their defaults, so a Layout inside the shell names no container (`component:Layout` DEC-2). These names are internal protocol, not theme API (`architecture:container-padding` INV1). A caller's own props and styles on AppShell (`height`, `variant`, `contentPadding`, `mobileNav`, `className`, `style`, `xstyle`) still apply after the reset (FR15). Theme tokens, color mode, writing direction, and translations keep inheriting. | DEC-1; `architecture:container-padding` INV6 (the same reset at overlay roots) |
| FR19 | Hidden regions keep their state (Owner decision, Nov 6 2026 (Cindy)). `hiddenRegions` lists the regions the app hides. Omitted or empty hides nothing. Only `topNav` and `sideNav` can be hidden. A listed region keeps its slot's child mounted with its React state (open groups, scroll, SideNav's rail state). It takes no layout space, is inert, and is absent from the tab order and the accessibility tree. Content takes the released space in both height modes. One decision covers every presentation. A hidden `topNav` or `sideNav` is absent from the full, mobile-bar, drawer and drawer-content presentations. No generated toggle advertises a drawer that has nothing left to show. When every header slot is hidden, the header region is not shown. The skip link stays first and keeps targeting main. Hiding never writes SideNav's collapse or width state or `mobileNav.isOpen`, and never calls `onOpenChange`. While the drawer has nothing to show, `useAppShellMobile()` reports `isMobileNavOpen` and `isMobileNavEnabled` as false. `isMobile` is unchanged. AppShell reads whether the top nav brings drawer items of its own from a `TopNav` element in the slot; a slot holding anything else counts as bringing them, so `useAppShellMobile()` keeps reporting the drawer as enabled there, and reports it closed while it is held shut (FR20). TopNav itself shows its menu button and opens its drawer only for what is still visible.                                                                                                                                                                   | Owner decision, Nov 6 2026 (Cindy); `spec:AST-002` FR4                         |
| FR20 | Focus handoff. When a region becomes hidden with focus inside it, focus moves before the region becomes inert. On desktop it moves to main's focus target (FR5). On a phone, an open drawer whose content becomes hidden first closes natively (`component:MobileNav` FR5). When the dialog closes, MobileNav FR6 returns focus to the menu button if that button stays visible. If the menu button is hidden too, focus moves to main once the page is no longer inert. Focus already in content is untouched. Revealing a region does not move focus. When a region hides while the drawer is open, the drawer closes and stays closed until the app opens it again (a menu-button press or `onOpenChange(true)`); revealing the region never reopens it. A controlled drawer's `mobileNav.isOpen` stays as the app set it, and `useAppShellMobile()` reports the drawer closed meanwhile.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Owner decision, Nov 6 2026 (Cindy); `component:MobileNav` FR5, FR6             |
| FR21 | Motion. A change after first paint plays one motion: the region hides or reveals by `spec:AST-105` FR9's edge reveal. `sideNav` uses its inline-end edge and `topNav` its block-end edge, the edge beside the content. AppShell plays the region's slide and the content's change in space as one motion (`spec:AST-105`), so the content never jumps ahead of or behind the nav. The departing region is inert from the moment of the change and stays painted only for its exit. Reversing mid-motion follows the latest value. The first client render and hydration show the given state with no motion. Reduced motion follows `design:reduced-motion`. A missing motion capability may drop the motion, but never the final state, the inertness or the focus rule.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Owner decision, Nov 6 2026 (Cindy); `spec:AST-105` FR4, FR9                    |

### Allowed variation

- **AV1 — Slot content.** Caller-provided nav, banner, and page content vary
  without becoming AppShell-owned anatomy.
- **AV2 — Theme styling.** Themes may restyle the three targets per variant
  without changing region order, landmarks, or the breakpoint rule.
- **AV3 — Drawer timing.** The close-hold length follows MobileNav's close delay
  and may change with it, as long as the hold outlasts that delay.

### Representative states

| State                            | Required invariant                                                                   | Allowed variation                     |
| -------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------- |
| Content only                     | Skip link and main region; no banner or navigation landmark.                         | Content padding.                      |
| TopNav and SideNav, desktop      | Banner header, inline side region, main; elevated corner in `elevated`.              | Variant backgrounds.                  |
| SideNav only, mobile             | Mobile top bar as the one banner, toggle, auto SideNav drawer.                       | Drawer content and width (MobileNav). |
| TopNav and SideNav, mobile       | TopNav mobile bar with toggle; TopNav drawer holding TopNav and side nav items once. | TopNav mobile-bar layout.             |
| Banner and SideNav, mobile       | Exactly one banner landmark.                                                         | Banner content.                       |
| `height="auto"`                  | Sticky header; sticky side region below it; page scrolls.                            | Header height.                        |
| `mobileNav={false}`, mobile      | No drawer, no toggle, no side nav.                                                   | —                                     |
| Custom drawer node               | The node renders at every width; no auto drawer.                                     | Caller-owned drawer.                  |
| Inside a padded card or a Layout | Regions, insets, and main padding match the page-root render (FR18).                 | Host size.                            |

### Transformation and precedence order

- **ORD1 — Mobile mode.** Resolve `mobileNav` shape (FR12), then the breakpoint
  (FR8), then the TopNav and SideNav render modes (FR9) and which drawer renders
  (FR10).
- **ORD2 — Root styling.** Component styles, then `xstyle`, `className`, and
  `style` (FR15).

### Performance and resources

- **PR1 — Measurement.** AppShell observes the header's size only in `auto`.
  In `fill` it observes only whether the main region overflows (main's size,
  its direct children's sizes, and its content), which decides whether main is
  a sequential tab stop (FR4).
- **PR2 — One media query.** The breakpoint switch uses one media query
  subscription per shell.

## Accessibility contract

- **AR1 — Landmarks.** AppShell exposes at most one banner landmark, never inside
  another landmark, and exactly one main landmark. The sidenav-only mobile top
  bar is a navigation region with a translated name. Navigation landmarks inside
  the slots are owned by TopNav and SideNav; when their content renders in the
  phone drawer, it sits in MobileNav's navigation landmark, named like the
  drawer (`component:MobileNav` FR14).
- **AR2 — Bypass blocks.** The skip link is reachable with the first Tab and moves
  focus to the main region on activation (WCAG 2.4.1). Its focus indicator uses
  the shared focus-outline treatment.
- **AR3 — Drawer wiring.** With the auto drawer, or a MobileNav passed as
  `content`, the auto toggle's `aria-controls` names the drawer that opens and its `aria-expanded` reflects the drawer state (FR13). Focus
  containment and return inside the drawer belong to MobileNav and are
  uncontracted here.
- **AR4 — Focus continuity.** A breakpoint change does not move focus out of the
  main region's content (FR14).

## Design relationships

| Anatomy or state  | Design requirement                                                     | Representation authority       | Hierarchy role | Component contract |
| ----------------- | ---------------------------------------------------------------------- | ------------------------------ | -------------- | ------------------ |
| Page shell        | Frames the page and paints the variant background.                     | Current source and public docs | Supporting     | FR1, FR7           |
| Skip link         | Hidden until focused, then a visible link at the inline-start corner.  | Current source and public docs | Supporting     | FR5, AR2           |
| Banner            | Sits above the top nav inside the header region.                       | Current source and public docs | Supporting     | FR3                |
| Top navigation    | Fills the header region; a compact bar in the mobile layout.           | Current source and public docs | Prominent      | FR3, FR9           |
| Side navigation   | Inline region on desktop; moves to the drawer in the mobile layout.    | Current source and public docs | Prominent      | FR6, FR9, FR10     |
| Main content      | The page's content; raised with a corner in `elevated` with both navs. | Current source and public docs | Prominent      | FR4, FR16          |
| Mobile nav drawer | Modal drawer composed from the nav slots.                              | Current source and public docs | Supporting     | FR10, FR12, AR3    |

No AppShell target reaches the skip link. Its `none` disposition records
reachability, not a decision that it must stay unthemeable.

### Theming anatomy

<!-- anatomy-theming:v1 -->

```json
{
  "Page shell": {"target": "app-shell"},
  "Skip link": {
    "none": {
      "reason": "reachability-gap: No public target reaches the skip link."
    }
  },
  "Banner": {"inherits": "app-shell-header"},
  "Top navigation": {"target": "app-shell-header"},
  "Side navigation": {"target": "app-shell-sidenav"},
  "Main content": {
    "delegatesTo": {"owner": "component:Layout", "target": "layout-content"}
  },
  "Mobile nav drawer": {
    "delegatesTo": {"owner": "component:MobileNav", "target": "mobile-nav"}
  }
}
```

## Family and system relationships

- `spec:AST-012` FR8 owns the width-point names, the exclusive upper edge, and
  the SSR hint; AppShell applies them (FR8).
- `architecture:theme-application` INV10 owns how AppShell finds the nearest
  effective width map.
- `family:layout-regions` owns Layout regions, their padding, and region
  scrolling, and (FR9) states that AppShell keeps main content mounted across
  the breakpoint.
- `spec:AST-027` owns local stacking; the shell's current values are recorded
  under Current-state impact.
- `architecture:component-theming-surface` owns target qualification and the
  dispositions above.

## Verification map

| Contract            | Verification                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Representative states                                                                                                                                                                                                                                                                         | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                                             | Audit section                  |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| FR1–FR4, AR1        | `AppShell.test.tsx` slot, landmark, banner, and ref suites; `AppShellMainKeyboard.a11y.browser.spec.ts` for main as a tab stop and its focus ring                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Content only; each slot; mobile top bar with banner; Tab, Shift+Tab, click and skip link onto an overflowing main                                                                                                                                                                             | A missing or duplicate landmark, or a nested banner, fails role queries.                                                                                                                                                                                                                                                                                                    | `audit:AppShell/anatomy`       |
| FR3, FR4 safe area  | `AppShellSafeArea.test.tsx` declared insets for the header region, the sidenav-only mobile top bar, and main; `AppShellSafeArea.a11y.chromium.spec.ts` with the device's insets emulated, including the unfolded iPhone Duo held wide (a reported 31 px inset) and held upright (a 669 × 903 viewport on a 466 × 678 screen, a reported 34 px inset), whose header keeps no top padding; a small phone with a wide layout viewport, whose header keeps its 20 px top inset; and the folded Duo without the viewport meta, upright (980 × 1488) and sideways (980 × 413), whose header keeps its reported inset (47 px upright); `Layer/unfoldedDuoInset.test.tsx` for the flag on the header and the sidenav-only top bar            | Portrait and landscape insets; right to left with a notch on one side; the sidenav-only top bar alone and below a banner, at rest and scrolled in `auto`; no insets; a child that fills main                                                                                                  | Items under the status bar or a side inset, sides that follow the text direction instead of the device, a block-end padding other than `contentPadding` plus the bottom inset, a published inset that includes the safe area, or anything moving without insets fails.                                                                                                      | `audit:AppShell/behavior`      |
| FR5, AR2            | `AppShell.test.tsx` skip-link and keyboard suites                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | First Tab; Enter; click; translated text                                                                                                                                                                                                                                                      | Losing the href, the focus move, or tab order fails.                                                                                                                                                                                                                                                                                                                        | `audit:AppShell/accessibility` |
| FR6, PR1            | `AppShell.test.tsx` height-mode and main keyboard access suites; `observeMainOverflow.test.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `fill`, `auto`, section header in `auto`; main fitting and overflowing in `fill`                                                                                                                                                                                                              | Dropping the header's sticky placement, measuring the header in `fill`, or not measuring main, fails.                                                                                                                                                                                                                                                                       | `audit:AppShell/behavior`      |
| FR8                 | `AppShell.test.tsx` breakpoint suites                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | `lg`, `xl`, `2xl`, explicit `md`, `none`; nearest, root, and built themes; SSR hint                                                                                                                                                                                                           | Wrong map, inclusive edge, or `none` entering mobile fails.                                                                                                                                                                                                                                                                                                                 | `audit:AppShell/behavior`      |
| FR9–FR12            | `AppShell.test.tsx` mobile suites; `MobileNavCloseEdgeCases.test.tsx` AppShell drawer suites                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Sidenav only; both navs; heading-only TopNav; custom node                                                                                                                                                                                                                                     | A missing toggle, duplicated items, a stale drawer, or an early hide fails.                                                                                                                                                                                                                                                                                                 | `audit:AppShell/behavior`      |
| FR13, AR3           | `AppShell.test.tsx` keyboard drawer and `useAppShellMobile` suites                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Outside a shell; inside, closed and open                                                                                                                                                                                                                                                      | A wrong id link or stale state fails.                                                                                                                                                                                                                                                                                                                                       | `audit:AppShell/accessibility` |
| FR14, AR4           | `AppShell.test.tsx` breakpoint continuity test                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Desktop to mobile and back with a focused input                                                                                                                                                                                                                                               | Remounting content loses the value or focus.                                                                                                                                                                                                                                                                                                                                | `audit:AppShell/behavior`      |
| FR17                | `SideNavRailMotion.test.tsx`, with no motion for an app's change before the side nav's first paint; `animatedLayout.boundary.test.ts`; `SideNavRailMotion.interaction.browser.spec.ts` frames of the content area during a side nav collapse, and a second toggle after a long task; evidence gap: no case covers the scrolled `auto` page, the `reducedMotion: 'always'` theme, or a long task that starts before a frame past the collapse's start                                                                                                                                                                                                                                                                                 | collapse and expand with an inline side nav; Reduce Motion under a coarse and under a fine primary pointer; `fill` and a scrolled `auto` page; a theme with `reducedMotion: 'always'`; a second toggle while the swap runs, and one after a long task; an expand whose old wrap is not copied | a visible gap between the rail and the content, a content area that animates its width or moves on its own clock, a reversal whose fades start behind its glide, an old wrap reachable by assistive technology or left after the swap, travel under Reduce Motion, anything but an opacity-only cross-fade of 200 ms or less under Reduce Motion on any pointer (DR2) fails | `audit:AppShell/behavior`      |
| FR18                | `AppShellLayoutRoot.interaction.browser.spec.ts`, a real-browser geometry test of the Layout overhang, header logo, side region, and main region against the page-root render at desktop and phone widths, over the Inside Layout Hosts story; `AppShell.test.tsx` "AppShell layout root (FR18)" suite for the reset values, the reset contexts, and a caller style; `layoutReset.test.tsx` for the reset's coverage (`component:Layout` FR8)                                                                                                                                                                                                                                                                                        | AppShell at the page root; inside a Layout with `padding` and a divider-less header; inside a padded Card in a host that clips overflow; inside a Section with explicit padding; each with a caller `contentPadding` and `style`                                                              | A region box, inset, or main padding that differs from the page-root render, a shell clipped by its host, a Layout or Section inside `children` that takes the host's inset or divider default, or a caller prop that loses to the reset, fails                                                                                                                             | `audit:AppShell/behavior`      |
| FR19                | `AppShell.test.tsx` `hiddenRegions` suite: state kept across hide and show, inert only while hidden, only the named region hidden, no banner landmark with every header slot hidden, an unknown entry ignored with a warning; on a phone, the drawer reading closed and disabled while it has nothing to show, with `onOpenChange` never called; a top nav wrapped in the app's own component, with only the side nav hidden, showing no menu button; a shell that hides nothing keeping its drawer (`hiddenRegions` omitted or empty); effects stop once a region hides and its exit motion ends, run again when it shows, and a region that mounts hidden starts paused; a server-rendered hidden region hydrates with no mismatch | Side nav and top nav hidden alone and together; hide then show; phone with an open drawer                                                                                                                                                                                                     | A remounted region, lost state, a hidden region in the tab order or the accessibility tree, a written `isOpen`, or a toggle for an empty drawer fails                                                                                                                                                                                                                       | `audit:AppShell/behavior`      |
| FR20                | `AppShell.test.tsx` focus handoff cases (desktop to main; focus in content untouched); `MobileNavFocus.test.tsx` hidden-opener cases (inert, `visibility: hidden`, hidden inside a shadow root: focus to main)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Focus on a side nav row and in content; a phone drawer whose menu button stays visible or is hidden                                                                                                                                                                                           | Focus left on the page body, inside the hidden region, or moved out of content fails                                                                                                                                                                                                                                                                                        | `audit:AppShell/a11y`          |
| FR21                | Real-browser frame capture of `AppShell.stories.tsx` Focus Mode: the region edge and the content edge on one clock, mid-slide, desktop and phone; no motion on first render                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Hide and show each region at desktop and phone width; reversal mid-motion; Reduce Motion                                                                                                                                                                                                      | A content edge that leads or trails the region edge, a gap between them, or motion on first render fails                                                                                                                                                                                                                                                                    | `audit:AppShell/behavior`      |
| FR7, FR16           | `AppShell.stories.tsx` and visual baselines                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | `elevated` with both navs, at desktop width                                                                                                                                                                                                                                                   | A changed `elevated` background or missing corner shows in visual review.                                                                                                                                                                                                                                                                                                   | `audit:AppShell/visual`        |
| Theming anatomy map | `scripts/check-knowledge.mjs`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Consumer anatomy and current targets                                                                                                                                                                                                                                                          | Missing, extra, stale, or multiply assigned mappings fail repository validation.                                                                                                                                                                                                                                                                                            | `audit:AppShell/theming`       |

Read from source, with no focused test or baseline yet:

- FR1: the placement of the three targets, other DOM props reaching the root,
  the header, side, and content order, and the drawer rendering last.
- FR2: `null`, `true`, `false`, and `''` slots counting as absent, and a slot that renders
  nothing counting as present.
- FR3: `banner` above `topNav`, and no header region with only `sideNav`.
- FR4: the `contentPadding` value and its `0` default.
- FR5: the skip link's visual hiding until focus; AR2: its shared focus outline.
- FR6: root sizing and region scrolling in each height mode, and the sticky side
  region in `auto`.
- FR7: the `wash`, `surface`, and fill-height `section` backgrounds and
  `section`'s dividers.
- FR8: the default `md` breakpoint and `sm`.
- FR9: the `mobileNav={false}` exception, the mobile top bar's navigation name,
  and the drawer-node clause.
- FR10: the reduced-motion hold.
- FR11: controlled `isOpen`, the `mobileNav.onOpenChange` call, and no-op
  requests while disabled.
- FR12: the `mobileNav={false}`, string-node, `content`, and `hasToggle: false`
  branches, and full-mode TopNav beside a drawer node.
- FR13 and AR3: the open and close actions, `hasAutoToggle`, and the shared
  drawer id on a MobileNav passed as `content` or as the node.
- FR15, FR16's no-corner branch, and PR2.

## Decision log

### DEC-1 — AppShell is a layout root

**Decider:** `cixzhang`, `2026-11-01`

AppShell cancels every layout effect from outside it: the layout values its
ancestors pass down stop at its root, so a shell renders the same in a docs
example card, inside a Layout, or at the page root (FR18). A caller's own props
on AppShell still apply.

### DEC-2 — Hidden regions on the shell

**Decider:** `cixzhang`, `2026-11-06 05:42 PT`

Owner decision, 2026-11-06: the shell has no collapsed variant; it hides
regions instead.

`hiddenRegions` is admitted under `spec:AST-002` FR4, because no existing prop
hides a region while keeping its state; presence-based slots unmount (FR2). It
is one closed list and adds no second way to set content or padding. The shell
owns it because only the shell can play the region's slide and the content's
change in space as one motion (FR21).

Implementation note: where React Activity is available, a hidden region runs
no effects; on the 19.0 floor without Activity, hidden regions stay mounted and
their effects keep running.

Width points and stacking are decided by the system records linked above.

## Open questions

- **OQ1 — Should a page that sets `mobileNav={false}` keep its side nav
  reachable in the mobile layout?** (`human-design`) Today the side nav renders
  neither inline nor in a drawer there (FR12).

## Content boundary

This file does not duplicate consumer prop tables, examples, the drawer's
dialog behavior, Layout region rules, or system width and stacking rules. It
links to their owners.
