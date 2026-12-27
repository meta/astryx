---
schema_version: 1
template_version: 1
kind: architecture
id: architecture:container-padding
authority: current
archive_reason: null
superseded_by: null
approved_by: imdreamrunner
approved_at: 2026-10-04
owners: [cixzhang, imdreamrunner]
applies_to:
  [
    packages/core/src/Layout/container.stylex.ts,
    packages/core/src/Layout/containerCorners.stylex.ts,
    packages/core/src/Layout/containerBlockBleed.stylex.ts,
    packages/core/src/privateAttributes/scrollHost.stylex.ts,
    packages/core/src/Layout/scrollHost.stylex.ts,
    packages/core/src/theme/derivedVarRegistry.ts,
    packages/core/src/theme/generateThemeRules.ts,
    packages/core/src/Layout/padding.stylex.ts,
    packages/core/src/Layout/edgeCompensation.stylex.ts,
    packages/core/src/Layout/edgeCompensation.internal.stylex.ts,
    packages/core/src/Card/,
    packages/core/src/Dialog/,
    packages/core/src/BottomSheet/,
    packages/core/src/Drawer/,
    packages/core/src/Lightbox/,
    packages/core/src/MobileNav/,
    packages/core/src/Section/,
    packages/core/src/ScrollableArea/,
    packages/core/src/Layout/,
    packages/core/src/Divider/,
    packages/core/src/Item/,
    packages/core/src/List/,
    packages/core/src/TabList/,
    packages/core/src/Table/,
    packages/core/src/Toolbar/,
    packages/core/src/Banner/,
    packages/core/src/Layer/,
    packages/core/src/AppShell/,
  ]
verified_by:
  [
    packages/core/src/Section/Section.test.tsx,
    packages/core/src/ScrollableArea/ScrollableArea.test.tsx,
    packages/core/src/Layout/Layout.test.tsx,
    packages/core/src/Layout/LayoutSlots.test.tsx,
    packages/core/src/Layout/overlayPaddingReset.test.tsx,
    packages/core/src/BottomSheet/BottomSheetPanel.test.tsx,
    packages/core/src/Layout/__tests__/edgeCompensation.test.tsx,
    packages/core/src/List/List.test.tsx,
    packages/core/src/TabList/TabList.test.tsx,
    packages/core/src/AppShell/AppShell.test.tsx,
    packages/core/src/AppShell/__tests__/AppShellLayoutRoot.interaction.browser.spec.ts,
    packages/core/src/Layout/__tests__/ContainerCorners.a11y.chromium.spec.ts,
    packages/core/src/Layout/__tests__/ContainerBlockBleed.a11y.chromium.spec.ts,
    packages/core/src/Stack/__tests__/StackInheritedPadding.interaction.browser.spec.ts,
    packages/core/src/theme/generateThemeRules.test.ts,
    packages/core/src/theme/derivedVarRegistry.test.ts,
  ]
deciding_specs: [spec:AST-002/DEC-1, spec:AST-002/DEC-2, spec:AST-025/DEC-2]
---

# Container padding architecture

<!-- review-applicability:v1 -->

```json
{
  "scope": "global",
  "triggers": {
    "layout": [
      "INV1",
      "INV3",
      "INV6",
      "INV8",
      "INV9",
      "INV10",
      "INV11",
      "INV12",
      "INV13",
      "INV14",
      "INV15",
      "INV16"
    ],
    "public-api": ["INV3", "INV7", "INV9", "INV10", "INV11", "INV13", "INV14"]
  }
}
```

## Purpose

Padded containers and their descendants need one shared account of the inset at
each logical edge, and of the corner radius at each logical corner. Without it,
a full-bleed child cannot cancel the padding it actually received or follow the
corner it reaches, a nested region cannot preserve one content line, and an
overlay can inherit geometry from a visual box it no longer occupies.

This record describes the shared internal protocol. It does not make its CSS
variables public API. `spec:AST-025/DEC-2` adds ScrollableArea as an explicit
participant with no padding and no bleed by default.

## System model

The protocol has four layers:

1. **Public component inputs and theme properties.** Component props use the
   public spacing scale. Theme component overrides may set supported padding
   properties. `architecture:theme-authoring-contract` and
   `architecture:component-theming-surface` own those public surfaces.
2. **Container lowering.** `container()` resolves Card, Section, Dialog,
   BottomSheet, and Drawer padding into internal logical-edge variables. An explicit
   component padding prop may publish the same geometry through the maps in
   `padding.stylex.ts`.
3. **Descendant geometry.** Four inherited `--container-padding-*` variables
   carry the inset that bleed descendants subtract, and four inherited
   `--container-corner-*` variables carry the corner radius they take where
   they reach a corner (see Corner geometry below). Two inherited
   `--_container-bleed-block-*` variables carry the block padding a Table
   cancels where it reaches a block edge (see Block-edge bleed below). Container publishers and
   explicit region-padding paths couple those variables to their padding.
   Layout also carries an outer/inner split through
   `--layout-padding-outer-*` and `--layout-padding-inner-*`; automatic region
   placement applies that split, and each region republishes the edge it
   applies, except LayoutContent's content-width gutter, which is applied but
   not published (`component:LayoutContent` FR2).
4. **Boundary reset.** An overlay leaves its ancestor's visual box while
   remaining a DOM descendant. `overlayPaddingReset` zeroes values descendants
   subtract or take as a corner and invalidates values descendants add, so readers fall through to
   their own defaults. It does not clear public theme properties. A layout
   root ends the same inheritance where its own layout starts: AppShell applies
   Layout's `layoutReset` at its root (`component:AppShell` FR18), which extends
   `overlayPaddingReset` to the remaining Layout values (`component:Layout` FR8).

### Current and admitted publishers and consumers

