---
schema_version: 1
template_version: 1
kind: family
id: family:overlay-dismissal
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-10-31
owners: [cixzhang, imdreamrunner]
review_triggers: [behavior, accessibility]
verified_by:
  [
    packages/core/src/Layer/useLayerDismissal.test.tsx,
    packages/core/src/Layer/layerDismissalInvariants.test.tsx,
    packages/core/src/Layer/layerDismissalFamilies.test.tsx,
    packages/core/src/Layer/useBackdropPress.test.tsx,
    packages/core/src/Drawer/Drawer.test.tsx,
    packages/core/src/hooks/useFocusTrap.test.tsx,
    packages/core/src/BottomSheet/BottomSheetSwitcher.test.tsx,
    packages/core/src/ContextMenu/ContextMenu.test.tsx,
    packages/core/src/CommandPalette/CommandPalette.test.tsx,
    packages/core/src/Popover/Popover.test.tsx,
    packages/core/src/hooks/useHotkeys.layers.test.tsx,
    packages/core/src/Popover/__tests__/PopoverSecondDocument.a11y.chromium.spec.ts,
    packages/core/src/DropdownMenu/__tests__/DropdownMenuSecondDocument.a11y.chromium.spec.ts,
    packages/core/src/Dialog/__tests__/DialogSecondDocument.a11y.browser.spec.ts,
    packages/core/src/BottomSheet/__tests__/BottomSheetCloseScroll.a11y.browser.spec.ts,
    packages/core/src/Dialog/__tests__/DialogCloseScroll.a11y.browser.spec.ts,
    packages/core/src/List/__tests__/ListReorder.test.tsx,
  ]
members:
  [
    component:Dialog,
    component:AlertDialog,
    component:Popover,
    component:DropdownMenu,
    component:DropdownMenuSubMenu,
    component:MoreMenu,
    component:Tooltip,
    component:HoverCard,
    component:Lightbox,
    component:MobileNav,
    component:BottomSheet,
    component:BottomSheetSwitcher,
    component:CommandPalette,
    component:ContextMenu,
    component:PowerSearchEditPopover,
    component:Drawer,
    component:BreadcrumbItem,
    component:ChatComposerInput,
    component:ComplexSelector,
    component:DateInput,
    component:DateRangeInput,
    component:DateTimeInput,
    component:Selector,
    component:MultiSelector,
    component:PowerSearch,
    component:BaseTypeahead,
    component:Typeahead,
    component:Tokenizer,
    component:SideNavHeading,
    component:SideNavItem,
    component:TabMenu,
    component:TopNavHeading,
    component:TopNavMenu,
    component:TopNavMegaMenu,
    component:Tour,
    component:ChatEmojiPicker,
    component:Table,
    component:List,
  ]
architecture: [architecture:public-component-api]
contributing: []
deciding_specs: []
---

# Overlay dismissal family contract

<!-- review-applicability:v1 -->

```json
{
  "scope": "global",
  "triggers": {
    "layering": ["FR1", "FR2", "FR3", "FR6", "FR12"]
  },
  "concerns": {
    "focus-return": {
      "names": [
        "focusForLastInput",
        "isFocusDetached",
        "useFocusReturnVisibility"
      ],
      "claims": ["FR9"]
    }
  }
}
```

## Intent

A person dismissing layered UI should affect only the topmost relevant surface.
A nested surface must not close its host on the same Escape press or platform
close request when logical depth or DOM containment establishes that ordering.
A trigger-anchored member rendered in a same-origin iframe or a
Picture-in-Picture window dismisses there and returns focus in the document it
was opened from, as it does in the page; BottomSheet, BottomSheetSwitcher and Lightbox do so in a
Picture-in-Picture window only, and Drawer and MobileNav stay in the page.

## Membership rule

A component belongs when it owns a layered surface for which Escape or a platform
close request is a valid dismissal command. Every member must participate in the
shared dismissal stack while that surface is present. Membership follows the
observable responsibility, not whether the current implementation has completed
adoption; a local Escape listener is a deviation to migrate, not an intentional
exclusion.

A component that creates its own popup with `usePopover`, `useLayer`, a focus
trap, or a native dialog is a member when it owns that popup's dismissal. A
component that merely composes another member as ancillary content inherits that
member's behavior without joining on that basis. Membership is open-ended:
every newly shipped surface that meets this rule must join the shared stack and
this record's current membership snapshot must be updated with it.

