---
schema_version: 3
template_version: 5
kind: component
id: component:TreeList
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-09-20
owners: [cixzhang]
review_triggers: [public-api, behavior, theming, accessibility]
verified_by:
  [
    packages/core/src/TreeList/TreeList.test.tsx,
    packages/core/src/hooks/nestedTouchPress.adopters.test.tsx,
    packages/core/src/TreeList/__tests__/TreeListGuideAlignment.interaction.browser.spec.ts,
    packages/core/src/TreeList/__tests__/TreeListExpand.interaction.browser.spec.ts,
    packages/core/src/theme/themingTargets.test.ts,
    scripts/check-knowledge.mjs,
  ]
modules: []
families: [family:navigation-destinations]
design_specs: []
architecture:
  [
    architecture:component-theming-surface,
    architecture:interaction-modality,
    architecture:public-component-api,
    architecture:react-component-runtime/INV12,
  ]
contributing: []
system_specs:
  [
    spec:AST-002/DEC-1,
    spec:AST-005/DEC-1,
    spec:AST-094/FR4,
    spec:AST-105,
    spec:AST-085/FR1,
    spec:AST-085/FR2,
    spec:AST-085/FR4,
    spec:AST-105/FR4,
    spec:AST-105/FR1,
    spec:AST-105/FR3,
    spec:AST-105/FR2,
  ]
---

# TreeList component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                               |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Public contract         | Each `TreeListItemData` may carry the standard `className`, `style`, and `xstyle` styling inputs for its Item row.                                                                                                                                     |
| Behavior                | All supplied styling inputs compose on the same Item row box—the element that paints the row, owns its hover state, and contains its visible content. They do not target the outer semantic `<li>`.                                                    |
| End-user impact         | A builder can reveal or style content for one row without causing every row in the tree to react.                                                                                                                                                      |
| Builder impact          | The three standard styling mechanisms remain interchangeable parts of one row-styling seam. A builder may use one or combine them; no existing callsite must opt in. A theme can replace the chevron through the `tree-disclosure` indicator (FR10).   |
| Compatibility/readiness | The contract is additive and keeps default output, except FR8's group glide (FR8 gap: only under a coarse pointer today), DD5's Guides, and AR3's keyboard path to row controls (AR3 gap: row controls are extra Tab stops). Its authority is current. |
| Review checks           | Reject an implementation that omits one mechanism from the durable API, sends the mechanisms to different elements, drops a supplied value, targets the semantic `<li>`, or moves the promised row target without an explicit compatibility decision.  |
| Governing rules         | [Public component API INV5–INV6](../../../architecture/public-component-api.md) and [AST-002 FR1, FR4, FR7–FR10, FR12, and DEC-1](../../AST-002/spec.md) govern admission, predictability, and composition of the component-local styling seam.        |

This table is a review projection; the body below is authoritative.

## Intent

TreeList presents hierarchical data as expandable tree rows. It owns the stable
row boundary needed for one item's caller-supplied presentation or relational
styling to differ from its peers without exposing the semantic list container or
requiring product code to reconstruct TreeList behavior.

## Compatibility and migration

- Released default preserved: `no`. Under every pointer, the rows below a toggled group glide as it fades (FR8;
  FR8 gap: only under a coarse pointer today), and a Guide line ends at the last
  row it joins instead of running on beside an expanded last row's children
  (DD5), and a control in a row's Start or End content is no longer a Tab
  stop, F2 on the row reaches it, and while it has focus the tree's arrows, Home,
  End, typeahead, Enter and Space no longer act on the row (AR3)
- Compatibility class: additive optional public API, plus FR8's group motion and DD5's Guide lines under every pointer and AR3's keyboard path to row controls; no other
  default rendering, DOM, styling, or interaction changes when the inputs are
  absent
- Controlled/uncontrolled behavior: unchanged
- Migration decision: none; existing callsites remain valid

The durable contract includes `className`, `style`, and `xstyle` even while
implementation work is staged. Current implementation availability does not narrow
the accepted API direction. Consumer syntax and release timing belong in
`TreeList.doc.mjs` and release notes.

## Ownership boundary

