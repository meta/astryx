---
schema_version: 3
template_version: 3
kind: component
id: component:Selector
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-10-24
owners: [cixzhang, imdreamrunner]
review_triggers: [public-api, behavior, layout, theming, accessibility]
verified_by:
  [
    packages/core/src/Selector/Selector.test.tsx,
    packages/core/src/Selector/Selector.openHighlight.test.tsx,
    packages/core/src/Selector/Selector.source-build.test.mjs,
    packages/core/src/Selector/__tests__/Selector.listbox.a11y.test.tsx,
    packages/core/src/Selector/__tests__/Listbox.a11y.chromium.spec.ts,
    packages/core/src/Selector/__tests__/Selector.combobox.a11y.test.tsx,
    packages/core/src/Selector/__tests__/Selector.combobox.a11y.chromium.spec.ts,
    packages/core/src/Selector/__tests__/SelectorListboxName.a11y.chromium.spec.ts,
    apps/storybook/stories/Selector.stories.tsx,
    .github/scripts/story-play-guard.js,
  ]
modules: []
families: [family:input-fields]
design_specs: []
architecture:
  [
    architecture:component-theming-surface,
    architecture:icon-resolution-and-component-slots,
    architecture:interaction-modality,
    architecture:layer-runtime,
    architecture:list-windowing,
    architecture:public-component-api,
  ]
contributing: []
system_specs: [spec:AST-004/DEC-1, spec:AST-011/DEC-1, spec:AST-055]
---

# Selector component contract

## Intent

Selector lets a person choose one value from a moderate list while keeping the
trigger usable as a form field or compact toolbar control. It owns single-value
selection, option navigation, search within the supplied options, and the
connection between the closed trigger and its selection surface.

## Compatibility and migration

- Released defaults and behavior are unchanged except the `presentation`
  default, which DEC-1 sets, and `adaptive`'s compact test (below).
- `indicatorPosition` defaults to `end`; a rendered selection mark occupies
  space at that logical edge, while an empty resolved indicator occupies none.
- `presentation` defaults to `adaptive` (DEC-1): the modal bottom sheet on
  compact coarse-pointer screens and the anchored popover otherwise. `popover`
  and `bottom-sheet` pin one surface on every device. The default is a
  stable-default change, so it ships as `[breaking]` in a scheduled minor under
  `spec:AST-017`; `presentation="popover"` keeps the anchored popover on every device.
- `adaptive`'s compact test becomes `spec:AST-012` FR9 (width below the
  effective `md` point or height below 500) in place of the shipped
  `(max-width: 768px)` query: a coarse-pointer screen exactly 768 pixels wide and at least 500 tall opens the popover, and a coarse-pointer screen wider than 768 but under
  500 tall opens the bottom sheet. Both surfaces keep selection working, so existing
  source keeps working unchanged and the change is not breaking under
  `spec:AST-017` FR1; `popover` and `bottom-sheet` pin one surface. It is
  pending until the shared resolver conforms; FR4 describes the shipped query.
- `hasClear` changes the value contract to include `null`; that distinction is
  already part of the public type.
- `isReadOnly` is additive and defaults to `false`. It preserves the selected
  value, focus, and form participation while removing selection-surface and
  editing affordances. `isDisabled` takes precedence when both are set.
- `renderTrigger` is additive (`[feat]`): omitting it keeps the built-in Field,
  trigger, DOM structure, targets and interaction (FR11).
- FR11 gap: Selector takes no `renderTrigger`; its built-in trigger is the only
  opener.
- `secondary` is an additive trigger variant. `input` remains the default;
  `input` and `ghost` keep their released behavior.
- `spec:AST-004/DEC-1` governs the state-derived indicator-space behavior in FR3.
- 0.7.0 removes the `selector-clear-icon` alias; the shared clear glyph remains
  available through `input-clear-icon`.
- Migration decision: replace the removed theme key and CSS class with
  `input-clear-icon` and `.astryx-input-clear-icon`, or run
  `astryx upgrade --from 0.6.3 --apply --path .`.
- A list of more than 40 options renders only the rows that cover its
  scrollport (PR4). Undocumented markup is not a released contract
  (`spec:AST-017` FR3), and the documented selection, keyboard, accessibility,
  and form behavior stays the same, so no caller must change source
  (`spec:AST-017` FR1). It ships as a victim-free patch `[fix]`
  (`spec:AST-017` FR5, FR7). A product test that queries a far option of a long
  open list scrolls to it or moves the highlight to it first.

### DEP-0011 — Deprecate the `popover` default presentation