- **Current members:** Dialog, AlertDialog, Popover, DropdownMenu,
  DropdownMenuSubMenu, MoreMenu, Tooltip, HoverCard, Lightbox, MobileNav,
  BottomSheet, BottomSheetSwitcher, CommandPalette, ContextMenu,
  PowerSearchEditPopover, Drawer, and the component-owned popup surfaces
  listed below.
- **Component-owned input popups:** ChatComposerInput, ComplexSelector,
  DateInput, DateRangeInput, DateTimeInput, Selector, MultiSelector,
  PowerSearch, BaseTypeahead, Typeahead, and Tokenizer. TextInput, TextArea,
  NumberInput, TimeInput, and FileInput do not own a popup; rendering a Tooltip
  for supporting or disabled text does not make the input itself a member.
- **Other component-owned popups:** BreadcrumbItem, SideNavHeading,
  SideNavItem, TabMenu, TopNavHeading, TopNavMenu, TopNavMegaMenu, Table filtering,
  List's reorder-mode hint, Lab Tour, and Lab ChatEmojiPicker.
- **Hook-owned hints:** the `useKeyboardHint` hint, which Toolbar, TabList, and
  SegmentedControl render.
- **Collaborators:** `useLayerDismissal`, `layerStack`, `LayerDepthProvider`,
  and `useFocusTrap` own or adapt the shared protocol.
- **Nonparticipating layers:** A layer that has no dismissal behavior is not a
  member. A visual-only outline rendered through Layer is the canonical example:
  it neither handles Escape nor receives a platform close request.

## Shared owner

- `useLayerDismissal` registers an active surface and adapts a
  browser-initiated close request to the shared topmost check.
- `layerStack` owns presence filtering, ordering, and the document-level
  Escape listener: one in each document that holds a registered member (FR8).
- `LayerDepthProvider` carries logical nesting through the React tree for members
  that provide it to their descendants. Members without that provider do not
  guarantee nested ordering after descendant content leaves DOM containment.
- `useHotkeys` owns page and in-layer shortcuts under FR12. It registers no
  member; it reads the stack for the topmost modal layer, and FR12's limit line
  records the one known exception.
- `useFocusTrap` joins the same stack when it is active and receives an
  `onEscape` callback. A focus trap without `onEscape` is not a dismissible
  surface and does not register.
- `utils/focusReturnOpener` reads the element that opened Dialog, Drawer,
  BottomSheet and BottomSheetSwitcher (`layerOpener`), also after focus moved
  into the layer or its frame as it opened; these four read no opener of
  their own (`architecture:react-component-runtime` INV16). Dialog returns
  focus through `utils/focusReturn`; Drawer, BottomSheet and
  BottomSheetSwitcher run their own focus return. Lightbox and MobileNav read
  and return their own opener.

## Canonical concepts

| Concept         | Values or states           | Default semantics                                                                 | Stability |
| --------------- | -------------------------- | --------------------------------------------------------------------------------- | --------- |
| membership      | member or nonparticipant   | A surface with Escape/platform-close behavior is a member                         | current   |
| adoption        | shared, partial, or local  | Local handling is a deviation to migrate, not a membership exception              | current   |
| registration    | active or inactive         | Only an active, enabled surface participates                                      | current   |
| presence        | present or absent          | An absent registered surface is skipped                                           | current   |
| Escape behavior | `close` or `block`         | `close` invokes the member's dismissal callback; `block` consumes without closing | current   |
| logical depth   | non-negative nesting level | A provider marks descendant surfaces as deeper than its host                      | current   |
| close request   | Escape or platform request | The topmost registered present member decides the result                          | current   |

## Cross-component invariants

- **FR1 — Every dismissible layered surface participates.** A member must join
  the shared dismissal stack while present. A component-specific Escape
  listener or registry does not satisfy this invariant.
- **FR2 — One request affects one surface.** An unclaimed Escape press is routed
  to exactly one topmost registered present member. That member either invokes
  its dismissal callback or blocks the request; the request does not continue
  to a member behind it. A `usePopover` popover with
  `tabBehavior: 'pageOrder'` is present for Escape only while
  focus is inside it, or on or inside its anchor or trigger (`spec:AST-116`
  FR15); otherwise
  the press goes to the member beneath it, or to the page when none is. A
  Tour step without a backdrop follows that rule, and a
  step with a backdrop takes Escape as a modal layer does (`spec:AST-119`
  FR14).