**Owns**

- The Tree list, Item, Chevron, Item label, and Guide parts and their five current
  targets.
- The stable Item description rendered below an Item label.
- Hierarchical placement, indentation, expansion, selection, and tree semantics.
- One stable per-item styling seam on the Item row box.

**Does not own / non-goals**

- The caller's style values, selector vocabulary, or authored class names.
- A styling seam on the semantic `<li>`, child group, or caller-provided slot
  content.
- The Chevron glyph artwork and Icon target — owned by `component:Icon`.
- Header, Start content, and End content supplied through consumer slots — owned
  by the product callsite.
- New targets for Item description or caller-provided slots.

## Public concepts

| Concept          | Closed values or states               | Meaning                                                                                                           | Availability by variant/orientation/state | Default                                               | Owner                | Stability | Invalid-value behavior                                          |
| ---------------- | ------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | ----------------------------------------------------- | -------------------- | --------- | --------------------------------------------------------------- |
| Item row styling | `className`, `style`, and/or `xstyle` | Applies caller-supplied classes, inline styles, or StyleX styles to one item's stable row box.                    | Every rendered item row                   | Absent                                                | `component:TreeList` | Stable    | TypeScript rejects unsupported values; supplied inputs compose. |
| Animated layout  | absent, a `useAnimatedLayout` handle  | Whether expanding and collapsing a row glide the content after it, up to the handle's container (`spec:AST-105`). | Every tree                                | Absent: content after the row takes its place at once | `spec:AST-105`       | Stable    | TypeScript rejects unsupported values.                          |

The three mechanisms are one styling concept, not three separate feature tiers.
Supporting one does not justify omitting another from the durable contract.

## Behavioral and layout contract

| ID   | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Basis                                                                               | Contract state                                      |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------- |
| FR1  | The current render contains one Tree list, one Item and Item label per rendered node, optional Header, Chevron, Item description, Start content, End content, and Guide parts, and delegated Chevron glyphs.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Current source, docs, and tests                                                     | Current behavior                                    |
| FR2  | Tree list, Item, Chevron, Item label, and Guide carry the five current `tree-list*` targets documented below.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Current source and target docs                                                      | Current behavior                                    |
| FR3  | Chevron glyph delegates to Icon's `icon` target. Header, Start content, and End content are consumer-owned and have no TreeList target.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Current source and component docs                                                   | Current ownership                                   |
| FR4  | Item description is a stable library-rendered part below Item label and currently has no public target. It does not inherit through `tree-list-item-label`; both spans are siblings inside the row content.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Current source and target docs                                                      | Current reachability gap; no new target is accepted |
| FR5  | `TreeListItemData` MUST admit `className`, `style`, and `xstyle` as one per-item styling seam. Every supplied value MUST compose on the same Item row box; an implementation MUST NOT treat current support for only one mechanism as authority to exclude the other two.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Owner decision; `architecture:public-component-api` INV5–INV6; `spec:AST-002/DEC-1` | Settled intent; implementation may be staged        |
| FR6  | The Item row box is the logical element that paints the row, owns its hover state, and contains Start content, Item label and description, and End content. The styling seam MUST NOT move to the semantic `<li>` or another element without a compatibility decision.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Owner decision and the caller-owned per-row interaction boundary                    | Settled intent                                      |
| FR7  | A click on an Item row outside its Item label performs the row's action: an Item with `onClick` runs it; otherwise an Item with children toggles; otherwise an Item whose only action is its link follows that link as Enter does, with modified and middle clicks following the shared enlarged-surface rule in `family:navigation-destinations`. The Chevron and controls in Start content and End content keep their own activation, and on any row a press from any pointer that starts on one of them, or on the Chevron of a row whose surface runs a different action, shows no pressed paint on the row (`component:Item` FR9); a disabled Item does nothing. A press inside an open Tooltip or HoverCard surface performs no row action (`component:Tooltip` FR11).                                                                                                                                                                                        | Owner decision; `family:navigation-destinations`                                    | Settled intent; implementation may be staged        |
| FR8  | Expanding or collapsing an Item with children MUST play its motion under every pointer. When a branch expands or collapses, the rows below glide on the shared layout glide (`spec:AST-105` FR4, `--duration-medium`) and the entering or leaving children fade on the same timing, so the tree moves as one; the children take the glide's timing, not `--duration-fast`. The Chevron turns on that timing, and a collapsing group's rows leave the accessibility tree at the tap. Without an `animatedLayout` handle the motion stays inside the tree, so content after the tree takes its place at once (`spec:AST-105` DEC-1). This glide is `design:motion` DR4's gap: the following rows move without the caller opting into layout motion (`design:motion` DR4). FR8 gap: without a handle, under a fine pointer the group appears and leaves at once. With a handle, the group and the content the handle moves share one motion under every pointer (FR9). | `spec:AST-105` FR4; Owner feedback, Nov 6 2026 (Cindy): the expand felt too jumpy.  | Partial (FR8 gap)                                   |
| FR9  | `TreeList` MUST accept `animatedLayout?: AnimatedLayout`. With a handle, expanding and collapsing a row report the row's size change through it, so the content after the row glides inside the handle's container, and the shown rows and the row's Chevron move on the same motion (`spec:AST-105` FR1–FR4; `spec:AST-108` FR4a). Without one, expanding and collapsing follow FR8. The prop MUST NOT change tree semantics or keyboard behavior.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | `spec:AST-105` FR1, FR2; `spec:AST-108` FR4a                                        | Current behavior                                    |
| FR10 | When the theme supplies a `tree-disclosure` indicator (`component:Indicator` FR7), the Chevron draws it in place of the glyph, with `state` `expanded` or `collapsed`, and neither rotates nor mirrors it: on right-to-left pages the theme's mark draws as the theme gives it, and a mark that points draws its own direction. With no theme entry, the Chevron draws its rotating chevron glyph.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Current source and `themeIndicatorSeams.test.tsx`                                   | Current behavior                                    |

