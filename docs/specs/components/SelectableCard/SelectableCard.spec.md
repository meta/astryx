---
schema_version: 3
template_version: 7
kind: component
id: component:SelectableCard
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-10-28
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, theming, accessibility]
verified_by:
  [
    packages/core/src/CheckboxInput/__tests__/Checkbox.a11y.test.tsx,
    packages/core/src/CheckboxInput/__tests__/Checkbox.a11y.chromium.spec.ts,
    packages/core/src/CheckboxInput/__tests__/Checkbox.inventory.a11y.chromium.spec.ts,
    packages/core/src/__tests__/CardPress.a11y.chromium.spec.ts,
    packages/core/src/__tests__/FocusRingOwner.a11y.chromium.spec.ts,
    packages/core/src/__tests__/ReducedMotionPress.a11y.chromium.spec.ts,
    .github/visual-baseline/manifest.json,
    packages/core/src/SelectableCard/SelectableCard.test.tsx,
    packages/core/src/SelectableCard/__tests__/SelectableCardAudit.a11y.chromium.spec.ts,
    packages/core/src/SelectableCard/SelectableCardRadio.test.tsx,
    packages/core/src/SelectableCardGroup/SelectableCardGroup.test.tsx,
    packages/core/src/SelectableCardGroup/__tests__/SelectableCardGroupRadio.a11y.chromium.spec.ts,
    packages/core/src/theme/themingTargets.test.ts,
    apps/storybook/stories/SelectableCard.stories.tsx,
    scripts/check-knowledge.mjs,
  ]
modules: [module:SelectableCard/labelField]
families: []
design_specs: []
architecture:
  [
    architecture:component-theming-surface,
    architecture:interaction-modality,
    architecture:public-component-api,
  ]
contributing: []
system_specs:
  [spec:AST-002, spec:AST-009, spec:AST-020, spec:AST-038, spec:AST-085]
---