- **FR3 — Platform close requests use the same topmost rule.** A member receiving
  a browser or platform close request closes only when it is the topmost
  registered present member. A request aimed at a lower member is declined.
  Presence follows FR2, so a `'pageOrder'` popover that is not present does not
  take the request, and it goes to the member beneath it.
- **FR4 — Available nesting signals outrank host placement.** When a member
  provides `LayerDepthProvider`, React-tree depth orders its descendant layers
  ahead of the member even when both mount in the same commit. DOM containment
  may resolve equal-depth nesting; stable active-cycle registration order resolves
  unrelated surfaces. A member without the provider does not guarantee this
  ordering for descendant content that is no longer DOM-contained.
- **FR5 — Content may claim Escape first.** The shared listener runs in the
  bubble phase and stands down when content has already handled the event.
- **FR6 — Text composition is not layer dismissal.** Escape used to cancel an
  active IME composition is consumed without dismissing a member, and a
  platform close request is declined while composition is active.
- **FR7 — Registration does not define open-state ownership.** The stack invokes
  the selected member's dismissal callback. Whether that request immediately
  closes the surface is owned by the member's component contract and caller.
- **FR8 — A member works in the document it renders in.** A member opens and
  takes Escape and platform close requests in the document of the element it
  registers with, which is where it renders: Dialog (and AlertDialog and
  CommandPalette through it), Lightbox, MobileNav, BottomSheet,
  BottomSheetSwitcher and Drawer register their dialog, ContextMenu its menu, and
  a focus trap its container. Trigger-anchored members, Dialog, Popover and
  every member built on it, DropdownMenu, ContextMenu, Tooltip and HoverCard,
  render in the page, a same-origin iframe, or a Document Picture-in-Picture
  window. BottomSheet, BottomSheetSwitcher and Lightbox cover the window they
  render in and work in the page and in a Picture-in-Picture window, not inside
  an embedded iframe. Drawer and MobileNav are page-level and work only in the
  page's document. An Escape press or platform close request is ranked only
  among the registered present members of the document it arrives in, and FR2
  and FR3 apply within that document, so a host and the members nested in it
  keep one order wherever they render. A member of another document is never a
  candidate. An unpinned Tooltip never wins or blocks an Escape press against
  another member, and a Tooltip pinned open by a press takes Escape
  first (`spec:AST-003` FR4, DEC-6): Escape closes an unpinned Tooltip only when
  it is the only present member in its document. The stack listens once in each document that holds a
  member and stops when its last member leaves.
- **FR9 — Focus returns in the opener's document.** Closing a trigger-anchored
  member returns focus, when it would otherwise be lost, to the member's return
  target, in the opener's document, with the ring the last input in that
  document calls for (`architecture:interaction-modality` INV1); a BottomSheet,
  BottomSheetSwitcher, or Lightbox does the same in a Picture-in-Picture window.
  When the return target is a Tab stop that fits inside the visible area of its
  scrollers but is not wholly inside it, the return scrolls it just into view
  (the nearest edge), whichever input closed the surface: the person keeps
  their place at the control they return to. A return target larger than that
  visible area, such as a scrollable table viewport taller than the screen, is not scrolled. A return target that is not a Tab stop is
  never scrolled to: a browser may record a focusable ancestor of the pressed
  control as the return target (WebKit focuses the nearest focusable ancestor
  of a tapped button, such as a `tabindex="-1"` main region), and a reveal of
  that ancestor would scroll the page to its top edge (DEC-3). A return target
  that holds a temporary tab stop (`tabindex="-1"`, as `spec:AST-116` FR20
  gives a fallback target) is not a Tab stop under FR9 and is not scrolled into
  view.

- **FR10 — A backdrop press starts and ends on the backdrop.** Dialog with
  `purpose="info"`, Drawer's scrim, CommandPalette through its Dialog,
  BottomSheet with `purpose="info"`, and BottomSheetSwitcher step scrim
  dismiss on a backdrop press only when the press both started and ended on
  the backdrop. A press that crosses the member's edge either way, such as a
  text selection or a slider drag released past the edge, does not dismiss
  it, and a cancelled pointer ends the press. The rule is the same for a
  mouse, a pen, and a finger, and these members share one implementation.
