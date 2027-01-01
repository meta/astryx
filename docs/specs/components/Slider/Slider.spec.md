---
schema_version: 3
template_version: 4
kind: component
id: component:Slider
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-09-14
owners: [cixzhang]
review_triggers: [theming]
verified_by:
  [
    packages/core/src/Slider/Slider.test.tsx,
    packages/core/src/theme/themingTargets.test.ts,
    scripts/check-knowledge.mjs,
  ]
modules: []
families: [family:input-fields]
design_specs: [design:reduced-motion, design:user-states]
architecture:
  [
    architecture:component-theming-surface,
    architecture:public-component-api,
    architecture:react-component-runtime/INV5,
  ]
contributing: []
system_specs:
  [
    spec:AST-017,
    spec:AST-017/FR60,
    spec:AST-020,
    spec:AST-020/FR9,
    spec:AST-085,
    spec:AST-094,
    spec:AST-094/FR9,
    spec:AST-094/FR41,
    spec:AST-094/FR42,
    spec:AST-094/FR43,
    spec:AST-094/FR45,
    spec:AST-085/FR1,
    spec:AST-085/FR3,
    spec:AST-085/FR6,
  ]
---

# Slider component contract

## Intent

Slider presents a labeled control for selecting one numeric value or a bounded
range. This contract records its consumer anatomy and theming ownership, including
an additive target for the interactive control surface.

## Compatibility and migration

- Released default preserved: `no` — FR5 changes the released `onChangeEnd`
  payload and FR7 how every pointer drags a thumb and when `onChangeEnd` fires
  after a drag that coasts, and FR8 the default width of a horizontal Slider's control in a container that sizes to its content; every other released default is unchanged
- Compatibility class: additive target and state reflection; DOM semantics and
  public props remain unchanged. Four changes ship as fixes: the two keyboard changes AR1 names — the horizontal arrows follow the track's direction under RTL, and a key pressed with Alt, Control or Meta does nothing and is not consumed — FR1's room for mark labels, which makes a horizontal slider with
  mark labels taller by the labels' overhang, and FR8's preferred width for a
  horizontal track in a container that sizes to its content; default styling
  is otherwise unchanged
- Default width in a container that sizes to its content (FR8): a horizontal
  Slider's control there had no preferred width, so the Slider was as wide as
  its label; it now prefers a single-line text field's default width in the
  theme. A caller that wants the old size passes `width`
- `onChangeEnd` payload (FR5): ships as a patch `[fix]` by the owner's ruling on 2026-12-26 (DEC-3). An owner that moves `value` only from `onChangeEnd`, with no `onChange`, cannot drag the slider today, so it is not a valid use this change breaks. A keyboard step whose value the owner updates late still reports the emitted value, as today.
- Pointer tracking and the finger's coast (FR7): ships as a patch `[fix]`
  by the owner's ruling on 2026-11-01 ("touch timing: I don't think these are
  breaking. Can you name a desirable scenario?"). No desirable use depends on
  the released drag: a press on a thumb that jumps the value is a defect; a
  slow drag still ends at the lift, since only a flick coasts; and
  `onChangeEnd` still carries the value the person sees settle (FR5). What
  moves is when a touch flick's `onChangeEnd` fires, about 0.6 s after the
  lift, once the coast settles; an owner that acts at the release keeps doing
  so through `onChangeEnd` and receives it after the coast.
- A mouse's or a pen's flick (FR7): ships as a patch `[fix]`, the same class
  as the finger's coast. It coasts as a finger's does, so its `onChangeEnd`
  fires about 0.6 s after the release, once the coast settles; a slow drag
  still ends at the release (`spec:AST-094/DEC-26`).
- Controlled/uncontrolled behavior: unchanged; Slider remains controlled
- Migration decision: an owner that needs the value at a release (finger, mouse or pen) reads the last `onChange` instead of waiting for `onChangeEnd` (FR7)

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The current slider row, background track, filled range, tick marks and labels,
  thumbs, and adjacent text value presentation.
- The `slider`, `slider-control`, `slider-track`, and `slider-thumb` public
  targets.

**Does not own / non-goals**

- Label and validation-message presentation — owned by `component:Field` and
  `component:FieldStatus`.
- Value-tooltip presentation — owned by `component:Tooltip`.
- New public targets for the filled range, tick marks, mark labels, description,
  or adjacent text value display.
- A decision that the current target asymmetry should be preserved or removed.

## Public concepts

### Props

