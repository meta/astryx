---
schema_version: 3
template_version: 7
kind: component
id: component:SegmentedControl
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-10-28
owners: [cixzhang]
review_triggers:
  [
    public-api,
    behavior,
    layout,
    interaction,
    motion,
    theming,
    styling,
    accessibility,
    visual,
    react-runtime,
    compatibility,
  ]
verified_by:
  [
    packages/core/src/SegmentedControl/SegmentedControl.test.tsx,
    packages/core/src/SegmentedControl/__tests__/SegmentedControl.interaction.browser.spec.ts,
    packages/core/src/SegmentedControl/__tests__/SegmentedControlDisabled.a11y.browser.spec.ts,
    packages/core/src/SegmentedControl/useSegmentedSelectionMotion.test.ts,
    packages/core/src/SegmentedControl/useSegmentedTouchTracking.test.ts,
    packages/core/src/motion/uikit/segmented.test.ts,
    packages/core/src/RadioList/__tests__/RadioGroup.a11y.test.tsx,
    packages/core/src/RadioList/__tests__/RadioGroup.a11y.chromium.spec.ts,
    packages/core/src/RadioList/__tests__/RadioGroup.inventory.a11y.chromium.spec.ts,
    packages/core/src/theme/themingTargets.test.ts,
    scripts/check-knowledge.mjs,
  ]
modules: []
families: []
design_specs:
  [design:user-states, design:bidirectionality, design:reduced-motion]
architecture:
  [
    architecture:component-size-cascade,
    architecture:component-style-authoring,
    architecture:component-theming-surface,
    architecture:interaction-modality,
    architecture:public-component-api,
  ]
contributing: []
system_specs:
  [
    spec:AST-020,
    spec:AST-020/FR9,
    spec:AST-020/DEC-6,
    spec:AST-085,
    spec:AST-094,
    spec:AST-094/FR4,
    spec:AST-094/FR11,
    spec:AST-094/FR13,
    spec:AST-094/FR43,
    spec:AST-094/FR45,
    spec:AST-085/FR1,
    spec:AST-085/FR5,
    spec:AST-085/FR2,
  ]
---

# SegmentedControl component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | SegmentedControl takes `label`, `value`, `onChange`, `isClearable` (`spec:AST-144`), `size`, `layout`, `isDisabled`, `disabledMessage`, base props, and SegmentedControlItem children.                                                                                                                                                                                                                                                                                                       |
| Behavior                | A `role="radiogroup"` named by `label` with one Tab stop; arrow keys, Home, and End move focus between enabled segments, wrap, and select the segment they land on; in a toolbar they only move focus, through and out, and Space or Enter selects. Tabbing in never changes the value. Every change from one segment to another slides the selected surface, a clear fades it out in place (FR15), and a drag from the selected segment carries it with any pointer until the lift commits. |
| End-user impact         | People switch between a few modes with one click or arrow press, and the control shrinks with its row by truncating labels. A disabled control keeps one Tab stop.                                                                                                                                                                                                                                                                                                                           |
| Builder impact          | `isClearable` lets a person clear the selection with a second press on the selected segment (FR15).                                                                                                                                                                                                                                                                                                                                                                                          |
| Compatibility/readiness | Additive (`[feat]`): `isClearable`; no default or DOM change without it. A drag now commits at the lift on the nearest segment, where a press used to select only on a click inside a segment; `onChange` still fires once per commit, and a lift off the control commits the segment under the pointer's horizontal position (`spec:AST-020` DEC-6).                                                                                                                                        |
| Review checks           | Reject more than one Tab stop, a value change on Tab entry, arrows that land on a disabled segment, a control that overflows its container when segments have labels, or a selection while disabled.                                                                                                                                                                                                                                                                                         |
| Governing rules         | WAI-ARIA radio group pattern; `spec:AST-020` FR9, FR15, DEC-5, DEC-6; `architecture:interaction-modality` INV14; `spec:AST-094` FR4, FR11, FR13, FR43; `design:reduced-motion`; `spec:AST-085` FR1, FR2, FR5, FR7; `design:user-states` DR1–DR3 (through SegmentedControlItem); `design:bidirectionality` DR6; `architecture:component-size-cascade` INV3–INV5; `architecture:interaction-modality` INV1; `architecture:public-component-api` INV5, INV7.                                    |

