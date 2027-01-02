---
schema_version: 1
template_version: 1
kind: architecture
id: architecture:layer-runtime
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-08-30
owners: [cixzhang, imdreamrunner]
applies_to:
  [
    packages/core/src/AppShell/AppShell.tsx,
    packages/core/src/DateTimeInput/DateTimeInput.tsx,
    packages/core/src/Layer/,
    packages/core/src/Popover/,
    packages/core/src/Dialog/,
    packages/core/src/Drawer/,
    packages/core/src/DropdownMenu/,
    packages/core/src/ContextMenu/,
    packages/core/src/Tooltip/,
    packages/core/src/HoverCard/,
    packages/core/src/Toast/,
    packages/core/src/CommandPalette/,
    packages/core/src/hooks/useFocusTrap.ts,
    packages/core/src/hooks/useMenuHover.ts,
  ]
verified_by:
  [
    packages/core/src/Layer/useLayer.test.tsx,
    packages/core/src/Layer/layerViewportInset.test.ts,
    packages/core/src/Layer/unfoldedDuoInset.test.tsx,
    packages/core/src/Layer/layerViewportInset.consumer-build.test.mjs,
    packages/core/src/Layer/useLayerKeyboardClearance.test.tsx,
    packages/core/src/Layer/LayerProvider.test.tsx,
    packages/core/src/Layer/toastHost.test.tsx,
    packages/core/src/Layer/toastHost.lateRegistration.test.tsx,
    scripts/layer-toast-bundle.test.mjs,
    packages/core/src/Layer/layerHost.test.ts,
    packages/core/src/Layer/anchorName.test.ts,
    packages/core/src/Layer/useLayerDismissal.test.tsx,
    packages/core/src/Layer/layerClickBoundary.test.tsx,
    packages/core/src/Layer/layerDismissalInvariants.test.tsx,
    packages/core/src/Layer/layerExitCopy.test.ts,
    packages/core/src/Layer/presentationHold.test.tsx,
    packages/core/src/Layer/__tests__/layerExitCopy.interaction.browser.spec.ts,
    packages/core/src/Layer/layerEntranceSide.test.ts,
    packages/core/src/Layer/alignItemWithAnchor.test.ts,
    packages/core/src/Popover/popoverSurfaceMotion.test.ts,
    packages/core/src/Layer/__tests__/LayerEntranceSide.interaction.browser.spec.ts,
    packages/core/src/Popover/__tests__/PopoverTouchMotion.interaction.browser.spec.ts,
    packages/core/src/Popover/Popover.test.tsx,
    packages/core/src/DropdownMenu/DropdownMenu.test.tsx,
    packages/core/src/ContextMenu/ContextMenu.test.tsx,
    packages/core/src/DropdownMenu/DropdownMenuSubMenu.test.tsx,
    packages/core/src/BottomSheet/BottomSheetSwitcher.test.tsx,
    packages/core/src/CommandPalette/CommandPalette.test.tsx,
    packages/core/src/hooks/useFocusTrap.test.tsx,
    packages/core/src/hooks/useMenuHover.test.tsx,
    packages/core/src/Toast/ToastViewport.test.tsx,
    packages/core/src/Toast/ToastViewport.modalHost.test.tsx,
    packages/core/src/Tooltip/__tests__/TooltipClosedTriggerAnchor.interaction.browser.spec.ts,
    packages/core/src/Layer/gestureCounter.test.ts,
    packages/core/src/Layer/outsidePress.test.ts,
    packages/core/src/Layer/outsidePanClaim.test.ts,
    packages/core/src/Layer/__tests__/LayerPanLightDismiss.interaction.browser.spec.ts,
    packages/core/src/Layer/__tests__/LayerPressTransform.interaction.browser.spec.ts,
  ]
deciding_specs: [spec:AST-038, spec:AST-059]
---

# Layer runtime

<!-- review-applicability:v1 -->

```json
{
  "scope": "global",
  "triggers": {
    "layering": [
      "INV2",
      "INV5",
      "INV6",
      "INV7",
      "INV11",
      "INV12",
      "INV13",
      "INV14",
      "INV15",
      "INV16",
      "INV17",
      "INV18",
      "INV20",
      "INV23"
    ],
    "layout": ["INV3", "INV11", "INV12", "INV23"]
  }
}
```

This record describes the layer runtime shipped on current `main`, except
INV1, INV14, INV15, and INV17, which state required hosting or ownership the
runtime does not yet meet; their gap lines and Current gaps list where it falls
short. Other accepted but unimplemented
changes live in `spec:AST-003`; they are not current architecture.

## Purpose

Layered UI must escape clipping, stay positioned against its anchor (the
trigger unless a separate anchor is named), preserve
nearby theme and writing context, and reconcile browser-owned visibility with
React state.

This record separates DOM hosting, browser top-layer promotion, positioning, and
current dismissal plumbing. A component does not inherit every behavior merely
because it uses one of those mechanisms.

## System model

### Browser hosts and corrective portals

A browser host determines whether and how a surface enters the browser's top
layer:

- `popover="auto"` provides native top-layer promotion, light dismissal, close
  requests, and the browser's auto-popover stack;
- `popover="manual"` provides top-layer promotion without native light dismissal
  or auto-popover exclusivity;
- `dialog.showModal()` provides a native modal boundary, backdrop, inert outside
  content, and platform close requests;
- `dialog.show()` provides a non-modal dialog in its containing context; and
- ordinary DOM rendering provides none of those browser guarantees.

A React portal changes DOM placement. It is not itself a top-layer host and
cannot use `z-index` to outrank a native modal dialog.