<!-- prettier-ignore -->
| Prop | Type | Default | The caller decides | Needs | Basis |
| --- | --- | --- | --- | --- | --- |
| `label` | `string` | required | The control's name | none | precedent: `TextInput.label` |
| `value` | `number`, or `[number, number]` for a range | required | The current value; a pair makes a range | none | precedent: `NumberInput.value`, but never `null`. Gap: INV2, a range is a pair where `DateRangeInput.value` is `{start, end}`; `spec:AST-082` FR4, a type that is a number or a pair is not portable |
| `onChange` | `(value) => void`, with the type of `value` | none | How to answer each proposed value | none | convention: API conventions, `on<Verb>` |
| `onChangeEnd` | `(value) => void`, with the type of `value` | none | What to do once an interaction ends | none | no precedent: none; DEC-3 decides the value it carries. Follows `on<Verb><Scope>`. Gap: that form has no word for a moment such as `End`, which `onColumnResizeEnd` also uses |
| `min` | `number` | `0` | The lowest value | none | precedent: `NumberInput.min`, but always set |
| `max` | `number` | `100` | The highest value | none | precedent: `ProgressBar.max`, same default |
| `step` | `number` | `1` | The size of one step | none | precedent: `NumberInput.step`, same default, but never `null` |
| `minStepsBetweenThumbs` | `number` | `0` | How far apart a range's thumbs stay | none | no precedent: none. Follows INV3 |
| `orientation` | `'horizontal' \| 'vertical'` | `'horizontal'` | The track's axis | none | precedent: `Divider.orientation`, same values and default |
| `valueDisplay` | `'tooltip' \| 'text' \| 'none'` | `'tooltip'` | Where the current value shows | none | no precedent: `ProgressBar.hasValueLabel` is a boolean. Follows INV3, one closed set of string values |
| `formatValue` | `(value: number) => string` | none | The words for a value | returning callback | precedent: `NumberInput.formatValue` |
| `marks` | `Array<{value: number; label?: string}>` | none | Which points on the track are marked | none | precedent: `ProgressBar.marks`, but a mutable array, and a label is optional here |
| `isDisabled` | `boolean` | `false` | Whether the value can change | none | convention: API conventions, `is<Name>` |
| `disabledMessage` | `string` | none | Why it is disabled | none | precedent: `TextInput.disabledMessage` |
| `isRequired` | `boolean` | `false` | Whether a value is required | none | precedent: `TextInput.isRequired` |
| `isOptional` | `boolean` | `false` | Whether to mark the field optional | none | precedent: `TextInput.isOptional` |
| `isLabelHidden` | `boolean` | `false` | Whether the label shows | none | precedent: `TextInput.isLabelHidden` |
| `description` | `string` | none | Help text for the field | none | precedent: `TextInput.description` |
| `labelTooltip` | `string` | none | More about the label | none | precedent: `TextInput.labelTooltip` |
| `status` | `{type: 'warning' \| 'error' \| 'success', message?: string}` | none | The validation result | none | precedent: `TextInput.status`, same type |
| `width` | `SizeValue` | none | The field's inline size | none | precedent: `TextInput.width` |

### Concepts

The record adds one public theming target, names the keyboard model (AR1),
states which value `onChangeEnd` carries and when (FR5), and states how a
pointer drags a thumb (FR7). Usage and examples are in `Slider.doc.mjs`.

## Behavioral and layout contract