This table is a review projection; the body below is authoritative.

## Intent

SegmentedControl presents a group of mutually exclusive choices through
SegmentedControlItem children. It owns the radiogroup, its single Tab stop and
arrow-key selection, the group's size, layout, and disabled state, and the
consumer theming anatomy. Consumer usage lives in `SegmentedControl.doc.mjs`.

## Compatibility and migration

- Released default preserved: `yes`; `size="md"`, `layout="hug"`, not disabled
- Compatibility class: additive (`[feat]`): the `isClearable` prop
  (`spec:AST-144`); no default, export, or DOM change without it
- Controlled/uncontrolled behavior: controlled; selection is `value` and
  `onChange`
- Migration decision: none

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The radiogroup control and its current `segmented-control` theming target.
- The roving Tab stop, arrow, Home, and End navigation, and
  selection-follows-focus.
- Group size, layout, disabled state, and the disabled-reason tooltip.
- The keyboard hint shown on first keyboard focus.
- The consumer theming anatomy, including the segment target's mapping.

**Does not own / non-goals**

- Each segment's radio semantics, click selection, label and icon rendering,
  item disabled state, and paint — owned by `component:SegmentedControlItem`.
- The artwork supplied through an item's `icon` prop — owned by the caller.
- A separate anatomy part or target for selected state; selection is state on the
  segment target.
- A visible control-level label; the control's required `label` is its accessible
  name and is not rendered as visual anatomy.
- Page navigation — use TabList; no SegmentedControl requirement covers it.

## Public concepts

| Concept   | Closed values or states              | Meaning                                                                                           | Availability by variant/orientation/state | Default                   | Owner                        | Stability | Invalid-value behavior                                                                                                   |
| --------- | ------------------------------------ | ------------------------------------------------------------------------------------------------- | ----------------------------------------- | ------------------------- | ---------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------ |
| Value     | string, or `null` with `isClearable` | The selected segment's value.                                                                     | Always.                                   | required                  | `component:SegmentedControl` | Stable    | A value no segment carries selects nothing; the first segment not disabled by its own `isDisabled` becomes the Tab stop. |
| Size      | `sm`, `md`, `lg`                     | Segment height and text size.                                                                     | Always.                                   | Inherited size, else `md` | `component:SegmentedControl` | Stable    | TypeScript rejects other values.                                                                                         |
| Layout    | `hug`, `fill`                        | Content-sized control, or full width with equal segments.                                         | Always.                                   | `hug`                     | `component:SegmentedControl` | Stable    | TypeScript rejects other values.                                                                                         |
| Disabled  | off, on, on with reason              | Blocks selection on every segment.                                                                | A reason applies only with `isDisabled`.  | off                       | `component:SegmentedControl` | Stable    | A reason without `isDisabled` renders nothing.                                                                           |
| Clearable | off, on                              | Whether a click, a tap, or Space on the selected segment clears the control (`spec:AST-144` FR1). | Always.                                   | off                       | `spec:AST-144`               | Stable    | TypeScript types `value` and `onChange` by it.                                                                           |

### Contract block

This record's contract, in the vocabulary of `architecture:component-contracts`. `pnpm check:contracts` validates it.