- **FR11 — The topmost surface consumes its outside press.** An outside press
  that light-dismisses the topmost surface is consumed by it; a host surface
  under it does not also light-dismiss on that press. A backdrop press that
  closes a layer open inside a Dialog with `purpose="info"`, a Drawer with its
  scrim, or CommandPalette (a menu, a popover, a combobox list, a date
  calendar, a pinned tooltip, or a context menu) leaves the host open, and the
  next backdrop press dismisses the host. A layer that hides on its own, such
  as a tooltip whose trigger lost focus, does not consume the press. A press
  that closes only the layer leaves focus inside the host: where the closed
  layer returns it, or else on the host itself. The rule is the same for a
  mouse, a pen, and a finger.
- **FR12 — Page shortcuts stand down while a modal layer is open.** A modal
  layer is a present member that is a `<dialog>` the browser shows as modal
  (`:modal`), so the page behind it is inert. A shortcut that `useHotkeys`
  registers outside it does not fire while it is present in its document. A
  shortcut registered inside a modal member, in its React subtree, fires only
  while that member is the topmost present modal member. A non-modal member (a
  menu or Popover in its anchored presentation, a Popover even with `isModal`,
  a HoverCard, a Tooltip, or a Drawer or BottomSheet without a scrim) leaves
  page shortcuts working, so a menu item's own shortcut works while an anchored
  menu is open; a key the member handles itself,
  such as a menu's type-to-find, is not passed on.
  An Escape that the stack routes to a member is consumed there first (FR2,
  FR5), so a page `escape` shortcut does not also run. A shortcut's
  `isDisabled` and `allowInInputs` work as before, and browser and operating
  system shortcuts are outside this rule (DEC-4).

FR3 gap: a platform close request does not reach a `usePopover` popover with
`tabBehavior: 'pageOrder'`.
FR9 gap: an anchored Popover or ContextMenu returns focus to an element that
takes focus on its own, such as a control or a region with `tabindex`, with a
plain focus, which the browser scrolls into view as it chooses.
FR12 limit: Lab's Tour step with a backdrop is not a `:modal` dialog, so page
shortcuts keep working behind it.

## Allowed component variation

- **AV1 — Focus.** Members own focus entry, containment, movement, and the
  return target. FR9 fixes the document focus returns in, and when the return
  scrolls.
- **AV2 — Modality.** Members may be modal or non-modal and own any inertness or
  backdrop behavior.
- **AV3 — Positioning and hosting.** Members may use native dialog placement,
  CSS anchor positioning, fixed coordinates, or a component-owned host.
- **AV4 — Outside dismissal.** Members own whether and how pointer, hover,
  focus-loss, backdrop, touch, or gesture interaction dismisses them; the
  backdrop press of the members FR10 names follows FR10 and FR11.
- **AV5 — Open-state API.** Members own controlled and uncontrolled state,
  defaults, callback names, and imperative commands.
- **AV6 — Presentation.** Members own animation, visual treatment, and theming
  anatomy. The dismissal registry exposes no theme target or rendered wrapper.

## Representative matrix