| Role                       | Participants                                                                 | Contract responsibility                                                                                                                                                                                                                                           |
| -------------------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Container publisher        | Card, Section, Dialog, BottomSheet, Drawer, ScrollableArea                   | Resolve component padding or publish explicit content-box padding as logical-edge and Layout inset variables                                                                                                                                                      |
| Region publisher           | LayoutHeader, LayoutContent, LayoutFooter, LayoutPanel                       | Publish the padding each region applies, on every edge, on the automatic and explicit-padding paths; LayoutContent's content-width gutter is applied but not published (`component:LayoutContent` FR2)                                                            |
| Bleed consumer             | Section, ScrollableArea, Layout, Divider, Table, TabList, List, DialogHeader | Subtract inherited inset on the edges each component is designed to escape; ScrollableArea does so only with `isFullBleed`, TabList and List only with `edge="bleed"`; DialogHeader does so on both inline edges and the block start outside a Layout header slot |
| Edge-compensation consumer | List/ListItem rows and TabList edge tabs with `edge="outset"`                | Move visible content toward the container content line while retaining component-owned interaction padding; exact alignment depends on each component's bounded geometry                                                                                          |
| Alignment consumer         | Toolbar and edge-compensating child components                               | Read the current inline inset to align visible content rather than stacked touch-target padding                                                                                                                                                                   |
| Boundary owner             | Layer surfaces and dialog-based overlay roots; AppShell's root               | Apply `overlayPaddingReset`, or at AppShell's root Layout's `layoutReset`, before descendants read inherited page geometry                                                                                                                                        |

The participant list is the shared container system, not a Layout-owned family:
Section and ScrollableArea publish content inset, Section and opt-in full-bleed
ScrollableArea instances consume inherited inset, Layout redistributes inset,
Table and Divider consume bleed geometry, TabList and List consume
edge-compensation geometry with `edge="outset"` and bleed geometry with
`edge="bleed"`, and Toolbar consumes
alignment geometry. Participation here does not by itself make any of those
components a member of `family:layout-regions`.

BottomSheet publishes the way Dialog does. Its Sheet panel is the overlay
boundary owner, and its scrolling Content area is a container publisher that
pads caller content and publishes the applied inset. The inset resolves from the
`padding` prop on the public spacing scale, then the theme's `padding` properties
on the `bottom-sheet` component, then `--spacing-4` on every logical edge,
matching Dialog. This prop and theme property are BottomSheet's projection of
container lowering. At the block start a sheet keeps a band under its floating
grab bar (`--spacing-6`) that is not container padding: it publishes only the
padding past that band and applies the band on top, so its applied block-start
inset is `max(padding, --spacing-6)` and a lone Section or Layout that escapes
the published padding still starts below the bar (`component:BottomSheet`,
Content area inset).

Edge compensation is a two-sided geometry contract, not a token contract:

1. **Host side.** An eligible container or region state publishes the padding
   currently available at each logical edge through the existing private
   `--container-padding-*` variables. Those values must match that state's
   applied padding, except BottomSheet's block start, which publishes only the
   padding past its grab bar's band (above), and follow nesting and the overlay
   and layout-root resets;
   missing values mean zero.
   A state with a known publication mismatch is ineligible. Publication does not
   itself opt a descendant into compensation.
2. **Component side.** A participating component owns the inset retained around
   its content and derives that inset from the same density- and theme-aware
   source as its normal padding. The component consumes only the logical edges
   its contract applies its public value to and never requires the container to
   understand its component tokens.

For a new self-compensating row or surface, the default eligible host state is
visually neutral: it contributes no background, border, clipping, or interactive
paint whose boundary would be undermined by the adjustment. A visibly bounded or
clipping state requires a component-specific contract and evidence for that host.
Controls and cards whose outer box is already the intended alignment boundary,
static content outside an admitted collection, and surfaces intended to reach the
outer container edge are otherwise ineligible. TabList is the existing specialized
projection: INV11 owns its wider host and overflow geometry.

Some containers also align what they hold with their own edge. Toolbar aligns
the items in its logical start and end slots, Banner the items in its end slot,
and DialogHeader and DrawerHeader align their end slot on the axes their released
`endContentEdgeCompensation` names (`inline`, `block`, or `all`). Ghost Buttons
and Tabs take part through their transparent padding. These containers share
the content-alignment intent and give the children they hold no
caller-controlled compensation API. INV16 states how such a container and an
edge-treatment component it holds agree on one compensation, and INV14 sets the
amount, except for DialogHeader's and DrawerHeader's end slots, which
`module:Dialog/DialogHeader` FR6 and `component:DrawerHeader` FR4 set.

`edge` is the shared public vocabulary for edge treatment. Its values name where
a participating component's paint and content sit relative to the host's content
edges, and each states its bounded geometry:

- `padded`: the component keeps its own inset and reads no host padding. It is
  a self-compensating component's default, and omission means it unless a
  holding container signals another default (INV16).
- `flush`: the component removes its own inset, so content and paint share the
  component's edges. It reads no host padding.
- `outset`: paint reaches past the host content line by the smaller of the
  component's own inset and the host inset, and the component keeps its own
  inset inside that paint. Content reaches the host content line when the host
  inset is at least the component's inset. A scroll viewport the component owns
  may reach the full host inset, the host's padding edge and no further
  (INV13), so content scrolled toward an edge stays visible up to that edge;
  the resting edge item's paint keeps the bound.
- `bleed`: paint reaches the host's padding edge, consuming the full inherited
  inset. Content sits on the host content line, or at the component's own inset
  from its edge when the host inset is smaller.
- `outsetStart`, `outsetEnd`: `outset` on that logical edge only, with the
  other edge `padded`. `outset` and `bleed` mean both edges; `padded`, `flush`
  and `bleed` have no one-sided value. Side-specific values follow Core's
  `<value><Start|End>` form (as `position`).