```astryx
component: SegmentedControl
cites:
  - FR1
  - FR2
  - FR3
  - FR5
  - FR6
  - FR7
  - AR1
  - AR2
  - AR3
  - AV1
  - FR8
  - FR9
  - FR11
  - ORD1
  - ORD2
  - PR1
  - PR2
outcome:
  role: radio-group
  name: label-prop
  reachable: when-enabled
  sequential: choices
  states: [disabled]
parts:
  root: {target: segmented-control}
  selected surface: {}
  segments: {filled_by: children}
  disabled reason: {filled_by: disabledMessage, describes_provider: choice}
props:
  value:
    type: string
    required: true
    doc: The selected segment's value (controlled).
  onChange:
    type: callback(string)
    required: true
    doc: Runs with the value of the segment chosen.
  label: {type: text, required: true, doc: Names the group (not shown).}
  size:
    type: enum[sm,md,lg]
    default: md
    doc: Control size; inherits the nearest size, else md.
  layout:
    type: enum[hug,fill]
    default: hug
    doc: Segments size to content, or share the width.
  isDisabled:
    type: boolean
    default: false
    doc: Focusable, exposed disabled, inert, dimmed.
  disabledMessage: {type: text, doc: Why it is disabled; shown on hover and focus.}
  children: {type: content, required: true, doc: The SegmentedControlItem segments.}
provides:
  choice: {size: size}
uses:
  choice:
    part: root
    bind:
      kind: const:text:segmented-control
      option: const:text:SegmentedControlItem
      value: prop.value
      onChange: prop.onChange
      isDisabled: prop.isDisabled
      hasDisabledMessage: prop.disabledMessage
      pattern: const:text:navigation
  roving-focus:
    part: segments
    bind: {}
  arrow-hint:
    part: root
    bind: {}
  reason-tip:
    part: root
    bind: {isDisabled: prop.isDisabled, reason: prop.disabledMessage}
axes: []
```

## Behavioral and layout contract

