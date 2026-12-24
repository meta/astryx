---
schema_version: 3
template_version: 7
kind: component
id: component:DateRangeInput
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-09-14
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, theming, accessibility]
verified_by:
  [
    packages/core/src/DateRangeInput/DateRangeInput.invalidValue.test.tsx,
    packages/core/src/DateRangeInput/DateRangeInput.test.tsx,
    packages/core/src/DateRangeInput/DateRangeInput.calendar.test.tsx,
    packages/core/src/DateRangeInput/DateRangeInput.ssr.test.tsx,
    packages/core/src/Calendar/Calendar.calendarSystems.test.tsx,
    packages/core/src/theme/themingTargets.test.ts,
    packages/core/src/DateRangeInput/__tests__/DateRangeInputReflow.interaction.browser.spec.ts,
    packages/core/src/DateRangeInput/DateRangeInputSheet.test.tsx,
    packages/core/src/DateRangeInput/rangeMonthLayout.test.ts,
    packages/core/src/Calendar/calendarPicking.test.ts,
    packages/core/src/DateRangeInput/__tests__/DateRangeInputSheet.interaction.browser.spec.ts,
    packages/core/src/DateRangeInput/__tests__/DateRangeInputSheet.a11y.chromium.spec.ts,
    scripts/check-knowledge.mjs,
  ]
modules: []
families: [family:input-fields, family:overlay-dismissal]
design_specs: [design:reduced-motion/DR2, design:reduced-motion/DR3]
architecture:
  [
    architecture:component-theming-surface,
    architecture:interaction-modality,
    architecture:public-component-api/INV16,
    architecture:public-component-api/INV17,
    architecture:component-import-boundaries/INV10,
    architecture:react-component-runtime/INV13,
    architecture:react-component-runtime/INV3a,
  ]
contributing: []
system_specs:
  [
    spec:AST-013/FR12,
    spec:AST-020,
    spec:AST-043,
    spec:AST-085/FR1,
    spec:AST-094/FR25,
    spec:AST-111,
    spec:AST-085/FR2,
    spec:AST-086/FR8,
  ]
---

# DateRangeInput component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Public contract         | `presentation` selects the surface that collects the range (FR7); `calendar` selects the calendar system every surface shows (FR6); every other API shape and default is as shipped.                                                                                                                                                                                                                                                                                                                                     |
| Behavior                | Under a fine primary pointer the trigger opens a Calendar in a Popover; under a coarse primary pointer, by default, it opens a bottom sheet of scrolling months with a pinned Apply action (FR7–FR12). Both surfaces emit the same controlled Gregorian ISO range through `onChange` and `changeAction`; the sheet emits it only when Apply commits its draft.                                                                                                                                                           |
| End-user impact         | A person on a phone or tablet picks a start and an end in a sheet sized for a finger, across any two months, and a person with a mouse keeps the Popover.                                                                                                                                                                                                                                                                                                                                                                |
| Builder impact          | Optional: set `presentation="popover"` to keep the Popover under a coarse pointer, or `presentation="bottom-sheet"` to show the sheet on every pointer.                                                                                                                                                                                                                                                                                                                                                                  |
| Compatibility/readiness | Under a coarse primary pointer the default surface moves from the Popover to the bottom sheet, and `presentation="popover"` restores it (`architecture:public-component-api` INV16, `spec:AST-017` DEC-23). The change ships as a feature (DEC-2). `presentation` and the Apply catalog message are additive.                                                                                                                                                                                                            |
| Review checks           | Reject a surface chosen by viewport width, a sheet that emits a range before Apply or changes the value when it closes without Apply, a chip row that wraps or stops short of the sheet's edges, a second Tab stop in one month, a sheet that loads with the page or through any load but its `architecture:component-import-boundaries` INV1 entry, or stays mounted once closed, an Apply that is native `disabled`, a weekday row that differs from `component:Calendar` DD1, or a sheet element count above DEC-3's. |
| Governing rules         | `spec:AST-043` FR1; `architecture:public-component-api` INV3, INV16, INV17; `spec:AST-017` FR3, FR60, DEC-23; `architecture:component-style-authoring` INV7; `component:Calendar` FR1–FR8, FR13, AR1, DD1; `component:BottomSheet` FR7, FR19; `family:input-fields` FR6; `spec:AST-085` FR1, FR2; `spec:AST-111` FR2, FR3; `architecture:component-import-boundaries` INV10.                                                                                                                                             |

This table is a review projection; the body below is authoritative.

## Intent

DateRangeInput presents one controlled date range through a labeled field
surface. Its trigger opens a range Calendar: in a Popover under a fine primary
pointer, and in a bottom sheet of scrolling months under a coarse one. The
Popover may include a list of quick-select presets beside its calendar, or above
it when the two do not fit side by side. The trigger text and every surface show
the application's calendar system, and the range stays Gregorian ISO dates.

## Compatibility and migration

- Released default preserved: `yes` under a fine primary pointer; `no` under a
  coarse primary pointer, where the omitted `presentation` opens the bottom
  sheet in place of the Popover (FR7)
- Compatibility class: a touch presentation as the default
  (`architecture:public-component-api` INV16); `presentation="popover"` keeps
  the Popover on every pointer and is the restoring input `spec:AST-017` FR3
  and DEC-23 name. The `presentation` prop and the Apply catalog message are
  additive
- The `calendar` prop is additive; it defaults to the provider's calendar, else
  `gregory`, so a field without a provider calendar keeps its Gregorian text. A
  provider locale with a `-u-ca-` keyword keeps Gregorian dates (`spec:AST-111`
  DEC-2); set `calendar` to choose one
- 0.7.0 removes the `date-range-input-clear-icon` alias; the shared clear glyph
  remains available through `input-clear-icon`