A component applies a value to the logical edges its contract names, resolves
each edge independently, and exposes only the values its current contract and
evidence support. Outside an eligible host, `outset` and `bleed` read zero host
inset and place content as `padded` does. The amount stays component-owned
(INV9), DEC-1 names where each value reads it, and INV13 bounds it. This
vocabulary does not promise that the component box reaches the container's outer
edge except under `bleed`, and new APIs use it rather than exposing margin
values or another name.

`isFullBleed` moves a component's whole visible surface to the host's padding
edge with no content line of its own to keep: Divider's line, and ScrollableArea's
viewport, whose content padding is its own prop. `bleed` makes the same promise
for paint and adds that content stays on the host content line. A new full-bleed
projection that keeps a content line uses `edge="bleed"`. TabList's
`isFullBleed` behaves as `bleed`, so `component:TabList` spells that mode
`edge="bleed"` and keeps `isFullBleed` as its deprecated alias.
`edgeCompensation` is the released name of `outset`: List's
`edgeCompensation="inline"` is a deprecated alias of `edge="outset"` through its
compatibility window.

A component with a documented anatomy container that applies edge treatment MAY
expose an anatomy-targeted `<anatomy>Edge` prop with the same values, applied to
that container's documented edges. It keeps the amount component-owned and the
component's documented omission behavior. DialogHeader's and DrawerHeader's
released `endContentEdgeCompensation` props are outside this form: their
`inline`, `block`, and `all` values choose the axes of the end slot's
compensation rather than a treatment. Both stay supported as released, with no
deprecation (DEC-4).

### Edge-compensation ledger

| Participant                       | Source requirement                                                                                                                                                                                      | Canonical owner                  | Why it belongs                                                                                                                                                                                                                      | Done criteria                                                                                                                                                                                                                                                                                      | Status                                                                                                                 |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Container and region publishers   | The host owns the actual padding available at each logical edge                                                                                                                                         | `architecture:container-padding` | A consumer cannot compensate safely without a per-edge upper bound from the host                                                                                                                                                    | Eligible states publish values matching applied padding, nesting, and the overlay and layout-root resets; missing values resolve to zero; known mismatch states remain excluded                                                                                                                    | current where conformant                                                                                               |
| TabList / Tab                     | The strip moves its first and last visible tab content toward the host lines while retaining tab interaction padding, focus-ring room, overflow controls, its divider rail, and its selection indicator | `component:TabList`              | The caller knows whether the strip sits on its container's content line at both edges or one (`outset`, `outsetStart`, `outsetEnd`) and whether its divider should reach the container's edges (`bleed`, released as `isFullBleed`) | Preserve bounded content movement, host-inset consumption under `bleed` and the content-line box and rail and the unclipped edge-tab paint under `outset`, divider span, overflow, clipping, scroll controls, indicator geometry, theme tab insets, logical direction, compatibility, and defaults | accepted through `edge` (`padded`, `outset`, `outsetStart`, `outsetEnd`, `bleed`); `isFullBleed` deprecated (DEP-0019) |
| List / ListItem, using Item inset | An optional List header is not horizontally inset, while every row keeps Item's density- and theme-aware inline padding                                                                                 | `component:List`                 | The caller knows whether the List sits in a neutral container beside content that should share its logical content line, and whether its rows need room around their paint                                                          | `padded` unchanged by default; `outset` respects each row's own inset and the available host padding; `bleed` reaches the host's padding edge; header stays in place; required geometry evidence passes                                                                                            | current through `edge`; `edgeCompensation` deprecated                                                                  |
| Button                            | An uncontained ghost Button may need its icon or label aligned while retaining its interaction inset                                                                                                    | No current component projection  | Its transparent interaction padding can create the same alignment need                                                                                                                                                              | Exclude filled and bordered presentations; prove composition, focus/hover paint, logical direction, and unchanged defaults; obtain owner approval                                                                                                                                                  | candidate only                                                                                                         |

`component:List` and `component:TabList` own the `edge` projections admitted by
this revision. `component:TabList` also owns the deprecation path of
`isFullBleed`. Button remains a candidate and cannot authorize
implementation; a future projection requires a component contract, evidence, and
the named owner's explicit approval.

This record adds no EdgeAlignment wrapper or new token vocabulary. Existing
container-padding participation remains the single host provider, and each
component contract owns its local retained inset and public projection.

### Corner geometry

A full-bleed child that reaches a rounded container's corner takes that corner,
so its own corner, its focus ring, and its fills follow the container's curve
instead of being cut by the container's clip. The container publishes its
corners through four inherited `--container-corner-*` variables, one for each
logical corner: `start-start`, `start-end`, `end-start`, and `end-end`, in the
order of the logical `border-radius` properties. A missing value means a square
corner.

A rounded host sets `--_container-radius` to the radius that draws its own
corner. When a theme styles the host's radius, the theme pipeline writes each
corner of that radius to the container's corner variables,
`--_container-radius-<corner>` for the four physical and the four logical
corners, on the host. The host clears those variables on its root, so a nested
host that the theme does not style publishes its own radius. The shared corner
publication reads them to set `--container-corner-*` (INV15).

A child that reads corners marks itself with `data-container-corner`. A
rounded container publishes its block-start corners only while a reader is its
first child, and its block-end corners only while a reader is its last child.
It publishes no corner while any reader sits deeper inside it, because such a
reader could take a corner it does not reach. A reader therefore takes a corner
only as the direct child of the container that publishes it.

| Host        | Published corners                                                                                                         |
| ----------- | ------------------------------------------------------------------------------------------------------------------------- |
| Card        | Its radius, each corner as the theme gives it. Its full-bleed child reaches under the border, so this is the outer radius |
| Dialog      | Its radius, each corner as the theme gives it; 0 when full screen                                                         |
| BottomSheet | None: its content keeps the grab bar's band at the top, so a full-bleed child never reaches the sheet's corners           |
| Every other | None                                                                                                                      |