| ID  | Candidate invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Basis                                                                                                                                       | Review state                                                                                    |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| FR1 | The current render places a filled range, one or two thumbs, and optional tick marks over the background track. A horizontal slider with mark labels keeps room for them below the control, so the content after it starts below the labels.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Current source, docs, and focused tests                                                                                                     | Mark-label room decided as a defect repair (WCAG 2.2 SC 1.4.12); rest verified current behavior |
| FR2 | `Slider`, `Interactive control`, `Track`, and `Thumb` carry the `slider`, `slider-control`, `slider-track`, and `slider-thumb` targets respectively.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Current source, public docs, and DEC-1                                                                                                      | Approved additive target contract                                                               |
| FR3 | Filled range, tick marks, mark labels, and adjacent text value display are stable rendered parts without their own current Slider target. Known gap: above 200 steps, a custom `formatValue` whose widest output is mid-range may move the track; and value text whose characters are much wider than a digit (for example star glyphs, or capitals in some fonts) may move the track.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Current source and public docs                                                                                                              | Verified current asymmetry; not ratified as policy                                              |
| FR4 | Label and status presentation continue to use Field and FieldStatus; value tooltips continue to use Tooltip.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Current source and focused tests                                                                                                            | Verified composition boundary                                                                   |
| FR5 | `onChangeEnd` fires once when an interaction ends — a pointer drag or track press is released or cancelled (after a release, once its coast settles; FR7), or a keyboard step (arrow, Page, Home, End) completes — and carries the value the owner renders after its synchronous response to that interaction's `onChange` calls, including any clamp, snap, or rejection that changes the value shown; it never carries a value Slider emitted that the owner did not render, except as the next sentence and FR5's gap say. When the owner updates `value` later, in a transition or after a promise, a keyboard step reports the value it emitted. A range reports both values the same way. `onChangeEnd` does not fire in these cases: a press on a thumb that is cancelled before the thumb's drag starts, by the browser taking it to scroll or zoom, by any other `pointercancel` or `touchcancel`, by another gesture on the page (such as an ancestor's pan across the track), by a window blur or a hidden page, by the primary pointer turning fine, or by the gesture system dropping a finger whose lift it did not see; a finger's or a pen's touch on the track that fails as a tap, because it moves past the tap's allowance, stays down longer than a tap, gets a second finger, or is cancelled as above; a finger's or a pen's tap on the track that leaves the thumb it picks at its value, such as a tap at that thumb's own value, or that lands while a pointer holds a thumb or while a coast or a tap's spring runs; a press or a drag on a thumb, or a tap's spring, that ends before it calls `onChange` because the slider becomes disabled or a prop change replaces its thumbs (a change of `orientation`, between single and range, or of `valueDisplay` to or from `tooltip`); and an interaction that is in progress when the slider unmounts. When disabling or a prop change that replaces the thumbs ends an interaction after it calls `onChange`, `onChangeEnd` fires once. FR5 gap: when the owner's answer hides the slider in a hidden `<Activity>` or a suspended Suspense boundary, `onChangeEnd` carries the value the slider emitted, because a hidden tree's committed values cannot be read. FR5 gap: a keyboard step the owner rejects, or clamps or snaps back to the value already shown, still reports the value Slider emitted, because right after `onChange` it looks the same as a later update. | Maintainer decision (DEC-3)                                                                                                                 | Approved                                                                                        |
| FR6 | When both thumbs of a range share a value, a pointer press takes the thumb that can travel toward the pointer: a press on the track beside them takes the thumb on its side, and a press on the thumbs or on their shared value, such as its mark label, moves neither until the pointer moves, when the direction of that first movement picks the thumb, which takes the drag's focus, pressed state and value tooltip. Until then the upper thumb, drawn over the lower one, holds the press, its focus and its pressed state, so a press that never moves changes no value and leaves focus on the upper thumb. A drag that began on the shared thumbs and comes back past their value moves the other thumb: the dragged thumb stops against it and the other follows the pointer, so with both at 80 a drag to 95 and back to 50 ends at [50, 80].                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Current source and focused tests                                                                                                            | Accepted contract                                                                               |
| FR7 | Every pointer — a finger, a pen, or a mouse — drags a thumb by its travel. A press on a thumb changes no value. Once the pointer has moved `spec:AST-094/FR19`'s 10 px from where it pressed — a distance the pointer travels, not a zone around the thumb — the value moves by the pointer's further travel along the track over the track's length, from wherever the thumb was grabbed, so the thumb never jumps to the pointer; each move is written to the thumb with no component render (`spec:AST-094/FR9`). Between coincident range thumbs, FR6's first movement is the one that crosses the 10 px. A finger or a pen claims the drag only along the track, so a swipe across it scrolls the page; a mouse claims in any direction. Under a coarse primary pointer, after hydration (`spec:AST-094/FR13`), each thumb takes a finger or a pen through a 48 px touch target that grows toward a range's other thumb only to half the gap (`spec:AST-094/FR42`), and the held thumb lifts and drops back on springs, `springs.sliderLift` and `springs.sliderDrop`, since Slider's main interaction is a gesture (`spec:AST-094/FR45`). A finger's or a pen's drag that brings the value to either end plays UISlider's end haptic where the browser can vibrate, and a mouse's drag plays none; iOS Safari has no haptic for that moment (`spec:AST-094/FR23`). After any pointer's release, a finger's, a pen's or a mouse's, the thumb coasts toward 0.4 of the release's momentum projection and settles on the `springs.sliderRelease` motion role, about 0.6 s, with `onChange` firing through the coast (`spec:AST-094/FR45`); the role is internal, with UISlider's measured value at `tempo` 1 and `'standard'`, and follows the theme's motion knobs (`spec:AST-094/FR4`). Implementation gap: a mouse's or a pen's drag ends at its release, with no coast. A tap or a click on the track still sets the value: a finger's tap when it lifts, and a mouse press at once, where a primary click lands; a secondary click and a wheel or trackpad scroll change nothing (`spec:AST-094/FR43`). Under reduced motion the thumb does not lift, a tap's value applies at once, and the coast continues (`design:reduced-motion/DR2`).                                                                                                                                                                                                       | UIKit measurements and maintainer decision (DEC-4)                                                                                          | Approved                                                                                        |
| FR8 | In a container that sizes to its content (a flex row that sizes its items to their content, an inline box, a Popover), a horizontal Slider's control (its track box) prefers the default inline size of a single-line text field's control in the active theme: its 20-character input in the body font, with the input family's default inline padding and border (a theme rule that pads one input component differently does not reach it). A label wider than that raises the Slider's width, and the control fills it; a container with less room, or one sized to its min-content, shrinks the control. It adds no minimum: a container with its own size keeps that size, and the control fills it, as in block layout. A container that can shrink the Slider keeps its width and does not overflow; in a narrow row the Slider shares the row's shrink with its siblings, and a row that wraps its items wraps them sooner and grows taller, as with a single-line text field. Where a row's items cannot shrink (`flex: none`, or inline items that cannot wrap), the row's content grows with the Slider, as it does with a single-line text field, and can overflow. A text value display beside the track adds to the Slider's width. INV7 exception: a hidden, unfocusable `size=20` input in an `aria-hidden` grid wrapper reserves the preferred width, because only a form control's `size` attribute yields the theme's text-field intrinsic width; it adds 2 elements to a horizontal Slider (11 → 13). The sizer restates the text field's input tokens; a parity test against a rendered TextInput fails when they differ.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Defect repair: without a preferred width, a horizontal track in a container that sizes to its content is only as wide as the Slider's label | Defect repair                                                                                   |