| Member and state                                       | Shared invariant                                                                                                                 | Deliberate variation                                                                                                                |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Dialog inside Dialog                                   | Inner dialog handles the first request                                                                                           | Dialog supplies native modality and focus behavior                                                                                  |
| Popover inside Dialog                                  | A `'contain'` popover, or a `'pageOrder'` one holding focus, handles the first Escape                                            | Popover supplies anchoring, portal placement, and focus policy                                                                      |
| Tour step without a backdrop                           | Takes Escape only while focus is in its callout, or on or inside its anchor (`spec:AST-119` FR14)                                | Escape ends the tour with `'escape'`; the step has no outside dismissal                                                             |
| Tour step with a backdrop                              | Handles Escape as a modal layer does (`spec:AST-119` FR14)                                                                       | A press outside the callout ends the tour with `'backdrop'`                                                                         |
| Registered descendant inside CommandPalette            | Descendant handles the first Escape                                                                                              | CommandPalette inherits Dialog's shared stack participation                                                                         |
| Tooltip or HoverCard inside Dialog, in page            | An open HoverCard handles the first Escape; over an unpinned Tooltip, the Dialog takes it; a pinned Tooltip takes it first       | Hover families decide when they are present and how controlled state responds                                                       |
| Lightbox or MobileNav above a required Dialog          | Top member handles the request                                                                                                   | Required Dialog uses `block` only when it is topmost                                                                                |
| Required Dialog alone                                  | Request is consumed without closing                                                                                              | Dialog purpose selects `block` behavior                                                                                             |
| Self-owned input popup                                 | Popup participates while present                                                                                                 | Input owns selection, focus, open state, positioning, and outside dismissal                                                         |
| Two unrelated registered surfaces                      | Later active-cycle registration is topmost                                                                                       | Neither surface is treated as nested                                                                                                |
| Platform close request sent to a lower Dialog          | Lower Dialog stays open                                                                                                          | The platform targets a host; the shared check decides whether it may close                                                          |
| Popover in an iframe, Dialog in the page               | Request goes to its own document's top member                                                                                    | The app renders into the second document through a portal                                                                           |
| Popover inside Dialog in an iframe                     | A `'contain'` popover, or a `'pageOrder'` one holding focus, handles the iframe's first request                                  | Both register their own elements, so they rank in the iframe's order                                                                |
| Tooltip or HoverCard inside Dialog, in iframe          | An open HoverCard handles the first Escape there; over an unpinned Tooltip, the Dialog takes it; a pinned Tooltip takes it first | An unpinned Tooltip never wins or blocks Escape against another member; a pinned Tooltip takes it first (`spec:AST-003` FR4, DEC-6) |
| ContextMenu in a Picture-in-Picture window             | Escape closes it; focus returns to its opener there                                                                              | The menu opens where the person pressed (FR8, FR9)                                                                                  |
| BottomSheet or Lightbox in a Picture-in-Picture window | Escape closes it; focus returns to its return target there                                                                       | The surface covers that window (FR8, FR9)                                                                                           |
| BottomSheet or Lightbox in an embedded iframe          | Not supported                                                                                                                    | A surface that covers its window works only where the window is the app (FR8)                                                       |
| Drawer or MobileNav                                    | Page only                                                                                                                        | Page-level surfaces stay in the page's document (FR8)                                                                               |

## Adoption and exceptions

| Components or surface                                                                                                                                                                                                                                                                | Adoption                                                      | Current deviation or limitation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dialog, AlertDialog, Popover, MobileNav, Drawer, CommandPalette                                                                                                                                                                                                                      | shared owner; CommandPalette composes Dialog                  | none                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Tooltip, HoverCard                                                                                                                                                                                                                                                                   | shared owner with DOM presence reporting                      | Neither provides nesting depth to descendant layers. Implementation gap: a Tooltip consumes Escape when it is the topmost layer, so the layer beneath it stays open for that press, and a Tooltip in another document is never closed by Escape (`component:Tooltip` FR6); FR8 gives that press to the layer beneath and closes a lone Tooltip in its own document. A Tooltip that a press pinned open through `useTooltip`'s `show()`, as a press on InfoTip does, takes Escape first (`spec:AST-003` FR4, DEC-6; `component:Tooltip` FR9, FR12); a HoverCard has no press pin. |
| Focus traps with `onEscape`                                                                                                                                                                                                                                                          | shared owner through `useFocusTrap`                           | They provide DOM containment, not descendant depth                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| BreadcrumbItem, ChatComposerInput, ComplexSelector, DateInput, DateRangeInput, DateTimeInput, Selector, MultiSelector, PowerSearch, BaseTypeahead, Typeahead, Tokenizer, SideNavHeading, SideNavItem, TabMenu, TopNavHeading, TopNavMenu, TopNavMegaMenu, Table, Lab ChatEmojiPicker | shared owner through `usePopover` or a composed Popover owner | Table filtering owns controlled Popover state and discards its draft on close; ChatEmojiPicker owns controlled Popover state                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Lab Tour                                                                                                                                                                                                                                                                             | shared owner through `useLayerDismissal` on its callout       | Escape ends the tour from the places `spec:AST-119` FR14 names; without a backdrop the step has no outside dismissal, and with one a press outside the callout ends the tour with `'backdrop'` (`component:Tour` FR1)                                                                                                                                                                                                                                                                                                                                                            |
| DropdownMenu root, MoreMenu, ContextMenu, Selector, MultiSelector, TopNavHeading, TopNavMenu, TopNavMegaMenu, SideNavHeading, SideNavItem, Lightbox                                                                                                                                  | shared owner                                                  | Implementation gap: in another document (for Lightbox, a Picture-in-Picture window), each decides focus return from the page's document and last input, so focus returns to the frame element or the page, or without the ring the last input in its document calls for (FR9)                                                                                                                                                                                                                                                                                                    |
| BottomSheet, BottomSheetSwitcher                                                                                                                                                                                                                                                     | shared owner                                                  | none                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| List's reorder-mode hint                                                                                                                                                                                                                                                             | shared owner, registered while reorder mode is on             | none                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| DropdownMenuSubMenu, PowerSearchEditPopover                                                                                                                                                                                                                                          | local only                                                    | Must migrate from component-specific listeners or registries to the shared owner                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

