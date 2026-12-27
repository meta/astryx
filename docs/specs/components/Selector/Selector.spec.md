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
    packages/core/src/Selector/__tests__/SelectorCallerTrigger.a11y.chromium.spec.ts,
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
modules: [module:Selector/alignItemWithAnchor]
families: [family:input-fields]
design_specs: []
architecture:
  [
    architecture:component-theming-surface,
    architecture:icon-resolution-and-component-slots,
    architecture:interaction-modality,
    architecture:layer-runtime,
    architecture:public-component-api,
  ]
contributing: []
system_specs:
  [
    spec:AST-004/DEC-1,
    spec:AST-011/DEC-1,
    spec:AST-055,
    spec:AST-055/AR3,
    spec:AST-058/FR9,
    spec:AST-075/DEC-2,
    spec:AST-075/OQ2,
    spec:AST-086/FR8,
    spec:AST-056/AR1,
    spec:AST-085/FR2,
    spec:AST-085/FR1,
    spec:AST-085/FR3,
  ]
---

# Selector component contract

## Intent

Selector lets a person choose one value from a moderate list while keeping the
trigger usable as a form field or compact toolbar control. It owns single-value
selection, option navigation, search within the supplied options, and the
connection between the closed trigger and its selection surface.

## Compatibility and migration

- Released defaults and behavior are unchanged except `adaptive`'s compact
  test (below) and initial focus in searchable coarse-pointer sheets (AR2).
- `indicatorPosition` defaults to `end`; a rendered selection mark occupies
  space at that logical edge, while an empty resolved indicator occupies none.
- `presentation` defaults to `popover`, the anchored popover on every device
  (DEC-2). `adaptive` (the modal bottom sheet on compact coarse-pointer screens
  and the anchored popover otherwise) and `bottom-sheet` (the modal bottom
  sheet on every device) apply only when the caller passes them.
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
- `secondary` is an additive trigger variant. `input` remains the default;
  `input` and `ghost` keep their released behavior.
- `spec:AST-004/DEC-1` governs the state-derived indicator-space behavior in FR3.
- 0.7.0 removes the `selector-clear-icon` alias; the shared clear glyph remains
  available through `input-clear-icon`.
- Migration decision: replace the removed theme key and CSS class with
  `input-clear-icon` and `.astryx-input-clear-icon`, or run
  `astryx upgrade --from 0.6.3 --apply --path .`.

## Ownership boundary

**Owns**

- Choosing one value from supplied options.
- Trigger, listbox, option, search, empty, loading, and disabled behavior.
- Keyboard navigation and announcements for that selection flow.
- Selector-specific composition of shared Field, Layer, adaptive presentation,
  and indicator behavior.