### Observed current target asymmetry

ProgressBar currently exposes targets for its fill and marks, while Slider
exposes targets for its root row, interactive control, background track, and
thumbs but not its filled range, tick marks, mark labels, or adjacent text value
display. This is implementation evidence for a joint audit, not approval of
either component's remaining target shape.

### Structure

<!-- prettier-ignore -->
| Part | Inside | Present when | Layout it controls |
| --- | --- | --- | --- |
| Label | Field | always; `isLabelHidden` hides it from sight only | none; Field places it above the slider |
| Description | Field | `description` is set | none; Field places it between the label and the slider |
| Slider | Field | always | the row: places the control beside the value display, and keeps room below for the mark labels of a horizontal slider (FR1) |
| Interactive control | Slider | always | the size of the track area: it fills the row when horizontal (FR8) and has its own length when vertical |
| Track | Interactive control | always | none; it spans the control along `orientation` |
| Filled range | Interactive control | always | none; it ends at the center of each thumb |
| Tick mark | Interactive control | `marks` is set | none; it is placed at its value |
| Mark label | Interactive control | its mark has a label | none; it is placed at its mark, and the Slider row keeps its room |
| Thumb | Interactive control | always; two for a range | none; its value places it, and it stays inside the control at both ends |
| Value display | Slider | `valueDisplay` is `text` | its own width, held at the longest value so the control does not move (FR3) |
| Value tooltip | the page's top layer, beside a thumb | `valueDisplay` is `tooltip` and no disabled reason shows | none; Tooltip places it |
| Status message | Field | `status` has a message | none; Field places it below the slider |

### Platforms

- **PF1 — Every platform.** Each delivers, in its own way:
  - assistive technology gets the name, the range, the current value or its formatted words, and the disabled state (AR1);
  - a person can move the value by one `step` in either direction without dragging (AR1);
  - a press on a thumb changes nothing, and a drag moves the value by its travel (FR7);
  - a tap on the track sets the value there (FR7);
  - a horizontal slider runs from the reading direction's start, so it mirrors right to left (AR1, DEC-2);
  - a stepped value lands on a step and stays within the bounds (ORD1);
  - `onChangeEnd` reports each finished interaction once, with the value the owner rendered, or, for a keyboard step the owner updates later, the value it emitted (FR5).
- **PF2 — The web's own way.** The `slider` role and ARIA attributes, Tab stops, and the arrow, Page, Home, and End keys (AR1); pointer cancellation cases (FR5, FR7); the coast after a release, the thumb's lift, the end haptic, and the touch target's size, where another platform follows its own slider (FR7); the theming targets (FR2); and how the control sizes to its container (FR8).

Unsorted: FR1, FR3, FR4, FR6, ORD2.

### Web platform