| Field            | Value                                                                                                                                                               |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| id               | `DEP-0011`                                                                                                                                                          |
| cleanup          | `CLN-0020`                                                                                                                                                          |
| package          | `@astryxdesign/core`                                                                                                                                                |
| surface          | Default `presentation` of `Selector`, `MultiSelector`, and `DropdownMenu` with `items` (and `MoreMenu`, which forwards to it): the anchored popover on every device |
| old contract     | With no `presentation`, the option or action list opens in an anchored, non-modal popover on every device                                                           |
| replacement      | `presentation="popover"` keeps the anchored popover on every device; `adaptive` is released and already accepted                                                    |
| direct authority | `component:Selector` DEC-1. Owners: `cixzhang`, `imdreamrunner`. `MultiSelector` and `DropdownMenu` have no current contract that sets this default                 |
| warning          | Consumer docs and the release notes name `DEP-0011` and `presentation="popover"`. No runtime warning (`spec:AST-017` FR29)                                          |
| migration        | Mechanical where the popover is wanted on every device: add `presentation="popover"`                                                                                |
| codemod          | None by default: pinning `popover` everywhere would opt every caller out of the change. A preserving codemod is mechanical if an owner wants one                    |
| downstream       | Guidance says to keep the default and pin `popover` only when product policy needs it                                                                               |
| transition       | no prior transition                                                                                                                                                 |
| state            | `proposed`                                                                                                                                                          |
| open decision    | Current authority for the `MultiSelector` and `DropdownMenu` defaults                                                                                               |
| target plan      | `CLN-0020` in the next minor release                                                                                                                                |

### CLN-0020 — Selector, MultiSelector, and data-driven DropdownMenu default to `adaptive`

| Field     | Value                                                                                                                                                                                                                                           |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| id        | `CLN-0020`                                                                                                                                                                                                                                      |
| lifecycle | `DEP-0011`                                                                                                                                                                                                                                      |
| delta     | With no `presentation`, a compact coarse-pointer screen opens a modal bottom sheet (trigger `aria-haspopup="dialog"`, focus moves in and returns on close); every other device keeps the anchored popover. Compound DropdownMenus are unchanged |
| rollback  | Restore the `popover` default from the final-patch baseline                                                                                                                                                                                     |
| state     | `pending` — lands in a declared minor with its `[breaking]` Changeset                                                                                                                                                                           |

## Current-state impact

- **PR4 gap:** a list of more than 40 options renders every option on open, so
  the open freezes the page longer as the option count grows.
- **PR5 gap:** the listbox doesn't window through the shared windowing engine;
  it renders every option, whether or not the listbox scrolls.
- **The bottom sheet misses the 100 ms freeze budget at every option count.**
  The cause is a fixed cost of opening the sheet, not its rows, so windowing
  does not remove it. It is a separate gap; no requirement in this record
  governs it.

## Ownership boundary

**Owns**

- Choosing one value from supplied options.
- Trigger, listbox, option, search, empty, loading, and disabled behavior.
- Keyboard navigation and announcements for that selection flow.
- Selector-specific composition of shared Field, Layer, adaptive presentation,
  and indicator behavior.

**Does not own / non-goals**

- Action or navigation menus; DropdownMenu owns those.
- Multi-value selection; MultiSelector owns it.
- The `SelectorOption` content row a caller returns from `renderOption` or
  `renderValue` — owned by `component:SelectorOption`.
- Product-specific option content or filtering performed outside the supplied
  option list.
- Family-wide input state display, behavior, appearance, size, end-control,
  status-placement, and disabled-reason policy — owned by current
  `family:input-fields`.

## Public concepts

This table names semantic concepts reviewers need. Prop syntax, complete defaults,
and examples remain in `Selector.doc.mjs`.

<!-- prettier-ignore -->
| Concept                | Closed values or states                | Meaning                                                                                                                                                                 | Availability by variant/orientation/state | Default    | Owner    | Stability                      | Invalid-value behavior          |
| ---------------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | ---------- | -------- | ------------------------------ | ------------------------------- |
| trigger variant        | `input`, `secondary`, `ghost`          | Form-field or button-aligned toolbar presentation                                                                                                                       | All trigger states                        | `input`    | Selector | released; `secondary` additive | TypeScript rejects other values |
| size                   | `sm`, `md`, `lg`                       | Trigger and option-row density                                                                                                                                          | All presentations                         | `md`       | Selector | released                       | TypeScript rejects other values |
| selected-mark position | `start`, `end`                         | Logical edge containing a rendered selection mark                                                                                                                       | Every option row                          | `end`      | Selector | released                       | TypeScript rejects other values |
| presentation           | `popover`, `bottom-sheet`, `adaptive`  | Anchored pointer surface or modal compact-touch surface                                                                                                                 | All trigger variants                      | `adaptive` | Selector | released                       | TypeScript rejects other values |
| popup semantics        | `listbox`; modal dialog containing one | Semantics follow the active presentation                                                                                                                                | Popover; bottom sheet                     | `listbox`  | Selector | released                       | No separate role prop is public |
| option-row state       | `highlighted`, `selected`, `disabled`  | Stable theming state on each option row; `highlighted` marks the active option (`aria-activedescendant`), so a theme can style the option the keyboard or pointer is on | Every rendered option                     | neither    | Selector | released                       | Unknown states are not emitted  |
| read-only state        | `false`, `true`                        | Preserves and submits value without selection affordance                                                                                                                | Closed trigger                            | `false`    | Caller   | additive                       | Boolean normalization           |
| anchored mode | `renderTrigger` absent, present | Absent: Selector renders its Field shell and trigger. Present: the caller's control replaces them, the popup anchors to it, and the listbox is named by `label` | All presentations | absent | Selector | additive | Rendered as given. FR11 limit: Selector cannot add the handed props to a control that does not carry them. |

## Behavioral and layout contract