The rows marked partial or local are current adoption gaps against FR1, and the
rows naming an implementation gap are gaps against FR8 or FR9. They are not
approved exceptions. The implementation gaps listed are the known ones, not a
full inventory: a member found deciding focus return or Escape from the page's
document is the same known gap. Migration must preserve each component's existing focus,
modality, positioning, outside-dismissal, and open-state contracts.

## Verification map

| Contract           | Verification                                                                                                    | Representative members and states                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Mutation or failure expectation                                                                                                                                     |
| ------------------ | --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1, FR2, FR4, FR5 | `useLayerDismissal.test.tsx`; `BottomSheetSwitcher.test.tsx`; `ContextMenu.test.tsx`; `CommandPalette.test.tsx` | synthetic provider depth, same-DOM containment, non-modal switcher nesting, ContextMenu nested layers, CommandPalette descendant nesting, unrelated, blocking, content-handled, present/absent                                                                                                                                                                                                                                                                                                                                                                                                                  | Removing depth, presence filtering, or event deferral sends Escape to the wrong surface                                                                             |
| FR2, FR3, FR4, FR6 | `layerDismissalInvariants.test.tsx`                                                                             | nested same-DOM Dialogs, Lightbox over Dialog, Dialog in BottomSheet, platform cancel, IME                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | One request closes two surfaces, closes a host before its child, or dismisses during composition                                                                    |
| FR1, FR2, FR3, FR7 | `layerDismissalFamilies.test.tsx`                                                                               | Dialog, Lightbox, MobileNav, BottomSheet, Tooltip, HoverCard; controlled and blocking states                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | A family bypasses the stack, a lower member handles a request, or controlled ownership is ignored                                                                   |
| FR1                | `useFocusTrap.test.tsx`                                                                                         | active, nested, and deactivated traps with `onEscape`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | A dismissible trap stays off the shared stack or nested traps respond together                                                                                      |
| FR1, FR2           | `ListReorder.test.tsx`                                                                                          | List's reorder-mode hint holding the focus, above an open layer                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Escape reaches the layer below, or reorder mode outlives the Escape                                                                                                 |
| FR8                | `useLayerDismissal.test.tsx`; `Popover.test.tsx`                                                                | members in the page and a same-origin iframe; a Popover alone and inside a Dialog, in an iframe                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | A press in one document dismisses a member of another, or a host closes over its nested layer                                                                       |
| FR8                | `DropdownMenuSecondDocument.a11y.chromium.spec.ts`                                                              | a DropdownMenu in an iframe, in a Picture-in-Picture window and in a window that `window.open` opens: a mouse press opens it, and the menu stays open through that press's release                                                                                                                                                                                                                                                                                                                                                                                                                              | A press in the second document goes uncounted, so its release light-dismisses the menu it opened                                                                    |
| FR8                | `PopoverSecondDocument.a11y.chromium.spec.ts`                                                                   | a Popover in an iframe and in a Picture-in-Picture window, alone and with one open in the page                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | A press in the second document misses its own layer or dismisses the page's                                                                                         |
| FR9                | `DialogSecondDocument.a11y.browser.spec.ts`                                                                     | a Dialog in an iframe and in a Picture-in-Picture window, closed by Escape or a control inside it, and a Dialog in an iframe opened from the page                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Focus lands outside the opener's document, or its ring does not follow the closing input                                                                            |
| FR9                | `BottomSheetCloseScroll.a11y.browser.spec.ts`; `DialogCloseScroll.a11y.browser.spec.ts`                         | a BottomSheet and a Dialog whose trigger sits in a tall focusable region of a scrolled page, closed by a control inside, by the backdrop, and by Escape, in Chromium and WebKit                                                                                                                                                                                                                                                                                                                                                                                                                                 | The page's scroll offset or the trigger's place on screen changes across the close                                                                                  |
| FR9 reveal         | `FocusReturnReveal.a11y.browser.spec.ts`; `focusReturn.test.ts`; evidence gap: no anchored Popover case         | a Dialog, a BottomSheet and a DropdownMenu whose Tab-stop opener the page scrolled out of view or partly out of view, closed by Escape, by a control inside, and by a pointer press outside; a contenteditable region and a video with controls as the return target; a return target that is not a Tab stop, and a Tab-stop target larger than the visible area, in Chromium and WebKit; an anchored Popover whose Tab-stop opener the page scrolled out of view (its plain-focus return is an FR9 gap); a DropdownMenu whose keyboard open already scrolled its opener into view, where the reveal is a no-op | a Tab-stop return target left wholly or partly out of view, scrolled past its nearest edge, or a non-Tab-stop or larger-than-view target scrolled to                |
| FR8, FR9           | Real-browser second-document checks; implementation gap: only Dialog, Popover and HoverCard have them           | Dialog, Popover, DropdownMenu, MoreMenu, ContextMenu, Selector, MultiSelector, TopNavHeading, TopNavMenu, TopNavMegaMenu, SideNavHeading, SideNavItem, Tooltip and HoverCard, each in a same-origin iframe and in a Picture-in-Picture window: opens and takes Escape in the document it renders in (an unpinned Tooltip only when no other member is present; a pinned Tooltip before the member beneath it), and returns focus in the opener's document                                                                                                                                                       | The member opens or ranks in another document, a pinned Tooltip lets Escape reach the member beneath it, or focus lands on the frame element, the page, or the body |
| FR8, FR9           | Real-browser second-document checks; implementation gap: none has them                                          | BottomSheet, BottomSheetSwitcher, and Lightbox in a Picture-in-Picture window: opens, takes Escape, and returns focus to its return target there                                                                                                                                                                                                                                                                                                                                                                                                                                                                | The surface ranks in the page, or focus lands on the page or the body                                                                                               |
| FR8                | Source check over Drawer and MobileNav                                                                          | Drawer and MobileNav rendered from a control in a second document                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | A page-level surface moves into the second document                                                                                                                 |
| FR10               | `useBackdropPress.test.tsx`; `BackdropPress.a11y.chromium.spec.ts`                                              | Dialog (`purpose="info"`), Drawer scrim, CommandPalette, BottomSheet (`purpose="info"`), and BottomSheetSwitcher step scrim, with a mouse and a finger: a press that starts and ends on the backdrop, one that starts inside and ends on it, one that starts on it and ends inside, a cancelled pointer, and a backdrop start followed by a press inside                                                                                                                                                                                                                                                        | A press that crosses the edge either way dismisses, a cancelled or earlier press carries over, or a press on the backdrop alone does not dismiss                    |
| FR11               | `useBackdropPress.test.tsx`; `BackdropPress.a11y.chromium.spec.ts`                                              | Dialog (`purpose="info"`), Drawer scrim, BottomSheet (`purpose="info"`), and BottomSheetSwitcher step scrim with a menu open inside, with a mouse and a finger: a backdrop press, then a second one; a Dialog with a Typeahead list, a DateInput calendar, a pinned InfoTip, or a ContextMenu open inside, with a mouse; a DateTimeInput time list whose field blurs at mousedown; a press while a tooltip hides on its own; a press that closes no layer above                                                                                                                                                 | A press that closes the menu also closes the host, or the second press leaves the host open                                                                         |
| FR12               | `useHotkeys.layers.test.tsx`                                                                                    | ⌘K with a Dialog open; a page ⌘K with an anchored DropdownMenu open; a page "?" that toggles a plain Popover; a DropdownMenu inside a Dialog; a shortcut set up inside the Dialog; a page `escape` shortcut with a Dialog open; a DropdownMenu in its bottom-sheet presentation holds a page shortcut, and a shortcut set up in a bottom-sheet Popover runs                                                                                                                                                                                                                                                     | A page shortcut fires under a modal layer, a page shortcut stops under a menu or popover, or a shortcut in a covered modal layer fires                              |