<!-- prettier-ignore -->
| Props | Part they reach | Basis or exception |
| --- | --- | --- |
| Base props and `ref` | Thumb; Interactive control for a range | convention: `family:input-fields` FR10. Pointer press, move, release, and cancel handlers reach the Interactive control in both cases, because a press on the track starts there. FR10 gap: a range puts a caller's `id` on no element |
| `containerXstyle`, `containerClassName`, `containerStyle` | the Field box | convention: `family:input-fields` FR10 |
| `controlXstyle`, `controlClassName`, `controlStyle` | Interactive control | convention: `family:input-fields` FR10 |
| `htmlName` (`string`) | a hidden input per value, inside Slider | convention: API conventions, `html` prefix. A disabled slider submits nothing |

### Allowed variation

- Orientation, single or range mode, disabled state, value-display mode, and the
  number or labels of supplied marks remain current capabilities rather than
  separate target names.
- A description, status message, mark label, text value, or value tooltip may be
  absent without changing the remaining anatomy.

### Representative states

| State                    | Required invariant                                                      | Allowed variation                                  |
| ------------------------ | ----------------------------------------------------------------------- | -------------------------------------------------- |
| Single value             | One thumb and a filled range render over the track.                     | Orientation, value, disabled state, value display  |
| Range value              | Two thumbs bound the filled range.                                      | Values and minimum step separation                 |
| With marks               | Tick marks and optional mark labels align to the same range geometry.   | Mark count, values, and label presence             |
| With shared field output | Field or Tooltip renders the requested label, feedback, or value layer. | Description, status, disabled reason, tooltip mode |

### Transformation and precedence order

- ORD1: an arrow or Page key result snaps to the nearest step, then clamps to
  the bounds; Home and End go to `min` and `max` (AR1).
- ORD2: within one interaction, Slider calls `onChange`, through a finger's
  coast (FR7), the owner responds and renders, then, once the thumb has
  stopped, `onChangeEnd` reports the rendered value; a keyboard step whose
  owner updates `value` later reports the value it emitted (FR5).
- The anatomy decision (DEC-1) introduces no value, snapping, geometry,
  interaction, or styling precedence rule of its own.

### Performance and resources

- No new performance or resource rule is introduced.

## Accessibility contract

The anatomy decision (DEC-1) does not change Slider's accessible name, value,
range-thumb naming, description/status association, disabled behavior, or
value-tooltip behavior; AR1 records the keyboard model and its one correction.

- **AR1 — Slider adopts the APG Slider pattern** (`spec:AST-020/FR15`), each
  thumb as one composite control: every thumb is `role="slider"` with an
  accessible name (a range names each thumb), `aria-valuemin`, `aria-valuemax`,
  `aria-valuenow`, `aria-valuetext` when a formatter changes the spoken value,
  `aria-orientation`, and `aria-disabled` when disabled; every thumb is a Tab
  stop, enabled or disabled (`spec:AST-085`).
  ArrowUp and ArrowDown step by `step`; on a horizontal track the horizontal
  arrows follow the track's direction — ArrowRight increases and ArrowLeft
  decreases under LTR, and under RTL ArrowLeft increases and ArrowRight
  decreases; PageUp and PageDown step by ten steps; Home moves to `min` and End to `max`. In a range, a thumb never crosses the other past the minimum
  separation. Only these keys act, alone or with Shift; a key pressed with
  Alt, Control or Meta does nothing and is not consumed.

## Design relationships

| Anatomy or state               | Design requirement                                                                             | Representation authority        | Hierarchy role | Component contract |
| ------------------------------ | ---------------------------------------------------------------------------------------------- | ------------------------------- | -------------- | ------------------ |
| Label and description          | Identify and explain the numeric setting.                                                      | Current shared-component source | Supporting     | FR4                |
| Slider and interactive control | Separate the outer row from the pointer/keyboard surface and its composite disabled treatment. | Current source and public docs  | Prominent      | FR1, FR2           |
| Track                          | Shows the available range behind the fill.                                                     | Current source and public docs  | Prominent      | FR1, FR2           |
| Filled range and thumbs        | Show the selected value or interval over the available range.                                  | Current source and public docs  | Prominent      | FR1, FR2, FR3      |
| Tick marks and labels          | Show optional supplied positions and their text.                                               | Current source and public docs  | Supporting     | FR1, FR3           |
| Value presentation             | Shows the formatted value as text or a shared Tooltip.                                         | Current source and public docs  | Supporting     | FR3, FR4           |
| Status message                 | Presents shared validation feedback below the slider.                                          | Current shared-component source | Supporting     | FR4                |

### Theming anatomy

<!-- anatomy-theming:v1 -->