### Allowed variation

- **AV1 — Hierarchy.** Item count, depth, expansion, selection, density, and guide
  visibility may vary without changing the anatomy ownership recorded here.
- **AV2 — Consumer content.** Header, Start content, End content, Item label
  values, and descriptions may vary without making caller-owned slot content a
  TreeList target.
- **AV3 — Delegated glyph.** Icon may change the Chevron glyph's internal element
  shape while preserving its own public contract.
- **AV4 — Row implementation.** The row's HTML tag and internal descendants may
  change while the same logical row remains the target of all three styling
  inputs and keeps the observable boundary in FR6.
- **AV5 — Expansion motion.** Under reduced motion nothing travels: under every
  pointer the group fades in where it lands and out where it is
  (`design:reduced-motion` DR2). AV5 gap: without an `animatedLayout` handle,
  a fine pointer's expand and collapse land at once.

### Representative states

| State                    | Required invariant                                                                          | Allowed variation                             |
| ------------------------ | ------------------------------------------------------------------------------------------- | --------------------------------------------- |
| Empty tree               | Tree list remains; no Item instances render.                                                | Optional Header content.                      |
| Flat items               | Each Item contains an Item label.                                                           | Description and consumer slots may be absent. |
| Styled item              | The supplied `className`, `style`, and `xstyle` values compose on only that item's row box. | Any subset of the three inputs may be absent. |
| Expandable item          | Item may contain Chevron and delegated Chevron glyph.                                       | Expanded or collapsed state.                  |
| Item toggled by a finger | The rows below glide as its group fades in or out, on one timing; the Chevron turns.        | Reduced motion: a fade, no travel.            |
| Nested `lineGuides` tree | Guide instances show parent-child relationships.                                            | Count and position follow hierarchy.          |
| `noGuides` tree          | Guide instances are absent; indentation remains.                                            | All other anatomy remains unchanged.          |
| Described item           | Item description renders below Item label.                                                  | Caller-provided description text.             |

### Transformation and precedence order

- **ORD1 — Item row styling.** Apply the Item target and component-owned row
  styles, then consumer `xstyle`, then `className`, then inline `style`, using the
  shared merge behavior. All three inputs combine; none replaces or suppresses
  another input as a whole.