- The preset constraint correction remains unchanged
- Controlled/uncontrolled behavior: unchanged; DateRangeInput remains controlled
- Migration decision: replace the removed theme key and CSS class with
  `input-clear-icon` and `.astryx-input-clear-icon`, or run
  `astryx upgrade --from 0.6.3 --apply --path .`; keep the Popover under a
  coarse pointer with `presentation="popover"`

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The composite date-range field surface and its range-display trigger.
- Selecting the Popover or the bottom sheet from the resolved presentation
  (FR7).
- The bottom-sheet range picker: its month list, the range a pick marks in it,
  its Apply action, and what closing it keeps (FR8–FR13).
- The optional preset list, each preset action, and reflection of a preset's current
  and disabled states.
- Converting a selected Calendar range or preset into `onChange` and
  `changeAction` output.
- Marking its frame for the touch press check. DateRangeInput writes the private
  attribute `data-astryx-field-frame` only through its owner module,
  `packages/core/src/privateAttributes/fieldFrame.stylex.ts`
  (`architecture:public-component-api` INV23). The press check reads the mark
  and gives a tap on the frame to the entry nearest the finger (`spec:AST-094` FR42).

**Does not own / non-goals**

- Label, description, and status presentation — owned by `component:Field` and
  `component:FieldStatus`.
- Calendar-grid rendering and date-cell interaction, in the Popover and in each
  month of the sheet: weekday names, day cells, range paint, and keyboard
  movement within the grid — owned by `component:Calendar`.
- Layer hosting and dismissal — owned by `component:Popover`,
  `component:BottomSheet`, and `family:overlay-dismissal`. The sheet's stops,
  drag, release, and motion are BottomSheet's.
- The picker presentation vocabulary and its precedence — owned by
  `spec:AST-043`.
- Shared clear-button presentation — owned by `component:Field`.

## Public concepts

| Concept      | Closed values or states                            | Meaning                                                               | Availability                                                  | Default                                                               | Owner                      | Stability | Invalid-value behavior                                                                                      |
| ------------ | -------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------- | --------------------------------------------------------------------- | -------------------------- | --------- | ----------------------------------------------------------------------------------------------------------- |
| presentation | `popover`, `bottom-sheet`, `adaptive-bottom-sheet` | The surface that collects the range                                   | Every pointer; the adaptive value resolves by primary pointer | `adaptive-bottom-sheet`                                               | `spec:AST-043`             | stable    | Types reject other values                                                                                   |
| calendar     | a `CalendarSystem` (`spec:AST-111` FR1)            | The calendar system the trigger text and every surface show           | Trigger, Popover, and bottom sheet                            | the provider's resolved calendar, else `gregory` (`spec:AST-111` FR2) | `spec:AST-111`             | stable    | Resolves to `gregory`; a calendar that needs `Temporal` falls back to `gregory` where `Temporal` is missing |
| draft        | none, a marked start, or a complete range          | The range the sheet's picks and chips build, which only Apply commits | The open bottom sheet                                         | the value the sheet opened with                                       | `component:DateRangeInput` | stable    | Dropped when the sheet closes without Apply                                                                 |

This contract also records the existing preset-list anatomy and its additive
theming surface.

### Contract block

This record's contract, in the vocabulary of `architecture:component-contracts`. `pnpm check:contracts` validates it.

```astryx
component: DateRangeInput
cites: [FR1, AR1, AV1, FR5, FR2, ORD1, ORD2]
outcome:
  role: button
  name: visible-label
  announces: [status]
  reachable: when-enabled
  sequential: choices
  states: [expanded, disabled, busy]
parts:
  root: {}
  label: {}
  field surface: {}
  trigger button: {}
  calendar icon: {}
  calendar popover: {}
  preset sidebar: {}
  preset button: {}
  clear button: {}
  status message: {}
props:
  label: {type: string, required: true, doc: Label text.}
  isDisabled: {type: boolean, default: false, doc: Disable the trigger and picker.}
  value:
    type: named(DateRange:record{start:named(ISODateString:string),end:named(ISODateString:string)})
    required: true
    doc: Selected date range or null.
  onChange:
    type: callback(named(DateRange:record{start:named(ISODateString:string),end:named(ISODateString:string)}))
    required: true
    doc: Callback when the range changes.
  changeAction:
    type: callback(named(DateRange:record{start:named(ISODateString:string),end:named(ISODateString:string)}) awaitable)
    class: web
    doc: Async action fired after onChange.
  isLoading:
    type: boolean
    default: false
    doc: Whether the input is in a loading state.
  min: {type: 'named(ISODateString:string)', doc: Minimum selectable date.}
  max: {type: 'named(ISODateString:string)', doc: Maximum selectable date.}
  dateConstraints:
    type: list[function(host-data->boolean)]
    class: web
    doc: Custom constraint functions to disable specific dates.
  maxRangeSpan:
    type: integer
    doc: Maximum days a selected range may span, counting both endpoints (`7` = a 7-day window, start + 6).
  minRangeSpan:
    type: integer
    doc: Minimum days a selected range must span, counting both endpoints (`2` forbids a single-day range).
  presets:
    type: list[named(DateRangePreset:record{label:string,getRange:function(->host-data)})]
    doc: Preset ranges shown as quick-select options beside the calendar, or above it when the two do not fit side by side.
  hasClear:
    type: boolean
    default: true
    doc: Shows a clear button when a range is selected.
  placeholder:
    type: string
    default: Select date range
    doc: Placeholder text when no range is selected.
  size:
    type: named(DateRangeInputSize:enum[sm,md,lg])
    default: md
    doc: Size of the trigger.
  statusVariant:
    type: open-enum[tooltip,attached,detached]
    default: attached
    doc: How the status message is placed relative to the input.
  labelTooltip: {type: string, doc: Tooltip text via info icon at label end.}
  numberOfMonths:
    type: number-set[1,2]
    default: 2
    doc: Number of months in the calendar.
  weekStartsOn:
    type: union[named(DayOfWeek:number-set[0,1,2,3,4,5,6]),named(DayOfWeekName:enum[sun,mon,tue,wed,thu,fri,sat])]
    default: 0
    doc: First day of week in the calendar.
  calendar:
    type: named(CalendarSystem:enum[gregory,iso8601,buddhist,roc,japanese,persian,indian,hebrew,chinese,dangi,coptic,ethiopic,ethioaa,islamic-civil,islamic-tbla,islamic-umalqura])
    default: the InternationalizationProvider's calendar, else 'gregory'
    doc: The calendar the trigger text and the popover calendar show, such as persian, hebrew, or buddhist.
  _use: field
reads: {form-layout: true}
offers:
  activation: [direct-press, focus-activate, spoken-name]
  focus-indication: [focus-ring-on-keys, focus-invert, no-focus-indication]
  date-pick:
    - date-scan
    - date-point
    - date-rotary
    - date-spoken
    - date-grid-keys
    - date-choices
uses:
  date-preset:
    part: preset button
    bind: {}
  reason-tip:
    part: root
    bind: {isDisabled: prop.isDisabled, reason: prop.disabledMessage}
```