A layer whose anchor sits in a closed `<dialog>` that renders opens at once
when a press opens it, and otherwise after the next commit (a dialog shown in
that commit's effects is open by then); one whose dialog is not rendered waits
until it renders. Focus containment counts the focusable content of a closed
`<dialog>` that renders.

`useLayer` keeps a context layer at its JSX position when that position is safe.
When parsing, interactive-content, or inline-formatting constraints make that
position unsafe, it mounts in the layer host of the nearest owner above its
outermost unsafe ancestor, within its nearest `<dialog>`, so opening the layer
adds no element of its own to the content around its trigger and never lands
inside a link or control the walk escaped. The owners are every `Theme` and
`MediaTheme` scope (`architecture:theme-application`), every layer root
`useLayer` renders, and the Dialog, Drawer, BottomSheet, and Lightbox surfaces.
A layer host is one empty element with `display: contents`, so it creates no
box of its own, rendered from its owner's first render and never removed while
the owner is mounted. A scope owner renders its host as the sibling right after
its scope element, carrying that element's scope attributes and styles, so the
content inside the scope keeps its children and the host takes the scope's
tokens, inherited values, and color scheme. A surface owner renders its host as
the last child of the surface's own element, after the element that holds its
content. With no owner above it, a layer mounts in one document host, appended
to its document's `body` the first time a layer needs it and kept for the
document's life. A layer in a host inherits from the host's owner, not from the
elements between that owner and its trigger, so app custom properties and
inherited values set there do not reach it.

A `<dialog>` bounds the search: a layer inside one mounts in the host of the
nearest owner above its outermost unsafe ancestor inside that dialog, and with
no such owner, beyond its outermost unsafe ancestor within that dialog, so it
stays in the dialog's modal top layer.

A layer stays beyond its outermost unsafe ancestor within its nearest
`<dialog>` when its Tab order depends on the browser ordering it after its
invoker, and the browser does not do that or the invoker cannot be passed. Its
Tab order depends on it when Tab reaches its controls from the trigger in page
order, as for a HoverCard, a `'pageOrder'` popover (`spec:AST-116` FR12),
Carousel's control overlay (`component:Carousel` FR1–FR2), or Tokenizer's
collapsed field (`component:Tokenizer` FR3). The
browser does not do it when the runtime's popover-source check answers no,
which it also does without the Popover API (`spec:AST-116` accepts DOM order
there); an invoker that is not an HTML element, such as an SVG icon trigger,
cannot be passed. Every other layer moves in every browser: one the runtime
moves focus into and holds, a `'contain'` popover such as DateInput's calendar
or BaseTypeahead's dialog-role menu; one whose list keeps focus in its field
through `aria-activedescendant`, such as BaseTypeahead's list, DateTimeInput's
time list, or ChatComposerInput's trigger menu; and one with no control in the
Tab order, such as a Tooltip or a keyboard hint.

A persistent `<template>` marker preserves the intended position so the host can be
resolved again when the render call moves. A layer kept near its trigger keeps
live CSS custom-property inheritance from its nearest safe ancestor; direction
and writing mode are copied only when the portal would otherwise lose them. A copied direction also goes on the
layer's `dir` attribute, so `:dir()` inside the layer agrees with its layout.
When the caller's own style sets a direction, that style wins and no `dir` is
added.

A normal React portal retains React context. `architecture:theme-application`
owns Theme provider behavior; this record owns where a layer's DOM is hosted.

### Positioning

`useLayer` has three positioning modes:

- **context / anchor:** the anchor (the trigger unless a separate anchor is
  named) receives a unique CSS `anchor-name`; the
  surface receives `position-anchor`, logical insets that call `anchor()`,
  and ordered fallback positions;
- **context / custom:** the anchor and `position-anchor` relationship remain,
  while the caller owns geometry, fallback, offset, and direction handling.
  Core's anchored hint (`hooks/anchoredHint.tsx`, reorder mode's hint and the
  keyboard hint) uses this mode with no fallbacks: it shifts back inside the
  viewport at the inline end, and near the viewport's bottom it does not flip
  above its anchor and can sit partly off screen. In Firefox, the anchored hint
  (the keyboard hint and reorder mode's hint) in a right-to-left layout lands
  far from its anchor (INV5 gap); and
- **fixed:** the caller supplies viewport `x` and `y` coordinates and receives no
  CSS-anchor geometry.

Anchor names form a list so several layers may share one anchor without
clobbering one another. Standard placement uses logical inset properties with
`anchor(inside)` and `anchor(outside)`, and `self-*` alignment, so inherited
direction controls RTL behavior. Insets resolve against the viewport itself.
A position area is not used: it grows to include an anchor that runs past the
viewport, so a layer placed in one could fit there while it left the screen.
On the placement axis, the inset on the anchor side meets the anchor's far
edge and the other inset meets the viewport edge. On the alignment axis, an
aligned layer's inset meets its anchor's edge and a centered layer spans the
viewport with `anchor-center`. Every anchored placement can flip across either
axis, except a post-adjusted one (Post-adjust, below), which takes no
fallback; a flip mirrors the insets, margins and self alignment together.
Clearance is applied to both edges of the placement axis so a flip retains the
gap.

INV5 gap: in Firefox, a side-placed or centred anchored layer whose direction
differs from the document root's can land away from its anchor on the inline
axis, because both of its inline insets are set, and an anchored hint (the
keyboard hint or reorder mode's hint) in a right-to-left layout lands far from
its anchor. A start- or end-aligned layer above or below its trigger lands
beside it. Firefox is in the full-support tier (`spec:AST-013` FR1, FR5), so
this is a gap in that tier, not a reduced-support case.

INV21 gap: in Firefox, after a scroll of the page or of a container around the
trigger, a layer that its own option places from its anchor at its block-start
edge, with a block-end inset that is not `auto`, lands one scroll distance
from its trigger. A layer below its trigger is placed that way: its block-end
inset meets the viewport edge, so that content taller than either side stays
inside the viewport (`spec:AST-059` FR4). For example, a DropdownMenu or a
MoreMenu in a scrolled list can open far above its trigger or off screen, and
a submenu flyout aligned to its row's top takes the same pair of insets.
Separately, after such a scroll, a tall Tooltip fitted to the room above its
trigger on a phone takes the wrong size and position. A layer above its
trigger at its own size, and a menu flipped to its other side, land beside
their trigger. Chromium and WebKit resolve every inset against the scrolled
anchor. As with the INV5 gap, Firefox is in the full-support tier.

INV21 gap: in Chromium, a trigger inside SVG `<foreignObject>` cannot be a
CSS anchor, so an anchored surface for it opens at the viewport corner.

Layer fallbacks in Chromium before 135 try no flip; `spec:AST-059` FR4 records
that gap.

#### Viewport inset

`spec:AST-059` owns every observable viewport-inset rule of an anchor-mode
layer, except a Typeahead popup's later list (`spec:AST-092` FR6):
the gutter (FR1), the caps (FR2, FR3), the fallback orders and the scroll-stop
re-placement (FR4, DEC-7, DEC-8, DEC-11), the off-screen anchor (FR5), the
app-declared inset (FR6), what consumers inherit (FR7), the settled first
frame (FR8) and the software keyboard's cap (FR9, FR10). This section records
only how the runtime implements them; where it and AST-059 differ, AST-059
decides (`architecture:knowledge-contracts` INV2).

- **Inset transport.** `LayerProvider` publishes its `inset` through context;
  `useLayer` writes it inline on the layer element as
  `--astryx-layer-inset-<logical-edge>`, and the toast viewport writes the same
  properties on itself. Context, not CSS inheritance, carries it, so a
  corrective portal cannot lose it; with no provider every property reads
  `0px`. A hand-written property is an unsupported escape hatch.
- **One definition.** `Layer/layerViewportInset.stylex.ts` holds the gutter and
  cap expressions. The gutter is a margin, so the margin box is what must fit a
  position option. Flip tactics swap insets, margins and self alignment
  together.
- **Unfolded iPhone Duo.** On an unfolded iPhone Duo, Safari reports a top
  safe-area inset while its compact bar shows, although the page already starts
  below that bar. Core's private flag `--_is-unfolded-duo` is `1` only under the
  media query that matches that state, where the viewport has the unfolded
  display's shape (between 7:10 and 19:10, width to height, in either
  orientation) on a reported device of the Duo's size (`(min-aspect-ratio: 7/10)
and (max-aspect-ratio: 19/10) and (min-device-width: 440px) and
(max-device-width: 700px) and (min-device-height: 600px) and
(max-device-height: 700px)`, which uses the deprecated `device-width` and
  `device-height` features), and `0` elsewhere.
  `Layer/unfoldedDuoInset.stylex.ts`, a Core module that is not exported, holds
  the definition of that query and of the scaled top inset,
  `env(safe-area-inset-top) × (1 − flag)`, which the five surfaces import. The
  layer gutter in `Layer/layerViewportInset.stylex.ts` repeats the inset in its
  own value, because StyleX allows only static values in its constants, and
  `layerViewportInset.test.ts` keeps the two equal. Each surface that clears the
  top safe-area inset (the layer's top gutter, the toast viewport, the
  full-screen Dialog, and AppShell's header region and sidenav-only top bar)
  sets the flag on its own element and reads that scaled inset. The flag scales
  only a reported top inset, so where the unfolded Duo reports none, as in a
  full-screen web view with the status bar at the side, it removes nothing. No
  theme or app sets the flag. Review it at each iOS major release, and remove it
  when Safari on the unfolded Duo stops reporting a top inset under the compact
  bar, or stops reporting the cover screen as the device.
- **Fallback lists.** The slide options are named `@position-try` rules
  (`Layer/layerSlideRules.ts`) in one static style sheet the runtime installs
  in the layer's document head before first paint, never inside or beside the
  layer. A layer that keeps its anchor clear carries the combined list from its
  first frame; Chromium tries at most five options, so that list replaces the
  standard one.
- **Scroll-stop re-placement.** The runtime listens for `scrollend` (or 150 ms
  with no `scroll` where it is missing) on the window's input stream and on
  each shadow root along the anchor's flat-tree path, because `scroll` and
  `scrollend` are not composed; a `scroll` only cancels a pending check or
  arms the timer. The re-placement takes the layer out of rendering for one style read in the
  same task; `Layer/preserveAnimations.ts` restores the
  CSS animations and transitions that reset cancels. The watch starts in
  `show()` and stops in every hide path (a hide, the browser's own close, and
  a show that moves the layer to another trigger during that close) and in
  the runtime's unmount cleanup, beside the outside watch; it has no Effect
  of its own. It reads the layer element when it fires, so a layer element
  swapped in while the layer is open needs no new watch.
- **Event-driven reads.** The runtime reads a layer's box for the entrance
  side, once after a show or an open remount, for the software keyboard's cap,
  for a post-adjust (below) and for the exit copy. Nothing observes the layer
  or its anchor to place it while it is open, except a post-adjusted layer's
  own block size.

#### Post-adjust

A layer owns its placement, its scroll-stop re-placement and every adjustment
of its layout (DEC-1). A caller that needs one further adjustment of an
anchored layer, such as lining up an inner item with the trigger, asks the
runtime for it through the post-adjust signal; the caller computes, the
runtime reads and writes.

- **Post-adjust signal.** `useLayer`'s internal `postAdjust` option takes a
  `LayerPostAdjust`: a `start(layer, anchor, latest)` that returns a stop,
  where `latest` returns the caller's current `postAdjust`. `useLayer`
  keeps only that option, one Effect that starts it after the commit that
  opens an anchored layer and calls its stop when the layer closes or
  unmounts, and the adjustment notification (below).
  `Layer/postAdjust.ts` is the runtime's opt-in post-adjust code, loaded only
  by a caller that adopts it, so a page with no post-adjusted layer loads
  none of it. Its `postAdjustLayer(getTarget, adjust)` returns the option:
  `getTarget` names one element inside the layer, and `adjust` is the
  caller's computation. Once the commit's other layout effects have run, such
  as a list that scrolls its selected row into view, and still before the
  first paint, it reads the layer's block size and the target's block-start
  edge and block size inside the layer. It reads layout offsets, so no
  transform changes them, and it subtracts every scroll between the target
  and the layer. It passes them to `adjust` as `layerBlockSize`,
  `targetBlockStart` and `targetBlockSize`. `adjust` returns a distance from
  the layer's block-start edge, or null; it reads nothing and writes nothing.
  `postAdjust.ts` writes that distance and the layer's block size as private
  custom properties on the layer, with the post-adjusted placement that reads
  them, and then gives the entrance its side. After that first read it starts
  its own resize observation of the open layer and reads again each time the
  layer's block size changes. Each read, the first and each block-size one,
  takes `getTarget` and `adjust` from `latest()`, so an option the caller
  rebuilds while the layer is open, such as one for a new selected row,
  applies at the next read. When `adjust` returns null, or the target is
  missing or outside the layer, it removes those properties and the
  post-adjusted placement, so the layer keeps its own placement. The stop
  ends the resize observation and removes them too. A layer element swapped
  in while the layer is open takes the post-adjustment over: the popover ref
  callback's replacement path stops it on the old element and starts it on
  the new one, as it moves the outside watch, so no element keeps an
  adjustment it no longer needs (`architecture:react-component-runtime`
  INV6). The scroll-stop watch needs no move because it reads the layer
  element when it fires. `usePopover` passes the option through.
- **Post-adjusted placement.** While `adjust` returns a distance,
  `postAdjust.ts` writes the placement on the layer and CSS places the layer
  on its block axis: `inset-block-start` is `clamp(<block gutter>, calc(anchor(center) -
<distance>), calc(100% - <layer block size> - max(<block gutter>,
<keyboard inset>)))`, with `inset-block-end: auto`, both block margins 0 and
  `position-try-fallbacks: none`. The distance's point sits on the anchor's
  block centre where the room allows it. The layer's block-start edge stays at
  or below the block gutter, and its block-end edge stays at or above the
  block-end gutter or the software keyboard's block-end inset, whichever is
  larger (`spec:AST-059` FR1, FR9). The layer does not flip; where the room is
  short it slides inside it. The distance is a length inside the layer, not a
  coordinate, so CSS anchor positioning alone keeps the layer on its anchor
  (INV21). The entrance takes its side after the first post-adjust write.
- **Adjustment notification.** `useLayer`'s internal `onAdjusted` option is
  called after each scroll-stop re-placement of the open anchored layer. It is a notification only: it carries no value, the runtime reads nothing for it,
  and the placement is already done. A post-adjusted layer is not read again
  at a scroll stop; the re-placement resolves the same clamp again in Chrome
  144 and later. In Chrome 134 to 143 a post-adjusted layer stays where the
  `spec:AST-059` FR4 gap says.

### Current browser support behavior

Native Popover API plus CSS Anchor Positioning provide the complete behavior
implemented by the main path: top-layer promotion, native light dismiss,
auto-popover stacking and association, logical anchor geometry, and browser
fallback placement.

When `showPopover` or `hidePopover` is unavailable, `useLayer` falls back to
changing `display`. Explicit component controls can still show and hide mounted
content, callbacks and React state still update, and fixed coordinates still
apply. This fallback does not reproduce top-layer promotion, native outside or
close-request behavior, auto-popover exclusivity or nesting, invoker focus order,
anchored geometry, or collision fallbacks.

Public docs do not yet state this reduced behavior as a support boundary. The
accepted support contract and documentation change are owned by `spec:AST-003`.

In the full-support tier, Firefox has two placement gaps that this record names
under INV5 and INV21: a side-placed or centred layer, or the anchored hint,
whose direction differs from the root's can land away from its anchor; and a
layer that its own option places from its anchor at its block-start edge, with a
block-end inset that is not `auto`, ignores a scroll of the page or of a
container around its trigger, and, after such a scroll, a tall Tooltip fitted to
the room above its trigger on a phone takes the wrong size and position.

### Current Popover lifecycle and light dismissal

Public `useLayer` defaults to `popover="manual"`; Popover-family APIs normally
select `popover="auto"`. Browser-initiated closes are observed through the queued
`toggle` event. The browser may already have hidden the surface before `isOpen`,
`onHide`, or controlled-state synchronization catches up. A show from another
trigger while such a close is in flight moves the layer to that trigger, and
a `usePopover` `show()` moves it to the element its `anchorRef` holds
(`spec:AST-116` FR9; FR9 gap there); that close is not reported.

`gestureCounter` identifies the physical pointer or keyboard gesture in flight.
`useLayer` records the gesture and the trigger associated with a browser close,
and a `show()` from that trigger does not reopen the layer during that same
gesture, so every trigger path gets this guard from `useLayer` (INV7).

`useMenuHover` adds a real native invoker relationship for applicable auto
popovers. It separately suppresses the synthetic `mouseenter` produced when a
closing panel exposes a stationary trigger, while allowing a genuine later hover.

Controls that sit beside an open layer can temporarily gain `popovertarget`
during a press so native light dismissal does not mistake them for outside
interaction. Their click action is cancelled as an invoker toggle so the control
can perform its own action without closing the layer.

A text input cannot be a declarative `popovertarget` invoker, so BaseTypeahead's list, DateInput's
calendar, DateTimeInput's time list and ChatComposerInput's trigger menu, which
their text fields own, are manual popovers. A press that starts and ends on the
field's input or its buttons (and DateInput's label), or in the layer, is
inside, judged across open shadow roots; a press that starts and ends anywhere
else closes the layer, a scroll or pinch that starts outside does not, and
Escape stays on the shared stack. Focus leaving the field stays each owner's to
handle (`family:overlay-dismissal` AV4).

### Exit copy

The browser hides a popover the moment it closes, whether by a pick, Escape, or
its own light dismiss. A touch presentation whose close stays on screen plays it
on an exit copy: a static copy of the layer that `placeLayerExitCopy` takes as
the layer closes. The copy is laid out on the layer's own box and carries the
transform and opacity the layer is drawn with, so a copy taken while the layer
is still entering holds where it was drawn. It keeps the padding, border, and
colors of the element it copies, which the popover style would replace.
It carries no ids, form names, or
form owner; it is `inert`, hidden from assistive technology, and out of pointer
reach; it keeps the layer's scroll positions. It is shown only in the top layer,
as a manual popover, so a clipping, transformed, or sticky ancestor neither cuts
nor moves it; a fixed box or a larger `z-index` is no substitute
(`spec:AST-027` FR8). Where the browser refuses that show during the closing
popover's own toggle, the copy waits, hidden, and enters the top layer once the
toggle is over: after the script that closed the layer, or in the next frame
before it paints. Where there is no top layer (no popover API), or the browser
still refuses, there is no copy and the close is immediate. The presentation
that placed the copy plays its exit on it (`spec:AST-094` FR7) and removes it
when its close settles.

### Current dismissal plumbing

`family:overlay-dismissal` owns the shipped Escape/platform-close membership
contract. The current shared stack registers present layers with `close` or
`block` behavior and orders them by logical depth, DOM containment, then stable
active-cycle registration sequence. `useFocusTrap` adapts an active trap with `onEscape` into
that stack.

Tooltip, HoverCard, Dialog, Drawer, Popover, DropdownMenu, ContextMenu,
Lightbox, MobileNav, BottomSheet, and BottomSheetSwitcher all register with the shared
stack. Tooltip and HoverCard report current DOM presence; Popover and
DropdownMenu register through `useFocusTrap`; Dialog, Lightbox, MobileNav,
BottomSheet, BottomSheetSwitcher, and Drawer additionally ask
`shouldDismissOnCloseRequest()` before acting on native platform close
requests. A BottomSheet covered by, or being replaced by, another sheet of its
stack reports itself absent to the shared stack while that lasts
(`component:BottomSheet` FR7): the shared stack stays the one dismissal
registry, and only the order among sheets is the sheet stack's to state. Other family members still use local Escape handling as listed in
`family:overlay-dismissal`.

Outside interaction is not coordinated by the shared stack. Current paths
close their own layers independently:

- auto popovers use native light dismiss;
- BaseTypeahead's list, DateInput's calendar, DateTimeInput's time list and
  ChatComposerInput's trigger menu, manual popovers, use Layer's outside-press
  watch,
  which closes on a press that starts and ends outside the field and the list
  and forgets a cancelled press (a scroll);
- a `usePopover` popover with `tabBehavior: 'pageOrder'`, a manual popover,
  uses the same watch: its trigger counts as inside, and a touch pan is not a
  press (`spec:AST-116` FR15). A press in a modal dialog that does not hold
  the popover is left to that dialog, and the popover stays open;
- native dialogs handle backdrop clicks locally;
- ContextMenu uses a local outside `mousedown` listener, which skips the
  compatibility mouse events of the finger press that opened the menu;
- Tooltip and HoverCard use hover/focus loss plus a touch-only outside listener;
- sheets own scrim and swipe behavior; and
- dropdown submenus encode their root-close relationship locally through
  `DropdownMenuContext`.

One fact joins these paths, for a modal host's backdrop press
(`family:overlay-dismissal` FR11). The outside-press watch, the touch-only
outside listener, the text fields' blur closes, ContextMenu's `mousedown` close,
and a held Tooltip's focus-out release each record their close in a
per-document count. A Dialog or Drawer backdrop press that sees the count
change, or an auto popover close, between its pointer-down and its click leaves
the host open. The count orders nothing else: each path still closes only its
own layer.

The shared stack exposes `isTopmostLayer()`, but current outside, backdrop, touch,
and swipe paths do not use it. There is no shared interaction-owner role,
association graph, branch registry, or outside-branch resolution operation on
current `main`.

### Layer content boundary — AST-038 implementation projection

[AST-038](../specs/AST-038-layer-text-boundary/spec.md) owns the reading baseline
and surface/group boundary. This implementation resets layer-root text, whole
React contexts carrying surface/group membership, and named structural custom
properties; structural CSS isolation covers only the channels it names.

The shared private text baseline is applied in both `useLayer` renderers and the
Dialog, Drawer, Lightbox, MobileNav, BottomSheetPanel, and ToastViewport content
roots. Component and caller styling remains stronger. Existing padding
normalization, hosting, theme inheritance, and writing context remain unchanged.

`createLayerScopedContext` creates surface-scoped contexts whose complete default
value is provided by `LayerContentBoundary`. Membership-owned disabled state,
selection, callbacks, and labels stop together with presentation defaults.
Existing context shapes and public hooks are unchanged. Content-local providers
remain owners; consumers requiring a group need its complete provider inside the
new surface. Menus already establish their own content-local owner and close
chain. Unrelated application state, collection protocols, semantic DOM selection,
and interaction coordination continue through ordinary React contexts.

Each boundary snapshots its provider chain at mount so later lazy imports cannot
remount live content or discard state/focus. Existing native depth-provider seams
retain their original depth values; raw Layer, sheet panels, and toast content
use the private content boundary directly. Toast page children stay outside it.

The private structural reset sits beside the text baseline on the same content
roots and stops each structural custom property it names by setting it to
`initial`. It names `--step-connector-gap`, so an inner Stepper in a layer opened
from `Step.children` content starts from the connector's 0px fallback; a value
set on that Stepper, through its `stepper` target, or by a caller style on the
layer root still applies. It never resets by prefix, so theme tokens and writing
context keep inheriting. A structural channel it does not name still inherits
into layer content.

Existing component behavior checks cover membership exit, explicit inner owners,
unrelated context continuity, and state/focus retention. Browser evidence covers
text inheritance and visual appearance.

### Current global and nonparticipating surfaces

LayerProvider supplies Toast configuration and an outlet for ToastViewport.
LayerProvider alone renders no empty viewport; Toast registers its viewport when
the viewport loads, with the first toast or once the page is idle
(`component:Toast` FR16). The outlet then renders the viewport after the app, on the client
only, and a toast shown before that waits in the outlet. It is not a general
portal host for all layers. Without a provider, `useToast` creates a separate
React root under `document.body` and mirrors root theme attributes onto it.

ToastViewport uses `popover="manual"` for top-layer promotion. Each open modal
Dialog, each open modal Drawer, and each open scrim BottomSheet supplies its
`<dialog>` as an outlet
through the private `Layer/modalOutlet.ts` registry (`spec:AST-003` FR18:
every active native modal supplies one, a covered sheet included); a modal
BottomSheetSwitcher flow supplies its active step's dialog, following each
handoff. The registry orders outlets; it mounts nothing (INV14 names the
mounting the runtime is to own). Which outlet is the latest — the one a
global host renders into — follows the sheet stack's order among sheets, not
the order they were supplied in: the top sheet is the latest, so a toast
lands in the top sheet and never in a covered, inert one, also when the
covered flow beneath it changes step and supplies its new step's dialog
(that supply goes beneath the top sheet); when the top sheet closes the
sheet it reveals is the latest again and takes the host back; a sheet is
raised only among sheet outlets, so a Dialog opened from a sheet and
supplied later stays the latest until it closes. A BottomSheet releases its
outlet when it starts closing: its dialog stays modal through the exit
animation, but inert. A closing BottomSheet with focus inside is not yet inert or hidden (`component:BottomSheet` FR9); it becomes inert and hidden when focus leaves it or its exit ends. A modal Drawer also releases its outlet when it starts closing, so toasts
do not slide out with it. A top-layer viewport renders into a host element
it owns, moves that host into the latest open outlet, returns it to the
viewport's tree position when no outlet is open, and enters the top layer again
after each move. Toasts therefore paint above the modal and stay operable inside
it. Moving the host does not remount the rows, so entries, timers, and focus
handoff survive. The rule is one of order, not of modality, and it reaches
the surfaces that tell the registry they entered the top layer: the modal
outlets, and a non-modal top-layer surface that blocks nothing and announces
itself — a `hasScrim={false}` BottomSheet in the top layer with no backdrop
(while a modal that does not contain it is open it stays beneath that modal,
outside the top layer, and enters — announcing then — once that modal has
gone), and a `hasScrim={false}` Drawer, which announces once its
`showPopover()` has put it in the top layer. How such a surface is put in the
top layer is the component's own today, inside the INV14 gap below; the rule
here is only that it announces its entry through the same registry, and that
the viewport then leaves and re-enters the top layer in place, keeping focus
inside it, so toasts paint above it too. A non-modal surface shown with
`show()` below the Popover API support floor is not in the top layer and
announces nothing. In a stack of scrim BottomSheets the latest
outlet is the top sheet, so toasts paint above the whole stack. Toast state
lives inside the viewport. A viewport rendered with `isTopLayer={false}` stays
in place.

CommandPalette composes native Dialog. Its normal launcher presentation therefore
uses `showModal()`; its documentation/showcase `isInline` path does not. The
modal path delegates Escape to Dialog's shared dismissal registration. Only the
inline preview closes from CommandPalette's local key handler because it is not a
registered layer.

Banner and FieldStatus are in-flow. `useAnnounce` is nonvisual. AlertDialog,
imperative Dialog, Lightbox, and ordinary Popover-family surfaces are
interaction-local. `useKeyboardHint` uses Layer rendering and joins Escape
dismissal while its hint shows. Carousel's control overlay and visual-only
layers use Layer rendering without joining Escape/platform dismissal.

## Boundaries and invariants

- **INV1 — A layer that leaves its position leaves app structure alone.** A
  context layer stays inline when its JSX position is safe. One that must leave
  that position mounts in the layer host of the nearest owner above its
  outermost unsafe ancestor, within its nearest `<dialog>`; a layer that mounts
  in a host never becomes a new child of an element the app renders, so opening
  or closing it adds or removes no element of the layer's own in the content
  around its trigger, and no structural selector there (`:last-child`,
  `:nth-child`, `+`) changes because of it. The nearest theme scope, media
  surface, or layer surface above that unsafe ancestor wins, so the layer keeps
  that scope's tokens; a scope below it, inside the list item, table cell, or
  link around the trigger, is left, as today. Two
  cases keep the layer beyond its outermost unsafe ancestor within its nearest
  `<dialog>`, as before: a `<dialog>` with no such owner inside it; and a layer
  whose Tab order depends on the browser ordering it after its invoker (such
  as a HoverCard, a `'pageOrder'` popover, Carousel's control overlay, or
  Tokenizer's collapsed field) when the browser does not do that or the
  invoker cannot be passed. Every other layer moves in every browser. Content a
  component renders in the layer's place until the layer first mounts belongs to
  that component, not to the layer: a describing Tooltip's hidden description
  follows `component:Tooltip` AR1 (see INV19 for renderer-managed DOM). (DEC-2)

  INV1 gap: no theme scope, layer root, or surface renders a layer host, so a
  layer that leaves its position is appended to the parent of its outermost
  unsafe ancestor. A hover card opened from a list item becomes a new last
  child after the list, and a tooltip that stays mounted after its first show
  keeps that child.

- **INV2 — Hosting and promotion are separate.** A React portal moves DOM. Native
  Popover or modal Dialog APIs control top-layer participation and modal
  boundaries.
- **INV19 — A renderer never reconciles a layer's nodes.** A layer whose host
  sits inside DOM a renderer manages (a declared managed root, such as
  RichTextEditor's editable area) portals its surface outside that root, so the
  renderer's reconciliation never meets foreign nodes; a layer nested in
  another layer mounts in the host of the nearest owner above its outermost
  unsafe ancestor inside that layer's root, unless INV1 keeps it near its
  trigger, and either way stays in that root, which the
  renderer does not reconcile, even when that root sits inside the managed
  root; an inline layer
  that is safe in place never moves; the moved wrapper mirrors the host's
  `dir`. The managed-root declaration is internal: not exported, not a prop.
  (Owner decision, Nov 6 2026 (Cindy).)
- **INV3 — Positioning modes do not leak.** Anchor mode owns logical placement,
  fallbacks, and the viewport inset; custom mode owns its geometry; fixed mode
  owns explicit coordinates.
- **INV4 — Shared anchors compose.** One layer adding or removing its anchor name
  does not overwrite names belonging to sibling layers.
- **INV5 — Logical placement remains direction-aware.** Standard anchored
  placement derives from the surface's inherited writing direction and keeps
  clearance after a fallback flip.
- **INV6 — Native close reconciliation is single-fired.** Programmatic hide and
  browser close do not double-fire state or `onHide` updates.
- **INV7 — Existing native-light-dismiss guards identify gestures.** The press
  that closes a layer cannot reopen it from the trigger it was open for; a press
  on another trigger of the same layer may show it, anchored to that trigger: a
  show in the same gesture from another trigger moves the layer to that trigger,
  and a `usePopover` `show()` in the same gesture moves the layer to the
  element its `anchorRef` holds, or keeps it open there when that element is
  unchanged (`spec:AST-116` FR9; FR9 gap there);
  menu-hover also
  suppresses exposure-induced hover. A one-finger touch that starts outside an
  open light-dismiss popover and travels the shared pan distance is a gesture,
  not an outside press, even when the browser reads it as a tap; a tap outside
  still dismisses. An anchored menu instead closes as that pan begins
  (`spec:AST-094` FR32).
- **INV7a — A release does not dismiss the layer it opened.** A
  light-dismiss layer asked to show while a press's release is handled is not
  dismissed by that release: it shows after that release's light dismiss, at
  the press's click or the next task when no click comes, and stays a native
  `auto` popover. Its next gesture dismisses it as usual. A press-down open
  keeps its release through `claimPress`; whether that release then
  dismisses it is the opening component's decision. A touch release whose
  `touchend` the menu's press model cancels brings no light dismiss, so its
  show is not held and runs inside the event: when `utils/clickGuard.ts` arms to cancel a touch's `touchend`, it marks it in `utils/touchEndMark.ts`, which the release counter (`isReleaseInFlight`) reads, so `isReleaseInFlight` does not hold its show. The mark is its own module so that neither the click guard nor the gesture counter imports the other, and neither entry pulls in the other's code.
- **INV8 — Current Escape delivery follows registered layers.** The shared stack
  uses present `close` and `block` entries in its current depth, containment, and
  stable-registration order.
- **INV9 — Outside channels remain component-owned.** Current backdrop,
  pointer, touch, hover/focus, and swipe handlers act through their owning
  component or browser mechanism rather than one shared branch operation. Their
  one shared fact is the per-document count of outside closes in
  `Layer/outsidePress.ts`: a modal backdrop press reads it, so a press that
  closed a layer above the host does not also close the host
  (`family:overlay-dismissal` FR11).
- **INV10 — LayerProvider is configuration, not a universal layer host.** It
  carries Toast configuration and the app-declared viewport inset.
  LayerProvider alone renders no empty viewport; Toast registers its viewport
  when the viewport loads, with the first toast or once the page is idle
  (`component:Toast` FR16). Trigger-
  associated layers resolve within the nearest theme scope or layer surface
  above their outermost unsafe ancestor (INV1), independently of the provider; the inset reaches them as a context value each layer carries on
  itself, never by resolving placement through the provider, and a layer with
  no provider renders as one under a provider with the default inset.
- **INV11 — One viewport gutter.** The gutter, the caps (the software
  keyboard's included) and the app-declared inset have one definition in the
  runtime; every anchor-mode layer and the toast viewport inherit it and no
  consumer defines its own (`spec:AST-059` FR1–FR3, FR6, FR7, FR9; the one
  exception, a Typeahead popup's later list, is `spec:AST-092` FR6). The
  keyboard's height is the keyboard module's one height
  (`architecture:react-component-runtime` INV11).
- **INV12 — The first frame is the settled frame.** No input to a layer's
  viewport geometry is measured after paint and then applied, except the
  software keyboard's cap, on the schedule `spec:AST-059` sets (FR8, FR10).
  The scroll-stop re-placement measures nothing: it runs once when scrolling
  stops and reads no box (FR4, DEC-8, DEC-11). No scroll handler reads or
  forces layout, and the runtime polls nothing.
- **INV13 — One exit copy per closing layer.** A layer's close plays on at most
  one exit copy, made by `placeLayerExitCopy`: drawn where the layer was drawn,
  inert, hidden from assistive technology, without ids, form names, or form
  owner, shown only in the top layer, and removed by its owner when the close
  settles. Placing a second copy for the same layer removes the first; another
  layer's copy stays.
- **INV14 — The runtime owns every layer's shared mechanism.** Internally, the layer runtime owns the shared
  mechanism layers use: top-layer mounting, close-request delivery, the
  presentation hold (keeping a layer's chosen presentation from the open until
  the close settles), the one shared exit copy (the single Core mechanism
  `architecture:component-style-authoring` INV7 names), and the backdrop tint,
  drawn with `::backdrop`. A component that needs one of these uses the
  runtime's rather than building its own. Each component still decides when it
  dismisses, how it is hosted, and how it is presented, including the
  backdrop's color and every other visual treatment (INV9;
  `family:overlay-dismissal` AV3, AV4, AV6; `spec:AST-003` FR10). The runtime's
  public exports are unchanged.
- **INV15 — One lift-from-trigger module, opt-in per surface.** Lift-from-trigger presentation lives in one
  internal module separate from the layer runtime: the lift from the trigger,
  using the real trigger or a clone, whichever keeps the motion on the
  compositor (`spec:AST-094` FR5);
  the grow from the trigger's rectangle through the shared rectangle morph
  (one Core animation from one rectangle to another); and
  the exit, played through the runtime's exit copy (INV14). A clone of the
  trigger is the one transient copy `architecture:component-style-authoring`
  INV7 allows: inert, hidden from assistive technology, and removed when the
  lift settles. Surfaces opt in;
  any surface that lifts uses this module and never its own copy, and layers
  that do not lift do not use it. It is internal and unexported
  (`spec:AST-017` FR21).
- **INV16 — The runtime owns the one input hold.** The layer runtime owns the
  shared input hold, `holdInput` (`Layer/inputHold.ts`), that keeps input away
  from a layer while its presentation runs under a finger. Layers that enter
  through CSS (Dialog, Drawer, MobileNav, DropdownMenu) take it through `holdEntranceInput`
  (`Layer/holdEntranceInput.ts`). A presenting hold ends where its entrance
  ends on screen. Only the entrance's own animations that end on their own on
  the document's timeline give that end: a paused, idle or zero-rate
  animation, one that never ends, a scroll-driven one, and the animations of
  the layer's content do not. The motion animator publishes each run's curve
  end in a shared map registered as `motion/curve-ends/curve-ends`, and the
  hold reads that map by name and judges a press against it
  (`spec:AST-094` FR35). A hold names its entrance through the internal
  `entrance` option when the entrance is not the layer's own animations. The
  option takes an element whose own animations are the entrance, such as a
  menu's surface in its layer, or the entrance's animations themselves.
  `holdEntranceInput` hands over its animations, so a finished CSS entrance
  still gives its end after it leaves the element's animation list. The hold
  keeps each presenting hold's entrance in a second shared map, registered as
  `layer/input-hold/presentation-entrances`, so a press that another copy of
  Core judges finds it. A hold from a copy of Core without it has none here:
  its layer stands in. While a layer presents (`spec:AST-094`
  FR35), the hold takes pointer input only: a shield catches taps and presses,
  a pinch still zooms the page, and keys and assistive technology stay live.
  While a layer dismisses, the hold also makes the layer's content inert. A
  component record may keep content that still holds focus live instead,
  through the hold's `focus: 'kept-inside'`: that hold keeps the page live
  (no viewport shield and no window press hold, and the layer lets every
  pointer through), keeps the content exposed while focus stays inside it
  with no click and no key but Tab reaching it, and makes the layer itself
  `inert` and `aria-hidden` once focus leaves or when focus was not inside. A
  standalone BottomSheet's exit takes this hold (`component:BottomSheet`
  FR9). A `focus: 'blur'` hold, the default, keeps the shield and makes the
  content inert at once, as a leaving AlertDialog (`component:AlertDialog`
  FR7) and a closing BottomSheetSwitcher step (`component:BottomSheet` FR9)
  are for their dismissal. A blur hold leaves a nested layer, its path, and a
  child live region live, such as a toast viewport that a leaving alert
  hosts. The component
  still decides where focus returns. The anchored menus that open in a
  popover take the hold's `'outside'` scope while they are open, through the
  popover's internal `touchOutsideHold` option and `holdMenuTouchOutside`
  (`Layer/inputHold.ts`) (`spec:AST-094` FR32): DropdownMenu
  and the menus built on it (MoreMenu) under the touch presentation, and
  TabMenu, TopNavMenu, and the TopNav and SideNav heading menus. Once the
  menu has entered, a
  finger's or a pen's press that starts outside the menu, its trigger, any
  live shield and any closed shadow root that holds the menu is held to its
  end. None of its events reaches the rest of the menu's document, so no
  control there that acts on a click gets the press. The window
  sees a press inside a closed shadow root as a press on its host, the
  outermost one when roots nest, so a press there is the menu's own. Its
  moves are never canceled, so a pan still scrolls the
  page and a pinch still zooms it. The hold cancels no `touchstart` either, so
  a native control whose default action runs on the touch itself rather than
  on a click, such as a range input, a select, or a date or color picker, can
  still act on the press. The menu closes as the press begins to pan
  or at its lift, and the newest menu's scope decides. While a DropdownMenu
  enters under a coarse pointer, a tap or a drag closes nothing, and no control that
  acts on a click gets it
  (`component:DropdownMenu` FR22). A component that holds input uses this hold rather
  than building its own. It is separate from INV14's presentation hold, which
  keeps a layer's chosen presentation.
- **INV17 — A click inside a layer stops at the layer root.** A pointer,
  mouse, touch, or click event that starts inside a layer root (both
  `useLayer` renderers and the Dialog, Drawer, Lightbox, MobileNav,
  BottomSheetPanel, and ToastViewport content roots) runs the handlers inside
  the layer, then stops propagating through the React tree: no bubble-phase
  handler on an ancestor of the layer's JSX position receives it, including a
  caller's own element. An ancestor's capture-phase handler runs before the
  stop and still receives it. A nested
  layer stops at its own root. The native event is not stopped, so document
  and window listeners and light dismiss still receive it. Keyboard, focus,
  input, wheel, and drag events are out of scope.
- **INV18 — Only a shown layer's anchor carries an anchor name.**
  The element a layer anchors to, its trigger unless the caller names a separate anchor (`spec:AST-116` FR1), carries its CSS anchor name only while its layer is shown; a closed layer's anchor is not an anchor, so a surface that moves around it keeps its transform animation off the main thread.
  A layer that animates out through a CSS transition or keyframe animation it declares for its closed state counts as shown until those animations end; an animation a script starts is not tracked.
- **INV20 — An entrance starts from the side its layer lands on.** An
  anchored layer's shared entrance (`layerAnimations`) slides from, and
  scales about, the side it lands on after any flip. So it never slides onto
  its anchor (its trigger unless a separate anchor is named). It scales about
  the point where the layer meets its anchor: on the edge that faces the
  anchor, on the anchor's center line. A layer
  that covers its anchor's center has no side: its entrance scales about
  that center and does not slide. A show that leaves the layer in place
  reads the side in its one measurement pass. Popover's touch growth starts
  from the same point. Over its anchor's center it has no side to lengthen
  along, so it only scales.

- **INV21 — Script never moves a layer to follow its anchor.** An anchored
  layer follows its anchor through CSS anchor positioning only; no script
  writes a layer's position from a measured rectangle to keep it on its anchor.
  Fixed mode's one-time coordinates, a one-time entrance or exit transform, the
  software keyboard's lift, and the reduced browser fallback do not follow an
  anchor (`spec:AST-059` DEC-9). The scroll-stop re-placement writes no
  coordinates and reads no box, and the runtime reads no box to keep a layer
  clear of its anchor or inside the viewport (`spec:AST-059` DEC-11).

- **INV22 — A layer never inherits its trigger's press transform.** Press
  feedback scales only the trigger's own visual; a layer renders outside that
  scaled subtree and anchors to its anchor's untransformed box, the trigger's
  unless a separate anchor is named (`spec:AST-059` DEC-10).

- **INV23 — A component adjusts its layer only through the post-adjust
  signal.** The layer runtime owns every layer's placement, its scroll-stop
  re-placement and every adjustment of its layout. No component measures its
  own layer, or anything inside it, to place or correct the layer, and no
  component writes a margin, inset or transform from a measurement to move
  its layer. No
  component adjusts its layer after the runtime's scroll adjustment: the
  adjustment notification reports only that one occurred. A component's only
  route to an adjustment is the post-adjust signal, where the component
  computes one distance from the inputs the runtime passes and the runtime
  reads, writes and owns the result. A component-specific post-adjustment
  lives in a shared opt-in module that any layer caller can adopt
  (`module:Selector/alignItemWithAnchor`). When a component needs a placement
  the runtime does not give, the runtime's behavior changes for every layer;
  a component does not add its own (DEC-1).

This record does not make future eligible-owner, branch-association, global-host,
or browser-support requirements current. It does not own component focus entry or
return, modal semantics, channel admission policy, public controlled/uncontrolled
APIs, visual treatment, or theming anatomy.

## Current gaps and accepted change

Current gaps are observable facts, not current target behavior:

- A caller of the public `useLayer({lightDismiss: true})` gets no outside-pan
  claim; Popover-based layers do (INV7).
- A caller's own Popover whose content has `role="menu"` keeps the outside-pan
  claim, because the layer cannot see its content (INV7).
- In a browser that light-dismisses at the release, a Popover closes when a
  control's own drag that began outside it ends outside it (INV7).
- Tooltip currently consumes Escape ahead of an associated Popover, menu, or
  Dialog instead of acting as passive information.
- There is no distinction between active, blocking, passive, and visual-only
  registration roles.
- Outside interaction cannot resolve a whole associated menu/submenu branch or a
  nested child branch through shared infrastructure.
- Backdrop, manual outside, touch, and swipe paths do not share the existing
  gesture claim or one association model.
- Toast's root and fallback hosts remain behind the other native modals:
  Lightbox and MobileNav.
- The reduced browser fallback is not documented as non-equivalent.
- Existing tests simulate Popover `toggle` and DOM nesting; they do not prove
  native pointer light dismissal, top-layer/modal ordering, real anchor geometry,
  SSR parser repair, or nested portal behavior in supported browsers.

`spec:AST-003` is the accepted, unimplemented change that owns requirements,
migration, verification, and completion criteria for these gaps. This record must
be updated only as that work ships.

`spec:AST-003` does not cover INV21 or INV22; `spec:AST-059` DEC-9 and DEC-10
govern them. It does not cover the INV7 gaps either.

INV11 gap: a StyleX build outside Core that resolves
`Layer/layerViewportInset.stylex`, as a swizzled layer component imports it, to
its built `dist` file gets an undefined variable: that file holds the
constants' values, and the build reads each constant as a variable that
nothing defines. A build that compiles the published source entry defines
them. No record decides the fix, and `spec:AST-003` does not cover it.
`layerViewportInset.consumer-build.test.mjs` shows the gap.

INV23 gap: when a later list arrives for the same query, BaseTypeahead
measures its popup's list, its layer and its field, and holds the list's
height so the layer does not flip to the other side of the field
(`spec:AST-092` FR6). The component measures its own layer for a placement
outcome that the runtime does not give.

INV14 and INV15 are not met yet, and `spec:AST-003` does not cover them. The
runtime owns the shared exit copy (INV13, `placeLayerExitCopy`) and the shared
presentation hold (`Layer/presentationHold.ts`), which Popover uses for its
sheet and anchored presentations; no runtime backdrop tint or lift module
exists, and Dialog, Drawer, BottomSheet, Lightbox, MobileNav, ToastViewport,
and Selector each build their own top-layer mounting, exit, backdrop, or
presentation hold.
BottomSheet's own includes its sheet stack's mounting — the re-show that
keeps a document's sheets in open order, a step dialog's modal present, and
the non-modal sheet's popover host — alongside its scrim; the ordering rules
above are the stack's, the mounting under them is this gap's.

INV17 is met through one seam, `Layer/layerClickBoundary.ts`, which every
listed root spreads; BottomSheetPanel's root is the BottomSheet dialog that
hosts it, so a BottomSheetSwitcher's forwarded handlers there still receive
presses on sheet content (`component:BottomSheetSwitcher` FR9); Dialog's
inline rendering mode layers nothing and is not a layer root. The per-component Tooltip and HoverCard guards
(`component:Tooltip` FR11, `component:HoverCard` FR11) remain beside it until
they are removed. Compatibility: the owner ruled on 2026-11-01 that the
boundary ships as a patch `[fix]` (`spec:AST-017` FR5's fix class) for every
caller no released record covered: no record promised that a press inside a
layer reaches the layer's JSX ancestors, and a handler that needs those presses
belongs on the layer content. The one released promise is
`component:SelectableCard` FR2, whose caller `onClick` also runs for clicks
that do not toggle, including a click inside an open Tooltip or HoverCard
surface. Until the next minor, SelectableCard keeps it by calling the caller's
`onClick` from a capture-phase handler on the card root for a click that starts
inside a layer within the card, so before the layer's own handlers; the change
is staged as `[breaking]` (`spec:AST-017` FR32) and `component:SelectableCard`
`CLN-0026` removes that handler.

Tooltip, HoverCard and ContextMenu's entrance layout is a performance gap. They
play their entrance on the anchored layer itself. Tooltip and HoverCard's layer
is their themed surface: it carries the theme class and the caller's `xstyle`,
`className` and `style`. Chromium lays an anchored element out again each time
its own style changes. On a page with work on every frame, each frame of their
150 ms entrance therefore runs two to four layouts. A Tooltip entrance runs
about 14 to 18 layouts. The other components that play `layerAnimations` play
it on the surface inside the layer and run no layout while it plays.

## Change coupling

- A change to `useLayer` hosting or lifecycle verifies safe inline placement,
  corrective portals, host relocation, show/hide reconciliation, theme
  inheritance, writing context, and reduced-browser behavior.
- A positioning change verifies all placement/alignment combinations in LTR and
  RTL, viewport-edge fallbacks, offsets after flips, shared anchors, custom mode,
  and fixed mode; and, through the `Core/Layer` viewport-inset stories in real
  Chromium at a desktop and a phone viewport, an explicit size near an edge,
  content that fits and content that does not fit beside the trigger, a trigger
  where neither side fits, a layer wider than the viewport, an anchor that
  leaves the viewport or is already out of view, an app-declared inset arriving
  or changing, and the first painted frame against the settled one.
- A post-adjust change verifies the read once after the show and again on a
  block-size change, never on scroll; the read before the first paint after
  the commit's other layout effects; the clamp at the block gutter and above
  a software keyboard, with no position fallback; a page scroll followed by a
  scroll stop, in real Chromium, with the layer on screen at the gutter; and
  that the adjustment notification fires once per scroll stop with no read.
- A software keyboard cap change verifies the cap's timing (a rising keyboard
  that arrives, a falling one, one that changes at once, and a press in
  progress inside the layer), a layer opened with the keyboard up in its first
  frame, capped and with its content clipped, a layer element swapped in while
  open, a pinch zoom, and the layers it leaves alone:
  one clear of the keyboard, one placed above its trigger, and one in another
  positioning.
- A Popover lifecycle change verifies programmatic and browser closes, controlled
  state, temporary invoker association, and same-gesture trigger behavior.
- A dismissal-stack change updates `family:overlay-dismissal` when membership or
  Escape/platform delivery changes.
- A local outside, backdrop, touch, hover, or swipe change preserves the owning
  component's policy and verifies interactions with nested surfaces.
- A change to a layer content root or to the INV17 seam verifies that a press
  inside each kind of root reaches no ancestor bubble-phase handler and still reaches
  document listeners and light dismiss.
- A Toast host change preserves queued and visible toasts, timers, focus handoff,
  theme context, and ordering.
- A CommandPalette host change preserves native modality, search state, focus
  entry/return, and controlled close behavior.
- A browser fallback change updates public `useLayer` and Popover docs and tests
  for both the native path and actual fallback.
- An exit-copy change verifies, where each can be observed: the copy's reach,
  accessibility and form exclusion in jsdom; its top-layer show (from script
  and by light dismiss), its place mid-entrance, and that a layer keeps one
  copy, in jsdom and in Chromium and WebKit; and the refused show's wait in
  jsdom and on Chromium 150 and later, the engines that refuse a show during
  another popover's toggle (Chromium 149 accepts it).

## Owning code

- `Layer/useLayer.tsx` owns Popover API lifecycle, state reconciliation,
  anchor/fixed/custom rendering, trigger source, and current same-gesture memory.
- `Layer/layerHost.ts` owns safe inline versus nearest corrective portal placement.
- `Layer/anchorName.ts` owns composition of anchor names on one anchor.
- `Layer/layerTextReset.stylex.ts` owns the text baseline and
  `Layer/layerStructureReset.stylex.ts` owns the named structural custom-property
  reset applied on layer content roots.
- `Layer/layerViewportInset.stylex.ts` owns the gutter and the viewport caps;
  `Layer/layerSlideRules.ts` owns the slide options' `@position-try` rules
  and the anchor-clear list's beside and fit rules;
  `LayerProvider` publishes the declared inset through `LayerContext`, and
  `Layer/layerInset.ts` owns the `--astryx-layer-inset-*` properties a layer or
  the toast viewport writes on itself to carry it; `Layer/clampInlineSize.ts`
  owns the clamp a consumer applies to a size of its own.
- `Layer/unfoldedDuoInset.stylex.ts` owns the unfolded-Duo flag's query and scaled top inset; it is internal to Core and not exported;
- `Layer/useLayerKeyboardClearance.ts` owns the software keyboard's cap on an
  open anchor-mode layer; the runtime imports it through `Layer/LayerTouch.ts`,
  its one touch module. `Layer/layerKeyboardClearance.ts` holds the clearance
  and the cap's arithmetic. `Layer/settledBox.ts` reads a layer's box without
  its entrance transform, for the entrance side, the keyboard's cap and the
  exit copy. The touch grow reads its source the same way, without the press
  transform (INV22).
- `Layer/useLayer.tsx` owns the `postAdjust` option, the one Effect that
  starts and stops it, and the adjustment notification. `Layer/postAdjust.ts`,
  the runtime's opt-in post-adjust code that only a caller that adopts it
  loads, owns the read after the commit's layout effects and on a block-size
  change through its own resize observation, the private properties, the
  post-adjusted placement and the entrance side after the write.
  `Layer/alignItemWithAnchor.ts` (`module:Selector/alignItemWithAnchor`) owns
  the shared adjustment that lines up an inner item with the anchor, built on
  `postAdjustLayer`.
- `Layer/preserveAnimations.ts` owns carrying the CSS animations and
  transitions of a layer and its content across the re-placement's display
  reset.
- `Layer/gestureCounter.ts` owns physical pointer/key gesture identity.
- `Layer/layerClickBoundary.ts` owns the INV17 seam: the React-tree stop every
  layer content root spreads, with the layer-root mark that
  `privateAttributes/layerRoot.stylex.ts` owns.
- One shared seam in the layer runtime owns INV17's stop on every layer content
  root. It stops propagation through the React tree only. React's
  `stopPropagation()` also stops the native event in React 19, which would
  break ContextMenu's outside `mousedown`, Typeahead's pending click, and the
  layer's keep-open `pointerup`, so the seam never stops the native event.
- `Layer/layerExitCopy.ts` owns the exit copy a touch presentation's close plays
  on.
- `Layer/presentationHold.ts` owns the presentation hold: a layer's chosen
  presentation, held from the open until its close settles (INV14).
- `Layer/inputHold.ts` owns the input hold that a touch presentation places
  while it enters or leaves (`spec:AST-094` FR35), and
  `Layer/holdEntranceInput.ts` its use by layers that enter through CSS
  (INV16). A blur dismissal hold leaves a nested layer, its path, and a
  child live region live. It finds a nested layer with `hasLayerRootWithin`, a reader of
  the layer-root owner (`architecture:public-component-api` INV23). The
  owner's other readers test an element or its ancestors, and the hold asks
  whether a subtree holds a layer root.
- `Layer/layerStack.ts`, `Layer/useLayerDismissal.ts`, and
  `Layer/LayerDepthContext.tsx` own current registration, presence, ordering, and
  Escape/platform routing. The stack, the modal outlet registry, the gesture
  counter and the per-document outside-press and popover-operation records
  live under versioned keys, one per page, so every copy of Core on the page
  orders, routes and dismisses through the same records (`spec:AST-110` FR3).
- `Popover/usePopover.tsx` owns focus-trap composition and default native light
  dismiss for Popover-family surfaces.
- `hooks/useFocusTrap.ts` adapts dismissible traps into current shared
  registration; it does not own component focus policy.
- `hooks/useMenuHover.ts` owns hover-open confirmation, native invoker wiring,
  menu focus, and exposure-induced re-hover suppression.
- `Layer/useTouchTrigger.ts` owns touch trigger classification and the current
  touch-only outside listener for Tooltip/HoverCard.
- `Layer/outsidePress.ts` owns the outside-press watch for a manual layer,
  used by BaseTypeahead, DateInput, DateTimeInput, ChatComposerInput's
  trigger menu and a `usePopover` popover with `tabBehavior: 'pageOrder'`,
  and the per-document count of outside closes that a modal backdrop press
  reads (`family:overlay-dismissal` FR11). The internal entry
  `@astryxdesign/core/internal/outside-press` gives the charts package the
  same `watchOutsidePress` operation for a tooltip selection that stays after
  a touch lifts (`module:ChartTooltip/touchInput`): Charts supplies the plot as
  the inside boundary and its shadow root, and closes on an outside pan. The
  watch stays internal under `spec:AST-017` FR21; there is no public Layer
  export and no product compatibility promise. The internal entry
  `@astryxdesign/core/internal/flat-tree` gives the charts package
  `parentAcrossShadow`, `containsAlongFlatTree` and the cross-window node
  checks `isNode`, `isDocument` and `isShadowRoot` for its kept touch
  selection (`module:ChartTooltip/touchInput`); it stays internal under
  `spec:AST-017` FR21.
- `DropdownMenuContext` and `DropdownMenuSubMenu` own the current local
  menu-cascade parent-close chain.
- Dialog families own native modal/backdrop presentation and their local channel
  policies.
- Drawer owns modal `showModal()` and non-modal `showPopover()` hosting while the
  shared dismissal stack owns Escape and platform close routing.
- `Layer/toastHost.tsx` owns `ToastContext`, Toast's viewport registration, and
  the toast queue that LayerProvider's outlet and `useToast`'s fallback root
  both use. The viewport registration lives under a versioned key, one per
  React, so every copy of Core on one React renders the same registered
  viewport (`spec:AST-110` FR3). `LayerProvider`, `useToast`, and `ToastViewport` own current
  notification state, dispatch, and viewport rendering; the viewport sits at
  the provider's inset on each edge unless its own `toast.inset` overrides that
  edge.
- CommandPalette owns command search and selection; Dialog owns its native modal
  host.
- `family:overlay-dismissal` owns Escape/platform-close membership.
  `architecture:interaction-modality` owns last-input modality.
  `architecture:public-component-api` owns public component and hook contracts.
  `architecture:theme-application` owns provider and portal theme context.

## Deciding specs

`spec:AST-038` governs the layer content boundary projected above. It does not
change the hosting runtime described here.

`spec:AST-059` governs the viewport inset projected above: the gutter, the
caps, the fallback order and its anchor-visibility condition, and the
app-declared inset. Its DEC-7 and DEC-11 govern the anchor-clear list and the
scroll-stop re-placement.

`spec:AST-059` DEC-9 governs INV21: script never moves a layer to follow its
anchor. Its DEC-10 governs INV22: a layer never inherits its trigger's press
transform.

`spec:AST-003` is accepted but unimplemented. It defines the approved next
runtime and must move to `shipped` before its requirements are incorporated into
this current architecture record.

### DEC-1 — The layer owns placement and adjustment; a component only computes through the post-adjust signal

**Reference:** `architecture:layer-runtime/DEC-1`
**Decider:** `cixzhang`, `2026-12-09`

The layer runtime owns a layer's scroll stop and every layout adjustment. A
component that needs a further adjustment receives the inputs from the
runtime, computes one distance, and returns it; the runtime writes and owns
the result (Post-adjust, INV23). After a scroll the runtime only tells its
caller that an adjustment occurred, and no component adjusts after it. An
adjustment one component needs, such as lining up an inner item with the
trigger, is a shared opt-in module, so any layer caller can adopt it. The
scroll-stop step stays the one style-only re-placement of `spec:AST-059`
DEC-11. The owner's words, 2026-12-09:

- 11:11 PT: "Why is selector doing any measurement? Shouldn't this be a layer
  governed behavior?"
- 11:12 PT: "layer owns scroll stop and layout adjustment behavior no
  selector-specific logic should exist, but if we need to refine layers
  behavior we should do so"
- 11:14 PT: "'line up an inner item with the trigger' — This part belongs to
  selector as a post-adjustment feature, but the layer should just need to
  signal to selector post layer adjust any further adjustment that are needed
  and how to calculate that. That said, I think if we needed to make post
  scroll adjustments for layer we shouldn't do any component-specific
  adjustments afterwards and the layer system just needs to tell it's caller
  that some adjustment occured"
- 11:14 PT: "I think dropdowns might have this feature too? Or is it specific
  to selectors? If it's an additional behavior we could modularize it and
  share it"

Rejected: a component that measures its own list and writes a margin to line
up an item, because its correction then fights the layer's own placement and
scroll-stop step.

### DEC-2 — A layer that leaves its position mounts in the host of the nearest scope above its unsafe ancestor

**Decider:** `<owner>`, `<date>`

A reader who hovers a name in a list sees the page jump, because the card
becomes a new last child after the list and the list's bottom spacing returns;
after a tooltip's first show the page stays moved. No insertion point inside an
element the app renders is neutral: appending moves `:last-child`, and
inserting before moves `:first-child` and `+`. A layer that must leave its JSX
position therefore goes to a host that already exists: that of the nearest theme
scope, media surface, or layer surface above its outermost unsafe ancestor, which
keeps that scope's tokens and never puts the layer back inside a link or control
the walk escaped
(`architecture:theme-application` INV1). A scope's host sits right after its
scope element with the same scope attributes and styles, so the app content
inside the scope keeps its children. A `<dialog>` bounds the search, so a layer
never leaves the dialog's modal top layer. A top-layer popover's host changes no
clipping or stacking, and the popover's invoker keeps Tab order after the
trigger. A layer whose Tab order depends on that ordering (such as a HoverCard, a
`'pageOrder'` popover, Carousel's control overlay, or Tokenizer's collapsed
field) stays near its trigger where the browser does not order
a popover after its invoker or the invoker cannot be passed, because there a
far host would put its controls at the end of the page's Tab order. A layer the
runtime moves focus into, a list that keeps focus in its field, and a layer with
no control in the Tab order set no Tab order by their place, so they move in
every browser. A layer that is safe at its JSX
position stays there.

Rejected: a document-level host for every layer, which loses a nested `Theme`'s
CSS scope unless the layer copies the scope attributes, and still loses
`MediaTheme` and other ancestor markers; the document host serves only a layer
with no theme scope or surface above it. Rejected: documenting the shift, which leaves every app with
sibling spacing to exclude layers from its selectors.

## Verification

| Invariant    | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Failure signal                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| INV1, INV2   | `useLayer.test.tsx` and `layerHost.test.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Invalid DOM, stale host, lost theme/writing context, or portal mistaken for top-layer promotion                                                                                                                                                                                                                                                                                                                              |
| INV1 gap     | `layerHost.test.ts`, which asserts the gap while it stands: a marker in a `p`, a `button`, or a `ul` resolves to the parent of its outermost unsafe ancestor. When a host lands, the same file covers a Theme, a MediaTheme, a layer root, an Astryx Dialog, a host-less `<dialog>`, an owner inside a link, a HoverCard, Carousel's control overlay and Tokenizer's collapsed field in a browser that does not read the popover source, a HoverCard with an SVG trigger, a `'contain'` popover, an `aria-activedescendant` list, and a layer with no invoker, beside a real-browser check in Chromium, WebKit, and Firefox                                                                                                                                                                                                                                                                                                                                                                              | A layer that INV1 mounts in a host becomes a child of an element the app renders, or lands inside a link or control above its trigger; a layer leaves its `<dialog>`; the message height changes on open or after close; a layer in a media surface above its outermost unsafe ancestor loses that surface's tokens; or Tab from an HTML trigger skips the open layer                                                        |
| INV19        | `layerPortalBoundary.test.ts`, `RichTextEditor.portalHost.test.tsx`, and `LayerBoundary.a11y.browser.spec.ts`, `TooltipDecorator.a11y.browser.spec.ts` and `DecoratorPortal.a11y.browser.spec.ts` in Chromium and WebKit                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | A corrected layer whose host is inside an editor-managed root, and that has no nearer layer root, rendered inside that root; a nested layer moved out of its parent layer's root; a layer that is safe inline moved; a moved wrapper whose `dir` differs from its host's                                                                                                                                                     |
| INV3–INV5    | `useLayer.test.tsx` and `anchorName.test.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | A mode leaks geometry, RTL resolves from the wrong context, fallback clips, or a sibling anchor is lost                                                                                                                                                                                                                                                                                                                      |
| INV11        | `layerViewportInset.test.ts`, `useLayer.test.tsx`, and the `Core/Layer` viewport-inset stories under the story play guard at a desktop and a phone viewport; `BaseTypeahead.incremental.test.tsx` and the Typeahead incremental-results stories for the `spec:AST-092` FR6 exception                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | A second gutter definition, a `100%`-of-span cap, a layer narrower than its explicit size, a layer box wider than the viewport, a layer inside the gutter, or a layer that slides toward an off-screen anchor; for an open Typeahead popup, a later list for the same query that flips it to the other side or grows it past the room on its side, or a first list for a query that is capped to the span beside the trigger |
| INV11 gap    | `layerViewportInset.consumer-build.test.mjs`, which asserts the gap while it stands                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | A StyleX build outside Core that resolves `Layer/layerViewportInset.stylex` to its built file defines every variable it references, or the test cannot build the app: the test fails                                                                                                                                                                                                                                         |
| INV12        | The `Core/Layer` viewport-inset stories' first-frame comparison, and `useLayer.test.tsx`'s viewport-inset cases (CSS alone places an aligned layer, with no watch on whether its anchor is in view); for a scroll stop, `useLayer.test.tsx`'s `scrollend` and 150 ms fallback cases (one style-only re-placement, in the first painted frame after the stop, with no box read in the step or the scroll handler), the `Core/Layer` story "anchor stays in view while the page scrolls" and the Tooltip suites' scroll-edge cases; a Chromium trace at 4× CPU of a wheel scroll that carries a Tooltip's trigger to the scroll edge counts the forced layouts per scroll before and after DEC-8: page scroll 27–42 → 5, a scrolling panel 7 → 5, the Slider value bubble 12–22 → 5                                                                                                                                                                                                                        | A layer whose first painted rectangle differs from its settled one; a box check, a re-pick or a forced layout for a layer in a scroll frame or a scroll handler; a re-pick before the first painted frame after a scroll stops, or more than one per stop; a painted frame that shows a layer that keeps its anchor clear over its anchor                                                                                    |
| INV11, INV12 | The software keyboard's cap: `useLayerKeyboardClearance.test.tsx` for its rule, its timing, its read before first paint, and the inset's hold; the `PopoverKeyboard`, `keyboardCappedLists` and `SelectorKeyboardInset` browser specs for its rendered geometry                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | A layer that runs under the keyboard, or is capped though the keyboard does not reach it; a cap that changes more than once per keyboard movement or under a press; a layer opened with the keyboard up whose first frame is uncapped or paints its content past its box; a layer that reads the inset and moves down when the keyboard report ends                                                                          |
| INV13        | `layerExitCopy.test.ts` and `layerExitCopy.interaction.browser.spec.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | A copy with an id, a form name, a form owner, or pointer reach; a copy off the layer's drawn box; a copy outside the top layer; a second copy for one layer                                                                                                                                                                                                                                                                  |
| INV6, INV7   | `useLayer.test.tsx`, `Popover.test.tsx`, `DropdownMenu.test.tsx`, `useMenuHover.test.tsx`, `gestureCounter.test.ts`, `outsidePress.test.ts` and `outsidePanClaim.test.ts`; `ScheduleEventPopover.a11y.chromium.spec.ts` and `ScheduleMonthEventPopover.a11y.chromium.spec.ts` in Chromium for one popover with many triggers: a press on another trigger opens it there, and a press on the open trigger ends closed; `LayerPanLightDismiss.interaction.browser.spec.ts` in Chromium for a touch that pans outside an open light-dismiss popover of the Popover family (Popover, Selector's list) and outside the anchored menus built on it (DropdownMenu, TabMenu, the Breadcrumbs, TopNav and SideNav menus) and ContextMenu, with and without `pointercancel`, including a pan that the browser reads as a tap, and for a resize handle and a swipe row dragged under an open Popover                                                                                                                | Duplicate close callback or the same press/re-hover reopens a surface; a press on another trigger of an open layer leaves it closed; a pan outside that light-dismisses an open Popover-family popover, a tap outside that leaves it open, or a page control's drag that the popover takes                                                                                                                                   |
| INV7a        | `gestureCounter.test.ts` (the release in flight, `afterRelease`); `DropdownMenu.test.tsx`: a row opening a Popover with a text field focuses the field within the event, under a finger (so the on-screen keyboard opens) and at a mouse click; `LayerSamePress.interaction.browser.spec.ts` in Chromium with a mouse and a finger: a DropdownMenu row opening a Popover and a BottomSheet, a ContextMenu row opening a Popover, and a row in an open Popover opening a nested Popover                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | A layer that the press which opened it closes, initial focus that waits past the event, a layer that the next outside press or Escape leaves open, or a nested child whose press closes its parent                                                                                                                                                                                                                           |
| INV8         | `useLayerDismissal.test.tsx`, `layerDismissalInvariants.test.tsx`, and `useFocusTrap.test.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Current top registered layer is skipped, two layers close, or a blocker leaks through                                                                                                                                                                                                                                                                                                                                        |
| INV9         | Representative Dialog, ContextMenu, Tooltip/HoverCard, and BottomSheet source/tests; `useBackdropPress.test.tsx`; `outsidePress.test.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | A current local channel silently changes ownership or policy                                                                                                                                                                                                                                                                                                                                                                 |
| INV10        | `LayerProvider.tsx`, `toastHost.tsx`, `LayerProvider.test.tsx`, `toastHost.test.tsx`, `toastHost.lateRegistration.test.tsx`, `useToast.tsx`, `ToastViewport.test.tsx`, `ToastViewport.modalHost.test.tsx`, and `scripts/layer-toast-bundle.test.mjs`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Provider begins relocating ordinary layers, Toast fallback loses its current lifecycle, a default provider renders differently from no provider, a Layer import loads a Toast module, or a toast added before Toast loads is lost                                                                                                                                                                                            |
| INV14, INV15 | Source boundary check over Core for top-layer hosts, exit copies, backdrop elements, lift, and rectangle-morph code outside the runtime and the lift module                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | A component building its own copy of a mechanism INV14 lists (top-layer mounting, close-request delivery, hold, exit copy, or backdrop element), or re-implementing the lift or the grow                                                                                                                                                                                                                                     |
| INV16        | `inputHold.test.tsx` (including its `'kept-inside'` dismissal cases), `holdEntranceInput.test.ts`, `inputHold.interaction.browser.spec.ts`, and `BottomSheetCloseFocus.test.tsx`; the Dialog and Drawer touch-entrance proofs in Chromium and WebKit; its `'outside'` cases, `DropdownMenuOutsideTap.test.tsx` and `__tests__/menuTouchOutside.test.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | A component that holds input on its own, a held key or assistive-technology action during a presentation, a pinch that no longer zooms, or a dismissal that lets its content be activated, inert content that still holds focus, or content made inert or blurred while focus stays inside a layer whose record keeps it live, or an outside tap that clicks a control beneath, or a press that cancels a move, fails        |
| INV17        | One runtime suite over every kind of layer root: a `useLayer` layer, inline and portaled, and the Dialog, Drawer, Lightbox, MobileNav, BottomSheetPanel, and ToastViewport content roots, each inside a plain `onClick` wrapper and a Core clickable container; nested layers                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | A click inside a layer root that reaches an ancestor bubble-phase handler, a caller's wrapper included; an outer layer's handler that receives an inner layer's press; or a document listener or light dismiss that no longer receives it                                                                                                                                                                                    |
| INV18        | `useLayer.test.tsx` (a closed trigger has no anchor-name, and the trigger of a shown or fading layer does) and `TooltipClosedTriggerAnchor.interaction.browser.spec.ts` in Chromium and WebKit                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | A closed trigger with an anchor-name, a shown or fading layer placed away from its anchor, or a surface around a closed trigger that stops while the main thread is busy                                                                                                                                                                                                                                                     |
| INV18        | `useLayer.test.tsx`: a closed state that declares a discrete `display` transition or a keyframe animation keeps the trigger's anchor name until those animations end, read from the closed state's style; a layer whose closed state declares neither is not read for animations at the close                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | A layer with such a closed-state exit placed away from its anchor while it fades, or an animation read on the close of a layer whose closed state declares no exit                                                                                                                                                                                                                                                           |
| INV20        | `layerEntranceSide.test.ts` and `popoverSurfaceMotion.test.ts`, which read one fixture table, for the side and the meeting point; `layerEntranceSide.test.ts` also for a step that stops at the room to a sized trigger, with no step for a layer flush against or over it; `LayerEntranceSide.interaction.browser.spec.ts` in Chromium and WebKit for the first frame of each anchored layer that flips, and `PopoverTouchMotion.interaction.browser.spec.ts` in Chromium and WebKit; `useLayer.test.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| INV21        | A source check over Core for a scroll, resize, observer or animation-frame handler that writes a layer's `top`, `left`, `inset`, `translate` or `transform` from a measured rectangle, excluding the keyboard lift; a performance trace of a page scroll with an open Popover, counting script position writes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | A script write of a layer's position during a scroll, or a handler outside DEC-9's four uses that moves a layer toward its anchor                                                                                                                                                                                                                                                                                            |
| INV22        | `LayerPressTransform.interaction.browser.spec.ts`: a browser case per layer that opens from a pressable trigger (Popover, DropdownMenu, Selector, MultiSelector, ComplexSelector, ContextMenu), by mouse and by finger: during and after a press, the layer's rectangle, layout box and computed transform match an unpressed open, a layer that opens on the press is placed from the untransformed box in its first frame, and a press on a trigger whose own layer is open leaves the trigger unscaled.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | A layer whose rectangle, size or computed transform changes while its trigger is pressed                                                                                                                                                                                                                                                                                                                                     |
| INV23        | `useLayer.test.tsx` "reads a postAdjust once as the layer shows and, at a scroll stop, only notifies" (one read, `position-try-fallbacks: none`, one style-only re-placement and one notification at `scrollend`, no second read), "reads a postAdjust again when the layer's block size changes, and not when it stays", "keeps the layer's own placement when a postAdjust has no target", "moves a post-adjustment to a layer element remounted while open" and "reads the caller's current postAdjust when the layer's block size changes"; `alignItemWithAnchor.test.ts` for the computed distance; `Selector.test.tsx` "places the default selected-item overlay by CSS, clamped to the gutter and the room above a keyboard, with no position fallback"; real-Chromium geometry of Selector's list at open and after a page scroll and its stop; a source check over Core for a component that reads its own layer's box, or a box inside it, to write a margin, inset or transform on that layer | A component's own measurement, resize observer or margin that moves its layer; a post-adjust read on scroll or at a scroll stop; an adjustment applied after the notification; a post-adjusted layer that flips, ends inside a block gutter or under a keyboard, or paints before the first write                                                                                                                            |

Current unit coverage proves emitted styles, reducers, state transitions, and DOM
placement. Native Popover, `<dialog>`, focus, top-layer ordering, and rendered
anchor geometry require real Chromium and WebKit evidence when changed. The
device safe-area term of the gutter is not reproducible in Chromium emulation;
it is proven on a device.