### Performance and resources

- The per-item styling seam adds no measurement, listener, observer, or global
  resource requirement.

## Accessibility contract

The styling seam does not change TreeList's tree, treeitem, group, roving-focus,
expansion, selection, disabled, or activation behavior. Styling inputs MUST NOT
replace component-owned semantic or interaction props.

- **AR1 — TreeList adopts the APG Tree View pattern** (`spec:AST-020/FR15`), as
  one composite control: the Tree list is `role="tree"`, named by its Header
  when one is rendered and otherwise by the caller's `aria-label` or
  `aria-labelledby`; a `header` of `''`, `true`, or `false` renders no Header,
  so with `header=""` and `aria-label="Files"` the tree is named "Files"
  (`architecture:react-component-runtime` INV16); every row is `role="treeitem"`, named by its label and described by its
  description, `aria-expanded` when it has children,
  `aria-selected` when it is the selected row, `aria-level` for its depth, and
  `aria-posinset`/`aria-setsize` among its siblings; children sit in a `role="group"`. One row holds the Tab stop
  (roving focus). ArrowDown/ArrowUp move between visible rows; ArrowRight expands
  a closed row, then moves into its first child, and ArrowLeft collapses an open
  row or moves to the parent — mirrored under RTL; Home and End move to the first
  and last visible rows; Enter and Space activate the focused row; typing letters
  moves to the next row whose label starts with them. Selection is caller-owned:
  callers mark at most one row selected (`isSelected`); the tree does not
  enforce it, claims no `aria-multiselectable`, and has no selection keyboard.
- **AR2 — Focus leaves a collapsing branch.** When a row collapses while focus
  is inside its child group, however it collapses (an `items` change, an
  ancestor collapsing), focus moves to that row, the outermost one when nested
  rows collapse together, including while the group plays its exit (FR9). The
  row then holds the Tab stop unless it is disabled; a disabled row takes focus,
  and the Tab stop stays with the enabled row that holds it or, when the
  collapse removed that row, goes to the tree's first enabled row (AR1). Focus
  anywhere else is not moved (WCAG 2.2 SC 2.4.3).
- **AR3 — Row controls are reached through the row.** A focusable control
  that a caller renders in a row's Start content or End content is not a Tab
  stop, so the tree stays one Tab stop (AR1); this covers controls in open shadow roots. A control that the tree cannot reach keeps its own Tab stop: one inside a closed shadow root, and one inside a shadow root that is attached, or in a custom element that is defined, after the row's content last changed, until an element, text or attribute in that Start or End content, outside the shadow root, changes again. A control under `aria-hidden="true"` or `inert` inside that Start or End content, a media player with its built-in controls, an embedded frame, and an image-map link keep their own Tab stops too, and F2, Tab and Escape do not move focus to or from them. Content in a row's label or description is not Start or End content. F2 on a focused row moves focus
  to the row's first such control that can take focus, in DOM order. While focus is on one, Tab
  and Shift+Tab move to the row's next and previous such control; Tab on the
  last one moves to the next Tab stop after that control, and Shift+Tab on the first
  one, Escape, and F2 move focus back to the row, which then holds the Tab
  stop. While focus is on a row control, every other key belongs to that
  control: the tree's arrows, Home, End, typeahead, and Enter and Space do not act on the
  row. F2 does nothing on a row without such a control. Enter and Space on the
  row keep AR1's activation (DEC-3). During an IME composition in a row's
  field, every key, F2 included, belongs to the composition, not to AR3. In a tree
  rendered into another window's document or into a shadow root, where the
  tree's arrow keys do not move between rows, F2 reaches only the controls of
  the row that holds the Tab stop. AR3 applies to enabled rows: a disabled
  row, which ArrowDown, ArrowUp, Home and End skip and which never holds the
  Tab stop (AR2), keeps the controls in its Start and End content as their
  own Tab stops, and F2, Escape and Tab there do what they do outside a
  tree. Inside a closed shadow root, Tab and Shift+Tab move as the browser
  moves them. AR3 gap: row controls are extra Tab
  stops, one for each control in a visible row; F2 and Escape do nothing on a
  row; and while a row control has focus, the tree's arrows, Home, End, typeahead, Enter
  and Space act on the row, so Enter on an End content button clicks the
  row's first link or button.