| ID   | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Basis                                                                                                                                                                                                                                                                                                                                      |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FR1  | The radiogroup container carries the current `segmented-control` target with `data-size`, sets `aria-label` to `label`, and renders its supplied children.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Current source, docs, and tests                                                                                                                                                                                                                                                                                                            |
| FR2  | The group is one Tab stop: the selected segment, or, when the value matches no segment, the first segment not disabled by its own `isDisabled` (in a disabled group that segment keeps the stop, FR7); a disabled selected segment MUST keep the Tab stop (`spec:AST-085` FR1). ArrowLeft and ArrowRight move focus between enabled segments in the visual direction, flipping in right-to-left layouts (`design:bidirectionality` DR6); ArrowDown moves to the next and ArrowUp to the previous enabled segment in document order, in either direction; all four wrap; Home and End jump to the ends. Disabled segments are skipped. In a toolbar's row (`component:Toolbar` FR4, DEC-1), the toolbar's arrow keys do not wrap: at the first and last enabled segment they leave the key to the toolbar, which moves focus to its next control.                                                                                                                                                         | WAI-ARIA radio group pattern; current tests; `design:bidirectionality` DR6                                                                                                                                                                                                                                                                 |
| FR3  | When arrow, Home, or End navigation moves focus to an enabled segment, that segment's value is passed to `onChange` if it differs; in a toolbar's row (`component:Toolbar` FR4, DEC-1) that navigation only moves focus, and Space, Enter, or a click selects. A tap selects through the segment's click when its lift lands on that segment; a drag commits at the lift on the segment nearest the pointer, its padding and the gaps between segments included (FR13); a held pointer counts on the control's center line, clamped to its end segments, so a lift off the control still commits the segment under its horizontal position (`architecture:interaction-modality` INV14, `spec:AST-020` DEC-6). Only a cancel commits nothing: the browser takes the pointer (`pointercancel`, after a system gesture or a page scroll that claims the touch first), or Escape. The highlight then returns to the selected segment at once. Focus entering the group from outside never changes the value. | WAI-ARIA radio group pattern; current tests; `spec:AST-020` FR9, DEC-6; `architecture:interaction-modality` INV14                                                                                                                                                                                                                          |
| FR4  | A caller `onKeyDown` runs before built-in navigation and can cancel it with `preventDefault()`; a caller `onFocus` runs before selection-follows-focus. On first keyboard focus a hint naming the arrow keys appears at the focused segment and stays until the first arrow press, Escape, or blur; Escape closes only the hint (`family:overlay-dismissal`). Built-in focus behavior MUST NOT be cancellable except where the public API promises it (`architecture:public-component-api` INV7).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Current source and tests; `architecture:public-component-api` INV7                                                                                                                                                                                                                                                                         |
| FR5  | `hug` sizes the control to its segments; when any segment shows a visible label, the control never exceeds its container and labelled segments shrink and truncate. A control of only icon-only segments keeps its size. `fill` stretches the control to its container and gives segments equal shares that can shrink and truncate.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Current tests                                                                                                                                                                                                                                                                                                                              |
| FR6  | Size resolves from an explicit `size`, then the nearest size provider, then `md`, and reaches every segment.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `architecture:component-size-cascade` INV3–INV5; current source                                                                                                                                                                                                                                                                            |
| FR7  | `isDisabled` sets `aria-disabled` on the radiogroup, disables every segment, dims the control to half opacity, and blocks selection. The group MUST keep a Tab stop while disabled, placed as in FR2, and pointer events stay on (`spec:AST-085` FR1, FR7). With `disabledMessage`, a reason tooltip opens on hover and keyboard focus; the reason MUST describe the focusable segment (`spec:AST-085` FR5, FR7). Caller handlers on the radiogroup and on each segment other than `onFocus` and `onBlur` do not run while disabled (`spec:AST-085` FR2).                                                                                                                                                                                                                                                                                                                                                                                                                                                | `spec:AST-085`; current tests                                                                                                                                                                                                                                                                                                              |
| FR8  | The radiogroup owns `role`, `aria-label` (from `label`), `aria-disabled`, and `data-size`; a caller value for any of them is replaced. Other base props reach the radiogroup, and `ref` reaches it. A caller `aria-describedby` comes first, then the disabled-reason id.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | `architecture:public-component-api` INV5; current source and tests                                                                                                                                                                                                                                                                         |
| FR9  | Under every pointer, a change of selection from one segment to another slides the selected surface from the old segment to the new one as one surface, the radiogroup's `::before`, animating transform and opacity only. Under a touch presentation, a change that a tap, a click, a key or the program starts settles on the same spring as a drag's release, from rest: under touch, SegmentedControl's main interaction is a gesture (`spec:AST-094` FR45). Without a touch presentation, a change that a click, a key or the program starts slides on the theme's duration and easing tokens, as released. A drag's release settles on that spring from the release velocity (FR10, FR13).                                                                                                                                                                                                                                                                                                          | Owner direction; `spec:AST-094` FR13; current source and tests                                                                                                                                                                                                                                                                             |
| FR10 | A drag's release settles on the internal `segmented.*` motion roles with UIKit's measured values, starting at the release velocity under every pointer, with the theme's `character` and `tempo` shaping the spring (`spec:AST-094` FR4, FR45, DEC-15; thresholds internal under `spec:AST-002` FR3). Under Reduce Motion the old surface fades out in place as the new one fades in (`design:reduced-motion` DR1–DR3). Implementation gap: under a mouse or a pen a drag's release slides on the theme's duration.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | UIKit measurements (iOS 26.2); `design:reduced-motion` DR1–DR3; current tests                                                                                                                                                                                                                                                              |
| FR11 | Under a finger, a held unselected segment paints the pressed overlay on its part, as under a mouse (`design:user-states` DR1); no theme role changes or dims it. A held selected segment lifts the selected surface instead (FR14).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | `design:user-states` DR1; current tests                                                                                                                                                                                                                                                                                                    |
| FR12 | During a drag of the selected surface, the selected label's colour follows the surface, with an internal hysteresis around each boundary; the weights change at the lift. A tap selects through the browser's click (`spec:AST-094` FR11).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Owner decision (weights at the lift); current tests                                                                                                                                                                                                                                                                                        |
| FR13 | Under a finger, a drag from the selected segment carries the selected surface with the finger, within an internal overshoot past the end segments, and the lift commits the segment nearest the finger through that segment's click; a drag that starts on another segment leaves the surface in place and commits where it lifts, as a menu's press-tracking slide commits where it lifts (`spec:AST-094` FR26–FR28). A mouse and a pen drag the same way (`spec:AST-094` FR43). Under Reduce Motion the surface still follows the pointer, as direct movement (`design:reduced-motion`), and a release cross-fades under every pointer (DR2). A lift off the control commits the segment under the pointer's horizontal position (FR3).                                                                                                                                                                                                                                                                | `spec:AST-094` FR26–FR28, FR43; `design:reduced-motion`; current tests                                                                                                                                                                                                                                                                     |
| FR14 | On a press, the selected surface lifts as Switch's thumb does (`component:Switch` FR13), with the lift's scale and timing measured from UISegmentedControl (iOS 26.2); it settles back at the release. While lifted it carries the theme's low elevation shadow, as Switch's lifted thumb does, so the track stays visible around it. The lift follows the presentation, as Switch's does: under the touch presentation a pen's press lifts as a finger's does, and under a fine primary pointer nothing lifts. A flick follows UISegmentedControl's measured rule: UIKit projects no flick, so the lift commits the segment nearest the finger, as FR13 states. Under Reduce Motion nothing lifts, and the selection cross-fades as FR10 states. `design:user-states` DR3 states this lift under the touch presentation, for consistency with Switch's thumb lift (`component:Switch` FR13).                                                                                                            | Specs decision, 2026-11-02 (the selected surface lifts for consistency with Switch's thumb lift); UIKit measurements (iOS 26.2): the lens grows by 24 × 16 pt on a critically damped 0.25 s spring and settles back on it; a fast flick commits where a slow drag to the same point does; `component:Switch` FR13; `design:reduced-motion` |
| FR15 | With `isClearable`, a click, a tap, or Space on the selected segment calls `onChange(null)` once. Enter, arrows, Home, End (FR3), and a drag that lifts on the selected segment (FR13) never clear; Enter on a segment arrives as a click (`component:SegmentedControlItem` FR2), and the control tells it apart from a pointer click and from Space. A cleared control has no selected surface: it fades out in place, since FR9 has no segment to slide to, and the next pick fades it in at the picked segment. The Tab stop follows FR2 (`spec:AST-144` FR1–FR4).                                                                                                                                                                                                                                                                                                                                                                                                                                    | `spec:AST-144`                                                                                                                                                                                                                                                                                                                             |