## Decision links

### DEC-1 — Membership follows dismissal responsibility

**Decider:** `cixzhang`, `2026-08-30`

Every layered surface for which Escape or a platform close request is a valid
dismissal command belongs to this family and must participate in the shared
stack. Membership is open-ended: every newly shipped surface that meets this
rule must join the stack. Existing component-local listeners and registries are
adoption gaps, not intentional exclusions. Components that own their own input
popup are members; components that only compose another member as ancillary
content are not members on that basis. The members metadata and adoption table
are the audited current snapshot, not a closed set.

A layer with no dismissal behavior does not participate. A visual-only outline
rendered through Layer is the canonical nonparticipating example.

### DEC-2 — Each surface works in the document it belongs to

**Decider:** `cixzhang`, `2026-10-31`

A key press and a platform close request reach only the document they happen
in, and each document keeps its own browser top layer and its own focus. A
member therefore opens and ranks in the document it renders in, and returns
focus in its opener's document. A trigger-anchored member renders in the page, a
same-origin iframe, or a Picture-in-Picture window. A surface that covers its
window, BottomSheet, BottomSheetSwitcher or Lightbox, works where the window is
the app: the page or a Picture-in-Picture
window, not an embedded iframe. Page-level surfaces stay in the page. One
request still affects exactly one surface: the topmost one in the document
where the person acted.