## Design relationships

| Anatomy or state | Design requirement                                                               | Representation authority        | Hierarchy role    | Component contract |
| ---------------- | -------------------------------------------------------------------------------- | ------------------------------- | ----------------- | ------------------ |
| Tree list        | Groups the hierarchical tree and owns its density and guide variant.             | Current source and public docs  | Supporting        | FR1, FR2           |
| Header           | Visibly names the tree with caller-provided content.                             | Caller-supplied content         | Prominent         | FR1, FR3           |
| Item             | Paints one row and reflects density, selection, disabled state, and row styling. | Current source and owner choice | Prominent         | FR1, FR2, FR5, FR6 |
| Chevron          | Provides the expand and collapse control for an Item with children.              | Current source and public docs  | Supporting        | FR1, FR2           |
| Chevron glyph    | Presents the current directional symbol inside Chevron.                          | `component:Icon`                | Supporting        | FR1, FR3           |
| Item label       | Presents the primary content that identifies an Item.                            | Current source and public docs  | Prominent         | FR1, FR2           |
| Item description | Presents stable secondary text below Item label.                                 | Current source and public docs  | Supporting        | FR1, FR4           |
| Start content    | Presents caller-provided content before Item label.                              | Caller-supplied content         | Context-dependent | FR1, FR3           |
| End content      | Presents caller-provided content after Item label.                               | Caller-supplied content         | Context-dependent | FR1, FR3           |
| Guide            | Paints a connector between related hierarchy levels.                             | Current source and public docs  | Supporting        | FR1, FR2           |

Item description is stable TreeList-rendered anatomy, not consumer-owned slot
structure. Its current lack of a target is a reachability gap, not a decision
that it must remain unthemeable. Header, Start content, and End content remain
caller-owned even though TreeList positions their slot wrappers.

### Design decisions

<!-- design-decisions:v1 -->

| ID  | Decision                                                                                                                     | Intent or reason                                                                                                                                                                                               | Applies to                                                                                  | Allowed variation                                                                                                                                                 |
| --- | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| DD1 | Every Item spans the full width of the tree list at any depth; its nesting indent sits inside the row, ahead of its content. | Hover, pressed, and selected fills line up across depths, so the tree reads as one list of equal rows while labels keep their per-level alignment.                                                             | Item at every depth, at rest and through hover, pressed, selected, disabled, and focus      | Themes set the indent step with `--tree-list-indent` and may restyle the row's fill, radius, and padding; row padding adds to the indent instead of replacing it. |
| DD2 | A nested Item's indent area is part of the row's painted target: it shows the row's hover and press feedback.                | The whole painted row reads as one target, matching where a click acts (FR7), so no part of a row lights up apart from the rest.                                                                               | Nested Items that act on click                                                              | Themes may restyle the feedback through the `tree-list-item` target.                                                                                              |
| DD3 | Guides paint above row fills, and an Item whose focus ring is showing paints above the guides.                               | Hierarchy lines stay continuous through hover and selection, and the focus indicator is never cut; on a focused row that is also filled, the ring takes precedence and the fill covers the guides at that row. | Guide and Item in `lineGuides` trees                                                        | Themes may recolor or hide guides through the `tree-list-guide` target.                                                                                           |
| DD4 | A Chevron stays in its natural column; a Guide aligns its center to that Chevron rather than moving the control.             | Guide visibility is decoration, so switching between `lineGuides` and `noGuides` must not reposition an interactive control.                                                                                   | Chevron and Guide at every depth, in LTR and RTL, across both guide variants                | Themes may restyle or hide either part through its target; a theme that moves the Chevron or changes Item padding also owns the corresponding Guide alignment.    |
| DD5 | While a group enters or leaves, its Guides show and hide with its rows; no Guide line runs past the rows it joins.           | The lines move as one with the rows they join, so no line hangs in empty space while the tree moves.                                                                                                           | Guide at the last row it joins and beside an entering or leaving group, under every pointer | Themes may recolor or hide guides through the `tree-list-guide` target.                                                                                           |