<!-- prettier-ignore -->
| ID | Invariant | Evidence |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| FR1  | Selecting an enabled option updates the one selected value, closes the active presentation, and returns the trigger to its stable closed state.                                                                                                                                                                                                                                                                                                                                        | Consumer docs and selection interaction tests                                         |
| FR2  | Without explicit placement, a non-search popover aligns the selected row over the trigger and clamps it to the viewport, above any software keyboard (`spec:AST-059` FR9); a keyboard that goes down while it is open does not move its top. Search popovers and explicit placement use normal Layer positioning.                                                                                                                                                                      | Consumer docs, implementation, and geometry tests                                     |
| FR3  | An option whose resolved selection indicator draws no content reserves no mark-column space. Visible selected or themed replacement indicators remain in layout at `indicatorPosition`; the resulting state-dependent label position or available width is intentional, and row content keeps its existing overflow behavior.                                                                                                                                                          | `itemMarkColumn`, focused indicator tests, and Chromium evidence stories              |
| FR4  | `popover` uses an anchored Popover. `bottom-sheet` uses a modal BottomSheet. `adaptive` resolves to the modal bottom sheet on compact coarse-pointer screens and Popover otherwise.                                                                                                                                                                                                                                                                                                    | Presentation controller and adaptive-presentation tests                               |
| FR5  | While `isLoading` is true, the trigger exposes busy state and the listbox suppresses empty and no-results output.                                                                                                                                                                                                                                                                                                                                                                      | Loading, empty-state, and announcement tests                                          |
| FR6  | While `isReadOnly` is true, the selected value remains focusable and form-submittable, while the selection surface, clear action, disclosure indicator, and every value-change path are unavailable.                                                                                                                                                                                                                                                                                   | Read-only interaction, form, and accessibility tests                                  |
| FR7 | The listbox carries `data-astryx-menu-press` and follows `module:DropdownMenu/useMenuPress` FR1–FR3, FR5 and AR2: the option under a pointer's release is the one selected, the highlight follows a held pointer through `aria-activedescendant` while DOM focus stays on the combobox, a mouse released outside closes the list and a finger leaves it open, and the browser's stray click never selects. Trigger opening, arrow clamping and closed-trigger typeahead stay Selector's own. | `module:DropdownMenu/useMenuPress`; `Selector.test.tsx` press model suite |
| FR8  | Opening the closed list highlights the selected option when it is enabled. Otherwise ArrowUp highlights the last enabled option, and every other way of opening (ArrowDown, a press, Enter, Space) the first enabled option; with no enabled option nothing is highlighted. A disabled option is never highlighted on opening. A search list opened by a press, Enter or typing highlights nothing.                                                                                    | WAI-ARIA listbox and select-only combobox patterns; `Selector.openHighlight.test.tsx` |
| FR9  | In a search list, each change to the query clears the highlight, so `aria-activedescendant` never names an option of the previous list; ArrowDown then starts at the first enabled option, and Enter with nothing highlighted selects nothing.                                                                                                                                                                                                                                         | WAI-ARIA combobox pattern; `Selector.searchHighlight.test.tsx`                        |
| FR10 | The highlight follows its option by value: when options move or reload, the highlighted option stays highlighted while it remains in the list; if it leaves, the highlight moves to the next remaining option after it in list order, or the previous remaining option when none remains after it. A disabled option is never highlighted this way, and with no enabled option left nothing is highlighted.                                                                            | WAI-ARIA listbox pattern; `Selector.highlightFollowsValue.test.tsx`                   |
| FR11 | With `renderTrigger`, Selector MUST render the caller's control unwrapped as the only opener, in place of the Field shell and the built-in trigger. Selector calls it with `SelectorRenderTriggerProps`: the anchor `ref`, `id`, `onClick`, `onKeyDown` and `onFocus`, plus every role and state attribute the built-in trigger carries in the same state, by the same rules (AR1, AR4, FR7, FR9, `family:input-fields` FR6): whatever the presentation, search, read-only, loading, pending or status state, the handed props carry exactly what the built-in trigger would, except that in the bottom sheet the handed `aria-controls` names the sheet's dialog, the element the handed `aria-haspopup` announces (`spec:AST-055` AR1), where the built-in trigger names the listbox inside it. A combobox takes no name from its content, so the handed props name the control as AR1 names the built-in trigger in the same state: `label` for the combobox shape (as `component:ComplexSelector` AR2 does), and `label` followed by the selected value's text or the placeholder for the editable search trigger, with a caller `aria-label` in the label's place and a caller `aria-labelledby` after the label, as on the built-in trigger. The handed `aria-describedby` keeps the disabled reason, AR4's read-only text, AR1's required text and a caller `aria-describedby`. `description` and `status.message` belong to the Field, which does not render, so they render nowhere and the handed props reference neither; an error `status` still sets `aria-invalid`. The caller's other BaseProps pass through. The popup anchors to the control, focus returns to it as `spec:AST-055` AR3 says, and options, typeahead, search, sections, the empty state, read-only state and every presentation behave as with the built-in trigger. With `isDisabled` and a `disabledMessage`, the reason reveals and describes on the caller's control through the handed ref and `aria-describedby`. `container*` and `control*` have no effect and warn, because the Field shell and control box they style do not render (`family:input-fields` FR10), and `htmlName` still submits the selected value. No Field, status message, clear action, spinner or chevron renders. | `spec:AST-055` FR1–FR7, AR1–AR4, DEC-1; `family:input-fields` FR10 |

### Allowed variation