A reader takes a corner only where its bleed reaches it. At each corner its
radius is the published corner less the padding it keeps on the block edge that
meets there, and never less than 0:

- Table's scroll region bleeds on a block edge only where its host publishes
  block bleed to it (Block-edge bleed, below). There it takes the full corner;
  every other corner is 0.
- A List with `edge="bleed"` keeps the host's block padding. Its first row takes
  the block-start corners less that padding when the list is its container's
  first child; its last row takes the block-end corners less the block-end
  padding when the list is the last child. With a header, the list's root is
  the container's child and the header sits above the first row, so only the
  last row can take a corner. Every other row corner is 0.

Reading corners is part of a component's bleed contract (INV3): a component
that does not consume bleed reads no corner, and standalone, inside a square
container, inside a wrapper element, or between other content every corner
resolves to 0. Popover, menus, and other surfaces that are not container
publishers are outside this geometry.

### Block-edge bleed

The `--container-padding-block-*` variables inherit through every element that
does not set them, plain wrappers and the unpadded edges of a Stack or Center included. A Table reads the block
padding it cancels from two other variables, `--_container-bleed-block-start`
and `--_container-bleed-block-end`, which follow the corner rule. Each padding
publisher sets them on the element that publishes its block padding:
`container()` (Card, Section, Dialog, BottomSheet's Content area, and Drawer),
ScrollableArea's content box, and each Layout region.

A publisher sets its block-start value to its block-start padding only while a
reader (`data-container-corner`) is its first child, and its block-end value to
its block-end padding only while a reader is its last child. It sets both to 0
while any reader sits deeper inside it. A Table therefore cancels block padding
only as the direct first or last child of the publisher. Inside a Stack or a
wrapper it keeps that padding, so it never pulls its parent short and never
overlaps the content after that parent. Inline bleed has no such rule: a
Table cancels the inherited inline padding wherever it sits.

`--_section-padding-propagated` is separate from the public
`--astryx-section-padding` property. The private value carries one ancestor
Section's explicit padding. An overlay can therefore drop ancestor geometry
without dropping the active theme's Section default.

## Boundaries and invariants

- **INV1 — Internal geometry is not theme API.** `--container-padding-*`,
  `--container-corner-*`, `--_container-bleed-block-*`, `--layout-padding-*`, and
  `--_section-padding-propagated` are implementation protocol. Themes use documented component properties instead of setting or
  depending on these names.
- **INV2 — Coupled publication paths stay coupled.** Where current source
  publishes geometry alongside a padding declaration—container lowering,
  Section's logical-edge overrides, explicit Layout-region padding, and
  full-bleed reset—the matching variable changes with that declaration. An
  automatic Layout-region edge publishes the padding it applies, except
  LayoutContent's content-width gutter (`component:LayoutContent` FR2).
- **INV3 — Bleed is opt-in and edge-specific.** A descendant escapes padding
  only when its component contract opts into bleed, and only on the edges that
  contract covers. The presence of an inherited variable does not make every
  descendant full bleed.
- **INV4 — Layout distinguishes outer and inner edges.** Named Layout regions
  apply outer inset where they touch the shell and inner inset where they meet
  another region. Slot presence and each region's explicit padding select the
  applied edge styles, and each region republishes the edge it applies (INV2).
- **INV5 — Section propagation has narrower authority than theme defaults.** An
  ancestor Section's explicit padding may propagate to nested Sections, but it
  does not replace the public theme property and does not cross an overlay
  boundary or a layout root.
- **INV6 — Overlay and layout-root boundaries terminate stale geometry.** The outermost styled
  overlay root zeroes `--container-padding-*`, `--container-corner-*`, and
  `--_container-bleed-block-*`, invalidates
  `--layout-padding-*` and `--_section-padding-propagated`, and leaves public
  theme properties intact. AppShell's root is a layout root: it applies
  Layout's `layoutReset`, which does the same and also resets the remaining
  Layout values, so a padded host outside AppShell changes no geometry inside
  it (`component:AppShell` FR18, `component:Layout` FR8).
- **INV7 — Composition keeps component ownership.** This protocol carries
  geometry only. Section variants, Layout region semantics, Toolbar behavior,
  Table structure, Divider presentation, and component theming remain with
  their component or family contracts.
- **INV8 — Participation is explicit.** Padding alone does not enroll a
  component. Stack and Center currently apply local padding without publishing
  this protocol, so descendants cannot assume full-bleed compensation there.
  On each edge they pad, they end the container padding their descendants
  inherit, so a descendant that bleeds stops at their content edge and never
  pulls by an outer host's padding.
- **INV9 — Edge compensation has two geometry owners, not shared tokens.** A
  participating host publishes only the padding currently available at each
  logical edge. A participating component owns the inset retained around its
  content and derives compensation from the same component-owned source as its
  applied padding. Neither side names or duplicates the other's theme tokens.
- **INV10 — The public vocabulary names intent.** `edge` names a component's
  edge treatment with the values `padded`, `flush`, `outset`, `bleed`, and the
  side-specific `outsetStart` and `outsetEnd` defined above. Each component contract states the edges a value applies to,
  its bounded geometry, and when content reaches the host line, and exposes only
  the values it admits. Omission means `padded`, or the default a holding
  container signals (INV16), except that an anatomy container keeps its
  documented omission behavior. `isFullBleed` remains for a
  surface whose public promise is to consume the full host inset without a
  content line of its own. `edgeCompensation` survives as List's deprecated
  alias of `edge="outset"` and in the released `endContentEdgeCompensation` of
  DialogHeader and DrawerHeader.
- **INV11 — Participation and host eligibility are explicit.** A new
  self-compensating row or surface requires a component contract and defaults to
  visually neutral host states. A component-specific contract may admit a bounded
  or clipping host only with evidence for that geometry. A host state whose
  published inset does not match its applied padding is ineligible until that
  conformance gap is fixed. Container publication alone never opts a child in,
  and arbitrary consumer CSS that changes a component's padding is outside the
  shared alignment guarantee.

- **INV12 — A corner reaches only a direct reader.** A rounded padding
  publisher publishes its corners from the radius that draws its own corner,
  on the element that publishes its padding. It publishes a corner only to a
  reader that is its first or last child at that block edge, and none while a
  reader sits deeper inside it. A reader takes a corner only where its bleed
  reaches that edge. Every other element publishes no corner. Block-edge bleed
  follows the same rule: a padding publisher gives a block edge's padding to a
  Table only when the Table is its first or last child at that edge, and none
  while a reader sits deeper inside it. An inherited `--container-padding-block-*`
  value alone never makes a Table bleed on a block edge (INV3, INV8).
- **INV13 — No edge value moves paint past the container's padding edge.**
  `outset` moves a component by the smaller of its own inset and the
  container's padding at each logical edge: when the container's padding is
  smaller than the component's own inset, `outset` stops at the container's
  padding edge. `bleed` moves it by the container's padding, so its paint
  reaches that edge exactly. A scroll viewport the component owns may reach
  that edge and no further. Decider: cixzhang, 2026-12-03 04:25:43 PT: "Yeah
  that constraint is good"; 04:26:03 PT: "It should not exceed container
  padding".

- **INV14 — An edge amount follows the item's own inset, never a spacing
  token.** An edge item moves by the inset its own padding sets at that logical
  edge, including a theme's padding override on its target (DEC-2), so the move
  follows density and themes. A container that aligns an item it holds moves
  that item by the item's own inset, capped at the container's padding where
  the container publishes it (INV13). `bleed` and the INV13 cap read the
  container's published padding (DEC-1). Decider: cixzhang, 2026-12-03 15:41
  PT: "The inner padding to clear is the button's". DialogHeader's and
  DrawerHeader's end slots are outside INV14; `module:Dialog/DialogHeader` FR6
  and `component:DrawerHeader` FR4 set their amounts.
- **INV15 — Corner radius flows only through the container's per-corner
  variables.** A host such as Card or Dialog publishes its corner radius to
  `--container-corner-*` at each logical corner from the container's
  per-corner variables, and a reader takes it from there (INV12); no
  component adds a component-specific radius variable. The theme pipeline writes a themed host
  radius to the container's corner variables (`--_container-radius-<corner>`),
  and the shared corner publication turns them into `--container-corner-*`
  (DEC-3). Card's and Dialog's radius entries carry the `corners` flag of
  `ComponentThemingDerivedVar`, which selects that write. The flag stays for
  compatibility with released theming metadata; no other component's entry
  uses it. Implementation gap: these component-specific radius variables exist
  today: `--_avatar-radius`, `--_banner-radius`, `--_button-radius`,
  `--_card-radius`, `--_chat-composer-radius`, `--_dialog-radius`,
  `--_dropdown-menu-radius`, `--_field-radius`, `--_hovercard-radius`,
  `--_popover-radius`, `--_segmented-control-radius`, SegmentedControl's
  `--_segmented-lens-border-*-radius` and `--_segmented-after-border-*-radius`
  corner variables, and List's `--_list-corner-*`. `--_card-radius` and `--_dialog-radius` are the released
  theming targets of Card's and Dialog's radius; each host sets
  `--_container-radius` from its own one and keeps no per-corner variable.
- **INV16 — A container that aligns its contents to its edge sets the default
  edge treatment of what it holds.** A container that aligns its contents to
  its edge tells each edge-treatment component it holds which default `edge`
  value to use, in the same `edge` values: a Toolbar's start slot signals
  `outsetStart`, its end slot `outsetEnd`, and a component that spans the row
  gets `outset`. Only the signalled edge reaches into the padding; in the
  start-slot case the end edge stays `padded`. Each component's default `edge`
  follows that signal, else `padded`. An explicit `edge` on the component
  always wins.
  Compensation is applied once, never by both the container and the
  component. Inside Toolbar's and Banner's slots a ghost or icon Button keeps
  its released alignment and has no `edge` prop (DEC-4).

INV14 gap: Banner and Toolbar move their edge items by spacing tokens or by the
container's padding rather than by each item's own inset, and TabList's edge
treatment does not follow a theme's `paddingLeft` or `paddingRight` on its tab,
or a `padding` shorthand whose left and right differ (`component:TabList` FR8
gap).

INV16 gap: Toolbar and Banner still compensate the marked items in their slots
themselves, and DialogHeader and DrawerHeader compensate their end slots on the
axes their `endContentEdgeCompensation` names; none of them signals anything, and a
container infers an item's position from its order in a slot. They move to the
signal only when every marked component moves together with no visual change.
DialogHeader's and DrawerHeader's end content is meant to compensate as one
unit rather than as individually compensated buttons; it uses
`endContentEdgeCompensation`, which stays (DEC-4).

## Current-state impact

- **BottomSheet corners.** BottomSheet publishes no corner: its grab-bar band
  sits above the content, so no content child meets the sheet's corner.

## Change coupling

- Changing a publisher's padding precedence, logical edges, or container vars
  updates its declarations and the matching bleed/alignment evidence together.
- Adding a protocol participant identifies whether it publishes, consumes, or
  resets geometry and adds a focused cross-component regression before its
  contract relies on that role.
- An edge-compensation host publishes actual available inset per logical edge;
  it does not publish a token choice or infer a child's retained padding.
- Adding an edge-compensation feature causes no visual regression: every
  default looks as it did before the feature, except where a record states the
  change, such as a themed tab padding moving TabList's selected indicator
  (`component:TabList` FR8) (DEC-4).
- A component exposing an edge treatment uses `edge`, or `<anatomy>Edge` for an
  anatomy container, declares only the values it currently supports, and keeps
  its effective inset and compensation on one derived source. Adding another
  value requires per-edge, asymmetric, zero-padding, RTL, and theme-override
  evidence.
- Moving an existing compensation or full-bleed API to `edge` preserves the old
  name as a deprecated alias through its approved compatibility window, moves
  maintained examples to `edge`, and tests both paths before removal.
- Changing `container()` or the public-to-private padding lowering reviews Card,
  Section, Dialog, BottomSheet, Layout regions, and overlay behavior together.
- Changing a rounded publisher's radius source, or adding a rounded publisher
  or a corner reader, updates the corner publication, the reader mark, and the
  corner evidence together (INV12). A new rounded publisher's theme radius
  expands to the container's corner variables, never to corner variables of
  its own (INV15).
- Adding a padding publisher applies the block-edge bleed publication on the
  element that publishes its block padding, and adds block-bleed evidence for a
  Table as its direct child (INV12).
- Changing overlay hosting or adding an overlay root or layout root verifies
  that stale page geometry stops at the new boundary without suppressing public
  theme values.
- A component other than BottomSheet that wants a new public full-bleed mode or
  padding prop follows its component/family API review; this architecture does
  not authorize that API. `component:List` owns List's `edge` projection,
  including its full-bleed `bleed` value, and `component:TabList` owns
  TabList's `edge` projection and its migration. This record does not
  authorize another component projection.

## Owning code

- `packages/core/src/Layout/container.stylex.ts` — lowers container theme and
  explicit padding into internal geometry.
- `packages/core/src/Layout/containerCorners.stylex.ts` — holds the one corner
  publication rounded hosts share; the package does not export it.
- `packages/core/src/Layout/containerBlockBleed.stylex.ts` — holds the one
  block-edge bleed publication padding publishers share; the package does not
  export it.
- `packages/core/src/Layout/paddedEdgeReset.stylex.ts` — the reset Stack and
  Center apply on each padded edge, which ends the container padding their
  descendants inherit (INV8); the package does not export it.
- `packages/core/src/privateAttributes/scrollHost.stylex.ts` — owns the private
  scroll-host attribute a Card with a set height carries (`scrollHostProps`)
  and the sticky-edge styles TableHeader and TableFooter read from it
  (`stickyEdgeStyles`), which take back the host's container padding at a
  stuck section's edge (`module:Table/useTableStickySections` FR4); the package
  does not export it.
- `packages/core/src/Layout/scrollHost.stylex.ts` — the scroll host's marker;
  the package does not export it.
- `packages/core/src/Layout/padding.stylex.ts` — owns public spacing-step maps,
  logical-edge setters, Section propagation, and the overlay reset.
- `packages/core/src/Layout/edgeCompensation.internal.stylex.ts` — every
  component's edge-compensation styles (slot compensation and the `edge`
  treatments) come from this one internal module, which the package does not
  export (DEC-5).