### Allowed variation

- **AV1 — Segments.** A segment may render its visible label, an icon and label,
  or an icon while the required label supplies the accessible name.
- **AV2 — Theme paint.** Themes may restyle the control and segments through
  their targets and the reflected states.

### Representative states

| State                | Required invariant                                                                              | Allowed variation |
| -------------------- | ----------------------------------------------------------------------------------------------- | ----------------- |
| Hug, labelled        | Content-sized; capped at the container; labels truncate.                                        | Size.             |
| Fill                 | Full width; equal segments.                                                                     | —                 |
| Unmatched value      | The first segment not disabled by its own `isDisabled` is the Tab stop; Tab-in changes nothing. | —                 |
| Disabled with reason | Selected segment focusable; reason tooltip; no selection.                                       | —                 |
| Disabled, no reason  | Selected segment focusable; no selection.                                                       | —                 |

### Transformation and precedence order

- **ORD1 — Keydown and focus.** Caller `onKeyDown`, then the hint, then
  navigation unless prevented; caller `onFocus`, then the hint, the Tab-stop
  sync, and selection-follows-focus, which a prevented `onFocus` does not cancel (FR4).
- **ORD2 — Tab stop.** The selected segment; for a value that matches no
  segment, the first segment not disabled by its own `isDisabled`. A disabled
  selected segment, or a segment of a disabled control, keeps the stop (FR2,
  FR7).

### Performance and resources