- **AV1 — Indicator rendering.** A theme may replace the check indicator. A
  replacement that draws in both selected and unselected states keeps its mark
  space in both states; only resolved empty output collapses.
- **AV2 — Option content.** `renderOption` may replace visible option content,
  while Selector keeps row role, selection, disabled state, navigation, and
  theming state.
- **AV3 — Selected value content.** `renderValue` may replace the closed value
  display without changing its combobox identity, whether editable or read-only.

### Representative states

| State                    | Required invariant                                                                          | Allowed variation                                          |
| ------------------------ | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| closed with no value     | Label and placeholder identify the field                                                    | Consumer placeholder text                                  |
| closed with a value      | Selected option is represented in the trigger                                               | Custom `renderValue` content                               |
| pointer / popover        | Anchored surface exposes the listbox without modal-dialog semantics                         | Default or explicit placement                              |
| compact coarse pointer   | BottomSheet exposes a modal dialog containing the listbox                                   | Default or explicit `adaptive`, or explicit `bottom-sheet` |
| searching                | Visible options, keyboard navigation, and announced result count use one filter             | Consumer search and empty text                             |
| loading                  | Trigger is busy; empty and no-results output is suppressed                                  | Consumer loading duration                                  |
| disabled with reason     | Trigger remains focusable (`spec:AST-085`) and exposes the reason; activation stays blocked | Consumer reason text                                       |
| read-only                | Value stays focusable and submittable; menu, clear, and disclosure affordances are absent   | Value rendering, status, and busy presentation             |
| selected/unselected rows | Empty marks consume no width; visible marks retain space at the logical edge                | State-dependent label position/width and themed indicators |

### Transformation and precedence order

- **ORD1 — Option normalization precedes filtering and selection.** Strings and
  option objects become one option shape before search, keyboard matching,
  rendering, and value comparison.
- **ORD2 — Caller-selected content wins deliberately.** `startIcon` takes
  precedence over a selected option's icon; explicit placement takes precedence
  over selected-item overlay alignment.

### Performance and resources

- **PR1 — Search does not add effect-driven result-count renders.** The next
  filtered count is derived from the input change and announced once for that
  query.
- **PR2 — Geometry work is scoped to the open popover.** Selected-item alignment
  may read browser layout while opening; it does not impose document-wide or
  persistent observation while closed.
- **PR4 — Long option lists open windowed.** With 40 options or fewer in the
  list (after search filtering, ORD1), every option renders. With more than
  40, the list renders only the option rows that cover the visible scrollport,
  an overscan of rows past each edge, and the active option (DEC-3).
  - **One anchor.** One anchor computation sets both the rendered rows and the
    initial scroll position before the first paint: the selected option for an open with a value (FR2 alignment applies), else the bottom for an open by ArrowUp, and the top otherwise. From the first
    frame, the scrollbar is sized for the full list.
  - **No blank rows.** During wheel scrolling, a trackpad fling, a scrollbar
    drag, a held PageDown, and a touch fling, every painted frame shows the
    scrollport fully covered by option rows. No row shows blank or flashes.
  - **Accessibility.** The active option is always rendered, so the
    `aria-activedescendant` reference always resolves. Every rendered option
    carries `aria-setsize` with the full option count and `aria-posinset` with
    its 1-based position in the full list. In `spec:AST-058`'s grid popup (FR2), the windowed grid carries `aria-rowcount` with the full row count and `aria-rowindex` on each rendered row. PageUp and PageDown reach options that
    are not yet rendered, and so do Home, End, and typeahead in a list without
    search (AR3). A screen reader's "n of total" announcement depends on the
    screen reader (`spec:AST-009` FR8); the accessibility tree proves the
    exposure. Options outside the window are absent from the accessibility
    tree, so whether a virtual-cursor user in the popover or a swipe user in
    the bottom sheet reaches them depends on the screen reader scrolling the
    list in time (`spec:AST-009` FR8); the per-frame coverage checks are the nearest browser evidence (`spec:AST-009` FR19).
- **PR5 — The listbox windows through the shared engine.** Selector's listbox windows through the shared windowing module that `architecture:list-windowing` INV1 owns and keeps no windowing code of its own. Through it:
  - **Scroll area.** The listbox windows only when it actually scrolls. When every option fits in the listbox, every option renders, whatever the count.
  - **Anchor at each open.** Each open sets one anchor before the first paint:
    the selected option for an open with a value, the last option for an open
    by ArrowUp, and the first option otherwise (PR4).
  - **Rows at any text size.** At any text size, no option row clips or overlaps its neighbour, the scroll range is within 1 px of the rendered rows, and every painted frame shows the scrollport fully covered by option rows (PR4). Row pitch and the rows rendered past each edge are the module's (`architecture:list-windowing`).
  - The anchor is internal to Selector and adds no prop (`architecture:list-windowing` INV3).

## Accessibility contract

- **AR1 — Semantics follow presentation.** The anchored presentation exposes a
  listbox through a Popover and the trigger uses `aria-haspopup="listbox"`. The
  touch presentation exposes a modal BottomSheet dialog containing the listbox
  and the trigger uses `aria-haspopup="dialog"`. In every presentation the
  listbox's accessible name is the field's label (`label`), not the trigger's
  value. With `hasSearch`, the editable trigger is a button, and the search
  input owns the combobox. The closed trigger's accessible name is its label
  followed by the selected value's text. With nothing selected, that text is
  the placeholder. A caller `aria-label` takes the label's place in that name, and a caller `aria-labelledby` outranks it, as on the combobox shape. With `hasSearch`, the editable trigger carries no `aria-required`; the search input carries it while the list is open, and the closed trigger's accessible name or description includes the field's required text, so the state is announced before the list opens.