Rejected: one order across documents, where a press in one window dismisses a surface in another.

### DEC-3 — A returning focus reveals a hidden Tab stop that fits the view, never another target

**Decider:** `cixzhang`, `2026-11-17 08:02 PT`

When a surface closes after the page behind it scrolled, focus returns to an
opener now off screen, and the person loses their place: a keyboard user's next
key acts out of view, and a pointer or touch user cannot see where focus went.
A Tab-stop opener that fits the visible area is therefore scrolled just into view, whichever input closed the surface; a larger target, such as a scrollable table viewport taller than the screen, is not, since revealing it jumps the page to its edge. A return target that is not a Tab stop
is most often a region WebKit recorded in place of the pressed control, and
revealing it jumps the page to that region's top edge, so it is never scrolled
to.

Rejected: never scrolling on return (a keyboard user lands on a control they
cannot see), and revealing every return target (WebKit's region jump).

### DEC-4 — Page shortcuts stand down while a modal layer is open

**Decider:** `cixzhang`, `2026-12-21`

A person working in a dialog, a menu, or a popover acts in it. A page shortcut
that fires behind it, such as `mod+k` opening a command palette or `/` moving
focus to the page's search, takes the person out of the surface they are using
and opens something they cannot see. The family already sends Escape, platform
close requests, and outside presses to the topmost member (FR2, FR3, FR11), so
shortcuts registered through `useHotkeys` follow the same topmost rule (FR12),
with no new prop.

Amended: `cixzhang`, `2026-12-22`: only a modal layer, a `<dialog>` the browser
shows as modal, holds page shortcuts. An anchored menu or popover leaves them working, so
a page shortcut that a menu item shows works while the menu is open, and a key
the menu handles itself is not passed on. Rejected: standing down under every
open layer, which stops a menu bar's own shortcuts, a Popover that a page key
toggles, and a tour's arrow keys. Rejected: a per-shortcut `scope` option, which
is new API with one report and leaves the default wrong.

## Open questions

None. Focus entry, containment, movement, and the return target, modality,
positioning, outside dismissal, and open-state APIs are outside this family
contract; FR9 fixes only the document focus returns in and when the return scrolls. The mapped tests do not render a nested
layer through a real portal; a real portal fixture is required before this
contract can claim verified portal coverage.

## Content boundary

This file owns family membership, topmost registered Escape and platform-close
behavior, the shortcuts `useHotkeys` registers outside and inside a member
(FR12), and the logical-depth and DOM-containment signals currently used to
order those requests. A member guarantees descendant depth only when it provides
`LayerDepthProvider`; this record does not claim verified nesting through a real
portal. It owns the document a member opens, dismisses, and returns focus in
(FR8, FR9). It does not define focus entry, containment, movement, or the return
target, modality, positioning or
anchoring, portal placement, outside interaction, programmatic component
commands, open-state APIs, animation, or theming. Those remain component,
family, or architecture responsibilities.