- **PR1 — Bounded resources.** One roving-focus handler, one hint, and the
  disabled-reason tooltip's pointer and focus listeners on the radiogroup per
  control, plus, through the tooltip's layer, the shared gesture counter's
  document listeners, installed once per page; segments share the press
  controller's window and document listeners.
- **PR2 — The touch presentation adds no element.** SegmentedControl is a
  repeated control, so it keeps the strict element budget
  (`architecture:component-style-authoring` INV7): the slide uses the
  radiogroup's `::before`.

## Accessibility contract

- **AR1 — Group semantics.** `role="radiogroup"` named by `label`; segments
  follow `component:SegmentedControlItem` AR1.
- **AR2 — Keyboard.** FR2 and FR3.
- **AR3 — Disabled reason.** FR7.

## Design relationships

| Anatomy or state | Design requirement                                          | Representation authority       | Hierarchy role | Component contract                   |
| ---------------- | ----------------------------------------------------------- | ------------------------------ | -------------- | ------------------------------------ |
| Control          | Presents the current grouped choice container.              | Current source and public docs | Supporting     | FR1, FR5                             |
| Segment          | Presents one mutually exclusive choice and its item states. | Current source and public docs | Prominent      | `component:SegmentedControlItem` FR1 |
| Label            | Identifies a segment visually when not hidden.              | Current source and public docs | Prominent      | `component:SegmentedControlItem` FR3 |
| Icon             | Presents optional caller-supplied artwork within a segment. | Caller-supplied content        | Supporting     | `component:SegmentedControlItem` FR3 |

`design:user-states` governs the segments' pressed overlay and its
selected-segment exception (`component:SegmentedControlItem` FR5), FR14 the
held selected surface's lift, and
`design:bidirectionality` DR6 governs the arrow-key direction (FR2). Selection is a state of Segment, not a
separate anatomy part. The consumer
docs declare both targets on SegmentedControl, so the map below covers the
segment parts as well.

### Theming anatomy

<!-- anatomy-theming:v1 -->

```json
{
  "Control": {"target": "segmented-control"},
  "Segment": {"target": "segmented-control-item"},
  "Label": {"inherits": "segmented-control-item"},
  "Icon": {"inherits": "segmented-control-item"}
}
```

## Family and system relationships

- `architecture:component-theming-surface` owns anatomy qualification, inherited
  parts, and state-on-target rules.
- `spec:AST-085` owns disabled focusability, reasons, and callbacks; FR7
  applies them.
- `component:SegmentedControlItem` owns each segment.
- `spec:AST-144` owns clearing a single choice; FR15 applies it.

## Verification map