### Date preset module block

The behavior this component composes, in the vocabulary of `architecture:component-contracts`: the ports its contract binds and the host events the module takes. Only this component uses it.

```astryx
module: date-preset
ports: {}
```

## Behavioral and layout contract

| ID   | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Basis                                                                                                                                                                                                        |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FR1  | DateRangeInput MUST present the controlled `value` and emit range changes without maintaining a competing selected range.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Current source, docs, and focused tests                                                                                                                                                                      |
| FR2  | When presets are present, each preset remains an independent button in one labeled group; the applied preset reflects current state and a preset whose endpoint violates `min`, `max`, or `dateConstraints`, or whose range violates `minRangeSpan` or `maxRangeSpan`, reflects disabled state.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Current source, accessibility comments, and focused tests                                                                                                                                                    |
| FR3  | The preset group and each preset button expose stable theme targets; selected and disabled are states of the preset-button target rather than separate targets.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | `architecture:component-theming-surface`; consumer demand for preset theming                                                                                                                                 |
| FR4  | Adding theme targets MUST NOT change the Popover, Calendar, button, focus, or selection semantics those elements already own.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Composition boundary and compatibility goal                                                                                                                                                                  |
| FR5  | When the preset group and a one-month calendar do not fit side by side in the layer, the preset group stacks above the calendar, and every month grid and the month navigation stay inside the layer (`spec:AST-020` FR1, WCAG 2.2 SC 1.4.10). Visual order matches DOM order. When they fit, the presets stay beside the calendar. When the content is taller than the layer's viewport cap, it scrolls inside the layer.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `spec:AST-020` FR1; 390 px, 390 × 664 px and 440 px reflow checks                                                                                                                                            |
| FR6  | The trigger text, its accessible name, and every surface's months show the resolved calendar (`spec:AST-111` FR2, FR17): the trigger writes each end of the range in the calendar, with the year when either end falls outside the current calendar year, and the Popover Calendar and each month of the bottom sheet lay out calendar months. The trigger text is the same on both surfaces. The field has no typed entry. `value`, `onChange`, `min`, `max`, presets, and span bounds stay Gregorian ISO dates (`spec:AST-111` FR3).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | `spec:AST-111` FR3, FR17; current source and calendar tests                                                                                                                                                  |
| FR7  | `presentation` selects the surface the trigger opens (`spec:AST-043` FR1): `popover` the Popover on every pointer, `bottom-sheet` the bottom sheet on every pointer, and `adaptive-bottom-sheet`, the default, the Popover under a fine primary pointer and the bottom sheet under a coarse one. Adaptive resolution uses the primary pointer, never the viewport width, so a tablet gets the sheet and a touchscreen laptop the Popover (`component:DateInput` FR4). The closed field is the same control on both surfaces. With `adaptive-bottom-sheet`, the server render and the render that hydrates resolve to the Popover, and the surface follows the pointer after hydration.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | `architecture:public-component-api` INV3, INV16; `spec:AST-043` FR1; `component:DateInput` FR4; design prototype                                                                                             |
| FR8  | The bottom sheet's title is the field label, and one Apply action stays pinned below the months while they scroll. On a compact screen (`architecture:public-component-api` INV17), the months stack in one vertical scroll under one weekday row that stays at the top of the scroll (AR5); the sheet opens at its tallest stop, as every `component:BottomSheet` does, which here is 92 % of the viewport height, and drags down to a 448 px stop. Where 448 px is not shorter than 92 % of the viewport height, as on a phone held sideways, the sheet has only its 92 % stop. On a screen that is not compact, two months sit side by side, each under its own weekday row; the months beyond them scroll in horizontally and come to rest on a month's start; and the sheet is as tall as its content. Each month shows its stand-alone month-and-year title (`component:Calendar` FR1) and no days of adjacent months; in the vertical scroll a month takes only the weeks it needs, and side by side each month keeps six rows, so the two stay level. The weekday row shows the names `component:Calendar` DD1 sets for the provider locale, in the order `weekStartsOn` sets. | Design prototype, except the opening stop, the weekday names, and the side-by-side row count (DEC-2); `component:BottomSheet`; `architecture:public-component-api` INV17; `component:Calendar` FR1, FR8, DD1 |
| FR9  | The sheet opens on the month the Popover Calendar opens on for the same number of months, one on a compact screen and two otherwise: the month of the range's start, else the month of today clamped into `min` and `max`, moved back so that no month it shows lies wholly past `max`. On a compact screen that month is at the top of the scroll, and otherwise it is the first of the two columns. The months reach from the month of `min` to the month of `max`, and further to the opening month when it lies outside them; an unbounded side reaches fifty years from the opening month, as the DateInput sheet does. The last month cannot move to the top or to the first column: when the opening month is the last one, the scroll ends with it in view and the two columns end with it in the second column.                                                                                                                                                                                                                                                                                                                                                               | `component:Calendar` opening month; `component:DateInput` PR1                                                                                                                                                |
| FR10 | In the bottom sheet, a tap on a day, or Enter or Space on a focused day, picks it into the sheet's draft, and each month follows `component:Calendar` FR3 and FR4: the first pick marks a start; the second pick ends the draft range; a second pick before the start swaps the two; `min`, `max`, `dateConstraints`, `minRangeSpan`, and `maxRangeSpan` bound each pick as in the Popover; and Escape, or picking the start again when `minRangeSpan` is above 1, clears the marked start and keeps the sheet open. A pick emits nothing; only Apply commits the draft (FR11). A range may start and end in any two months. A pick that ends the draft leaves the sheet open, and the next pick marks a new start. The draft paints as the Popover's range does (`component:Calendar` FR13): both ends filled with the accent, and the days between on a band that runs through each week row and into the next month. While a start is marked, the sheet paints the start alone.                                                                                                                                                                                                     | Design prototype, except when `onChange` fires (DEC-2); `component:Calendar` FR3, FR4, FR13                                                                                                                  |
| FR11 | Apply is the sheet's one footer action. It commits the draft and closes the sheet: a draft that differs from the value is emitted through `onChange`, then `changeAction` (FR1, `family:input-fields` FR6), and a draft equal to the value emits nothing. Apply is available while the draft is a complete range: the value the sheet opened with, the range the last pick ended, or a chip's range (FR13). While no complete range shows, because the field has no value or a start is marked, Apply is disabled: it stays focusable with `aria-disabled` and does nothing (`spec:AST-085` FR1).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Design prototype, except what Apply commits (DEC-2); `spec:AST-085` FR1                                                                                                                                      |
| FR12 | A swipe down, a scrim tap, Escape with no marked start, and a platform close request close the sheet without Apply (`component:BottomSheet` FR7, FR19). Closing without Apply drops the draft and any marked start, as closing the Popover mid-pick does: the value is unchanged, and no discard confirmation shows. The next opening starts its draft from the value. When the sheet closes, focus returns to the trigger.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | DEC-2; `component:BottomSheet` FR7, FR9                                                                                                                                                                      |
| FR13 | With presets, the sheet shows them under its title as one row of chips: the same labeled group and preset buttons as the Popover, with the same disabled states and theme targets (FR2, FR3, AR1–AR3). The row stays on one line and scrolls sideways. It runs to the sheet's inline edges, so the chips scroll under the sheet's content inset to the very edge. At rest the first chip's inline start lines up with the title and the months, and the last chip keeps the same inset at the row's end. Right to left mirrors the row. A chip that takes keyboard focus scrolls into view inside that inset. A tap on an enabled chip puts its range in the draft (FR10) and drops a marked start: it emits nothing, keeps the sheet open, and announces the range as a completed pick does (AR5). Apply then commits it (FR11), and closing without Apply drops it (FR12). A chip shows the current state while the draft equals its range.                                                                                                                                                                                                                                          | FR2, FR3, ORD2; DEC-2                                                                                                                                                                                        |
| FR14 | A disabled field opens no surface. While the field is busy (`isLoading` or a pending `changeAction`), the open sheet's day picks and presets do nothing, and Apply is disabled as FR11 describes (`spec:AST-085` FR1, FR2; `family:input-fields` FR6).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | `spec:AST-085` FR1, FR2; `family:input-fields` FR6; current source                                                                                                                                           |
| FR15 | The bottom sheet's code is not part of the page's first load. The sheet is the popover Calendar's touch counterpart in `architecture:component-import-boundaries` INV1's list (DEC-6), and it loads as that list's surfaces do: at the field's first intent while the resolved presentation is the bottom sheet, a mouse or pen entry, a focus, a press, or an open request (INV2). An open requested before it loads opens the sheet once it loads, as the Popover's Calendar does (INV4). A press outside the field, focus moving elsewhere, Escape, or a failed load drops that open (INV6). While the resolved presentation is the Popover, under a fine primary pointer or with `presentation="popover"`, no sheet code loads.                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `architecture:component-import-boundaries` INV1, INV2, INV4, INV6, INV10, DEC-6; `architecture:react-component-runtime` INV13; current source for the Popover Calendar                                       |