- **AR2 — Focus follows the active interaction model.** The anchored presentation
  keeps the combobox relationship at the trigger/search control. The modal touch
  presentation moves focus into its search control or listbox. On close, focus
  returns to the built-in trigger only when focus would otherwise be lost (`family:overlay-dismissal` FR9); a close caused by moving focus elsewhere leaves focus there. A caller's control (`renderTrigger`) takes `spec:AST-055` AR3's focus return (AR7).
- **AR3 — Keyboard selection matches the visible set.** Arrow, Home/End,
  typeahead, search, Enter, Escape, and Tab behavior operate on the options a
  person can currently perceive.
- **AR4 — Read-only semantics match availability.** A read-only value stays
  focusable, retains `role="combobox"`, and exposes `aria-readonly="true"` plus
  `aria-expanded="false"`. Its rendered content remains the combobox value. It
  does not expose `aria-controls`, `aria-activedescendant`, or an active selection
  surface. The implicit listbox popup describes the widget's selection capability;
  read-only state communicates that its value cannot currently change. Chromium's
  button-hosted combobox mapping omits the ARIA read-only property, so a localized
  accessible description also announces that state. Search and non-search modes
  use the same read-only combobox semantics because neither exposes a search
  control in this state.
- **AR5 — Active option perception.** After keyboard input the active option
  draws the shared focus ring inside its edge; the ring's color meets 3:1
  against the listbox in light and dark (`spec:AST-020` FR1, WCAG 2.2 1.4.11).
  After pointer input the active option keeps the overlay fill alone, as a
  focused DropdownMenu row does (`component:DropdownMenuItem` AR4).
- **AR6 — An empty popup is a named group.** With no options (not loading,
  nothing matches), the popup is a `group` named by the same label, not a
  listbox, and the empty message is its content; the listbox role returns when
  options match.

- **AR7 — A caller-rendered trigger keeps the trigger's role, state and name.** With `renderTrigger`,
  the handed props carry every role and state attribute the built-in
  trigger carries in the same state, the name AR1 gives the built-in trigger
  in that state, and the descriptions FR11 keeps, so a person hears its role,
  state and name as on the built-in trigger. It is the only
  interactive element that opens the popup, with one focus ring (`spec:AST-055`
  AR1, AR2). Every close returns focus to it while it is in the document
  (`spec:AST-055` AR3).

## Design relationships

No current design spec is linked.

| Anatomy or state                 | Current representation requirement                                                                                        | Representation authority | Hierarchy role              | Component contract |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------ | --------------------------- | ------------------ |
| selected mark and option spacing | Empty resolved marks collapse; visible marks retain space, so row label geometry may vary by state                        | `spec:AST-004/DEC-1`     | supporting                  | FR3                |
| trigger variants                 | `input` reads as a form field; `secondary` matches adjacent secondary `Button`s; `ghost` matches adjacent ghost `Button`s | `component:Selector/DD1` | form or peer action control | Public concepts    |

The first row implements the state-derived spacing decision in
`spec:AST-004/DEC-1`.

### Design decisions

<!-- design-decisions:v1 -->

| ID  | Decision                                                                        | Intent or reason                                                                                                                          | Applies to                                           | Allowed variation                                                                               |
| --- | ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| DD1 | A `secondary` Selector matches the visual role of adjacent secondary `Button`s. | A mixed toolbar or navigation area reads as one action hierarchy instead of making the Selector look like a form field or a ghost action. | The secondary trigger at rest and through its states | Themes may choose exact tokens while preserving parity with their secondary `Button` treatment. |

### Theming anatomy

<!-- anatomy-theming:v1 -->

```json
{
  "Field": {"delegatesTo": {"owner": "component:Field", "target": "field"}},
  "Trigger": {"target": "selector"},
  "Icon-rendered start icon": {
    "delegatesTo": {"owner": "component:Icon", "target": "icon"}
  },
  "Caller-rendered start content": {
    "none": {
      "reason": "intentional: Arbitrary ReactNode content is caller-owned and receives no Selector target."
    }
  },
  "Trigger clear button": {
    "delegatesTo": {
      "owner": "component:Field",
      "target": "input-clear-button"
    }
  },
  "Status icon": {
    "delegatesTo": {"owner": "component:Icon", "target": "icon"}
  },
  "Indicator icon": {"target": "selector-indicator-icon"},
  "Search row": {"target": "selector-search"},
  "Search icon": {
    "delegatesTo": {"owner": "component:Icon", "target": "icon"}
  },
  "Search clear button": {
    "delegatesTo": {
      "owner": "component:Field",
      "target": "input-clear-button"
    }
  },
  "Option row": {"target": "selector-option-row"},
  "SelectorOption-rendered content": {"target": "selector-option"},
  "Bare caller-rendered option content": {
    "none": {
      "reason": "intentional: Bare custom renderOption content is caller-owned and does not receive the SelectorOption target."
    }
  },
  "Option selection indicator": {"target": "selector-check"},
  "Option divider": {
    "delegatesTo": {"owner": "component:Divider", "target": "divider"}
  },
  "Section heading": {"target": "selector-section-heading"},
  "Empty state": {"target": "selector-empty-state"},
  "Pointer popup": {"target": "selector-popup"},
  "Touch sheet heading": {
    "delegatesTo": {"owner": "component:Text", "target": "heading"}
  },
  "Touch sheet": {
    "delegatesTo": {
      "owner": "component:BottomSheet",
      "target": "bottom-sheet"
    }
  }
}
```