```json
{
  "Label": {
    "delegatesTo": {"owner": "component:Field", "target": "field-label"}
  },
  "Description": {
    "none": {
      "reason": "unsettled: No current public target reaches this part; future target ownership is undecided."
    }
  },
  "Slider": {"target": "slider"},
  "Interactive control": {"target": "slider-control"},
  "Track": {"target": "slider-track"},
  "Filled range": {
    "none": {
      "reason": "unsettled: No current public Slider target reaches this part; future target ownership is undecided."
    }
  },
  "Tick mark": {
    "none": {
      "reason": "unsettled: No current public Slider target reaches this part; future target ownership is undecided."
    }
  },
  "Mark label": {
    "none": {
      "reason": "unsettled: No current public Slider target reaches this part; future target ownership is undecided."
    }
  },
  "Thumb": {"target": "slider-thumb"},
  "Value display": {
    "none": {
      "reason": "unsettled: No current public Slider target reaches this part; future target ownership is undecided."
    }
  },
  "Value tooltip": {
    "delegatesTo": {"owner": "component:Tooltip", "target": "tooltip"}
  },
  "Status message": {
    "delegatesTo": {
      "owner": "component:FieldStatus",
      "target": "field-status"
    }
  }
}
```

`Interactive control` names the pointer/keyboard hit surface and the composite
opacity boundary around the rail, fill, marks, and thumbs. `Filled range`, `Tick
mark`, `Mark label`, and `Value display` remain stable consumer anatomy, but no
current Slider target reaches them. The map records those gaps without making
their absence intentional. `Value display` names the adjacent text mode; the
separately listed value tooltip retains Tooltip's target.

## Family and system relationships

- `family:input-fields` FR10 and DEC-7 bind Slider because it composes Field:
  base props reach its primary control, `container*` reaches the Field box where
  one renders (in a `horizontal-labels` FormLayout none renders, and
  `container*` has no effect and warns), and `control*` reaches the control box.
  Implementation gap: inside an InputGroup Slider's Field box still renders, but
  `container*` is dropped with a development warning that no Field box renders.
  Slider is not a member of that family, so the family's geometry rules do not
  apply to it.
- `architecture:component-theming-surface` owns anatomy qualification, factual
  `none` dispositions, and composition-preserving target ownership.
- Field, FieldStatus, and Tooltip retain their existing public target contracts
  when composed by Slider.
- Slider and ProgressBar both render a track, a filled segment, positioned
  indicators, and optional value presentation, while their current target
  coverage differs. That evidence requires a future joint family/audit pass; it
  does not declare a shared family for Slider and ProgressBar, require a new
  target, or authorize runtime behavior changes.

## Verification map