### Allowed variation

- **AV1 — Preset content.** A caller may omit presets or provide any number of
  labeled ranges.
- **AV2 — Calendar layout.** Calendar month count, date constraints, and range
  bounds may vary without changing preset target identity. `numberOfMonths`
  applies to the Popover only.
- **AV3 — Theme output.** Themes may restyle the preset group and buttons while
  the component's button semantics and state remain unchanged.
- **AV4 — Surface selection.** A caller may force either surface or keep the
  adaptive default; the emitted range and the field's semantics stay the same.

### Representative states

| State                       | Required invariant                                                                                                                                                                                                                                                                                                      | Allowed variation                             |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| Calendar                    | The trigger text and every surface show the resolved calendar; values stay Gregorian ISO.                                                                                                                                                                                                                               | Calendar, locale, digits                      |
| No presets                  | No preset group or preset-button target renders.                                                                                                                                                                                                                                                                        | Calendar configuration                        |
| Presets, no match           | Every button carries the preset target with no selected state.                                                                                                                                                                                                                                                          | Preset count and labels                       |
| Applied preset              | The matching button carries `aria-current="true"` and the target's selected state.                                                                                                                                                                                                                                      | Selected range                                |
| Disabled preset             | A preset that violates an endpoint date constraint or a range-span constraint is disabled per `spec:AST-085` and carries the target's disabled state.                                                                                                                                                                   | Constraint source                             |
| Sheet, compact              | Months scroll vertically under one weekday row; the sheet opens at its 92 % stop and drags down to 448 px where that is shorter (FR8, DEC-2); Apply stays pinned.                                                                                                                                                       | Locale, calendar, text size                   |
| Sheet, not compact          | Two months sit side by side, each under its weekday row; the sheet hugs its content.                                                                                                                                                                                                                                    | Locale, calendar, text size                   |
| Sheet, start marked         | The start alone is painted, nothing has been emitted, and Apply is disabled and focusable.                                                                                                                                                                                                                              | Month of the start                            |
| Sheet, draft range          | Both ends are filled and the days between sit on the band across rows and months; nothing is emitted until Apply, which commits the draft and closes the sheet.                                                                                                                                                         | Range length and months                       |
| Sheet, closed without Apply | The value is unchanged, and the next opening shows it as the draft.                                                                                                                                                                                                                                                     | How the sheet closes                          |
| Sheet, presets              | The chips sit on one line under the title and scroll sideways; the row reaches the sheet's inline edges, the first chip starts at the title's inline start at rest, and the last chip keeps the same inset. A tapped chip shows the current state while the draft equals its range, and nothing is emitted until Apply. | Preset count and labels, direction, text size |