`Field` is conditional: standalone Selector renders it, while InputGroup owns
that surrounding shell. `Pointer popup` and the two touch-sheet parts are
alternative presentations of the same panel content, not simultaneous anatomy.
Icon-rendered start content delegates to Icon; arbitrary `ReactNode` start content
is caller-owned. The default renderer and custom `renderOption` functions that
return `SelectorOption` retain its target; only bare caller-rendered option
content stays outside that target, while the targeted option row remains.
`input-clear-icon` is the shared canonical target for the clear glyph.

This map records only shipped reachability. It does not treat the accepted,
unimplemented option-source behavior in `spec:AST-001` as current runtime behavior.
`spec:AST-004` governs FR3's shipped indicator-space behavior without adding a
new theming target.

## Family and system relationships

- The current architecture links in frontmatter own public API, theming, icon
  resolution, interaction modality, and Layer behavior used by Selector.
- `spec:AST-004/DEC-1` owns FR3's shipped indicator-space behavior.
- `spec:AST-011/DEC-1` owns the additive read-only state: caller-owned policy can
  preserve a focusable, submittable value without exposing selection controls.
- `family:input-fields` owns family-wide state display, behavior, appearance,
  size, end-control, disabled-reason, and status-placement policy. Selector
  keeps its DEC-1 standalone inline-size exception; this component contract
  owns selection behavior inside that boundary.
- `spec:AST-055` owns the family's `renderTrigger` contract; FR11 and AR7 give
  Selector the same `spec:AST-055` contract as `component:MultiSelector`'s anchored mode and
  `component:ComplexSelector` FR10 and AR2 (`spec:AST-055` FR1, DEC-1). A
  filter bar opens a single choice from a pill-shaped control of its own, and
  with `renderTrigger` that control carries the built-in trigger's role, state
  and name semantics, its anchoring, and `spec:AST-055` AR3's focus return.
- `module:DropdownMenu/useMenuPress` owns the listbox press model FR7 adopts
  (release-to-select, pointer-following highlight, outside-release split,
  stray-click swallowing); Selector keeps arrow clamping and its combobox
  focus (module AR2).

## Verification map