- `packages/core/src/Layout/edgeCompensation.stylex.ts` — the public subpath;
  it keeps `edgeCompSlot` for compatibility and draws on the internal module.
- Card, Section, Dialog, BottomSheet, Drawer, ScrollableArea, and Layout region
  implementations — publish their current geometry.
- Section, ScrollableArea, Layout, Divider, Table, TabList, List, Toolbar, and
  DialogHeader implementations — consume the current geometry for bleed or
  alignment.
- TabList and List lower their `edge` projections. `component:TabList` and
  `component:List` define their local padding, row/strip geometry, and private
  propagation.
- Card and Dialog implementations — set `--_container-radius` to their radius
  and clear the container's corner variables on their root, for the shared
  corner publication.
- `packages/core/src/theme/generateThemeRules.ts` and
  `packages/core/src/theme/derivedVarRegistry.ts` — write a themed Card or
  Dialog radius to the container's corner variables.
- Table and List implementations — mark themselves as readers and take the
  corners they reach.
- Overlay roots — apply the reset at the visual boundary.
- `packages/core/src/AppShell/AppShell.tsx` — applies Layout's `layoutReset` at
  the shell's root.

DEC-5 gap: the public `Layout/edgeCompensation.stylex.ts` defines
`edgeCompSlot` itself.
List, ListItem, DialogHeader and DrawerHeader define their own
compensation styles; Divider, Section, ScrollableArea, Table and Layout define
their own full-bleed margins; and Toolbar, Banner and TabList define some
beside the public module's.