| Contract            | Verification                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Representative states                                                                                                                                                                                                                                                 | Mutation or failure expectation                                                                                                                                                                                                                                                      | Audit section                |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------- |
| FR1                 | `Slider.test.tsx` structure, range, and marks suites; `SliderGeometry.a11y.chromium.spec.ts` "a horizontal slider keeps room for its mark labels, whatever line height surrounds it"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Single, range, horizontal, vertical, marks                                                                                                                                                                                                                            | Removing or misaligning stable parts breaks existing role, position, or mark assertions.                                                                                                                                                                                             | `audit:Slider/anatomy`       |
| AR1                 | Slider accessibility contract (`internal/a11y-spec`, pending) bound to Slider; disabled-thumb Tab stop pending conformance; in jsdom and Chromium; `Slider.test.tsx` keyboard suites, including "follows the mirrored track under RTL: ArrowLeft increases, ArrowRight decreases, Up/Down unchanged" and "keeps ArrowLeft decreasing on a vertical track under RTL"; the Page, Home/End and Up/Down cases under the contract; `Slider.test.tsx` "leaves shortcut chords to the browser and the caller instead of stepping"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Single and range; horizontal LTR and RTL; vertical; disabled; formatted value; Arrow, Page and Home/End keys with Alt, Control and Meta; Shift+Arrow                                                                                                                  | A thumb loses its role, name or value properties; an arrow, Page, Home or End key stops stepping or steps against the mirrored track; a range thumb crosses the other; a chord moves the value or is consumed, or Shift+Arrow stops stepping                                         | `audit:Slider/accessibility` |
| FR2                 | `Slider.test.tsx`, `themingTargets.test.ts`, generated probe theme, and Chromium                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Root, horizontal/vertical control, disabled control, track, and thumb                                                                                                                                                                                                 | A target class/state is missing, undocumented, or placed outside its owning anatomy.                                                                                                                                                                                                 | `audit:Slider/theming`       |
| FR3                 | Source and consumer-doc review                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Filled range, marks, labels, adjacent text value                                                                                                                                                                                                                      | A missing target is inaccurately documented as present or intentionally permanent.                                                                                                                                                                                                   | `audit:Slider/theming`       |
| FR4                 | Source inspection; focused tests cover label, status, and disabled-reason Tooltip only                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Label, status, value tooltip, disabled reason                                                                                                                                                                                                                         | Shared composition or its accessible association disappears; value-tooltip composition still lacks focused coverage.                                                                                                                                                                 | `audit:Slider/anatomy`       |
| FR5                 | `Slider.test.tsx` "onChangeEnd after the owner responds to onChange": an owner that clamps or snaps an arrow step; an owner that rejects each keyboard step (horizontal arrows, Page, Home, End; the gap, which also covers a clamp or snap back to the value shown); an owner that updates `value` in `startTransition`; an owner that updates `value` after a promise; a range owner that clamps a thumb; an owner that unmounts the slider in its `onChange`; an owner that remounts it with a new `key`; an owner that hides it in its `onChange` (the gap); an owner that switches between a single and a range slider in its `onChange`; "reports the value the owner renders when it clamps the drag"; and the keyboard change-end cases with an owner that renders                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Single and range; pointer release before and after the owner re-renders; each keyboard step                                                                                                                                                                           | `onChangeEnd` reports a value the owner did not render, apart from FR5's late keyboard step and its gap, fires more than once per interaction, skips a completed keyboard step, or reports the previous value for a step the owner updates late                                      | `audit:Slider/accessibility` |
| FR5, no report      | `useSliderTouch.test.tsx` "commits nothing for a pen press that a window blur cancels, on the thumb or on the track, at its later lift either (spec:AST-094 FR44)", "commits nothing for a pen press that a window blur cancels under a fine primary pointer too (spec:AST-094 FR44)", "ends a touch silently when the slider unmounts mid-drag", "a slider unmounted mid-coast stops silently" and "cancels a drag when the slider is disabled mid-drag: onChangeEnd fires once, with the value the owner rendered"; "sets nothing from a touch on the track that moves away before lifting (a swipe)" checks `onChange` only, and "vetoes an ancestor pan along the travel for a touch on a thumb, not one across it" checks that an ancestor's pan across the track takes the touch, not `onChangeEnd`. No test checks `onChangeEnd` for a thumb press that a scroll, a zoom, another `pointercancel` or `touchcancel`, another gesture, a hidden page, the primary pointer turning fine, or a dropped finger cancels; for a track touch that stays down longer than a tap or gets a second finger; for a track tap that leaves the thumb at its value, or that lands while a thumb is held or a coast or a tap's spring runs; or for a press, a drag or a tap's spring that disabling or a prop change that replaces the thumbs ends before `onChange` | A pen press that a window blur cancels, on the thumb and on the track, under a coarse and a fine primary pointer; an unmount during a drag and during a coast; a drag that disabling ends after `onChange`; a finger's swipe on the track                             | A blur-cancelled press or an unmount calls `onChangeEnd`, a drag that disabling ends after `onChange` reports other than once, or a swipe on the track calls `onChange`                                                                                                              | `audit:Slider/accessibility` |
| FR6                 | `Slider.test.tsx` coincident range thumbs cases                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Both thumbs at the minimum, the maximum and mid-range; a track press on each side; a press on the thumbs moved either way; a press that never moves, on the thumbs and on the mark label of their value; a drag that passes back over the shared value; right to left | A press or drag on coincident thumbs moves neither thumb, moves the thumb that cannot travel toward the pointer, keeps its focus, pressed state or tooltip on a thumb the drag has left, or leaves a press that never moves on the lower thumb                                       | `audit:Slider/anatomy`       |
| FR7                 | `Slider.test.tsx`, `useSliderTouch.test.tsx`, and the touch and fine-pointer browser tests (`SliderTouch.interaction.browser.spec.ts`, `SliderFinePointer.interaction.browser.spec.ts`) in Chromium and WebKit                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Drag, threshold, grab offset, coast, slow release, track tap and swipe, mouse click, secondary click, wheel, close range thumbs, vertical, right to left, reduced motion                                                                                              | The thumb jumps to the pointer, a press moves the value, a swipe across is trapped, a drag waits on the owner's render, a flick's release from any pointer that does not coast, or `onChangeEnd` fires before any pointer's coast ends                                               | `audit:Slider/anatomy`       |
| FR8                 | `SliderGeometry.a11y.chromium.spec.ts` "in a row that sizes its items to their content, a slider's control takes a text field's default width" and "the row sizer reads a text field's input tokens" (neutral and matcha themes), "in an inline box that sizes to its content…", "in a popover that sizes to its content…", "a container with its own size keeps it: the slider adds no minimum", and "in block layout a slider still fills its container"; `Slider.test.tsx` "Slider row sizer" cases                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | A horizontal slider beside a TextInput and a Button in an 800 px row, in two themes; an inline box; a Popover; a 160 px sidebar; the Default story in block layout; a Slider in a form                                                                                | A slider control in a content-sized row, inline box or Popover more than a pixel off a text field's control, a 160 px sidebar that grows, a block-layout control more than a pixel short of its container, or a sizer that joins an enclosing form or the accessibility tree, fails. | `audit:Slider/anatomy`       |
| Theming anatomy map | `scripts/check-knowledge.mjs`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Canonical anatomy and four current local targets                                                                                                                                                                                                                      | Missing, extra, prefixed, stale, or unclaimed mappings fail repository validation.                                                                                                                                                                                                   | `audit:Slider/theming`       |