# SelectableCard component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | A Card that toggles a controlled `isSelected` through `onChange` (`SelectableCardProps`), or, as a `SelectableCardGroup` member identified by `value` (`SelectableCardMemberProps`), takes its selection from the group; named by a required `label`, with `isDisabled`, `labelField` (FR7), `renderIndicator` (`SelectableCardIndicatorProps` and `SelectableCardIndicatorDetails`, FR10), and the opt-in `SelectableCardIndicatorState` (FR10), and Card's `variant`, `elevation`, `padding`, and sizing.                                                                                                                                                                                                                                                                                                                                  |
| Behavior                | A visually hidden native checkbox, or a radio in a single-choice group, carries the role, name, and checked state; the whole surface toggles, and a radio only selects, unless its group's `type` is `singleClearable` (FR8); selection draws an inset ring without moving layout.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| End-user impact         | Screen-reader users hear a named checkbox, or a radio in a single-choice group, and its state; pointer users click anywhere on the card; disabled cards stay discoverable by keyboard.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Builder impact          | At the next minor, a click inside an open layer inside the card (e.g. a Tooltip or HoverCard surface) no longer reaches the caller's `onClick`; a handler that needs those presses moves to the layer content. A theme's exit duration and easing set the touch press release (FR4). In a `SelectableCardGroup`, a card takes `value` in place of `isSelected` and `onChange`.                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Compatibility/readiness | Additive: `value` makes the card a group member, typed by `SelectableCardMemberProps`; `SelectableCardProps` gains `labelField` and `renderIndicator`, and `SelectableCardIndicatorProps`, `SelectableCardIndicatorDetails`, and `SelectableCardIndicatorState` with its `SelectableCardIndicatorStateProps` and `SelectableCardIndicatorStateValue` types are exported, and its other members are unchanged; the `selectable-card` target reflects `disabled` as a theming state; the Indicator part (FR10) and, with `labelField`, the Label field part (FR7) are added to the card's DOM. One `[breaking]` behavior change is staged for the next minor: `onClick` stops receiving clicks inside an open layer. Two implementation gaps are listed under Current-state impact. The touch press release changes (FR4, `spec:AST-094` FR5). |
| Review checks           | Reject a toggle that fires twice for one press, a disabled card that toggles or leaves the tab order, a ring that shifts layout, a nested control that toggles the card, a group member that takes its own `isSelected` or `onChange`, or a radio card that clears itself outside a clearable group (`spec:AST-144`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Governing rules         | `spec:AST-085/FR1,FR2,FR5,FR6`; `spec:AST-020/FR9`; `architecture:interaction-modality/INV3`; `architecture:component-theming-surface/INV6,INV14`; `architecture:public-component-api/INV5,INV6,INV7,INV8`; `component:SelectableCard/FR4` (the touch press release); `spec:AST-094/FR5` (the press release's exit tokens); `component:SelectableCard/DEC-1` (group membership by `value`); `spec:AST-002/FR15`; `spec:AST-038/FR8`.                                                                                                                                                                                                                                                                                                                                                                                                         |

This table is a review projection; the body below is authoritative.

## Intent

SelectableCard turns a Card into one selectable option. On its own or in a
multiple-choice `SelectableCardGroup`, it is a checkbox; in a single-choice
group, it is a radio. It owns the hidden input's semantics, whole-surface
toggling, and the selection ring. The caller owns a standalone card's
selection; `component:SelectableCardGroup` owns a member's.

## Compatibility and migration

- Released default preserved: `no` for the touch press release: it fades on
  the theme's exit duration and easing, as FR4 and `spec:AST-094` FR5. A
  mouse press keeps the card's desktop press timing; where any press paints
  follows FR4 for every pointer (`architecture:press-feedback` INV7).
  `no` for the card's look: every card draws an indicator by default (FR10).
  Otherwise `yes` until the next minor; then `no` for the caller `onClick`
  (FR2).
- Compatibility class: additive: the `value` prop and the
  `SelectableCardMemberProps` type; `SelectableCardProps` gains `labelField`
  and `renderIndicator`, `SelectableCardIndicatorProps`, `SelectableCardIndicatorDetails`, and
  `SelectableCardIndicatorState` with its `SelectableCardIndicatorStateProps`
  and `SelectableCardIndicatorStateValue` types are exported, and
  its other members are unchanged; no functional default or DOM-structure
  change for a standalone card beyond FR10's added indicator, a visual default
  change (below), and the Label field part a `labelField` adds; the `selectable-card` target reflects `disabled` as an
  additive theming state; the touch press release is a nonbreaking behavior change; one behavior change staged as `[breaking]` for the next minor
  (`CLN-0026`): a click inside an open layer inside the card (e.g. a Tooltip
  or HoverCard surface) stops at the layer root and no longer reaches the
  caller's `onClick` (`architecture:layer-runtime` INV17). Until then the
  caller's `onClick` still runs for those clicks, during capture, so before
  the layer's own handlers.
- Visual default change (`spec:AST-017` FR3, `[feat]`): every card without
  `renderIndicator` gains a visible indicator, a radio for a radio input and a
  checkbox for a checkbox input (FR10). Its Changeset names the old look
  (selection shown by the ring alone), the new look, and the escape that keeps
  the old one, `renderIndicator={() => null}`.
- Controlled/uncontrolled behavior: controlled only: a standalone card
  requires `isSelected` and `onChange`; a group member takes `value`, and the
  group is controlled
- Migration decision: at the next minor, a caller `onClick` handler that
  needs presses inside an open layer moves to the layer content

Consumer migration instructions belong in consumer docs and release notes.

### CLN-0026 — A click inside an open layer no longer reaches SelectableCard's `onClick`

| Field     | Value                                                                                                                                                                                |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| id        | `CLN-0026`                                                                                                                                                                           |
| lifecycle | No deprecation: the staged `[breaking]` change for FR2 (`architecture:layer-runtime` INV17)                                                                                          |
| delta     | Remove the card root's capture-phase handler that calls the caller's `onClick` for a click that starts inside an open layer within the card; that click then stops at the layer root |
| rollback  | Restore the capture-phase handler from the final-patch baseline                                                                                                                      |
| state     | `pending` — lands in a declared minor with its `[breaking]` Changeset                                                                                                                |

## Current-state impact

- **Caller `onClick` still receives clicks inside an open layer (FR2).** A
  click inside an open layer inside the card (a Tooltip or HoverCard surface)
  reaches the caller's `onClick` from a capture-phase handler on the card
  root, so before the layer's own handlers, because the layer boundary
  (`architecture:layer-runtime` INV17) stops it before the bubble phase; its
  `stopPropagation()` does not keep the press from the layer, its
  `preventDefault()` cancels only the browser's default and not the controls
  inside the layer, and a popover the caller writes without a layer root is
  not a layer. It does not toggle. At the next minor, staged as `[breaking]` (`CLN-0026`),
  that handler is removed and callers move a handler that needs those presses
  to the layer content.

## Ownership boundary

**Owns**

- The hidden native input (a checkbox, or a radio in a single-choice group),
  its name, checked state, and disabled state.
- Toggling from the card surface, the checkbox, and Enter, and suppressing
  toggles from nested interactive content other than its own `labelField`.
- The selection ring, the selected border color, hover and pressed overlays,
  the delegated focus indicator, and the disabled treatment.
- The `selectable-card` target and the public `--selectable-card-ring-color`
  variable.
- As a `SelectableCardGroup` member identified by `value`: reading its
  selection, input type (`radio` in a `type="single"` or `type="singleClearable"`
  group, `checkbox` in a
  `type="multiple"` group), input name, and disabled default from the group,
  and sending the group its selection requests. The group provides them
  through a private context; no context is exported.

**Does not own / non-goals**

- Card surface paint, padding, radius, elevation, and sizing — owned by
  `component:Card`.
- Group semantics, the group label, and which options are selected — owned by
  `component:SelectableCardGroup` for members and by the product callsite for
  standalone cards.
- Navigation and one-shot actions — owned by `component:ClickableCard`.

## Public concepts

| Concept     | Closed values or states                   | Meaning                                                                                                                                                                                    | Availability by variant/orientation/state | Default                                          | Owner                      | Stability | Invalid-value behavior                                                                                                                                                                                                                                            |
| ----------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------- | ------------------------------------------------ | -------------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Selection   | selected; unselected                      | Controlled checked state, reflected as `data-selected`; a member's comes from its group.                                                                                                   | Always                                    | Required standalone; from the group for a member | `component:SelectableCard` | Stable    | —                                                                                                                                                                                                                                                                 |
| Disabled    | enabled; disabled                         | Blocks toggling while keeping the input focusable, reflected as `data-disabled`; a group's `isDisabled` disables every member.                                                             | Always                                    | enabled                                          | `component:SelectableCard` | Stable    | —                                                                                                                                                                                                                                                                 |
| Variant     | Card variants; theme additions            | Card paint and the matching selection ring color.                                                                                                                                          | Always                                    | `default`                                        | `component:Card`           | Stable    | A theme-added variant rings in `--selectable-card-ring-color` (default `--color-accent`) and keeps its border color.                                                                                                                                              |
| Group value | a string                                  | Identifies the card as a `SelectableCardGroup` member; the group's `value` names the selected members.                                                                                     | Inside `SelectableCardGroup`              | none                                             | `component:SelectableCard` | Stable    | TypeScript rejects `isSelected` or `onChange` beside it (`spec:AST-002` FR15); a card that has either stays standalone even when a `value` reaches it unchecked, as through a props spread. Outside a group, a member card renders unselected and disabled (FR5). |
| Label field | `TextInput` or `TextArea`                 | An input in the label's place, named by `label` and showing it as its placeholder; focusing it picks the card (`spec:AST-144` FR7, FR9).                                                   | Always                                    | none                                             | `spec:AST-144`             | Stable    | Not applicable.                                                                                                                                                                                                                                                   |
| Indicator   | the theme's indicator; caller-drawn; none | A decorative visual of the selection: by default the theme's radio or checkbox indicator, or what the caller draws through `renderIndicator`, such as a number badge that becomes a radio. | Always                                    | the theme's indicator for the input type         | `component:SelectableCard` | Stable    | —                                                                                                                                                                                                                                                                 |

### Contract block

This record's contract, in the vocabulary of `architecture:component-contracts`. `pnpm check:contracts` validates it.

```astryx
component: SelectableCard
cites: [FR1, AR4, FR5, FR6, PR1, AR1, AR3, FR2, ORD1]
outcome:
  role: checkbox
  name: label-prop
  reachable: when-enabled
  sequential: confirm
  states: [checked, disabled]
parts:
  root: {}
  container: {}
  content: {}
props:
  label:
    type: string
    required: true
    doc: Accessible name of the card's checkbox, or of its radio in a single-choice card group.
  isSelected: {type: boolean, doc: Controlled selection state.}
  onChange: {type: callback(boolean), doc: Called when toggled.}
  value:
    type: string
    doc: The value this card stands for in its card group's `value`.
  isDisabled: {type: boolean, default: false, doc: Disables the card.}
  children: {type: content, doc: Card content.}
  padding:
    type: named(SpacingStep:number-set[0,0.5,1,1.5,2,3,4,5,6,8,10])
    default: 4
    doc: Inner padding.
  variant:
    type: open-enum[default,transparent,muted,blue,cyan,gray,green,orange,pink,purple,red,teal,yellow]
    default: default
    doc: Background color variant.
  elevation:
    type: named(Elevation:enum[none,low,med,high])
    default: none
    doc: Resting shadow depth.
  width: {type: 'named(SizeValue:length)', class: web, doc: Card width.}
  height: {type: 'named(SizeValue:length)', class: web, doc: Card height.}
  maxWidth: {type: 'named(SizeValue:length)', class: web, doc: Maximum card width.}
offers:
  activation: [direct-press, focus-activate, spoken-name]
  press-feedback:
    - hover-overlay+press-overlay
    - press-overlay
    - press-invert
    - activate-flash
    - earcon
  focus-indication: [focus-ring-on-keys, focus-invert, no-focus-indication]
uses:
  card-toggle:
    part: root
    bind: {disabled: prop.isDisabled}
```

### Card toggle module block

The toggling this component owns and SelectableCardGroup composes, in the vocabulary of `architecture:component-contracts`.

```astryx
module: card-toggle
ports:
  disabled: {type: boolean, doc: The disabled the component binds.}
  groupDisabled: {type: boolean, doc: The enclosing group is disabled.}
  selectedRadio: {type: boolean, doc: A radio member already selected.}
```

## Behavioral and layout contract

| ID   | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Basis                    |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------ |
| FR1  | SelectableCard renders `component:Card` with the given `variant`, `elevation`, `padding`, and sizing. The root also carries the `selectable-card` target reflecting `variant`, `selected`, and, while disabled, `disabled`, and the first child is a visually hidden native `input` named by `label`, which renders nothing visible: `type="checkbox"`, or `type="radio"` with the group's name for a member of a single-choice group, with `checked` equal to the effective selection. A member's input carries its `value`; a checkbox member's carries the group's form name, and a selected, enabled radio member renders a hidden input after it that submits its `value` under that name. With `labelField`, the card renders its input in the Label field part, at the card's start after the Indicator and before `children` (FR7).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Current source and tests |
| FR2  | While enabled, a click on the card surface, a click or Space on the input, or Enter on the input requests one change: a standalone card calls `onChange(!isSelected)` exactly once; a member asks its group once to toggle its `value`, or, as a radio, to select it when it is unselected. A click that belongs to nested interactive content, an open Tooltip or HoverCard surface (`component:Tooltip` FR11), or selected text does not toggle, and a click, a tap, or a key inside the card's `labelField` input never toggles it; focusing that input picks the card (FR7). A caller `onClick` runs after the toggle for a surface click, before it for a click or Space on the input, and not at all for Enter; it also runs for clicks that do not toggle, including a click inside an open Tooltip or HoverCard surface. At the next minor, staged as `[breaking]`, a click inside an open layer stops at the layer root and the caller `onClick` no longer receives it (`architecture:layer-runtime` INV17); implementation gap: the current source still delivers that click to `onClick`. A caller `onMouseUp` runs after the card's own handling.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Current source and tests |
| FR3  | Selection adds a 2px inset ring through Card's ring variable, so layout does not move, and composes with any elevation shadow. `default`, `transparent`, and `muted` ring in `--color-accent`; each palette variant rings in its `--color-border-<name>`; a theme-added variant rings in `--selectable-card-ring-color`. Selection also colors the border in the ring color where Card draws one, which is only the `default` variant. Under forced colors, which drop the ring's shadow and repaint the border, a selected card, enabled or disabled, draws a 2px ring in the system `Highlight` color inside its edge instead, on a layer that takes no space and that a theme's border color on the card does not reach, so the selection stays visible, a toggle moves nothing, and the ring keeps `Highlight` under a theme that sets the card's border color; an unselected card draws none. On a fixed-height card whose content scrolls, the ring scrolls with that content and can leave view entirely.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Current source and tests |
| FR4  | While enabled, the surface paints the shared hover overlay under a hover-capable pointer and the pressed overlay for mouse and touch presses; a press from any pointer that starts on a nested interactive element shows no pressed paint on the card, since it does not activate the card (`architecture:press-feedback` INV7). A touch press shows at once. Under the touch presentation, its release fades on the theme's exit motion tokens (`--duration-exit`, `--ease-exit`), per `spec:AST-094` FR5; a mouse press keeps the card's desktop press styling. Keyboard focus on the hidden input shows one indicator on the card root (`architecture:interaction-modality` INV3).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Current source and tests |
| FR5  | `isDisabled`, or the group's `isDisabled`, dims the card to half opacity, removes the card's own click and mouseup handling and the caller's `onClick` and `onMouseUp` (other caller event props still reach the root) and the hover and pressed overlays (`spec:AST-085` FR6), and keeps the input focusable with `aria-disabled="true"`; no click, Space, or Enter requests a change. The half opacity also dims a selected disabled card's forced-colors ring (FR3); WCAG 1.4.11 exempts inactive components from its contrast minimum. The disabled state is reflected on the owning target as `data-disabled` (`architecture:component-theming-surface` INV6).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Current source and tests |
| FR6  | `ref` reaches the Card root. Supported DOM, data, and event props reach the root, and caller ARIA props reach the hidden input (`architecture:public-component-api` INV5; implementation gap: they reach the root); `xstyle`, `className`, and `style` merge after the component's interactive styles.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Current source and tests |
| FR7  | `labelField` renders its `TextInput` or `TextArea` in the Label field part, at the card's start after the Indicator and before `children`, named by `label` (a string) and showing it as its placeholder, beside the hidden input and never inside it. In a group the card stays one member: the input keeps its name and checked state, a radio member's input also keeps its position, and the `labelField` input is not counted. Focusing or typing in it picks the card, except while the card is disabled (FR5), when its input is disabled too (`spec:AST-085` FR1, FR2) and focusing it picks nothing. Focus, the caret keys, the description of the card's radio or checkbox, and submission follow `spec:AST-144` FR8–FR12, for a radio member and for a checkbox card alike. `children` holds content under it, inputs included. Without `labelField`, `label` stays the hidden input's name and renders nothing visible.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | `spec:AST-144`           |
| FR8  | In a SelectableCardGroup with `type="singleClearable"`, a click on the selected member's surface or input, or Space on its input (through `module:RadioList/clearableRadioSpace`), asks the group to clear it, and the group reports `null` (`spec:AST-144` FR1–FR4). A click, a tap, or a key inside its `labelField` input or its `children` controls never clears (FR9). Enter never clears. With `type="single"`, a radio member only selects (FR2).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | `spec:AST-144`           |
| FR9  | Every interactive descendant of the card other than its own hidden input (FR1), meaning anything Core's shared `INTERACTIVE_SELECTORS` list matches (which includes editable content), keeps its own keys and clicks: a click, Space, or Enter on it goes to it and changes no selection, and inside a group a key in it neither moves nor picks. `labelField` is the one exception: focusing it picks the card (FR7), and a click, a tap, or a key inside it otherwise goes to the input and never toggles or clears the card. FR2's nested-content rule is this guard for clicks.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | `spec:AST-144`           |
| FR10 | `renderIndicator` draws the card's Indicator part from two arguments. The first, `SelectableCardIndicatorProps`, is `state` (`'checked'` or `'unchecked'`) and `isDisabled`: the props Core's selection indicators take (`IndicatorProps`), with the same names and types, so `RadioIndicator` and `CheckboxIndicator` take it by spread with no mapping and nothing extra reaches their element. The second, `SelectableCardIndicatorDetails`, is `inputType` (`'radio'` or `'checkbox'`) and `defaultIndicator` (the theme's indicator for `inputType`, as `useIndicator` resolves it). Hover and focus reach an indicator through CSS, not props (`IndicatorProps`), so they are not in the first argument. An indicator that draws from the card's hover, focus or position renders `SelectableCardIndicatorState` inside `renderIndicator`, an opt-in export whose child function receives `isHovered` (the last mouse or pen that entered the card has not left it, counting any layer the card's content opens as part of the card; touch and an unknown pointer never set it), `isFocused` (the card's input has focus), and `index` (the 0-based position among the group's members in DOM order, counting a `labelField` member and skipping cards that are not members, and following a reorder; `undefined` on a standalone card and before the card mounts, as in server-rendered HTML). It starts from rest each time it mounts, reads the focus the input already has, and learns hover at the pointer's next enter; the card and its group track none of these without it. The part sits at the card's start, before its content, with no placement option. The card renders it `aria-hidden`; the hidden native input keeps the role, name, checked state, and focus, and a press on the part is a press on the card. Without `renderIndicator` the card draws `defaultIndicator`: `RadioIndicator` when its input is a radio and `CheckboxIndicator` when it is a checkbox, beside FR3's ring. `renderIndicator={() => null}` draws no indicator. A SelectableCardGroup sets no indicator for its members (`architecture:public-component-api` INV18). | DEC-2                    |

### Allowed variation

- **AV1 — Content.** Caller content, including nested controls, keeps its own
  semantics and interaction.
- **AV2 — Theme paint.** A theme may restyle `selectable-card` per `variant`,
  `selected`, and `disabled`, and set the ring color for an added variant.

### Representative states

| State          | Required invariant                                                                                                                                                                      | Allowed variation |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| Unselected     | Unchecked named checkbox; no ring.                                                                                                                                                      | Variant.          |
| Selected       | Checked; inset ring in the variant's color, and a matching border on `default`; a `Highlight` ring under forced colors; layout unchanged.                                               | Elevation.        |
| Keyboard focus | Focus outline on the card root.                                                                                                                                                         | —                 |
| Disabled       | Focusable checkbox with `aria-disabled`; no toggle; half opacity.                                                                                                                       | Selection.        |
| Radio member   | A checked native radio in the group's named set; activating it again changes nothing; in a `singleClearable` group, a click, a tap, or Space on it clears it, and Enter does not (FR8). | Variant.          |
| Nested control | Activating the nested control does not toggle the card.                                                                                                                                 | Control type.     |

### Transformation and precedence order

- **ORD1 — Toggle.** Disabled → nothing runs, caller `onClick` and
  `onMouseUp` included; nested interactive target or selection → no toggle,
  caller handlers still run; otherwise one change request (FR2), with a
  caller `onClick` after it for a surface click, before it for a click or
  Space on the input, and not at all for Enter.
- **ORD2 — Ring color.** Built-in variant mapping → `--selectable-card-ring-color`
  for a theme-added variant.

### Performance and resources

- **PR1 — Shared resources only.** SelectableCard installs the shared press
  controller on mount and marks its root as a press surface only while
  enabled; it adds no listener, observer, or timer of its own. A
  `SelectableCardIndicatorState` that a caller renders in `renderIndicator`
  (FR10) adds, while it is mounted, the card's `pointerenter` and
  `pointerleave` listeners, its input's `focus` and `blur` listeners and, in a
  group, one observation of the shared mutation observer. PR1 gap: when
  a caller `onClick` calls `preventDefault()` on a click inside an open layer
  in the card, the card adds a document listener that removes itself on that
  click.

## Accessibility contract

- **AR1 — Native input.** The hidden checkbox, or the radio in a single-choice
  group, supplies the role, name, and checked state; radios that share a
  group's name are one tab stop, and the arrow keys move between them; the
  card root adds no role or tab stop of its own, except
  that a fixed-height card whose content overflows is a scroll container that
  browsers may make an unnamed tab stop (`component:Card` AR1).
- **AR2 — Delegated focus indicator.** Keyboard focus on the hidden input is
  shown on the visible card root (`architecture:interaction-modality` INV3); a
  focused nested control shows only its own outline.
- **AR3 — Focusable disabled.** A disabled card keeps its tab stop, exposes
  `aria-disabled`, and blocks every toggle path (`spec:AST-085` FR1, FR2, FR5).
- **AR4 — Persistent selection.** Selection changes the
  checked state for assistive technology and draws a ring (and, on `default`,
  a border) that persists under hover and press, which still paint their
  overlays.
- **AR5 — Pointer cancellation.** A press that slides off the card before the
  lift does not toggle it (`spec:AST-020` FR9; WCAG 2.2 2.5.2).

## Design relationships

| Anatomy or state | Design requirement                                                                                                                                                         | Representation authority               | Hierarchy role | Component contract |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | -------------- | ------------------ |
| Container        | Interactive card with an inset ring on selection.                                                                                                                          | Current source and docs                | Prominent      | FR1, FR3–FR5       |
| Content          | Caller content inside the card.                                                                                                                                            | Current source and docs                | Prominent      | FR2, AV1           |
| Indicator        | At the card's start, before its content: a decorative visual of the card's selection, the theme's radio or checkbox indicator by default, or one the caller draws.         | Owner direction (DEC-2)                | Supporting     | FR10               |
| Label field      | With `labelField`: an input in the place a label takes, at the card's start after the Indicator and before `children`; named by `label` and showing it as its placeholder. | Owner direction (`spec:AST-144` DEC-2) | Prominent      | FR7                |

### Theming anatomy

<!-- anatomy-theming:v1 -->

```json
{
  "Container": {"target": "selectable-card"},
  "Indicator": {
    "none": {
      "reason": "intentional: it draws the theme's own radio or checkbox indicator, or the caller's, each with its own targets"
    }
  },
  "Label field": {
    "none": {
      "reason": "intentional: it holds the caller's TextInput or TextArea, which keeps its own targets"
    }
  },
  "Content": {
    "none": {
      "reason": "intentional: caller content keeps its own styling and has no component-owned paint target"
    }
  }
}
```

## Family and system relationships

- `component:Card` supplies paint, padding, and the ring and elevation
  variables SelectableCard sets.
- `spec:AST-085` owns focusable disabled controls; AR3 records conformance.
- `spec:AST-020` FR9 excludes SelectableCard from the slide-off exception;
  AR5 applies it.
- `architecture:component-theming-surface` sets the rules the
  `selectable-card` target follows and requires a safe baseline for the
  extensible `variant`, which `--selectable-card-ring-color` satisfies.
- `component:SelectableCardGroup` owns group semantics and selection for
  members identified by `value`.
- `spec:AST-144` owns clearing a single choice (FR8), the text member that
  `labelField` makes (FR7), and the guard for content inside a card (FR9).
- `spec:AST-038` FR8 stops group membership at a layer boundary: a card with a
  `value` in a layer opened inside a group is not a member.

## Verification map

| Contract                              | Verification                                                                                                                                                                                                  | Representative states                                                                                                                                                                                                                                                           | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Audit section                   |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| FR1, FR2                              | `SelectableCard.test.tsx` surface, checkbox, Enter, and Space tests                                                                                                                                           | Unselected, selected                                                                                                                                                                                                                                                            | A missed toggle, a wrong `onChange` value, or a doubled toggle from Space fails. Target-reflection and handler-order tests fail on a lost target, variant, selection, or disabled reflection, or a changed order of `onChange` and a caller `onClick`. Gap: no test asserts the order of an enabled caller `onMouseUp`.                                                                                                                                                                                                                                        | `audit:SelectableCard/behavior` |
| FR3                                   | `SelectableCard.test.tsx` elevation tests; stable visual baseline `core-selectablecard--single-select`; `SelectableCard.stories.tsx`                                                                          | Selected with elevation; one selected default card beside unselected ones                                                                                                                                                                                                       | A lost elevation while selected fails; a changed default ring or border comes back changed for review. Gap: palette and theme-added ring colors have no automated check.                                                                                                                                                                                                                                                                                                                                                                                       | `audit:SelectableCard/theming`  |
| FR3 (forced colors)                   | `SelectableCard.test.tsx` forced-colors test; `SelectableCardForcedColors.a11y.chromium.spec.ts` on the multi-select, color-variants and disabled stories, the probe theme, a toggle, and a zero-padding card | Selected and unselected cards under forced colors; a selected card under a theme that sets the card's border color; a toggle; a selected card with zero padding; the same cards outside forced colors                                                                           | A selected card without a 2px `Highlight` ring inside its edge under forced colors, a themed card whose ring loses `Highlight`, a toggle that moves a card, an unselected card with a ring, or a ring outside forced colors fails. Gap: no test covers the ring on a fixed-height card whose content scrolls.                                                                                                                                                                                                                                                  | `audit:SelectableCard/a11y`     |
| FR4                                   | `SelectableCard.test.tsx` touch-press test; `CardPress.a11y.chromium.spec.ts` on `core-selectablecard--single-select`; `nestedControlPress.test.tsx`; `NestedControlPress.a11y.chromium.spec.ts`              | Rest; desktop hover and mouse press; touch press; a finger, a pen and a mouse press on a nested control (no card press paint)                                                                                                                                                   | A hover that does not paint over rest, a mouse press that does not paint over hover, or a touch press that does not match the desktop press or fade fails, as does a card painted for a press on a nested control. `FocusRingOwner.a11y.chromium.spec.ts` fails if a focused nested button shows other than exactly one ring. Gap: on a device whose primary pointer is fine, a finger press on a nested control still paints the card (`architecture:press-feedback` INV7 gap).                                                                               | `audit:SelectableCard/design`   |
| FR5, AR3                              | `SelectableCard.test.tsx` disabled tests; `Checkbox.a11y.chromium.spec.ts` `card-disabled` state                                                                                                              | Disabled click, Enter, Space                                                                                                                                                                                                                                                    | A toggle while disabled, or a disabled card that leaves keyboard reach, fails. `SelectableCardAudit.a11y.chromium.spec.ts` fails on a lost half opacity, a hover overlay on a disabled card, or a missing `data-disabled`. Gap: no test asserts the absent pressed overlay on a disabled card.                                                                                                                                                                                                                                                                 | `audit:SelectableCard/a11y`     |
| FR2 (nested)                          | `SelectableCard.test.tsx` nested-button and form-control-label tests; `SelectableCardAudit.a11y.chromium.spec.ts` on `core-selectablecard--with-nested-button`                                                | Card with a nested control or selected text                                                                                                                                                                                                                                     | A click on a nested button, or on a nested form control's label, that toggles the card fails. Gap: no test covers selected-text suppression.                                                                                                                                                                                                                                                                                                                                                                                                                   | `audit:SelectableCard/behavior` |
| Theming anatomy map                   | `scripts/check-knowledge.mjs`                                                                                                                                                                                 | Consumer anatomy and current target                                                                                                                                                                                                                                             | Missing, extra, or stale mappings fail repository validation.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `audit:SelectableCard/theming`  |
| AR1, AR2, AR4                         | `SelectableCard.test.tsx` checkbox tests; `Checkbox.a11y.test.tsx` and `Checkbox.a11y.chromium.spec.ts` SelectableCard states                                                                                 | Unchecked, checked, disabled (`card-unchecked`, `card-checked`, `card-disabled`)                                                                                                                                                                                                | A lost checkbox role or name, a wrong checked state, or a disabled card that is not exposed as unavailable or not reachable fails, including at the accessibility tree. The passthrough test fails if the root gains a role or tab stop; `SelectableCardAudit.a11y.chromium.spec.ts` fails on a missing root focus outline or a ring that changes under hover.                                                                                                                                                                                                 | `audit:SelectableCard/a11y`     |
| FR6, PR1                              | `SelectableCard.test.tsx` passthrough test; source review                                                                                                                                                     | Ref; caller props                                                                                                                                                                                                                                                               | A `ref`, `data-*`, `className`, or `style` that stops reaching the root fails. Gap: no test asserts `xstyle` or the merge order of the styling inputs, or fails if SelectableCard adds its own listener or timer.                                                                                                                                                                                                                                                                                                                                              | `audit:SelectableCard/behavior` |
| AR5                                   | `Checkbox.a11y.chromium.spec.ts` aborted-press check on the SelectableCard states                                                                                                                             | Press that slides off the card before the lift                                                                                                                                                                                                                                  | A toggle after a slide-off lift fails.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `audit:SelectableCard/a11y`     |
| Group membership (FR1, FR2, FR5, AR1) | `SelectableCardRadio.test.tsx`; SelectableCardGroup's tests and `SelectableCardGroupRadio.a11y.chromium.spec.ts`                                                                                              | Radio member, checkbox member, disabled group, a member disabled on its own, `value` outside a group, a card in a layer inside a group                                                                                                                                          | A radio member that deselects itself outside a `singleClearable` group, a single-choice member that renders a checkbox, a radio set that is not one tab stop, a member that ignores the group's disabled state, or a card in a layer that joins the group fails.                                                                                                                                                                                                                                                                                               | `audit:SelectableCard/behavior` |
| FR7                                   | `SelectableCardLabelField.test.tsx`; `SelectableCardLabelField.interaction.browser.spec.ts`, real keyboard in Chromium and WebKit with trusted input                                                          | Unpicked and picked; an arrow onto it, a click in the input, a typed key on the radio; with and without text; a standalone card; a click and a typed space inside a picked card's input                                                                                         | A textbox inside the input, a label field counted as a member, an input not named by `label`, focus in the input that leaves the card unpicked, or a click or key inside it that toggles or clears the card                                                                                                                                                                                                                                                                                                                                                    | `audit:SelectableCard/behavior` |
| FR8                                   | `SelectableCardRadio.test.tsx` and the group's clear cases; the shared radio-group accessibility suite's SelectableCardGroup clear states                                                                     | Selected then cleared by a surface click, an input click, and Space; Enter on the selected member; not clearable                                                                                                                                                                | Enter that clears, a click or Space on the selected member that does not, or a clear in a group whose `type` is `'single'`                                                                                                                                                                                                                                                                                                                                                                                                                                     | `audit:SelectableCard/behavior` |
| FR9                                   | `SelectableCard.test.tsx` nested-content cases; `SelectableCardReadOnlyNested.test.tsx`; `SelectableCardAudit.a11y.chromium.spec.ts`; `SelectableCardReadOnlyNested.a11y.chromium.spec.ts`                    | A button, a link, a `TextInput`, a checkbox and an editable region in `children`: click, Space, Enter and arrow keys in each, standalone and in a group. A read-only checkbox and text field: a click on each and Space on the checkbox, standalone; a click on each in a group | A click, Space or Enter in a nested element that changes the selection, a key in it that moves or picks in the group, or editable content whose click toggles the card                                                                                                                                                                                                                                                                                                                                                                                         | `audit:SelectableCard/behavior` |
| FR10                                  | `SelectableCard.test.tsx` indicator cases; Chromium accessibility-tree check; real pointer and keyboard in Chromium                                                                                           | Standalone and in a single-choice and a multiple group; checked and unchecked; hovered, focused, disabled; a `labelField` member; a card that is not a member between members; no `renderIndicator`                                                                             | An indicator exposed to assistive technology, an input whose role, name, state or focus changes, an indicator anywhere but the card's start, an `index` that skips a `labelField` member, counts a card that is not a member or keeps its old value after a reorder, a press on the indicator that does not act as a press on the card, a card without `renderIndicator` that draws no indicator or the wrong one for its input type, or `renderIndicator={() => null}` that still draws one; the shipped stories' visual baselines show the default indicator | `audit:SelectableCard/behavior` |

## Decision log

### DEC-1 — A card joins a SelectableCardGroup by `value`

**Reference:** `component:SelectableCard/DEC-1`
**Decider:** `cixzhang`, `2026-11-05`

A member identified by `value` takes its selection and selection requests from
its group, as a ToggleButtonGroup member does (`family:buttons` FR11).

Rejected: a separate item component that wraps the card.

### DEC-2 — The caller can draw the card's indicator

**Reference:** `component:SelectableCard/DEC-2`
**Decider:** `cixzhang`, `2026-12-04` (17:36:39, 17:37:08)

The owner said: "Yeah i imagine its like some kind of way to configure how the
control appears", and: "Maybe another slot like renderControl and the default
is the radioControl (check the existing language)". In Core, the decorative
visual of a choice control is its indicator (`RadioIndicator`,
`CheckboxIndicator`), and the control is the input, which stays. So the slot
is `renderIndicator`, a named anatomy part that only draws, and the card's
hidden input keeps every semantic. Her words also decide the default: the
matching indicator, a radio or a checkbox.

Rejected: `renderControl`, which reads as replacing the input; an indicator
prop on SelectableCardGroup, which reaches into its members' anatomy
(`architecture:public-component-api` INV18).

Amended: the owner chose the opt-in `SelectableCardIndicatorState` for hover,
focus and position, and asked that the type match the selection indicator
props so that the checkbox and radio indicators are straightforward to use
with this pattern (owner decision, 2026-12-09). So `renderIndicator`'s first
argument is the selection indicator props, and the card's other values come
second (FR10).

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables/examples, current audit
results, implementation steps, or family/system rules. It links to their owners.