## Deciding specs

- `spec:AST-002/DEC-1` and `spec:AST-002/DEC-2` require the caller-owned
  opt-in and its name to describe a dependable result rather than the margin or
  token mechanism.
- `spec:AST-025/DEC-2` and `component:ScrollableArea/FR5` establish the
  contrasting full-bleed contract: ScrollableArea consumes the full inherited
  inset only through explicit `isFullBleed`, with no content line of its own to
  keep. List's `edge="outset"` cancels at most its own Item inset and may stop
  inside the container padding. TabList's `edge="outset"` keeps its box and
  divider on the content line and moves its edge tabs by their own inset,
  capped at that padding (`component:TabList/FR7`). List's
  `edge="bleed"` and TabList's `edge="bleed"` consume the full host inset with
  their paint, and their content lands on the host line, or further in by the
  difference when the host inset is smaller than their own.

### DEC-1 — Edge values read their amounts from internal padding references

**Reference:** `architecture:container-padding/DEC-1`

**Decider:** cixzhang, 2026-12-03 04:24:57 PT: "padded no edge compensation, outset minus the inner padding and this needs to work by internal padding reference not just spacing vars, full bleed is minus the container padding via container internal var"

Every edge-compensation API reads its amounts the same way, so each one can be
reasoned about from one rule:

- `padded` applies no edge compensation.
- `outset` moves the component by its own inline padding, the inset its
  applied padding derives from, so the move follows density and theme
  overrides (DEC-2, INV14).
- `bleed` moves the component by the container's padding, read from the
  container's published padding variable for that logical edge.

INV13 caps both moves at the container's padding edge. List rows read Item's
inline inset (`component:List/FR4–FR5`), and TabList's edge tabs read each
tab's own inset (`component:TabList/FR1`, `FR7`, `FR8`).

Rejected: an amount taken from a spacing token, because the amount must follow
the component's own themed inset; an uncapped `outset`, because its paint would
run past the container.

### DEC-2 — A theme's padding override sets the component's edge inset

**Reference:** `architecture:container-padding/DEC-2`

**Decider:** cixzhang, 2026-12-03 04:54:29 PT: "Hmm this setting seems bad"; 04:54:46 PT: "We should not have it in themes"; 04:55:28 PT: "The pattern should be that we set an internal only var on tab list side based on the passing, then passing adjustments on theme side should be expanded into the internal var"; 2026-12-04 10:18 PT: "inlineSides -- no new param"

"Passing" in the owner's words means padding; the first two quotes reject a new
theme-authoring member for the inset.

A theme's padding on a component's target also sets the inset that the
component's edge treatment uses at its start and end edges, so an edge item
moves by the padding the theme gave it (INV14). A component whose edge parts are
separate targets follows each part's own padding: a theme's `paddingInline` on
`tab` or `tab-menu` also sets the edge tabs' start and end insets
(`component:TabList/FR8`). No public theme-authoring name or new authoring
field is added.

Rejected: a new theme-authoring member that names the per-side inset, because
the ordinary padding override already carries it.

### DEC-3 — A host's corners use the container's corner variables

**Reference:** `architecture:container-padding/DEC-3`
**Decider:** `cixzhang`, `2026-12-04 05:43 PT`

> "Why do we need per Dialog and card? Couldn’t ee only expand container
> radius to each corner and use that? Remove the per host internal vars and
> use the container vars. We should write into the container spec that no
> other component specific bars should be added"

A theme that gives a Card or a Dialog corners of different radii reaches the
full-bleed child through one set of container corner variables, so every
rounded host shares one path and no host keeps corner variables of its own
(INV15).

Rejected: corner variables for each host, which the theme pipeline wrote and
each host copied into the container's variables.

### DEC-4 — A container sets the default edge treatment of what it holds

**Reference:** `architecture:container-padding/DEC-4`

**Decider:** cixzhang, 2026-12-04 10:26:37 PT: "Okay thinking about this, it changes toolbar behavior. So what I would expect to avoid breaking is thte toolbar provides some context for the tablist's defauly edge compensation. I think we have this pattern which might be in the edge compensation spec"; 10:29:17 PT: "tablist default shoudln't change"; 10:31:27 PT: "hmm shouldn't it just be: * toolbar tells tablist it shoudl edge compensate via context * tablist adjusts it default based on context * callsites can change the edge compensation however on tablist"; 10:34:33 PT: "This is the pattern we should spec and apply in the right governing spec"; 10:35:16 PT: "normally edge compensation should provide a position as well. Not sure if that's already in the pattern"; 10:39:33 PT: "I'm thinking it shoudl be part of edge, like "outset-start" or "startOutset" depending on what convention looks like"; 10:40:15 PT: "I think that would solve Kenton's second issue probably if toolbar just sets start outset instead of outset"; 10:41:28 PT: "okay go with sugestion"; 10:44 PT: "Let's skip deprecating this for now"; 10:45:31 PT: "That one is harder because what it really should be is a single edge compensation container not individually compensated buttons"; 10:43:27 PT: "so my expectation is: tablist gains outset, outsetStart, outsetEnd options for the edge prop / toolbar -- does current compensation only affect tablist? I imagine we also have button offsets for ghost? In this cases, we may not be able to change the default unless we update all other components that need edge compensation within the toolbar. / Priciple is when we make these changes let's not have visual regressions for just adding new edge compensation features"

A container that aligns its contents to its edge tells an edge-treatment
component it holds which default treatment to use and which logical edge it
sits against; the component's default follows, and a caller's explicit `edge`
wins (INV16). Adding an edge-compensation feature causes no visual
regression, except where a record states the change (TabList FR8's themed
indicator inset), so a container adopts the signal only when every component it
compensates moves together with no visual change; until then a default TabList
in a Toolbar looks as it does today, and an opted-in `edge` is applied once. The signal is an `edge` value, so a
side-specific value names the edge: `outsetStart` in a start slot, `outsetEnd`
in an end slot. Only that edge reaches into the padding.

Rejected: a host that publishes its alignment for children to read on their
own, because the container knows the position and the child's default must not
change outside it; a new `edge` prop on Button, which is new public API.

### DEC-5 — Edge compensation moves an item into the padding by its own inset

**Reference:** `architecture:container-padding/DEC-5`

**Decider:** cixzhang, 2026-12-04 10:19:22 PT: "spec the bheavior not the implementation for this"; 10:20 PT: "so the spec should not describe implementation in detail only intended behavior and the spec for edge compensation is generic not specific to tablist. his main points are only valid if the spec wording blocks real fixes for tablist"; 10:24:06 PT: "edge compensation shoudl be straightforward, just megative margins defined by css vars, anything more complex needs a closer look"; 10:45:59 PT: "For our spec it might be that we need to create a single .stylex file to govern edge compensation mechanisms"