| Contract            | Verification                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Representative states                                                                                                                                         | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                                                                                    | Audit section                          |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------- |
| FR1, AR1            | `SegmentedControl.test.tsx` rendering, size, and data-testid cases, and "puts the segmented-control target and data-size on the radiogroup"; `RadioGroup.a11y.test.tsx` and `RadioGroup.a11y.chromium.spec.ts` (in `RadioList/__tests__`) `segmented-group-*` states                                                                                                                                                                                                                                                                               | Control with several segments; sizes                                                                                                                          | Lost group semantics or name, or a radiogroup without the `segmented-control` target or `data-size`, fails.                                                                                                                                                                                                                                                                                                        | `audit:SegmentedControl/anatomy`       |
| FR2, FR3, ORD2, AR2 | `SegmentedControl.test.tsx` keyboard-navigation, unmatched-value and Tab-stop cases; `RadioGroup.a11y.test.tsx` and `RadioGroup.a11y.chromium.spec.ts` (in `RadioList/__tests__`) `segmented-group-*` states; the radio-group pattern's aborted-press check on `segmented-option-unselected`, which aborts by returning to the current choice; the `segmented-group-selected-rtl` state's arrow round trip under `dir="rtl"`; `SegmentedControl.interaction.browser.spec.ts` drift, past-the-end, cancel and Escape cases for a finger and a mouse | Arrows (all four), wrap, Home, End; Tab-in with an unmatched or disabled selection                                                                            | A value change on Tab entry, no wrap, or landing on a disabled segment fails. A drift off the control that selects nothing, or a cancel or Escape that still selects, fails. A press with focus already in the group that selects before its lift fails.                                                                                                                                                           | `audit:SegmentedControl/accessibility` |
| FR4, ORD1           | `SegmentedControl.test.tsx` container handler forwarding cases and focus-handler cases (caller `onFocus` order; a prevented `onFocus` or `onBlur` keeps selection-follows-focus and the hint)                                                                                                                                                                                                                                                                                                                                                      | Caller `onKeyDown`, with and without `preventDefault`; caller `onFocus` and `onBlur` that call `preventDefault`                                               | A caller key handler that cannot cancel navigation fails; a caller focus handler that cancels selection-follows-focus or the hint fails.                                                                                                                                                                                                                                                                           | `audit:SegmentedControl/behavior`      |
| FR5                 | `SegmentedControl.test.tsx` layout cases                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Hug, fill, narrow row, icon-only                                                                                                                              | A control that overflows, or squeezes icon-only segments, fails.                                                                                                                                                                                                                                                                                                                                                   | `audit:SegmentedControl/layout`        |
| FR6                 | `SegmentedControl.test.tsx` "resolves size from the prop, then the nearest provider, then md, and gives it to every segment"                                                                                                                                                                                                                                                                                                                                                                                                                       | No size and no provider; a provider's `lg`; an explicit `sm` inside it; every segment                                                                         | A size that skips the prop, the provider or the `md` fallback, or a segment that does not take the group's size, fails                                                                                                                                                                                                                                                                                             | `audit:SegmentedControl/layout`        |
| FR7, AR3            | `SegmentedControl.test.tsx` disabled and disabledMessage cases, including no `onChange` from a click, a tap, arrows, Home or End while disabled, and no caller handler but `onFocus` and `onBlur` while disabled; `SegmentedControlDisabled.a11y.browser.spec.ts` half opacity and real-input cases; `RadioGroup.a11y.test.tsx` and `RadioGroup.a11y.chromium.spec.ts` (in `RadioList/__tests__`) `segmented-group-disabled` and `segmented-group-disabled-with-message` states                                                                    | Group and item disabled; with reason; click, tap, arrows, Home and End                                                                                        | A selection while disabled, a caller handler other than focus and blur running while disabled, a disabled control not at half opacity, or a missing reason tooltip, fails. The `segmented-group-disabled` state declares a Tab stop.                                                                                                                                                                               | `audit:SegmentedControl/accessibility` |
| FR8                 | `SegmentedControl.test.tsx` role-override, data-testid, ref and caller-`aria-describedby` cases                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Forwarded role; a caller `aria-describedby` beside the disabled reason                                                                                        | A forwarded prop that overrides the role fails; a caller `aria-describedby` that the reason id replaces fails.                                                                                                                                                                                                                                                                                                     | `audit:SegmentedControl/api`           |
| FR9, FR10, PR2      | `useSegmentedSelectionMotion.test.ts` slide, retarget, keyboard, Reduce Motion and fine-pointer cases; `SegmentedControl.interaction.browser.spec.ts` slide, measured-spring, Reduce Motion, busy-main-thread and mouse-click proofs in Chromium and WebKit                                                                                                                                                                                                                                                                                        | a tap, a retarget, keyboard selection, Reduce Motion, a mouse                                                                                                 | a second surface or added element, a Layout or Paint per frame, a slide under a touch presentation on a curve instead of the selection spring from rest, a click's, a key's or a program change's slide without a touch presentation off the theme's curve, a drag release under any pointer that settles from rest or on a theme curve instead of a spring from its velocity, or travel under Reduce Motion fails | `audit:SegmentedControl/theming`       |
| FR11                | `SegmentedControl.interaction.browser.spec.ts` pressed-overlay proofs; `PressedState.a11y.chromium.spec.ts` segmented-control cases                                                                                                                                                                                                                                                                                                                                                                                                                | a held unselected segment, a held selected segment                                                                                                            | an unselected segment without the pressed overlay, or a dim under the default theme fails                                                                                                                                                                                                                                                                                                                          | `audit:SegmentedControl/theming`       |
| FR12, FR13          | `useSegmentedSelectionMotion.test.ts` and `useSegmentedTouchTracking.test.ts` drag, face and lift cases; `SegmentedControl.interaction.browser.spec.ts` drag, overshoot, hysteresis, tap-click, drift, Reduce Motion drag, mouse and pen proofs                                                                                                                                                                                                                                                                                                    | a hold, a drag, a release between segments, the end overshoot, a slow dither, a tap, a drag from another segment, a drift off the control, Reduce Motion      | a weight change mid-drag, a label that flips twice in a small dither, a commit anywhere but the segment nearest the finger, a drift off the control that commits nothing, or a surface that stays put under Reduce Motion fails                                                                                                                                                                                    | `audit:SegmentedControl/anatomy`       |
| FR14                | `useSegmentedSelectionMotion.test.ts` lift cases; `segmented.test.ts` lift role and values; `SegmentedControl.interaction.browser.spec.ts` lift, pen-lift and lifted-edge proofs                                                                                                                                                                                                                                                                                                                                                                   | a finger's or a pen's hold of the selected segment under the touch presentation, a drag from it, a press the page scrolls first, a mouse press, Reduce Motion | a surface not grown by 24 × 16 px, a lifted surface with no edge, a lift under a fine pointer or Reduce Motion, or a surface that does not settle back fails                                                                                                                                                                                                                                                       | `audit:SegmentedControl/theming`       |
| PR1                 | `SegmentedControl.test.tsx` resource budget cases                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Six controls mounted; presses in several controls                                                                                                             | A window or document listener added per control, or one left behind after a press, fails.                                                                                                                                                                                                                                                                                                                          | `audit:SegmentedControl/behavior`      |
| Target inventory    | `packages/core/src/theme/themingTargets.test.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Control and item targets                                                                                                                                      | A rendered class absent from the documented targets fails.                                                                                                                                                                                                                                                                                                                                                         | `audit:SegmentedControl/theming`       |
| Theming anatomy map | `scripts/check-knowledge.mjs`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Canonical anatomy and both current targets                                                                                                                    | Missing, extra, prefixed, or stale mappings fail repository validation.                                                                                                                                                                                                                                                                                                                                            | `audit:SegmentedControl/theming`       |
| FR15                | `SegmentedControl.test.tsx` clear cases; `SegmentedControl.interaction.browser.spec.ts` click, tap, and drag-lift cases; the shared radio-group accessibility suite's SegmentedControl clear states                                                                                                                                                                                                                                                                                                                                                | Selected then cleared by click, tap, and Space; Enter on the selected segment; arrows, Home, and End after a clear; a drag that lifts on the selected segment | An Enter, arrow, Home, End, or drag that clears, a click, tap, or Space on the selected segment that does not, or a selected surface left drawn after a clear                                                                                                                                                                                                                                                      | `audit:SegmentedControl/behavior`      |

## Current-state impact

None.

## Decision log

- **Keyboard model (FR2).** All four arrows move and select the segment they
  reach, as the WAI-ARIA radio group pattern binds them for a group outside a
  toolbar. ArrowLeft and ArrowRight follow the visual direction
  (`design:bidirectionality` DR6); ArrowDown goes to the next and ArrowUp to the
  previous enabled segment in document order. In a toolbar's row the toolbar's
  arrow keys move focus through the segments without selecting
  (`component:Toolbar` DEC-1). `spec:AST-085` leaves which items
  a composite's arrow keys visit to the composite. Rejected: a horizontal-only
  model, since a `radio` role tells a screen-reader user that ArrowDown moves.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables, examples, implementation
steps, or system rules. It links to their owners.