### Theming anatomy

<!-- anatomy-theming:v1 -->

```json
{
  "Tree list": {"target": "tree-list"},
  "Header": {
    "none": {
      "reason": "intentional: Header is caller-provided content outside TreeList's public theming ownership"
    }
  },
  "Item": {"target": "tree-list-item"},
  "Chevron": {"target": "tree-list-chevron"},
  "Chevron glyph": {
    "delegatesTo": {"owner": "component:Icon", "target": "icon"}
  },
  "Item label": {"target": "tree-list-item-label"},
  "Item description": {
    "none": {
      "reason": "reachability-gap: No current public target reaches the stable Item description"
    }
  },
  "Start content": {
    "none": {
      "reason": "intentional: Start content is caller-provided content outside TreeList's public theming ownership"
    }
  },
  "End content": {
    "none": {
      "reason": "intentional: End content is caller-provided content outside TreeList's public theming ownership"
    }
  },
  "Guide": {"target": "tree-list-guide"}
}
```

The five local targets are current public seams. The Chevron glyph retains Icon
ownership. Consumer-slot `none` dispositions are ownership boundaries. Item
description's `none` disposition records current reachability only and does not
authorize or prohibit a future target.

## Family and system relationships

- `architecture:public-component-api` owns the shared `className`, `style`, and
  `xstyle` composition order and preservation rules; this record admits that seam
  for each TreeList Item row and fixes its target.
- `architecture:component-theming-surface` owns anatomy qualification, target
  mapping, delegation, and factual `none` dispositions.
- `architecture:interaction-modality` owns shared keyboard and pointer modality;
  TreeList continues to own its existing tree focus and activation behavior.
- `family:navigation-destinations` owns the shared accept/block result for a
  TreeListItem `href`; `spec:AST-005/DEC-1` requires native and custom-router
  item paths to preserve that result.
- TreeList's current custom-router path inherits the `useLinkComponent` adoption
  gap recorded by the family until the accepted implementation lands.
- `spec:AST-105` owns the animated layout handle and its shared glide; TreeList
  plays that glide inside the tree under every pointer (FR8; its gap: only under
  a coarse pointer today).

## Verification map