### Transformation and precedence order

- **ORD1 — Preset state.** Resolve each preset's range once, compare it with the
  controlled value in the Popover and with the draft in the sheet (FR13),
  evaluate `min`, `max`, and `dateConstraints` against both endpoints, evaluate
  `minRangeSpan` and `maxRangeSpan` against the full range, then reflect
  selected and disabled state on the same preset-button target.
- **ORD2 — Preset activation.** An enabled preset uses the already-resolved
  range: the Popover emits it, and the sheet puts it in the draft. Activation
  does not resolve the preset again.
- **ORD3 — Surface.** Resolve explicit `presentation`, else
  `adaptive-bottom-sheet`; then resolve the adaptive value from the primary
  pointer.
- **ORD4 — Sheet pick and Apply.** A pick: disabled or busy check → mark
  the start, or end the draft range and swap its ends into order; nothing is emitted. A chip: disabled or busy check → its range becomes the draft; nothing is emitted. Apply: busy check → when the draft differs from the value, `onChange` → `changeAction`; then close, changed or not.

Endpoint constraints match Calendar selection: they apply to the preset's start
and end, not every date between them.

### Performance and resources

- **PR1 — Bounded month window.** The bottom sheet windows its months
  through the shared list-windowing module (`architecture:list-windowing`
  INV1) and mounts the months that cover the view and the module's overscan,
  never every reachable month. The vertical scroll uses the module's
  block-axis window at its one row pitch: each list row is half a week row,
  so a month is its title's rows followed by two rows per week, and no
  variable row height is needed (`architecture:list-windowing` FR3 gap). The
  side-by-side months use the module's inline-axis window, one item per
  month; they come to rest on a month's start, and use the module rather than
  a pane window of their own (INV1). In both, the module's focus island
  keeps a focused day's month mounted while it scrolls out of view. Each
  scroll reads the scroll offset, a read this clause requires
  (`architecture:react-component-runtime` INV18); sizes are read only when
  the sheet or its months resize. A closed sheet leaves the page once its
  exit ends, so a closed field renders the same elements under both
  pointers.
- **PR2 — Deferred sheet.** The sheet's own module, with its months and
  BottomSheet, adds no first-load JavaScript to a page that renders
  DateRangeInput (FR15; `architecture:component-import-boundaries` INV1,
  which lists the sheet, and INV10).
  First load keeps only the pointer query, the surface choice, and the
  module loader's host.

## Accessibility contract

- **AR1 — Preset semantics.** Presets remain native buttons in one labeled group,
  navigated independently by Tab.
- **AR2 — Current state.** The applied preset remains exposed with
  `aria-current="true"`; theme state reflection is additive.
- **AR3 — Disabled state.** A preset that violates an endpoint date constraint or
  a range-span constraint is disabled and stays focusable (`spec:AST-085`); theme
  state reflection does not replace that behavior.
- **AR4 — Sheet dialog.** The trigger exposes `aria-haspopup="dialog"` and
  `aria-expanded` on both surfaces. The bottom sheet is a modal dialog named by
  its title, the field label; focus moves into it when it opens and returns to
  the trigger when it closes.
- **AR5 — Sheet months.** Each month in the sheet is a `component:Calendar`
  month grid with its FR1 and AR1 semantics and keys, with at most one Tab
  stop in each mounted month. On a compact screen each grid keeps its weekday
  `columnheader` cells, visually hidden, and the one weekday row FR8 draws
  above the months is hidden from assistive technology, so a screen reader
  reads the same column headers as in the Popover. A key that moves focus into another month brings that month into view and focuses the day there, and a focused day stays mounted and focused while its month scrolls out of view.
  The first pick announces the start and prompts for an end, and the second
  announces the completed range, as `component:Calendar` FR7 states.
- **AR6 — Apply.** Apply is a native button with the catalog's Apply label.
  While disabled it stays focusable with `aria-disabled` (FR11).
- **AR7 — Reduced motion.** Under reduced motion the sheet enters, settles, and
  leaves as `component:BottomSheet` states (`design:reduced-motion` DR2, DR3),
  and bringing a month into view never animates its scroll.

Implementation gap: in dark mode the applied preset's label on its muted accent
fill measures 3.88:1 on the popover surface, under 4.5:1.

## Design relationships