<!-- prettier-ignore -->
| Contract                           | Verification                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Representative states                                                                                                                                                                                                      | Mutation or failure expectation                                                                                                                                                                                                                                  | Audit section                    |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| FR1, AR2, AR3                      | `Selector.test.tsx` selection, focus, and keyboard suites, including "leaves focus on the field a press moved it to" and "returns focus to the trigger when the press lands on nothing focusable"                                                                                                                                                                                                                                                                                                                                                           | closed/open, search/non-search, disabled option                                                                                                                                                                            | Removing selection wiring, focus movement, or keyboard behavior fails the named interaction tests                                                                                                                                                                | `audit:Selector/behavior`        |
| FR2                                | placement and selected-item geometry tests; `SelectorKeyboardInset.a11y.chromium.spec.ts`; Android landscape with the keyboard up not evidenced: the emulator scene leaves 67 px visible and 40 px of scroll, so the case can't be set up; the same at main                                                                                                                                                                                                                                                                                                 | default, explicit, RTL, transformed entry, keyboard up                                                                                                                                                                     | Using the wrong positioning model fails the expected self alignment or margin                                                                                                                                                                                    | `audit:Selector/behavior`        |
| FR3, AV1                           | Focused `Selector.test.tsx` computed-display checks plus guarded Chromium Storybook matrix and stable visual stories                                                                                                                                                                                                                                                                                                                                                                                                                                        | popover/bottom sheet, narrow/wide, start/end, LTR/RTL, selected/unselected, check/radio                                                                                                                                    | Empty output reserves width, visible output collapses, logical placement flips incorrectly, or row content overflows                                                                                                                                             | `audit:Selector/design-rendered` |
| FR4, AR1, AR2                      | presentation tests plus `aria-haspopup` source review                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | pointer, compact coarse pointer, search/non-search                                                                                                                                                                         | Wrong Popover/dialog roles or focus destinations fail tests; `aria-haspopup` values require source/a11y review                                                                                                                                                   | `audit:Selector/accessibility`   |
| AR1, AV2                           | `Selector.listbox.a11y.test.tsx` and `Listbox.a11y.chromium.spec.ts` against the shared Listbox contract; `SelectorListboxName.a11y.chromium.spec.ts` and `Selector.test.tsx` "names the listbox with the field label, not the trigger that shows the value" for the listbox name; `Selector.test.tsx` "Selector with hasSearch: the closed trigger names the selection" for the button trigger's name; `SelectorListboxName.a11y.chromium.spec.ts` "the closed searchable trigger is named by the label and the selected value" for the accessibility tree | popover/sheet, flat/grouped, selected/unselected, disabled, search, loading, custom RTL                                                                                                                                    | A new or wider loss of role, listbox/option name, state, or ownership gates                                                                                                                                                                                      | `audit:Selector/accessibility`   |
| FR5, FR6, AR1, AR2 (anchored), AR4 | `Selector.combobox.a11y.test.tsx` and `Selector.combobox.a11y.chromium.spec.ts` against the shared Combobox contract                                                                                                                                                                                                                                                                                                                                                                                                                                        | closed, open with active option, read-only, busy, bottom-sheet open, search input with active option                                                                                                                       | The trigger or search input loses its role/name/state or popup kind, its open popup or active option relationship breaks, or read-only exposes a selection surface; the bottom-sheet trigger's `aria-controls` naming the inner listbox remains exact known debt | `audit:Selector/accessibility`   |
| AR1 (required with search)         | `Selector.searchRequired.test.tsx`; `SelectorListboxName.a11y.chromium.spec.ts` (Chromium accessibility tree: the label marker, a required form default, a caller `aria-label`, an InputGroup)                                                                                                                                                                                                                                                                                                                                                              | a required search Selector closed, open, inside a form whose default hides the marker, and read-only                                                                                                                       | An `aria-required` on the role-less trigger, a closed trigger that does not announce required, or a search combobox without it while open, fails.                                                                                                                | `audit:Selector/accessibility`   |
| FR5                                | loading, empty-state, and live-region tests                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | empty options, unmatched search, loading                                                                                                                                                                                   | Empty/no-results output appears or is announced while loading                                                                                                                                                                                                    | `audit:Selector/behavior`        |
| FR6, AR4                           | read-only interaction, form, ARIA, and theme-state tests                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | search/non-search, clearable, open→read-only, disabled precedence                                                                                                                                                          | A value changes, popup or edit affordance remains, form value disappears, or read-only semantics are absent                                                                                                                                                      | `audit:Selector/accessibility`   |
| FR7                                | `Selector.test.tsx` press model suite                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | finger release over another option, finger/mouse release outside, listbox marker                                                                                                                                           | The press option is selected, the listbox takes focus, a finger release outside closes the list, or the stray click selects                                                                                                                                      | `audit:Selector/behavior`        |
| FR8                                | `Selector.openHighlight.test.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | selected, none selected, disabled first and last options, selected option disabled, none enabled; ArrowDown, ArrowUp, Enter                                                                                                | An opening highlight on a disabled option, or off the enabled selected option, fails.                                                                                                                                                                            | `audit:Selector/accessibility`   |
| FR9                                | `Selector.searchHighlight.test.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | typing after arrowing (ArrowDown to Cherry, then `ap`), typing then ArrowDown, a disabled only match, reopening after a search                                                                                             | A highlight that names an option of the previous list, an Enter that picks an option the user did not highlight, or an ArrowDown that lands on a disabled option fails.                                                                                          | `audit:Selector/accessibility`   |
| FR10                               | `Selector.highlightFollowsValue.test.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | options reordered while open; options reloaded as new objects; the highlighted option removed (the next one follows); the last option removed (the previous one follows); a disabled option in the way; no old option left | A highlight that names a different option after the options change, lands on a disabled option, or survives with no old option left fails.                                                                                                                       | `audit:Selector/accessibility`   |
| AR5                                | `Selector.activeOption.test.tsx`: the ring after keyboard input, no ring after pointer input, the ring again when keyboard input follows a pointer highlight; the active option's indicator measured against the listbox in light and dark                                                                                                                                                                                                                                                                                                                  | keyboard-active option, pointer-active option                                                                                                                                                                              | Removing the ring, or drawing it after pointer input, fails; an indicator under 3:1 against the listbox in either mode fails (the fill alone measures 1.09:1 light and 1.15:1 dark)                                                                              | `audit:Selector/accessibility`   |
| AR6                                | `Selector.test.tsx` "with no matching options, the popup is a named group, not a listbox, and the input still controls it" and "with no options, focuses a group named by the label in the sheet"                                                                                                                                                                                                                                                                                                                                                           | A search that matches nothing; no options in a bottom sheet; a cleared query                                                                                                                                               | A listbox in the page with no options, an unnamed popup that takes focus, or an `aria-controls` that names no element, fails.                                                                                                                                    | `audit:Selector/accessibility`   |
| PR4                                | `Selector.test.tsx` windowing suite                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | 40 and 41 options, 41 options filtered by search to 40 or fewer                                                                                                                                                            | A list of 40 options or fewer leaves an option unrendered, or a list of more than 40 that scrolls renders every option                                                                                                                                           | `audit:Selector/behavior`        |
| PR4, FR2                           | Chromium and WebKit first-frame anchor checks                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | plain open, ArrowUp open, selected value near the end, popover and bottom sheet                                                                                                                                            | The first painted frame shows rows or a scroll position that differ from the settled open, or the scrollbar is not sized for the full list                                                                                                                       | `audit:Selector/behavior`        |
| PR4                                | Per-frame coverage checks in Chromium (4× CPU slowdown) and WebKit at 249 and 1,000 options                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | wheel, trackpad fling, scrollbar drag, held PageDown, touch fling                                                                                                                                                          | On any frame, the rendered option rows leave part of the scrollport uncovered, or a frame's pixels show an empty band taller than one row inside the scrollport                                                                                                  | `audit:Selector/behavior`        |
| PR4                                | Real Safari on macOS and iOS (evidence gap: not yet checked)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | touch fling, scrollbar thumb drag at 249 and 1,000 options                                                                                                                                                                 | A painted frame shows a blank or flashing row                                                                                                                                                                                                                    | `audit:Selector/behavior`        |
| PR4, AR3                           | `Selector.combobox.a11y.test.tsx` and the windowing suite                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | PageUp, PageDown, and (without search) Home, End, typeahead to an unrendered option                                                                                                                                        | The active option is not rendered, `aria-activedescendant` names a missing element, a rendered option lacks full-list `aria-setsize` or `aria-posinset`, or a key fails to reach an unrendered option                                                            | `audit:Selector/accessibility`   |
| PR4, AR3                           | Real screen reader, `spec:AST-009` FR8 (evidence gap: not yet checked)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | an option deep in a 249-option list                                                                                                                                                                                        | The option is announced with a position or total other than its place in the full list                                                                                                                                                                           | `audit:Selector/accessibility`   |
| PR4, AR3                           | Real screen reader browse and touch swipe, `spec:AST-009` FR8 (evidence gap: not yet checked)                                                                                                                                                                                                                                                                                                                                                                                                                                                               | virtual cursor in the popover, swipe in the bottom sheet, 249 options                                                                                                                                                      | The screen reader stops at the last rendered option or skips an option                                                                                                                                                                                           | `audit:Selector/accessibility`   |
| PR4, AR3                           | Grid popup windowing (evidence gap)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | grid popup (options with an action)                                                                                                                                                                                        | A windowed grid lacks the full `aria-rowcount`, or a rendered row lacks its full-list `aria-rowindex`                                                                                                                                                            | `audit:Selector/accessibility`   |
| PR5                                | `Selector.test.tsx` windowing suite                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | more than 40 options in a listbox tall enough to fit them all, and in one that scrolls                                                                                                                                     | An option is left unrendered while every option fits, or every option renders while the listbox scrolls                                                                                                                                                          | `audit:Selector/behavior`        |
| PR5                                | Import review of the Selector folder against `architecture:list-windowing` INV1                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | the listbox's window computation                                                                                                                                                                                           | Selector computes its window outside the shared module, or adds a prop for the anchor or the window                                                                                                                                                              | `audit:Selector/code-health`     |
| PR5                                | Chromium text-size checks                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | 200% text size, browser minimum font size, a late web-font load                                                                                                                                                            | A row clips or overlaps its neighbour, the scroll range differs from the rendered rows by more than 1 px, or a painted frame leaves the scrollport uncovered                                                                                                     | `audit:Selector/behavior`        |
| source-build contract              | `Selector.source-build.test.mjs`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | package source compiled by consumer Babel                                                                                                                                                                                  | Moving evaluated StyleX values outside the supported source form fails compilation                                                                                                                                                                               | `audit:Selector/code-health`     |
| FR11, AR7 | `Selector.test.tsx` and `Selector.fr10.test.tsx` renderTrigger cases: the handed role and state attributes match the built-in trigger's closed, open, read-only, with `hasSearch`, loading, pending and with an error status (`aria-invalid`), the name follows AR1 for each shape, and only FR11's kept descriptions are referenced, focus return on every close, the `container*` and `control*` warning, and the submitted value; real-Chromium focus and anchoring evidence (`spec:AST-055` FR4) | A filter-bar pill as the control; popover and bottom sheet; with and without `hasSearch`; loading, required, disabled with a reason, read-only; an empty list; sections | A wrapped or second opener; a Field shell, status, clear action or chevron that still renders; a control without the combobox role (without `hasSearch`), the popup kind, expanded state, busy, required or disabled state; in the bottom sheet, an `aria-controls` that names the listbox instead of the dialog; an unnamed control; a popup anchored elsewhere; lost focus return; a disabled reason that does not reach the control | `audit:Selector/behavior` |

## Decision log

FR3 implements the system decision owned by `spec:AST-004/DEC-1`.

### DEC-1 — Default presentation is `adaptive`

**Reference:** `component:Selector/DEC-1`
**Decider:** `cixzhang`, `2026-10-06`

An omitted `presentation` resolves `adaptive` (FR4): the modal bottom sheet on
compact coarse-pointer screens and the anchored popover elsewhere, so
fine-pointer and large-screen output matches `popover`. `adaptive` resolves
through `spec:AST-094` FR13: a coarse primary pointer and the `spec:AST-012` FR9
compact definition.
Rejected: keeping `popover` as the default, because a phone then gets a
pointer-sized anchored list unless the caller opts in.

### DEC-3 — Long option lists open windowed above 40 options

**Reference:** `component:Selector/DEC-3`
**Decider:** pending owner confirmation

A Selector with more than 40 options renders only the rows a person can see,
and fast scrolling never shows a blank or flashing row (PR4); a shorter list
renders every option. The binding budget is a longest freeze under 100 ms on
first open: a full render crosses it at about 50 options in Chromium with a 4×
CPU slowdown, and 40 leaves margin for noise and slower devices. A windowed
open holds a flat freeze up to 1,000 options.

## Open questions

None.

## Content boundary

This file does not copy the full prop reference, examples, current audit score,
family proposals, or future implementation steps. Those remain with their
existing owners.