- Marking the field box of its panel search field (PanelSearchInput, which Tokenizer's sheet also renders) for the touch press check. Selector writes the private
  attribute `data-astryx-field-frame` only through its owner module,
  `packages/core/src/privateAttributes/fieldFrame.stylex.ts`
  (`architecture:public-component-api` INV23). The press check reads the mark
  and measures the frame as the entry's visible box (`spec:AST-094` FR42).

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

### Props

<!-- prettier-ignore -->
| Prop | Type | Default | The caller decides | Needs | Basis |
| --- | --- | --- | --- | --- | --- |
| `label` | `string` | required | The control's name | none | precedent: `TextInput.label` |
| `options` | `SelectorOptionType[]` | required | What a person can choose from, with dividers and sections | none | precedent: `MultiSelector.options`, with its own option type |
| `value` | `string`; with `hasClear`, `string \| null` | none; required with `hasClear` | The selected option | none | precedent: `MultiSelector.value`, which is required, but one value; `hasClear` adds `null` for none |
| `onChange` | `(value: string) => void`; with `hasClear`, the value is `string \| null` | none | How to answer a choice | none | convention: API conventions, `on<Verb>` |
| `changeAction` | `(value: string) => void \| Promise<void>`; with `hasClear`, the value is `string \| null` | none | Work to run in a transition after a choice | returning callback | convention: `family:input-fields` FR6 |
| `hasClear` | `boolean` | `false` | Whether a person can remove the choice | none | precedent: `TextInput.hasClear`, same default |
| `hasSearch` | `boolean` | `false` | Whether the list can be searched | text entry | precedent: `MultiSelector.hasSearch`, same default |
| `searchPlaceholder` | `string` | `'Search…'` | The hint in the search field | text entry | precedent: `MultiSelector.searchPlaceholder`, same default |
| `emptyText` | text slot (`ReactNode` on the web) | `'No options'` | What an empty list says | none | precedent: `MultiSelector.emptyText`, same default |
| `emptySearchText` | text slot (`ReactNode` on the web) | `'No results found'` | What a search with no match says | text entry | precedent: `MultiSelector.emptySearchText`, same default |
| `placeholder` | `string` | `'Select…'` | What the trigger says with nothing chosen | none | precedent: `MultiSelector.placeholder`, same default |
| `size` | `'sm' \| 'md' \| 'lg'` | `'md'` | The density of the trigger and rows | none | precedent: `MultiSelector.size`, same values and default |
| `variant` | `'input' \| 'secondary' \| 'ghost'` | `'input'` | Whether it reads as a field or a toolbar button | none | precedent: `MultiSelector.variant`, same values and default |
| `isDisabled` | `boolean` | `false` | Whether the value can change | none | convention: API conventions, `is<Name>` |
| `disabledMessage` | `string` | none | Why it is disabled | none | convention: `family:input-fields` FR4 |
| `isReadOnly` | `boolean` | `false` | Whether the value shows but cannot change (FR6) | none | precedent: `TextInput.isReadOnly`, same default |
| `isRequired` | `boolean` | `false` | Whether a value is required | none | precedent: `TextInput.isRequired`, same default |
| `isOptional` | `boolean` | `false` | Whether to mark the field optional | none | precedent: `TextInput.isOptional`, same default |
| `isLabelHidden` | `boolean` | `false` | Whether the label shows | none | precedent: `TextInput.isLabelHidden`, same default |
| `description` | `string` | none | Help text for the field | none | precedent: `TextInput.description` |
| `labelTooltip` | `string` | none | More about the label | none | precedent: `TextInput.labelTooltip` |
| `status` | `{type: 'error' \| 'warning' \| 'success', message?: string}` | none | The validation result | none | precedent: `TextInput.status`, same type |
| `statusVariant` | `'attached' \| 'detached' \| 'tooltip'` | `'attached'` for `input`; `'detached'` for `secondary` and `ghost` | Where the status shows | none | convention: `family:input-fields` FR8 |
| `isLoading` | `boolean` | `false` | Whether the value is resolving or being saved | none | convention: `family:input-fields` FR5 |
| `startIcon` | icon slot (`ReactNode \| IconType` on the web) | none | What marks the field | none | precedent: `TextInput.startIcon`; follows logical directions |
| `indicatorPosition` | `'start' \| 'end'` | `'end'` | Which edge holds the selected mark | none | precedent: `MultiSelector.indicatorPosition`, whose default is `'start'`. Gap: INV2, `Stepper.indicatorPosition` has another meaning |
| `placement` | `'above' \| 'below' \| 'start' \| 'end'` | none; the list lines up with the selected row (FR2) | The side the list opens on | none | precedent: `Popover.placement`, whose default is `'below'` |
| `isDefaultOpen` | `boolean` | `false` | Whether the list starts open | none | precedent: `MultiSelector.isDefaultOpen`, same default. Gap: API conventions, an uncontrolled default is named `defaultIsOpen` |
| `width` | `SizeValue` | none | The field's inline size | none | convention: `family:input-fields` FR1 |

### Concepts

This table names semantic concepts reviewers need. Examples are in
`Selector.doc.mjs`.

<!-- prettier-ignore -->
| Concept                | Closed values or states                | Meaning                                                                                                                                                                 | Availability by variant/orientation/state | Default    | Owner    | Stability                      | Invalid-value behavior          |
| ---------------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | ---------- | -------- | ------------------------------ | ------------------------------- |
| trigger variant        | `input`, `secondary`, `ghost`          | Form-field or button-aligned toolbar presentation                                                                                                                       | All trigger states                        | `input`    | Selector | released; `secondary` additive | TypeScript rejects other values |
| size                   | `sm`, `md`, `lg`                       | Trigger and option-row density                                                                                                                                          | All presentations                         | `md`       | Selector | released                       | TypeScript rejects other values |
| selected-mark position | `start`, `end`                         | Logical edge containing a rendered selection mark                                                                                                                       | Every option row                          | `end`      | Selector | released                       | TypeScript rejects other values |
| presentation           | `popover`, `bottom-sheet`, `adaptive`  | Anchored pointer surface or modal compact-touch surface                                                                                                                 | All trigger variants                      | `popover`  | Selector | released                       | TypeScript rejects other values |
| popup semantics        | `listbox`; modal dialog containing one | Semantics follow the active presentation                                                                                                                                | Popover; bottom sheet                     | `listbox`  | Selector | released                       | No separate role prop is public |
| option-row state       | `highlighted`, `selected`, `disabled`  | Stable theming state on each option row; `highlighted` marks the active option (`aria-activedescendant`), so a theme can style the option the keyboard or pointer is on | Every rendered option                     | neither    | Selector | released                       | Unknown states are not emitted  |
| read-only state        | `false`, `true`                        | Preserves and submits value without selection affordance                                                                                                                | Closed trigger                            | `false`    | Caller   | additive                       | Boolean normalization           |
| `useSelectedItemOffset` | `{offset, isPositioned}` | Public hook an app calls to measure the block-start shift that centres a selected item over its anchor, for the app's own layer. Selector's placement does not use it (FR2) | Any open list the app renders | none | Selector | released | Offset 0 and `isPositioned` false while closed; offset 0 when the list or anchor is missing |
| anchored mode | `renderTrigger` absent, present | Absent: Selector renders its Field shell and trigger. Present: the caller's control replaces them, the popup anchors to it, and the listbox is named by `label` | All presentations | absent | Selector | additive | Rendered as given. FR11 limit: Selector cannot add the handed props to a control that does not carry them. |

## Behavioral and layout contract

<!-- prettier-ignore -->
| ID | Invariant | Evidence |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| FR1  | Selecting an enabled option updates the one selected value, closes the active presentation, and returns the trigger to its stable closed state.                                                                                                                                                                                                                                                                                                                                        | Consumer docs and selection interaction tests                                         |
| FR2  | Without explicit placement, a non-search popover lines up the selected row, or the first row when nothing is selected, with the trigger: this is Selector's post-adjustment, through `module:Selector/alignItemWithAnchor` with a 1 px optical offset. The layer places and clamps the list (`architecture:layer-runtime` INV23): between the block gutter and the room above the block-end gutter or a software keyboard (`spec:AST-059` FR1, FR9), with no position fallback; a keyboard that goes down while it is open does not move its top. After a vertical scroll, the scroll-stop re-placement keeps the list on screen at the top or bottom gutter, off the trigger when the trigger has moved past it, in Chrome 144 and later; the list does not follow a trigger that scrolls fully out of view above or below. Sideways it follows its trigger, as other anchored layers do. In Chrome 134 to 143 the list stays where the `spec:AST-059` FR4 gap says. Selector measures nothing and adds no listener or margin for this placement. Search popovers and explicit placement use normal Layer positioning. | `module:Selector/alignItemWithAnchor`; `Selector.test.tsx` overlay cases; real-Chromium geometry |
| FR3  | An option whose resolved selection indicator draws no content reserves no mark-column space. Visible selected or themed replacement indicators remain in layout at `indicatorPosition`; the resulting state-dependent label position or available width is intentional, and row content keeps its existing overflow behavior.                                                                                                                                                          | `itemMarkColumn`, focused indicator tests, and Chromium evidence stories              |
| FR4  | An omitted `presentation` is `popover` (DEC-2). `popover` uses an anchored Popover. `bottom-sheet` uses a modal BottomSheet. `adaptive` resolves to the modal bottom sheet on compact coarse-pointer screens and Popover otherwise.                                                                                                                                                                                                                                                    | Presentation controller and adaptive-presentation tests                               |
| FR5  | While `isLoading` is true, the trigger exposes busy state and the listbox suppresses empty and no-results output.                                                                                                                                                                                                                                                                                                                                                                      | Loading, empty-state, and announcement tests                                          |
| FR6  | While `isReadOnly` is true, the selected value remains focusable and form-submittable, while the selection surface, clear action, disclosure indicator, and every value-change path are unavailable. An open selection surface closes when `isReadOnly` turns on and stays closed when it turns off.                                                                                                                                                                                   | Read-only interaction, form, and accessibility tests                                  |
| FR7 | The listbox carries `data-astryx-menu-press` and follows `module:DropdownMenu/useMenuPress` FR1–FR3, FR5 and AR2: the option under a pointer's release is the one selected, the highlight follows a held pointer through `aria-activedescendant` while DOM focus stays on the combobox, a mouse released outside closes the list and a finger leaves it open, and the browser's stray click never selects. Trigger opening, arrow clamping and closed-trigger typeahead stay Selector's own. | `module:DropdownMenu/useMenuPress`; `Selector.test.tsx` press model suite |
| FR8  | Opening the closed list highlights the selected option when it is enabled. Otherwise ArrowUp highlights the last enabled option, and every other way of opening (ArrowDown, a press, Enter, Space) the first enabled option; with no enabled option nothing is highlighted. A disabled option is never highlighted on opening. A search list opened by a press, Enter or typing highlights nothing.                                                                                    | WAI-ARIA listbox and select-only combobox patterns; `Selector.openHighlight.test.tsx` |
| FR9  | In a search list, each change to the query clears the highlight, so `aria-activedescendant` never names an option of the previous list; ArrowDown then starts at the first enabled option, and Enter with nothing highlighted selects nothing.                                                                                                                                                                                                                                         | WAI-ARIA combobox pattern; `Selector.searchHighlight.test.tsx`                        |
| FR10 | The highlight follows its option by value: when options move or reload, the highlighted option stays highlighted while it remains in the list; if it leaves, the highlight moves to the next remaining option after it in list order, or the previous remaining option when none remains after it. A disabled option is never highlighted this way, and with no enabled option left nothing is highlighted.                                                                            | WAI-ARIA listbox pattern; `Selector.highlightFollowsValue.test.tsx`                   |
| FR11 | With `renderTrigger`, Selector MUST render the caller's control unwrapped as the only opener, in place of the Field shell and the built-in trigger. Selector calls it with `SelectorRenderTriggerProps`: the anchor `ref`, `id`, `onClick`, `onKeyDown` and `onFocus`, plus every role and state attribute the built-in trigger carries in the same state, by the same rules (AR1, AR4, FR7, FR9, `family:input-fields` FR6): whatever the presentation, search, read-only, loading, pending or status state, the handed props carry exactly what the built-in trigger would, except that in the bottom sheet the handed `aria-controls` names the sheet's dialog, the element the handed `aria-haspopup` announces (`spec:AST-055` AR1), where the built-in trigger names the listbox inside it. A combobox takes no name from its content, so the handed props name the control as AR1 names the built-in trigger in the same state: `label` for the combobox shape (as `component:ComplexSelector` AR2 does), and `label` followed by the selected value's text or the placeholder for the editable search trigger, with a caller `aria-label` in the label's place and a caller `aria-labelledby` after the label, as on the built-in trigger. The handed `aria-describedby` keeps the disabled reason, AR4's read-only text, AR1's required text and a caller `aria-describedby`. `description` and `status.message` belong to the Field, which does not render, so they render nowhere and the handed props reference neither; an error `status` still sets `aria-invalid`. The caller's other BaseProps pass through. The popup anchors to the control, focus returns to it as `spec:AST-055` AR3 says, and options, typeahead, search, sections, the empty state, read-only state and every presentation behave as with the built-in trigger. With `isDisabled` and a `disabledMessage`, the reason reveals and describes on the caller's control through the handed ref and `aria-describedby`. `container*` and `control*` have no effect and warn, because the Field shell and control box they style do not render (`family:input-fields` FR10), and `htmlName` still submits the selected value. No Field, status message, clear action, spinner or chevron renders. | `spec:AST-055` FR1–FR7, AR1–AR4, DEC-1; `family:input-fields` FR10 |

### Structure

The open list is the Pointer popup or the Touch sheet, whichever `presentation`
resolves to (FR4). With `renderTrigger`, the caller's control replaces Field and
Trigger (FR11).

<!-- prettier-ignore -->
| Part | Inside | Present when | Layout it controls |
| --- | --- | --- | --- |
| Field | none | always, except inside InputGroup | the label, description, and status around the trigger, and the field's `width` |
| Trigger | Field | always | the row: fills the field, spaces its icons, and gives the value the room that is left |
| Icon-rendered start icon | Trigger | `startIcon` is an icon, or the selected option has one | none |
| Caller-rendered start content | Trigger | `startIcon` is other content | none; its own size takes room from the value |
| Trigger clear button | Trigger | `hasClear` is set, a value is chosen, and the value can change | none |
| Status icon | Trigger | `status` shows as attached or tooltip | none; it replaces the Indicator icon |
| Indicator icon | Trigger | no Status icon, and not read-only | none |
| Pointer popup | the page's top layer, at the trigger | open as a popover | the list's width, at least the trigger's |
| Touch sheet | the page's top layer, at the bottom | open as a bottom sheet | the list's width and height |
| Touch sheet heading | Touch sheet | always | none |
| Search row | the open list, above the options | `hasSearch` is set | its own row, which keeps its height while the options scroll |
| Search icon | Search row | always | none |
| Search clear button | Search row | a query is present | none |
| Option row | the open list | one per option shown | the row: spaces the content and the mark, and gives the content the room that is left |
| SelectorOption-rendered content | Option row | the default, or `renderOption` returns `SelectorOption` | the option's icon, label, and description |
| Bare caller-rendered option content | Option row | `renderOption` returns other content | none; the caller lays it out |
| Option selection indicator | Option row, at `indicatorPosition` | the resolved indicator draws something | its own column (FR3) |
| Option divider | the open list | `options` has a divider | none |
| Section heading | the open list, above its options | a section has a title | none |
| Empty state | the open list | there is no option or no match, and it is not loading (FR5) | none |

### Platforms

- **PF1 — Every platform.** Each delivers, in its own way:
  - choosing an enabled option sets the one value and closes the list (FR1);
  - assistive technology gets the field's label, then the selected option's text or the placeholder (AR1);
  - a read-only value can be reached and read, is announced as read-only, and cannot change (FR6, AR4);
  - while options load, the field reports that it is busy and shows no empty or no-results message (FR5);
  - with search, what is shown and what can be chosen come from the same filter (AR3).
- **PF2 — The web's own way.** The `combobox` and `listbox` roles and ARIA attributes (AR1, AR4), keyboard navigation (AR3), the polite announcement of the active option under iOS VoiceOver, which does not voice `aria-activedescendant` (AR8), Popover or BottomSheet as the surface (FR4), and list placement (FR2).

Unsorted: FR3, FR7, FR8, FR9, FR10, FR11, ORD1, ORD2, AR2, AR5, AR6, AR7.

### Web platform

<!-- prettier-ignore -->
| Props | Part they reach | Basis or exception |
| --- | --- | --- |
| Base props, `ref`, `onClick`, `onFocus`, and `onKeyDown` | the button inside Trigger | convention: `family:input-fields` FR10 |
| `containerXstyle`, `containerClassName`, `containerStyle` | Field | convention: `family:input-fields` FR10 |
| `controlXstyle`, `controlClassName`, `controlStyle` | Trigger | convention: `family:input-fields` FR10 |
| `htmlName` (`string`) | a hidden input inside Trigger | convention: API conventions, `html` prefix. A disabled selector submits nothing |
| `presentation` (`'popover' \| 'bottom-sheet' \| 'adaptive'`, default `'popover'`) | Pointer popup or Touch sheet | precedent: `MultiSelector.presentation`, same values and default (DEC-2); web-only because a native platform uses its own control (`spec:AST-082` FR11). Gap: API conventions, string values are camelCase |
| `renderOption` (`(option) => ReactNode`) | Option row | precedent: `MultiSelector.renderOption`; web-only by `spec:AST-082` FR4 |
| `renderValue` (`(option) => ReactNode`) | the value inside Trigger | no precedent: `renderOption` draws a row, not the value. Follows API conventions, slots and composition; web-only by `spec:AST-082` FR4 |
| `renderTrigger` (`(props) => ReactNode`) | replaces Field and Trigger (FR11) | precedent: `MultiSelector.renderTrigger`; web-only by `spec:AST-082` FR4 |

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
| compact coarse pointer   | BottomSheet exposes a modal dialog containing the listbox                                   | Explicit `adaptive` or `bottom-sheet`                      |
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
- **PR2 — Selector does no geometry work for its placement.** The layer
  runtime reads the open list for the selected-item alignment, once after it
  shows and when its block size changes; nothing is read or observed while
  the list is closed (`module:Selector/alignItemWithAnchor` PR1).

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
  keeps the combobox relationship at the trigger/search control. With
  `hasSearch`, a bottom sheet on a coarse primary pointer initially focuses the
  sheet panel without first focusing the search input, whether the sheet opens from a tap, Enter or ArrowDown. While the panel has focus, it passes ArrowDown, ArrowUp, Home, End, PageUp, PageDown and Enter to the list, so they move and choose the highlight as they do in the list (FR8, AR3); a key on search, on the list or on another control in the sheet reaches only that element. A printable character other than Space typed on the panel moves focus to search and goes into it, so the query starts with that character. Escape and Tab behave as elsewhere. While the panel has focus it points `aria-activedescendant` at the highlighted option, as a sheet without search does, so assistive technology follows the highlight. This applies to explicit
  `bottom-sheet` and to `adaptive` when it resolves to a bottom sheet. The person
  can focus search to enter a query. When typing on the closed trigger opens
  the sheet, search takes focus with the typed query so subsequent characters
  continue that query. Without `hasSearch`, a bottom sheet initially focuses
  the listbox. With `hasSearch`, popovers and fine-pointer sheets initially
  focus the search input. On close, focus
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

- **AR8 — Active option under iOS VoiceOver.** Under iOS VoiceOver, which does
  not voice `aria-activedescendant`, a keyboard move also announces the active
  option politely ('{label}, {n} of {total}'; 'selected' when it is); this is
  a `spec:AST-013` FR6 workaround, removed once iOS VoiceOver follows
  `aria-activedescendant` (`spec:AST-020` FR1, WCAG 2.2 4.1.2). Other screen
  readers follow `aria-activedescendant` alone, so a move is not announced twice.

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
- `module:Selector/alignItemWithAnchor` owns the distance FR2's selected-item
  alignment uses; `architecture:layer-runtime` owns the read, the clamp, the
  scroll-stop re-placement and the adjustment notification (INV23, DEC-1).
- `module:DropdownMenu/useMenuPress` owns the listbox press model FR7 adopts
  (release-to-select, pointer-following highlight, outside-release split,
  stray-click swallowing); Selector keeps arrow clamping and its combobox
  focus (module AR2).

## Verification map

<!-- prettier-ignore -->
| Contract                           | Verification                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Representative states                                                                                                                                                                                                      | Mutation or failure expectation                                                                                                                                                                                                                                  | Audit section                    |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| FR1, AR2, AR3                      | `Selector.test.tsx` selection, focus, and keyboard suites, including "leaves focus on the field a press moved it to" and "returns focus to the trigger when the press lands on nothing focusable"                                                                                                                                                                                                                                                                                                                                                           | closed/open, search/non-search, disabled option                                                                                                                                                                            | Removing selection wiring, focus movement, or keyboard behavior fails the named interaction tests                                                                                                                                                                | `audit:Selector/behavior`        |
| FR2                                | `Selector.test.tsx` "places the default selected-item overlay by CSS, clamped to the gutter and the room above a keyboard, with no position fallback" and the selected-item geometry tests; `SelectorKeyboardInset.a11y.chromium.spec.ts`; real Chromium 149, 158 and 159 at open and after a page scroll and its stop; Android landscape with the keyboard up not evidenced: the emulator scene leaves 67 px visible and 40 px of scroll, so the case can't be set up; the same at main                                                                                                                                                                                                                                                                                                 | default, explicit, RTL, transformed entry, keyboard up                                                                                                                                                                     | A Selector margin, measurement or listener for the placement, a missing clamp, or a position fallback fails                                                                                                                                                                                 | `audit:Selector/behavior`        |
| FR3, AV1                           | Focused `Selector.test.tsx` computed-display checks plus guarded Chromium Storybook matrix and stable visual stories                                                                                                                                                                                                                                                                                                                                                                                                                                        | popover/bottom sheet, narrow/wide, start/end, LTR/RTL, selected/unselected, check/radio                                                                                                                                    | Empty output reserves width, visible output collapses, logical placement flips incorrectly, or row content overflows                                                                                                                                             | `audit:Selector/design-rendered` |
| FR4, AR1, AR2 | presentation tests, including searchable touch-sheet initial focus and typing to open search; the omitted `presentation` default and `aria-haspopup` values by source review; `Selector.test.tsx` "moves and chooses the highlighted option with keys pressed on a touch sheet's panel"; "moves focus to search with a character typed on a touch sheet's panel" | omitted and explicit `presentation`; pointer, compact coarse pointer, search/non-search; a sheet opened with ArrowDown, then ArrowDown and Enter on the panel; a character typed on the panel after a tap, Enter or ArrowDown open; `aria-activedescendant` on the panel following the highlight | Wrong Popover/dialog roles or focus destinations fail tests; a default other than `popover` and wrong `aria-haspopup` values require source/a11y review; a panel that drops the keys, or handles a key twice, fails; a typed character that doesn't move focus to search or is lost fails; a panel whose `aria-activedescendant` doesn't follow fails. Evidence gap: not yet checked with a real screen reader. | `audit:Selector/accessibility` |
| AR1, AV2                           | `Selector.listbox.a11y.test.tsx` and `Listbox.a11y.chromium.spec.ts` against the shared Listbox contract; `SelectorListboxName.a11y.chromium.spec.ts` and `Selector.test.tsx` "names the listbox with the field label, not the trigger that shows the value" for the listbox name; `Selector.test.tsx` "Selector with hasSearch: the closed trigger names the selection" for the button trigger's name; `SelectorListboxName.a11y.chromium.spec.ts` "the closed searchable trigger is named by the label and the selected value" for the accessibility tree | popover/sheet, flat/grouped, selected/unselected, disabled, search, loading, custom RTL                                                                                                                                    | A new or wider loss of role, listbox/option name, state, or ownership gates                                                                                                                                                                                      | `audit:Selector/accessibility`   |
| FR5, FR6, AR1, AR2 (anchored), AR4 | `Selector.combobox.a11y.test.tsx` and `Selector.combobox.a11y.chromium.spec.ts` against the shared Combobox contract                                                                                                                                                                                                                                                                                                                                                                                                                                        | closed, open with active option, read-only, busy, bottom-sheet open, search input with active option                                                                                                                       | The trigger or search input loses its role/name/state or popup kind, its open popup or active option relationship breaks, or read-only exposes a selection surface; the bottom-sheet trigger's `aria-controls` naming the inner listbox remains exact known debt | `audit:Selector/accessibility`   |
| AR1 (required with search)         | `Selector.searchRequired.test.tsx`; `SelectorListboxName.a11y.chromium.spec.ts` (Chromium accessibility tree: the label marker, a required form default, a caller `aria-label`, an InputGroup)                                                                                                                                                                                                                                                                                                                                                              | a required search Selector closed, open, inside a form whose default hides the marker, and read-only                                                                                                                       | An `aria-required` on the role-less trigger, a closed trigger that does not announce required, or a search combobox without it while open, fails.                                                                                                                | `audit:Selector/accessibility`   |
| FR5                                | loading, empty-state, and live-region tests                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | empty options, unmatched search, loading                                                                                                                                                                                   | Empty/no-results output appears or is announced while loading                                                                                                                                                                                                    | `audit:Selector/behavior`        |
| FR6, AR4                           | read-only interaction, form, ARIA, and theme-state tests                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | search/non-search, clearable, open→read-only→editable (popover and sheet, StrictMode), disabled precedence                                                                                                                 | A value changes, popup or edit affordance remains, form value disappears, or read-only semantics are absent; a surface that stays open or reopens after `isReadOnly` turns on fails                                                                              | `audit:Selector/accessibility`   |
| FR7                                | `Selector.test.tsx` press model suite                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | finger release over another option, finger/mouse release outside, listbox marker                                                                                                                                           | The press option is selected, the listbox takes focus, a finger release outside closes the list, or the stray click selects                                                                                                                                      | `audit:Selector/behavior`        |
| FR8                                | `Selector.openHighlight.test.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | selected, none selected, disabled first and last options, selected option disabled, none enabled; ArrowDown, ArrowUp, Enter                                                                                                | An opening highlight on a disabled option, or off the enabled selected option, fails.                                                                                                                                                                            | `audit:Selector/accessibility`   |
| FR9                                | `Selector.searchHighlight.test.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | typing after arrowing (ArrowDown to Cherry, then `ap`), typing then ArrowDown, a disabled only match, reopening after a search                                                                                             | A highlight that names an option of the previous list, an Enter that picks an option the user did not highlight, or an ArrowDown that lands on a disabled option fails.                                                                                          | `audit:Selector/accessibility`   |
| FR10                               | `Selector.highlightFollowsValue.test.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | options reordered while open; options reloaded as new objects; the highlighted option removed (the next one follows); the last option removed (the previous one follows); a disabled option in the way; no old option left | A highlight that names a different option after the options change, lands on a disabled option, or survives with no old option left fails.                                                                                                                       | `audit:Selector/accessibility`   |
| AR5                                | `Selector.activeOption.test.tsx`: the ring after keyboard input, no ring after pointer input, the ring again when keyboard input follows a pointer highlight; the active option's indicator measured against the listbox in light and dark                                                                                                                                                                                                                                                                                                                  | keyboard-active option, pointer-active option                                                                                                                                                                              | Removing the ring, or drawing it after pointer input, fails; an indicator under 3:1 against the listbox in either mode fails (the fill alone measures 1.09:1 light and 1.15:1 dark)                                                                              | `audit:Selector/accessibility`   |
| AR6                                | `Selector.test.tsx` "with no matching options, the popup is a named group, not a listbox, and the input still controls it" and "with no options, focuses a group named by the label in the sheet"                                                                                                                                                                                                                                                                                                                                                           | A search that matches nothing; no options in a bottom sheet; a cleared query                                                                                                                                               | A listbox in the page with no options, an unnamed popup that takes focus, or an `aria-controls` that names no element, fails.                                                                                                                                    | `audit:Selector/accessibility`   |
| AR8                                | `Selector.test.tsx` "active option announcement": the option's name, selected state and position on each arrow move in the search field and in a listbox without search; nothing after a pointer move; nothing where screen readers follow `aria-activedescendant`; plus a real-iPhone VoiceOver check (`spec:AST-094` DEC-27)                                                                                                                                                                                                                              | keyboard move with search, keyboard move without search, pointer move, desktop screen reader                                                                                                                               | Removing the announcement under iOS WebKit, announcing a pointer move, or announcing where `aria-activedescendant` is voiced, fails                                                                                                                              | `audit:Selector/accessibility`   |
| source-build contract              | `Selector.source-build.test.mjs`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | package source compiled by consumer Babel                                                                                                                                                                                  | Moving evaluated StyleX values outside the supported source form fails compilation                                                                                                                                                                               | `audit:Selector/code-health`     |
| FR11, AR7 | `Selector.test.tsx` and `Selector.fr10.test.tsx` renderTrigger cases: the handed role and state attributes match the built-in trigger's closed, open, read-only, with `hasSearch`, loading, pending and with an error status (`aria-invalid`), the name follows AR1 for each shape, and only FR11's kept descriptions are referenced, focus returns after Escape, a light dismiss, a pick and a bottom-sheet pick, the `container*` and `control*` warning, and the submitted value; `SelectorCallerTrigger.a11y.chromium.spec.ts` (Chromium): the list anchors to the control, the keyboard opens and closes it with the control's own focus ring, and focus returns after a press on another field (`spec:AST-055` FR4, AR3) | A filter-bar pill as the control; popover and bottom sheet; with and without `hasSearch`; loading, required, disabled with a reason, read-only; an empty list; sections | A wrapped or second opener; a Field shell, status, clear action or chevron that still renders; a control without the combobox role (without `hasSearch`), the popup kind, expanded state, busy, required or disabled state; in the bottom sheet, an `aria-controls` that names the listbox instead of the dialog; an unnamed control; a popup anchored elsewhere; lost focus return; a disabled reason that does not reach the control | `audit:Selector/behavior` |

## Decision log

FR3 implements the system decision owned by `spec:AST-004/DEC-1`.

### DEC-1 — Default presentation is `adaptive`

**Reference:** `component:Selector/DEC-1`
**Superseded by:** `component:Selector/DEC-2`, `2026-12-11`
**Decider:** `cixzhang`, `2026-10-06`; approved with `/approve-spec`, 2026-10-07 08:56 PT

An omitted `presentation` resolves `adaptive` (FR4): the modal bottom sheet on
compact coarse-pointer screens and the anchored popover elsewhere, so
fine-pointer and large-screen output matches `popover`. `adaptive` resolves
through `spec:AST-094` FR13: a coarse primary pointer and the `spec:AST-012` FR9
compact definition.
Rejected: keeping `popover` as the default, because a phone then gets a
pointer-sized anchored list unless the caller opts in.

Superseded by DEC-2, which keeps `popover` as the default and makes `adaptive`
opt-in; DEC-2 keeps the `adaptive` resolution above unchanged.

### DEC-2 — Default presentation is `popover`

**Reference:** `component:Selector/DEC-2`
**Decider:** `imdreamrunner`, `2026-12-11`

An omitted `presentation` resolves `popover` (FR4): the anchored popover on
every device. `adaptive` and `bottom-sheet` are opt-in through `presentation`.
`adaptive` resolves through `spec:AST-094` FR13: a coarse primary pointer and
the `spec:AST-012` FR9 compact definition. The default follows design feedback
from the Selector's designer.
Rejected: `adaptive` as the default (DEC-1).

## Open questions

None.

## Content boundary

This file does not copy usage, examples, current audit score,
family proposals, or future implementation steps. Those remain with their
existing owners.