| Anatomy or state | Design requirement                                                                                | Representation authority                                  | Hierarchy role | Component contract |
| ---------------- | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | -------------- | ------------------ |
| Field surface    | Presents one coherent input boundary.                                                             | Current source and input-field family                     | Prominent      | FR1                |
| Calendar popover | Provides range selection without changing field ownership.                                        | Popover and Calendar components                           | Prominent      | FR1, FR4           |
| Preset sidebar   | Groups optional shortcuts beside the calendar.                                                    | Current source and public docs                            | Supporting     | FR2, FR3           |
| Preset button    | Presents one quick-select range and its current/disabled state.                                   | Current source and public docs                            | Supporting     | FR2–FR4, AR1–AR3   |
| Range sheet      | Presents the same range contract for a coarse pointer.                                            | Design prototype; BottomSheet and Calendar components     | Prominent      | FR7–FR12, AR4–AR7  |
| Sheet month list | Shows whole months, titled, under one weekday row on a compact screen and side by side otherwise. | Design prototype; weekday names: `component:Calendar` DD1 | Prominent      | FR8, FR9, AR5      |
| Apply action     | Finishes the sheet once a full range shows.                                                       | Design prototype                                          | Prominent      | FR11, AR6          |

### Theming anatomy

<!-- anatomy-theming:v1 -->

```json
{
  "Label": {
    "delegatesTo": {"owner": "component:Field", "target": "field-label"}
  },
  "Field surface": {"target": "date-range-input"},
  "Trigger button": {
    "none": {
      "reason": "unsettled: The composite field surface has a target, but the inner range-display button has no separate current target."
    }
  },
  "Calendar icon": {"target": "date-range-input-toggle-icon"},
  "Calendar popover": {
    "delegatesTo": {"owner": "component:Popover", "target": "popover"}
  },
  "Touch sheet frame": {
    "delegatesTo": {"owner": "component:BottomSheet", "target": "bottom-sheet"}
  },
  "Preset sidebar": {"target": "date-range-input-presets"},
  "Preset button": {"target": "date-range-input-preset"},
  "Clear button": {
    "delegatesTo": {"owner": "component:Field", "target": "input-clear-button"}
  },
  "Status message": {
    "delegatesTo": {"owner": "component:FieldStatus", "target": "field-status"}
  }
}
```

## Family and system relationships

- `family:input-fields` owns field sizing, status placement, loading, disabled
  reasons, and end-control geometry.
- `family:overlay-dismissal` owns the Popover and BottomSheet dismissal stack.
- `architecture:component-theming-surface` owns target admission, state
  reflection, and anatomy mapping.
- `spec:AST-043` owns the `presentation` vocabulary, its default, and its
  precedence; FR7 projects its FR1 for DateRangeInput.
- `architecture:public-component-api` INV16 makes the touch surface the default
  under a coarse pointer and `presentation="popover"` the way back; INV17 owns
  the compact definition FR8 reads.
- `component:BottomSheet` owns the sheet's stops, gestures, release, motion,
  scrim, and dismissal; `component:Calendar` owns each month grid in the sheet.
- `spec:AST-111` owns calendar selection, Gregorian ISO values, and the
  `Temporal` boundary; FR6 projects its FR3 and FR17. `component:Calendar` owns
  the popover grid in the calendar.

### `spec:AST-013` FR12 exception — calendars that need `Temporal`

- **Capability:** trigger text, the popover Calendar, and the bottom sheet's
  months in calendars other than the Gregorian, Buddhist, Minguo, and Japanese
  calendars, which need the runtime's `Temporal`.
- **Reduction:** where `Temporal` is missing, as in Safari on macOS and iOS, the
  field shows Gregorian dates and warns once in development, naming a polyfill
  (`spec:AST-111` FR5). An application that loads a `Temporal` polyfill gets the
  full calendar. When a server and a browser use implementations of the Chinese
  or Dangi calendar that disagree on a month start, React renders the differing
  text again on the client (`spec:AST-111` FR19).
- **Preserved obligations:** `spec:AST-013` FR7 and FR8, and FR9 outside that
  case of the Chinese and Dangi calendars. The Gregorian field keeps every
  interaction, label, and announcement, and Buddhist, Minguo, and Japanese text
  works without `Temporal`.
- **Evidence:** real Chromium and Firefox with native `Temporal`, and real
  Chromium, Firefox, and WebKit with `Temporal` removed, with and without a
  polyfill, showing the Persian trigger text.
- **Owner:** `nynexman4464`.
- **Review condition:** Safari ships `Temporal`.

## Verification map