| Contract            | Verification                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Representative states                                                                                                                                                                                                                                          | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                                 | Audit section                  |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| FR1                 | `TreeList.test.tsx` rendering, hierarchy, slot, and accessibility suites plus source inspection                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Flat, nested, described, headed, and slotted items                                                                                                                                                                                                             | Removing asserted Tree list, Header, Item, Chevron, Item label, Item description, Start content, End content, or Guide behavior fails existing role, content, hierarchy, or state assertions; Chevron glyph presence remains source-inspected only.                                                                                                             | `audit:TreeList/anatomy`       |
| FR2                 | `TreeList.test.tsx` and `themingTargets.test.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Five local targets and their documented states                                                                                                                                                                                                                 | Removing or moving any current local target fails focused class assertions or the global inventory.                                                                                                                                                                                                                                                             | `audit:TreeList/theming`       |
| FR3                 | Source inspection plus Icon public target metadata                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Expandable rows and caller-provided slots                                                                                                                                                                                                                      | Existing focused tests do not assert the composed Icon instance; changing glyph or slot ownership requires this map and the relevant owner metadata to change.                                                                                                                                                                                                  | `audit:TreeList/theming`       |
| FR4                 | `TreeList.test.tsx` description rendering test and source inspection                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Item with description                                                                                                                                                                                                                                          | Removing description fails content coverage; adding a target requires an explicit map update.                                                                                                                                                                                                                                                                   | `audit:TreeList/anatomy`       |
| AR1                 | Tree View accessibility contract (`internal/a11y-spec`, pending) bound to TreeList, in jsdom and Chromium; `TreeList.test.tsx` row-naming cases ("names a parent row by its label alone, not the chevron toggle", "names a plain row by its label and describes it with its description", "names and describes link and action rows themselves, not only their inner control", "keeps start and end content, including controls, out of the row name", "typeahead matches the label, not the description or start content") and `TreeListRowNames.a11y.chromium.spec.ts` for the browser-computed names; `TreeList.test.tsx` structural ARIA cases ("sets aria-level, aria-posinset, and aria-setsize at the top level", "sets aria-level/posinset/setsize correctly at deeper levels", "sets aria-level across three depths"); `TreeList.test.tsx` and `useTreeFocus.test.tsx` keyboard suites | Flat and nested trees; expanded/collapsed; selected/unselected; LTR and RTL; typeahead                                                                                                                                                                         | A row loses its role, label name, state or position, two rows hold a Tab stop, an arrow key stops moving or stops mirroring under RTL, Home/End or typeahead stop working, or the tree claims multi-select                                                                                                                                                      | `audit:TreeList/accessibility` |
| AR1 (empty header)  | `TreeList.test.tsx` "TreeList empty slots" suite: "a header of %s names nothing; the tree keeps its own label" for `''`, `false`, `true`, and `null`, and `0` as a rendered Header                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Empty, boolean, and null header with `aria-label`; `0` header                                                                                                                                                                                                  | A tree named by an empty Header, or carrying `aria-labelledby` without a rendered Header, fails.                                                                                                                                                                                                                                                                | `audit:TreeList/accessibility` |
| FR5, FR6, ORD1      | Focused `TreeList.test.tsx` row-identity and styling-composition coverage, required with implementation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | One input at a time; all three together; sibling rows                                                                                                                                                                                                          | Dropping any mechanism, applying mechanisms to different elements, targeting the `<li>`, changing the merge order, or styling a sibling row fails.                                                                                                                                                                                                              | `audit:TreeList/api`           |
| FR7                 | `TreeList.test.tsx` "row clicks outside the label (FR7)" suite; `nestedControlPress.test.tsx`; `NestedControlPress.a11y.chromium.spec.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Action, parent, link, and disabled rows; clicks in the indent and padding, on the Chevron, and on Start and End content controls; plain, modified, and middle clicks; a finger, a pen and a mouse press on a Start or End content control (no row press paint) | A click outside the label does nothing or runs the wrong action, a link-row click reaches ancestors twice, the Chevron or a Start or End content control activates the row, or a disabled row acts. Gap: on a device whose primary pointer is fine, a finger press on a nested control still paints the row (`architecture:press-feedback` INV7 gap).           | `audit:TreeList/behavior`      |
| FR8                 | `TreeListExpand.interaction.browser.spec.ts`: per-frame evidence under a finger and a mouse (the mouse case pins FR8's gap)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | expand and collapse; reduced motion; the theme's glide token; the rows below and content after the tree, with and without an `animatedLayout` handle                                                                                                           | A blank band above the rows below, on any frame, a group that shows at rest before it fades in, rows below that jump, timing other than the theme's glide, motion under a fine pointer without a handle, travel under reduced motion, a collapsed group's rows in the accessibility tree after the tap, or content after the tree moving without a handle fails | `audit:TreeList/behavior`      |
| FR9                 | `animatedLayoutAdopters.test.tsx` (with and without a handle; `isExpanded` changed in `items` glides; the collapsing group kept inert and out of the keyboard order until its exit ends) and `animatedLayoutAdopters.interaction.browser.spec.ts` (the `Core/Animated layout` story through a ScrollableArea ref, expanding and collapsing)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | No handle; a handle; click, keyboard, and `items`-driven changes; expanding and collapsing                                                                                                                                                                     | The rows after a row jump with a handle, an `items` change lands at once, a collapsing group vanishes before its exit or its rows stay focusable during it, or anything changes without a handle                                                                                                                                                                | `audit:TreeList/behavior`      |
| AR2                 | `TreeList.test.tsx` collapse-focus suite; `animatedLayoutAdopters.test.tsx` collapse with focus inside during the exit; `TreeListCollapseFocus.a11y.chromium.spec.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Focus on a child row, `items`-driven collapse, with and without a handle; nested outer and inner collapse; a disabled collapsing row; focus on another row or outside                                                                                          | Focus left in the removed or inert group, on the page body, or moved when it was not inside the group fails.                                                                                                                                                                                                                                                    | `audit:TreeList/accessibility` |
| AR3                 | Pending: a `TreeList.test.tsx` keyboard suite for row controls                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Rows with one and several controls in Start and End content; nested rows; a control added on a later render; a row without controls                                                                                                                            | A row control that Tab reaches from outside the row, a control F2 and Tab do not reach, Escape or Shift+Tab on the first control that leaves focus elsewhere, or a tree key that acts on the row while a control has focus fails                                                                                                                                | `audit:TreeList/accessibility` |
| DD4                 | `TreeListGuideAlignment.interaction.browser.spec.ts` measures Chevron logical-start placement and Guide/Chevron center alignment in the built Fully Expanded story.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `lineGuides` and `noGuides`; LTR and RTL                                                                                                                                                                                                                       | Reintroducing Chevron edge margins, moving a Chevron when guides are hidden, or placing a Guide off the Chevron center fails the browser geometry assertions.                                                                                                                                                                                                   | `audit:TreeList/anatomy`       |
| DD5                 | `TreeListExpand.interaction.browser.spec.ts` guide case: the Guide column measured on every frame                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | expand and collapse under a finger                                                                                                                                                                                                                             | A Guide line running past the last row it joins on any frame fails                                                                                                                                                                                                                                                                                              | `audit:TreeList/anatomy`       |
| Theming anatomy map | `scripts/check-knowledge.mjs`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Canonical anatomy and five current local targets                                                                                                                                                                                                               | Missing, extra, duplicated, prefixed, or stale mappings fail repository validation.                                                                                                                                                                                                                                                                             | `audit:TreeList/theming`       |

Focused target-placement assertions cover all five local targets. Runtime support
and mutation-sensitive coverage for the item styling seam may land separately,
but every implementation is judged against the complete three-mechanism contract.

## Decision log

### DEC-1 — Each Item row supports the complete standard styling seam

**Reference:** `component:TreeList/DEC-1`
**Decider:** cixzhang, 2026-09-20

A caller may attach `className`, `style`, and `xstyle` to one TreeList item. All
three compose on the Item row box so per-row presentation and relational styling
can remain scoped to that row. `className` is intentionally supported, including
for a StyleX marker class; the standard `style` and `xstyle` mechanisms remain
part of the same durable seam even if implementation work arrives in stages.

Rejected: exposing only `className` because it is sufficient for the motivating
marker use case. That would make a temporary implementation slice define a
permanent exception to Astryx's standard styling contract.

Rejected: applying the seam to the outer semantic `<li>`. That element owns tree
semantics and child grouping, while the row box is the stable visual and hover
boundary callers need to address.

### DEC-2 — The tree is one composite control with single, caller-owned selection

**Reference:** `component:TreeList/DEC-2`
**Decider:** `cixzhang`, `2026-10-13`

TreeList already plays the Tree View's role as one widget — one Tab stop, arrows, Home/End, activation, typeahead — so it adopts the pattern's keyboard model except the optional `*` key (AR1), not only the required parts. Callers mark at most one row selected (`isSelected`) and the tree does not enforce it, so the tree never claims `aria-multiselectable` and adds no range or toggle keyboard.

Rejected: multi-select (`aria-multiselectable`, Shift/Ctrl ranges); a Tab stop per row.

### DEC-3 — Row controls are reached through F2 from their row

**Reference:** `component:TreeList/DEC-3`
**Decider:** pending owner review

The tree stays one Tab stop (DEC-2), so the controls in a row's Start and End content leave the Tab order, and F2, Tab and Escape move between a row and its controls, as a grid moves into a cell's widgets (AR3).

The row-control code is TreeList's own: no shared engine moves focus between a composite row and the caller's controls inside it, and `useTreeFocus` stays the tree's arrow and typeahead model. It is two internal modules under the shared size limit (`architecture:react-component-runtime` INV19).

Rejected: a Tab stop per row control, which breaks AR1; Enter and Space alone, which reach only a row's first link or button; arrow keys into the controls, which already expand and collapse rows.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables/examples, shared modality
rules, current audit results, implementation steps, or family/system rules. It
links to their owners.