The focused Slider suite asserts the `slider-control` target's orientation and
disabled state. Source/metadata guards cover all four target declarations. The
suite covers only the disabled-reason Tooltip path, not the
`valueDisplay="tooltip"` composition; that anatomy is source-inspected and
remains missing focused test coverage.

## Decision log

### DEC-1 — Interactive control is public Slider anatomy

**Reference:** `component:Slider/DEC-1`
**Decider:** cixzhang, 2026-09-14

The stable pointer/keyboard interaction and compositing surface is a
consumer-recognizable part, so it carries `slider-control`. `Thumb` remains
separate anatomy and continues to carry `slider-thumb`. This adds no default
behavior or styling change.

### DEC-2 — Each thumb is an APG slider, and horizontal arrows follow the track

**Reference:** `component:Slider/DEC-2`
**Decider:** `cixzhang`, `2026-10-13`

A thumb already plays the slider role as one composite control, so it carries the pattern's value properties and its whole keyboard model (AR1). The horizontal arrows follow the track's painted direction because a key that moves the thumb against the way it travels on screen is a defect, not a convention; the vertical arrows and Up/Down are direction-free.

Rejected: keeping ArrowRight as "increase" under RTL; a Tab stop or arrow model per range thumb that differs from the single thumb.

### DEC-3 — `onChangeEnd` reports the value the owner renders

**Reference:** `component:Slider/DEC-3`
**Decider:** `cixzhang`, `2026-10-16`

`onChangeEnd` marks the end of an interaction, so it reports what the slider shows when the interaction ends: the controlled value after the owner has answered `onChange`. An owner that clamps, snaps, or rejects a value therefore receives the value it kept, and the commit agrees with the thumb (FR5).

Rejected: reporting the last value Slider emitted through `onChange`.

Amended 2026-12-26 (**Decider:** `cixzhang`, `2026-12-26`): a keyboard step whose owner updates `value` later, in a transition or after a promise, reports the value it emitted, so the owner receives the step the person took. A step the owner rejects, or clamps or snaps back to the value already shown, also reports the emitted value, because it looks the same right after `onChange` (FR5 gap).

### DEC-4 — Every pointer tracks a thumb like UISlider

**Reference:** `component:Slider/DEC-4`
**Decider:** `cixzhang`, `2026-11-01`

A thumb that jumps to the pointer changes the value on a press nobody meant as a drag, and one tracking model makes a Slider drag the same on every device, the deliberate consistency `spec:AST-017/DEC-25` allows. A finger adds UISlider's measured target, lift, and coast; the coast is a finger's alone, while a mouse's or a pen's drag ends at its release, and `onChangeEnd` waits for the coast to stop so the reported value is the one on screen (FR5). A tap or a click on the track sets the value, so a drag is not the only pointer path (WCAG 2.2 SC 2.5.7). No prop restores the released drag: the tracking is the same under every pointer, and the touch-only parts are touch-only behavior this record defines (`architecture:public-component-api/INV16`).

Rejected: a mouse keeping the jump to the pointer, which gives one Slider two drags by device.

`spec:AST-094/DEC-26` supersedes this decision's finger-only coast: a mouse's or
a pen's release coasts as a finger's does. Slider is a gesture component, so the
lift and drop play springs, `springs.sliderLift` and `springs.sliderDrop`
(`spec:AST-094` FR45).

## Open questions

- **OQ1 — After a joint ProgressBar and Slider family audit, should any shared
  painted parts have aligned target coverage?** (`human-api`)

This question records the audit need only. It does not presume that either
component should add, remove, or rename a target.

## Content boundary

This file does not duplicate consumer usage, examples, implementation
steps, audit outcomes, or shared-component contracts. It links to their owners.