| Contract               | Verification                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Representative states                                                                                                                   | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                       | Audit section                        |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| FR1, FR2, AR1–AR3      | `DateRangeInput.test.tsx`; gap: no test verifies disabled-preset focusability (AR3)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | no match, applied preset, endpoint-invalid preset, span-invalid preset                                                                  | Semantics or state attributes disappear                                                                                                                                                                                                                                                                                                               | `audit:DateRangeInput/presets`       |
| FR3, FR4               | `DateRangeInput.test.tsx`, `themingTargets.test.ts`, generated probe theme                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | group target, selected button, disabled button                                                                                          | Target class/state is missing, undocumented, or placed on the wrong element                                                                                                                                                                                                                                                                           | `audit:DateRangeInput/theming`       |
| FR5                    | `DateRangeInputReflow.interaction.browser.spec.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | 390 px page with presets and two months; desktop page                                                                                   | The calendar or its navigation crosses the layer edge, or the presets leave the calendar's side at desktop width                                                                                                                                                                                                                                      | `audit:DateRangeInput/reflow`        |
| FR6                    | `DateRangeInput.calendar.test.tsx` ("writes the trigger text and its accessible name in the Persian calendar", "shows the year when the range leaves the current calendar year", "opens a Persian popover calendar and reports Gregorian ISO dates", and the cases without `Temporal`); `Calendar.calendarSystems.test.tsx` "DateRangeInput opens its popover calendar in the calendar"; real Chromium, Firefox, and WebKit trigger text                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Persian, Buddhist, a range across a calendar year, no `Temporal`                                                                        | Trigger text or Calendar in another calendar, or a non-ISO value, fails                                                                                                                                                                                                                                                                               | `audit:DateRangeInput/behavior`      |
| FR7, ORD3              | `DateRangeInputSheet.test.tsx` ("opens the bottom sheet under a coarse primary pointer by default", "opens the bottom sheet on a tablet too: the pointer decides, not the width", "keeps the popover on a fine pointer", and the `presentation="popover"` and `presentation="bottom-sheet"` cases on a fine pointer and under a finger); `DateRangeInput.ssr.test.tsx` ("renders the closed field and no sheet" for each value); `DateRangeInputSheet.interaction.browser.spec.ts` "the default presentation opens the bottom sheet under a finger" in Chromium and WebKit                                                                                                                                                                                                                                                                                                                                              | Each value on each pointer; a tablet-sized coarse screen; the server render                                                             | A surface chosen by width, a substituted surface, or a sheet in the server markup fails                                                                                                                                                                                                                                                               | `audit:DateRangeInput/behavior`      |
| FR8, FR9, PR1          | `DateRangeInputSheet.test.tsx` ("is titled with the field label and shows the months with their titles", "keeps one weekday row above the months on a phone and one per month on a tablet", "mounts a window of months, not every reachable month", "keeps every day outside min and max from being picked"); `rangeMonthLayout.test.ts`; `DateRangeInputSheet.interaction.browser.spec.ts` ("one weekday row draws above the months; each grid keeps hidden column headers", "a focused day stays mounted and focused when its month scrolls away", and "two months sit side by side, each under its weekday row" at 820 × 1180) in Chromium and WebKit                                                                                                                                                                                                                                                                | Compact and not compact; bounded and unbounded; a value                                                                                 | A month without its title, a visible weekday row per month on a compact screen, a month grid without weekday column headers, a wrong opening month, a month past a bound, every month mounted, or a focused day that leaves the page when its month scrolls away fails. Evidence gap: no test opens the sheet with no value or with `min` after today | `audit:DateRangeInput/layout`        |
| FR10, FR11, FR12, ORD4 | `DateRangeInputSheet.test.tsx` ("drafts the range with two picks and emits it only at Apply", "closes without emitting when Apply finds the draft unchanged", "keeps Apply disabled while the field has no value and no draft", "swaps a second pick before the start into date order, across months", "clears a marked start on Escape and keeps the sheet open", "drops the draft when the sheet closes without Apply, and reopens on the value", "drops a marked start when the sheet closes, and keeps the value", "returns focus to the trigger when Apply closes the sheet"); `Calendar.test.tsx` range-pick cases (`component:Calendar` DEC-2); `DateRangeInputSheet.interaction.browser.spec.ts` "a tap marks a start, a tap in a later month ends the draft, and Apply commits it", "closing without Apply drops the draft and keeps the value" and "the field clear empties the range" in Chromium and WebKit | A start, a draft in one month, a range across months, a reverse pick, a bound, Escape with a start, a close with a start                | An emit before Apply, an unswapped range, a pick outside a bound, an Apply that does not commit the draft or is native `disabled`, or a value that changes when the sheet closes without Apply fails. Evidence gap: no test swipes the sheet closed                                                                                                   | `audit:DateRangeInput/behavior`      |
| FR13, FR14             | `DateRangeInputSheet.test.tsx` ("shows the presets in a row under the title; a chip fills the draft and Apply commits it", "keeps the old value when the sheet closes after a chip", "marks the chip current only while the draft equals its range", "announces the range a chip puts in the draft", "opens nothing while disabled", "commits nothing while the field is busy: picks do nothing and Apply is disabled"); `DateRangeInputSheet.interaction.browser.spec.ts` "a chip fills the draft, and Apply commits it" in Chromium and WebKit                                                                                                                                                                                                                                                                                                                                                                        | Presets with one outside `min`; a chip, then Apply or a close; disabled; `isLoading`                                                    | A sheet without the presets, a disabled preset that acts, a chip that emits before Apply or changes the value on a close, a sheet that opens while disabled, or a commit while busy fails                                                                                                                                                             | `audit:DateRangeInput/behavior`      |
| FR13                   | `DateRangeInputSheet.interaction.browser.spec.ts` "the chips sit on one line that runs to the sheet edges, the first chip on the title line" and "keyboard focus scrolls a chip into view inside the inset", at 390 × 844 and 1024 × 1366, left to right and right to left, in Chromium and WebKit                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | One line, the row's edges, the first chip against the title and the months, the end inset, a focused last chip; each size and direction | A row that wraps, a row that stops short of the sheet's inline edges, a first chip whose inline start differs from the title's, an end inset that differs, or a focused chip outside the inset fails                                                                                                                                                  | `audit:DateRangeInput/layout`        |
| FR15, PR2              | The Calendar load and hold suites (`DateRangeInput.calendarLoad.test.tsx`, `DateRangeInput.calendarHold.test.tsx`), whose hold the sheet shares; `pnpm size:pages` with a DateRangeInput page, base against head, where the reference pages change by 0 bytes and the sheet loads in a chunk of its own; the import-boundaries check's closed `DEFERRED_LOADS` list (`scripts/check-component-import-boundaries.mjs`), which holds the sheet's one load                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | A fine pointer; a coarse pointer before and after the load                                                                              | Sheet code in first load, a sheet load outside its `DEFERRED_LOADS` row, a sheet that never opens after a load, or a sheet that opens over what the person turned to fails. Evidence gap: no test drives the held open and a failed load of the sheet itself                                                                                          | `audit:DateRangeInput/behavior`      |
| AR4–AR7, FR6           | `DateRangeInputSheet.a11y.chromium.spec.ts` ("each month of the sheet is an APG grid", "the sheet is a dialog named by the field label, and Apply stays focusable while a start is marked"); `DateRangeInputSheet.test.tsx` ("moves focus by a day into the next month with an arrow key", "announces the start and the completed range", "lays out months of the resolved calendar and keeps the values Gregorian ISO"); `DateRangeInputSheet.interaction.browser.spec.ts` "a key into the next month brings it into view at once" under reduced motion, in Chromium and WebKit                                                                                                                                                                                                                                                                                                                                        | A start, a range, a move across a month edge, Apply disabled, reduced motion, the Persian calendar                                      | A month without its grid name, two Tab stops in a month, a keyboard move that leaves the focused day out of view, a missing announcement, or an animated scroll under reduced motion fails                                                                                                                                                            | `audit:DateRangeInput/accessibility` |
| Theming anatomy map    | `scripts/check-knowledge.mjs`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | all documented anatomy                                                                                                                  | Target ownership or anatomy names drift                                                                                                                                                                                                                                                                                                               | `audit:DateRangeInput/theming`       |

## Current-state impact

None.

## Decision log

### DEC-1 — Preset group and buttons are public theme anatomy

**Reference:** `component:DateRangeInput/DEC-1`
**Decider:** cixzhang, 2026-09-14

The optional preset sidebar and each quick-select button are stable,
consumer-recognizable parts. `date-range-input-presets` belongs on the group
that owns sidebar presentation; `date-range-input-preset` belongs on each
button, with selected and disabled reflected as states rather than separate
targets. The target additions preserve default visuals and button semantics;
preset constraint enforcement follows FR2 and ORD1–ORD2.

### DEC-2 — Under a coarse pointer the range is picked in a bottom sheet of scrolling months

**Reference:** `component:DateRangeInput/DEC-2`
**Decider:** imdreamrunner, 2026-12-03

Under a coarse pointer the range is picked in a bottom sheet titled with the
field label. Its months stack in one vertical scroll on a compact screen and
sit two side by side otherwise, and one Apply action stays pinned below them.
Picks build a draft range, which may span any two months, and only Apply
commits it. Closing without Apply drops the draft, as closing the Popover
mid-pick does, so the value changes only at Apply and needs no discard
confirmation. The design is the DateRangeInput prototype in the sandbox app's
mobile prototypes (`apps/sandbox`, page `mobile-prototypes`).

The record departs from the design in four places:

- The design opens the sheet at its 448 px stop and drags up to 92 %. The sheet
  opens at its tallest stop, as every `component:BottomSheet` does, and drags
  down to 448 px (FR8).
- The design's weekday row shows one-letter names from Sunday. The sheet's row
  uses `component:Calendar` DD1's names in `weekStartsOn` order, so the sheet
  and the Popover label a locale's columns alike (FR8).
- The design's side-by-side months each take only the weeks they need. The
  sheet's take six rows each, as the Popover's months do, so the two columns
  stay level (FR8).
- In the design every pick calls `onChange` and Apply only closes. Here picks
  build a draft, and only Apply commits it (FR10, FR11).

Rejected: the design's emit at each pick, and a cleared range at the first
pick, which run `changeAction` before the person applies.

The new `presentation` prop defaults to the touch default
(`architecture:public-component-api` INV16), not the shipped Popover, and its
one adaptive value keeps the `spec:AST-043` family name
`adaptive-bottom-sheet`, not INV3's `'adaptive'`. The moved default ships as a
feature, because `presentation="popover"` restores it (`spec:AST-017` FR3,
DEC-23).

The design shows no presets, so the sheet keeps the Popover's preset group as
one scrolling row of chips under its title, where the months stay in view, and
a chip fills the draft as two picks do (FR13). Rejected: the Popover's stacked
preset list above the months, which pushes the months down, and a chip that
commits and closes, which would commit outside Apply.

### DEC-3 — The open sheet mounts several months, beyond the open-layer allowance

**Reference:** `component:DateRangeInput/DEC-3`
**Decider:** imdreamrunner, 2026-12-03

An owner exception to `architecture:component-style-authoring` INV7's layer
budget (`spec:AST-017` FR60, DEC-29). The sheet shows whole months that a
finger scrolls through, where the Popover shows two months and pages, so the
open sheet renders more than the five extra elements the open-layer allowance
admits. Existing elements cannot do the job: a month that is not mounted
cannot be scrolled into view or reached by an arrow key in one frame. PR1 bounds it to the months that cover the view and the shared window's overscan. Measured as
`document.body.querySelectorAll('*').length` on the "With Value" story: at
rest 133 elements under a fine and a coarse pointer; open, 364 for the
Popover under a fine pointer, 499 for the sheet on a 402 × 714 phone (four month grids), and 525 on an 820 × 1180 tablet (four); closed after use, 133
under both. No theme target is added.

## Open questions

- **OQ1 — Should the inner range-display trigger receive its own target, or remain
  represented only by the composite field surface?** (`human-api`)
- **OQ2 — A caller range or bound that is not a date.** A `value` whose
  `start` or `end` is a string that names no real day (`2026-02-30`,
  `2026-13-01`) shows as no range, the same as `null`, in every presentation,
  a `min` or `max` string that names no real day is no bound, and the field
  does not throw. A string that is not `YYYY-MM-DD`, such as a five-digit
  year, reads the same way. Open:
  whether Astryx also exports a validating constructor for `ISODateString`,
  or this reading is the whole answer.

## Content boundary

This file does not duplicate the consumer prop table, usage examples, Calendar,
Popover, or BottomSheet contracts, current audit results, or downstream theme
implementation.