An edge item reaches into its container's padding by its own inset, capped at
that padding (INV13, INV14). The simple form is a negative margin read from the
container's published values; a more complex technique needs its own review.
This record and the component records state the resulting behavior, not the
technique, and the rule is the same for every edge-treatment component. Every
edge-compensation mechanism comes from one internal module (Owning code).

Rejected: records that prescribe a component's internal mechanism, because a
real fix may need another technique with the same result.

## Verification

| Invariant                  | Evidence                                                                                                                                                                                                                              | Failure signal                                                                                                                                                                                                                                                                           |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| INV2, INV5                 | `Section.test.tsx` per-edge and nested-propagation tests                                                                                                                                                                              | A per-edge prop leaves a stale geometry variable, or nested Sections lose the shipped propagation order                                                                                                                                                                                  |
| INV2, INV3, INV8           | `ScrollableArea.test.tsx` padding and full-bleed tests                                                                                                                                                                                | The content box publishes inset different from its applied padding, or the viewport escapes inherited padding without explicit full bleed                                                                                                                                                |
| INV8                       | `StackInheritedPadding.interaction.browser.spec.ts`: a full-bleed Divider in a padded Stack, and in a padded Center, in a Card spans that Stack's or Center's content box                                                             | A full-bleed Divider in a padded Stack or Center reaches past its content box by an outer Card's padding                                                                                                                                                                                 |
| INV4                       | Layout source review plus `Layout.test.tsx` and `LayoutSlots.test.tsx`; `nestedPadding.test.tsx` and the region audit specs (`LayoutPanelAudit`, `LayoutContentAudit`, `LayoutHeaderAudit`, `LayoutFooterAudit`) for published values | Slot presence stops selecting the shipped applied outer/inner edge styles, or a region republishes an edge that differs from the padding it applies                                                                                                                                      |
| INV2                       | `BottomSheetPanel.test.tsx` padding tests                                                                                                                                                                                             | The Content area publishes an inset that differs from its applied padding on any edge but the block start, its block start publishes more than the padding past the grab bar's band, or the `padding` prop or theme `padding` does not reach it                                          |
| INV6                       | `overlayPaddingReset.test.tsx`                                                                                                                                                                                                        | An overlay inherits page inset, loses its theme's Section padding, or lets ancestor Section propagation cross the boundary                                                                                                                                                               |
| INV5, INV6                 | `AppShellLayoutRoot.interaction.browser.spec.ts` and the `AppShell.test.tsx` "AppShell layout root (FR18)" suite                                                                                                                      | AppShell's regions inside a padded Card, Section, or Layout differ from its page-root render, or a reset value or context leaks into the shell                                                                                                                                           |
| INV3, INV7                 | `Layout/__tests__/edgeCompensation.test.tsx` plus component tests                                                                                                                                                                     | An unmarked child is compensated, or marked edge content loses direct-child discoverability                                                                                                                                                                                              |
| INV9, INV10                | `List.test.tsx` plus real-browser geometry evidence                                                                                                                                                                                   | The header moves; a row reads the wrong logical edge, diverges from themed/density padding, applies the wrong bounded movement, or loses paint inset                                                                                                                                     |
| INV10, INV11               | `TabList.test.tsx` plus the `FullBleedGeometry` and `EdgeOutsetGeometry` story play functions in real Chromium                                                                                                                        | Host-inset consumption under `bleed`, the content-line box and rail and the unclipped edge-tab paint under `outset`, Toolbar start-slot parity, bounded content movement, divider span, interaction, focus, overflow, scroll controls, theme tab insets, or indicator geometry regresses |
| INV16, DEC-4               | `TabList.test.tsx` and `Toolbar.test.tsx` plus real-browser evidence: a default TabList standalone and in a Toolbar's start and end slots, and a TabList with an explicit `edge` in a Toolbar                                         | A default TabList in a Toolbar that looks different from today, an explicit `edge` that loses to the container's default, or a TabList compensated by both the Toolbar and itself                                                                                                        |
| INV13, INV14, DEC-1, DEC-2 | `List.test.tsx` and `TabList.test.tsx` plus real-browser geometry evidence with the host inset smaller than, equal to, and larger than the component's own inset, and a theme padding override on the component's target              | An `outset` or `bleed` row or edge tab paints past the host's padding edge, or an `outset` move ignores a theme padding override or reads a spacing token                                                                                                                                |
| INV3, INV12                | `ContainerCorners.a11y.chromium.spec.ts`                                                                                                                                                                                              | A Table or bleeding List row that is a Card's or Dialog's first or last child stays square, or its ring is cut at the corner; or a reader between other content, inside a wrapper, past the container's padding, or below a BottomSheet's grab bar rounds                                |
| INV15                      | `generateThemeRules.test.ts` "a radius of each corner" suite, `derivedVarRegistry.test.ts`, and `ContainerCorners.a11y.chromium.spec.ts` themed-corner stories                                                                        | A themed Card or Dialog radius writes a host-specific corner variable, misses a container corner variable, or a menu radius writes corner variables; or a table in a themed Card or Dialog does not take each corner as the host draws it                                                |
| INV3, INV8, INV12          | `ContainerBlockBleed.a11y.chromium.spec.ts`                                                                                                                                                                                           | A Table that is a Card's, Section's, or Dialog's only child stops short of a block edge; or a Table inside a Stack in a Section or Card cancels block padding, or the content after that Stack overlaps the Table                                                                        |

The List evidence must cover each `edge` value in its neutral root and in each
bounded host List admits (Card, Section, Dialog, BottomSheet), with the optional
header, interactive and static rows, all densities, a theme
`item.paddingInline` override, LTR and RTL, host inset smaller than/equal
to/larger than Item inset, uniform/asymmetric/zero/missing container padding,
hover/selection paint geometry, and a swiped row under `outset` and `bleed`. TabList uses its separately scoped evidence; Buttons, menu rows, and
toolbar items are not admitted or verified by List's evidence.
