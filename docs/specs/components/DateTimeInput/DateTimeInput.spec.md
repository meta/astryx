---
schema_version: 3
template_version: 7
kind: component
id: component:DateTimeInput
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-10-30
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, theming, accessibility]
verified_by:
  [
    packages/core/src/DateRangeInput/DateRangeInput.invalidValue.test.tsx,
    packages/core/src/DateTimeInput/DateTimeInput.test.tsx,
    packages/core/src/DateTimeInput/DateTimeInput.invalidValue.test.tsx,
    packages/core/src/DateInput/TouchDateToday.ssr.test.tsx,
    packages/core/src/DateTimeInput/DateTimeInputTouch.test.tsx,
    packages/core/src/DateTimeInput/NativePickerSegments.test.tsx,
    packages/core/src/DateInput/__tests__/DateInputRejectedEntry.interaction.browser.spec.ts,
    packages/core/src/DateTimeInput/Presentation.test.tsx,
    packages/core/src/DateTimeInput/DateTimeInput.fr10.test.tsx,
    packages/core/src/DateTimeInput/DateTimeInput.calendar.test.tsx,
    packages/core/src/DateInput/DateInput.calendarPresentation.test.tsx,
    packages/core/src/DateInput/DateInputTouch.calendar.test.tsx,
    packages/core/src/DateInput/DateInput.noTemporal.test.tsx,
    packages/core/src/__tests__/BusyOwnerAnnouncement.test.tsx,
    packages/core/src/theme/themingTargets.test.ts,
    scripts/check-knowledge.mjs,
  ]
modules: []
families:
  [family:input-fields, family:overlay-dismissal, family:input-fields/FR10]
design_specs: []
architecture:
  [
    architecture:component-theming-surface,
    architecture:internationalization,
    architecture:public-component-api,
  ]
contributing: []
system_specs:
  [
    spec:AST-013/FR9,
    spec:AST-013/FR12,
    spec:AST-043,
    spec:AST-085,
    spec:AST-086,
    spec:AST-102,
    spec:AST-111,
    spec:AST-117,
    spec:AST-118,
    spec:AST-085/FR1,
    spec:AST-086/FR8,
    spec:AST-043/FR1,
    spec:AST-043/FR3,
    spec:AST-043/FR2,
  ]
---

# DateTimeInput component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | One controlled ISO date-time value presented through coordinated date and time segments; `presentation` selects Astryx, native, or adaptive picker surfaces. `calendar` selects the calendar system the date segment shows on every surface (`spec:AST-111` FR2). `onEntryErrorChange` reports each typed date rejection as a `DateInputEntryError`, and with it a caller `error` status words the rejection (FR11, AR5). `entryErrorBehavior` sets when both segments reveal their own rejections (`spec:AST-117` FR1).                                                                                                                                                                        |
| Behavior                | Date and time changes emit one combined value; clear emits `undefined`; controlled empty state remains empty in every rendered picker. The pointer date segment reads and writes typed dates in the resolved calendar and reports a typed date only when it is complete (FR11). With a calendar other than `gregory` or `iso8601`, a presentation that would show native controls shows the popovers on a fine pointer and the bottom sheet on a coarse pointer, and the bottom sheet shows months of the calendar (FR12).                                                                                                                                                                      |
| End-user impact         | People selecting a date and time see one value reflected consistently in the closed field and the active picker, including after clearing.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Builder impact          | A caller that relied on the `12h` hour-format default under a 24-hour locale passes `hourFormat="12h"` to keep twelve-hour time text. A per-user 12/24-hour preference goes on the provider locale as a `-u-hc-` extension (`en-US-u-hc-h23`).                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Compatibility/readiness | The `hourFormat` default is the provider locale's hour cycle (`12h` for `en`/`en-US` and with no provider); every other released default, API, and DOM shape holds. The presentation matrix and deprecated `nativePicker` mapping follow `spec:AST-043`. Fixed segment height, typed-time prefix commits, and busy paint are listed under Current-state impact. `calendar` is additive with a Gregorian default; typed Gregorian dates follow FR11, and calendars that need `Temporal` fall back to Gregorian where it is missing (the `spec:AST-013` FR12 exception). `onEntryErrorChange` is additive; without it, a typed date rejection's message replaces a caller `status` as AR5 states. |
| Review checks           | Reject competing picker selection, date/time output that is not one valid combined value, presentation precedence drift, lost per-segment fallback, broken segment accessibility, an unfinished entry flagged as rejected, or a rejection revealed before commit under `'blur-or-enter'`.                                                                                                                                                                                                                                                                                                                                                                                                       |
| Governing rules         | `spec:AST-043`, `family:input-fields`, `family:overlay-dismissal`, `spec:AST-085`, `spec:AST-086` FR8, `spec:AST-111` FR2, FR3, FR9–FR16, AR2, AR3, `spec:AST-013` FR12, and objective platform accessibility standards.                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

This table is a review projection; the body below is authoritative.

## Intent

DateTimeInput presents one controlled date-time value as coordinated date and time
segments under one field label. Depending on `presentation`, the segments use
Astryx popovers, one coordinated bottom sheet, browser or operating-system inputs,
or pointer-adaptive combinations of those surfaces.

## Compatibility and migration

- Released default preserved: `yes`, except `hourFormat`, which follows the
  provider locale's hour cycle (`12h` for `en` and `en-US`, the released
  default with no provider) and shares TimeInput's locale time text
- Compatibility class: default change for non-English-US locales; additive
  `calendar` prop with a Gregorian default; typed Gregorian dates fire
  `onChange` only for complete input (FR11); a non-Gregorian calendar replaces
  native controls with the Astryx surfaces for the pointer, and an explicit
  `native` warns in development (FR12); the additive `onEntryErrorChange` prop
  changes nothing for a caller that omits it (AR5); existing types, callbacks,
  roles, and exports remain stable. A provider locale with a `-u-ca-` keyword keeps
  Gregorian dates (`spec:AST-111` DEC-2); set `calendar` to choose one.
  `entryErrorBehavior` is additive; its default, `'complete'`, is the shipped
  behavior (FR15, `spec:AST-117`). An unfinished entry shows no rejection,
  rejected text stays on blur, a rejection shows a message, and Enter commits
  the time segment and still submits a form (FR16): an accessibility behavior
  fix that ships in a patch (`spec:AST-017` FR53, `spec:AST-118`).
- Controlled/uncontrolled behavior: DateTimeInput remains controlled; `undefined`
  represents no committed date-time value
- Migration decision: none; picker presentation and deprecated `nativePicker`
  compatibility remain governed by `spec:AST-043`

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- Coordinating date and time segments into one controlled ISO date-time value.
- Choosing and composing the date and time surfaces selected by `presentation`.
- Applying component-local date-time bounds, date constraints, time precision,
  typed-time stepping, and optional preset-time behavior.
- Emitting `onChange` before an optional optimistic `changeAction`.
- The disabled-reason Tooltip composition, which `family:input-fields` assigns
  to the member.
- Marking its date and time frames on each surface (pointer, touch sheet and native) for the touch press check. DateTimeInput writes the private
  attribute `data-astryx-field-frame` only through its owner module,
  `packages/core/src/privateAttributes/fieldFrame.stylex.ts`
  (`architecture:public-component-api` INV23). The press check reads the mark
  and measures the frame as the entry's visible box (`spec:AST-094` FR42).

**Does not own / non-goals**

- Field label, description, status, and clear-button presentation —
  owned by Field under `family:input-fields` (shared owner section) and
  `component:FieldStatus`.
- Calendar-grid rendering and date-cell interaction — owned by
  Calendar.
- Popover and sheet hosting or dismissal — owned by the composed layer components
  and `family:overlay-dismissal`.
- The sheet wheels' rest, motion, scroll input, and look — owned by
  `component:DateInput` (FR13–FR15, DEC-1, DEC-2).
- Cross-component picker-presentation vocabulary and deprecated-prop mapping —
  owned by `spec:AST-043`.

## Public concepts

| Concept                 | Closed values or states                                                         | Meaning                                                                     | Availability by variant/orientation/state                                                    | Default                                                               | Owner                     | Stability  | Invalid-value behavior                                                                                                             |
| ----------------------- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Committed date-time     | valid ISO local date-time string or `undefined`                                 | The one controlled value reflected by both segments and active picker.      | Every presentation.                                                                          | `undefined`                                                           | `component:DateTimeInput` | Stable     | Rejected text (unreadable, a date the calendar lacks, out of range, or incomplete) stays for correction (FR16); none emits change. |
| Picker presentation     | `popover`, `bottom-sheet`, `native`, `adaptive-bottom-sheet`, `adaptive-native` | Selects which surface collects date and time.                               | Every render; pointer adaptation applies only to adaptive values.                            | `adaptive-native`                                                     | `spec:AST-043`            | Stable     | Type-rejected.                                                                                                                     |
| Legacy picker selection | `touch`, `always`, `never`                                                      | Deprecated compatibility input mapped by `spec:AST-043`; presentation wins. | When `presentation` is omitted.                                                              | `touch`                                                               | `spec:AST-043`            | Deprecated | Type-rejected.                                                                                                                     |
| Time precision          | minute-only or seconds                                                          | Controls value precision and whether native time can represent it.          | Every presentation; native fallback follows `spec:AST-043`.                                  | minute-only                                                           | `component:DateTimeInput` | Stable     | Type-rejected.                                                                                                                     |
| Preset-time cadence     | omitted, `5`, `10`, `15`, `30`, or `60` minutes                                 | Adds a fine-pointer time listbox without restricting typed entry.           | Astryx pointer time field only.                                                              | omitted                                                               | `component:DateTimeInput` | Stable     | Type-rejected.                                                                                                                     |
| entry error behavior    | `complete`, `blur-or-enter`                                                     | When both segments reveal their own rejections.                             | Typed segments and native controls on every presentation.                                    | the nearest FormLayout's default, else `complete`                     | `spec:AST-117`            | Stable     | Type-rejected.                                                                                                                     |
| Calendar                | a `CalendarSystem` (`spec:AST-111` FR1)                                         | The calendar system the date segment shows dates in.                        | Every surface; a calendar other than `gregory` or `iso8601` replaces native controls (FR12). | the provider's resolved calendar, else `gregory` (`spec:AST-111` FR2) | `spec:AST-111`            | stable     | Resolves to `gregory`; a calendar that needs `Temporal` falls back to `gregory` where it is missing.                               |

### Contract block

This record's contract, in the vocabulary of `architecture:component-contracts`. `pnpm check:contracts` validates it.

```astryx
component: DateTimeInput
cites: [FR8, FR9, AR1, AR4, AV1, AV2, AV3, FR5, PR1, FR4]
outcome:
  role: text-box
  name: visible-label
  announces: [status]
  reachable: when-enabled
  sequential: choices
  states: [disabled, required, invalid, busy]
parts:
  root: {}
  label: {}
  segment row: {}
  date input: {}
  calendar icon: {}
  date picker: {}
  time input: {}
  clock icon: {}
  time options popover: {}
  time option: {}
  clear button: {}
  status message: {}
props:
  label: {type: string, required: true, doc: Label text.}
  isDisabled: {type: boolean, default: false, doc: Disable the input and picker.}
  value:
    type: named(ISODateTimeString:string)
    doc: Selected datetime in ISO 8601 format (YYYY-MM-DDTHH:MM or YYYY-MM-DDTHH:MM:SS).
  onChange:
    type: callback(named(ISODateTimeString:string))
    required: true
    doc: Callback invoked when the selected datetime changes.
  changeAction:
    type: callback(named(ISODateTimeString:string) awaitable)
    class: web
    doc: Async action fired after onChange.
  isLoading:
    type: boolean
    default: false
    doc: Whether the input is in a loading state.
  min:
    type: named(ISODateTimeString:string)
    doc: Minimum selectable datetime.
  max:
    type: named(ISODateTimeString:string)
    doc: Maximum selectable datetime.
  dateConstraints:
    type: list[function(host-data->boolean)]
    class: web
    doc: Array of custom constraint functions that disable specific dates.
  hasSeconds:
    type: boolean
    default: false
    doc: Include seconds in the time portion.
  hourFormat:
    type: named(DateTimeInputHourFormat:enum[12h,24h])
    default: the locale's hour cycle
    doc: Hour display format.
  timeIncrement:
    type: named(DateTimeInputTimeIncrement:number-set[1,5,10,15,30])
    default: 1
    doc: Minute step for arrow keys in Astryx's typed time field.
  timeOptionInterval:
    type: named(DateTimeInputTimeOptionInterval:number-set[5,10,15,30,60])
    doc: Minute cadence for the preset-time combobox on Astryx's fine-pointer time field.
  hasClear:
    type: boolean
    default: false
    doc: Shows a clear button when a datetime value is set.
  placeholder:
    type: string
    default: Select a date
    doc: Placeholder text shown in the date portion when no date is selected.
  calendar:
    type: named(CalendarSystem:enum[gregory,iso8601,buddhist,roc,japanese,persian,indian,hebrew,chinese,dangi,coptic,ethiopic,ethioaa,islamic-civil,islamic-tbla,islamic-umalqura])
    default: the InternationalizationProvider's calendar, else 'gregory'
    doc: The calendar the date segment reads and writes typed dates in, and the calendar its popover and bottom sheet show.
  timePlaceholder:
    type: string
    default: Select a time
    doc: Placeholder text shown in the time portion when no time is selected.
  timeLabel: {type: string, doc: Accessible label for the time portion.}
  size:
    type: named(DateTimeInputSize:enum[sm,md,lg])
    default: md
    doc: Size of the input control.
  onEntryErrorChange:
    type: callback(named(DateInputEntryError:record{kind:enum[unreadable,incomplete,nonexistent,outOfRange,unavailable],text:string,date?:named(ISODateString:string)}))
    class: web
    doc: Called each time the date segment's rejection of typed text changes, and with null when the rejection ends.
  entryErrorBehavior:
    type: named(EntryErrorBehavior:enum[complete,blur-or-enter])
    default: the nearest FormLayout's defaultEntryErrorBehavior, else 'complete'
    doc: 'When both segments show their own entry errors: a typed date or time the field rejects.'
  labelTooltip:
    type: string
    doc: Tooltip text displayed via an info icon at the end of the label.
  numberOfMonths:
    type: number-set[1,2]
    default: 1
    doc: Number of months displayed simultaneously in Astryx's pointer calendar popover.
  weekStartsOn:
    type: union[named(DayOfWeek:number-set[0,1,2,3,4,5,6]),named(DayOfWeekName:enum[sun,mon,tue,wed,thu,fri,sat])]
    default: 0
    doc: First day of week in Astryx calendars.
  presentation:
    type: enum[popover,bottom-sheet,native,adaptive-bottom-sheet,adaptive-native]
    default: adaptive-native
    doc: Which surfaces draw the date and time pickers.
  nativePicker:
    type: named(DateTimeInputNativePicker:enum[touch,always,never])
    default: touch
    doc: 'Deprecated: use presentation (''touch'' = ''adaptive-native'', ''always'' = ''native'', ''never'' = ''adaptive-bottom-sheet'').'
  _use: field
reads: {input-group: true, form-layout: true}
offers:
  text-entry:
    - physical-keys
    - scan-keyboard
    - touch-keyboard
    - dictation
    - character-wheel
    - handwriting
    - grid-keyboard
    - handoff
  date-pick:
    - date-scan
    - date-point
    - date-rotary
    - date-spoken
    - date-grid-keys
    - date-choices
uses:
  async-action:
    part: segment row
    bind: {}
  entry-error-mode:
    part: root
    bind: {}
  reason-tip:
    part: root
    bind: {isDisabled: prop.isDisabled, reason: prop.disabledMessage}
```

## Behavioral and layout contract

| ID   | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Basis                                                                                                   |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| FR1  | DateTimeInput MUST reflect one controlled date-time value across its visible segments and active picker, and MUST NOT reveal a competing selected date after the parent accepts a clear.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Public docs, controlled component seam, current source, focused tests                                   |
| FR2  | Every committed date or time change MUST emit one valid combined ISO date-time value; clearing MUST emit `undefined`; changing time while no date is committed MUST emit nothing.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Public types, docs, current source, focused tests                                                       |
| FR3  | `presentation`, deprecated `nativePicker`, precedence, pointer adaptation, forced surfaces, and per-segment native fallbacks MUST follow `spec:AST-043` FR1–FR4, except that a calendar other than `gregory` or `iso8601` replaces native surfaces as FR12 states. The touch date sheet's month heading and month-pane names follow `component:DateInput` FR6, and its weekday row follows `component:DateInput` FR19.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `spec:AST-043`                                                                                          |
| FR4  | When `changeAction` is present, every value-change path MUST call `onChange` first, show the proposed controlled value optimistically, and contribute to one busy state until the controlled value accepts or replaces it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | `family:input-fields/FR6`                                                                               |
| FR5  | The two pointer segments share one row while each retains its intrinsic basis; when the container is narrower, flex wrapping moves them into separate full-width rows. Each segment is the shared element height for its size, as a minimum that grows with a set text size under `spec:AST-102` FR4.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Public docs, current source, focused layout tests; `spec:AST-102` FR4                                   |
| FR6  | Date-time bounds and date constraints MUST prevent invalid commits. Native controls MAY receive platform hints, but JavaScript validation remains the final commit boundary; calendar-only options MAY be unavailable on native surfaces.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Public docs, current source, focused presentation tests                                                 |
| FR7  | A preset-time listbox MUST remain optional, preserve typed entry, expose one selected option independently from keyboard highlight, and limit offered values to the selected date's effective minimum and maximum. Time text and typed times MUST follow the active locale's digits, separator, and day-period words (`architecture:internationalization` INV1a, INV8). The hour format is `hourFormat` when set, else the provider locale's hour cycle; time text, preset options, and the stepped-time announcement come from the shared time formatter, and typed times parse the locale's digits, separators, and day-period words as well as English. Implementation gap: the typed time field commits as soon as a prefix parses. While open, the listbox stays open for a press on the time field or in the listbox and closes for a press elsewhere (`architecture:layer-runtime`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Public docs, current source, focused interaction tests; `architecture:internationalization` INV1a, INV8 |
| FR8  | Base props and `ref` MUST reach the date segment's input; a caller `aria-describedby` joins the component's own descriptions, and a caller DOM handler runs after the field's own handler. `container*` reaches the Field box and `control*` the segment row; root `xstyle`, `className`, and `style` are not accepted. `name` reaches the date segment's input, so a form posts its text, kept incomplete, nonexistent, or out-of-range date text included; while Enter or blur keeps unreadable date text (FR16), a hidden input carries `name` with the committed date as the segment shows it, and the input carries none, until the person edits the text or a new `value` or a pick replaces it; that kept text is not pending for FR10, so the next Enter with no edit submits a surrounding form (`spec:AST-118` FR4). The time segment takes no base props, so its text is not posted.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | `family:input-fields` FR10; `spec:AST-118` FR4; `DateTimeInput.fr10.test.tsx`                           |
| FR9  | A disabled field MUST keep both segments focusable with `aria-disabled` and no native `disabled`, block every value-changing path, keep the calendar button's tab stop, and paint the keyboard focus ring. Explicit `isLoading` makes every surface inert the same way; a pending `changeAction` does so only on the popover surface, and the bottom sheet and any field with a native date segment keep accepting edits. The busy start is announced once. Caller handlers on the date segment other than `onFocus` and `onBlur` do not run while disabled (`spec:AST-085` FR2). Implementation gap: a busy field that is not disabled takes the disabled paint (half opacity), on every surface while `isLoading` and on the popover while a `changeAction` is pending, against `spec:AST-085` FR6.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | `spec:AST-085` FR1, FR2, FR6; `spec:AST-086` FR8; current source and tests                              |
| FR10 | Enter in the date segment's text input commits typed text that has not been committed and is then held back, so a form never submits the value from before the commit. With no typed text pending, Enter is not prevented, so a form submits as it does from any text field, except on a disabled or busy field, where Enter does nothing (`spec:AST-085` FR2).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| FR11 | The pointer date segment follows `component:DateInput` FR20 for typed entry in the resolved calendar: it reads the dates `Intl.DateTimeFormat` writes for the locale and calendar, and in the Gregorian calendar, on Enter or blur, the known forms of `component:DateInput` FR20, which include a date the locale's field order lacks, such as `13/5/2026` in `en-US`, and a date with a time after it in the form FR20 reads, which is ignored and does not change the time segment, with a one- or three-digit year not a date, reads years of the calendar, rejects a date the calendar does not have without adjusting it, shows and announces an out-of-range error with the bounds in the calendar, fires `onChange` while typing only for complete input and at most once for each distinct date in one typing session, shows and announces each rejection once as DateInput does, and writes the committed date as `date_long` in the calendar (`spec:AST-111` FR9–FR13). Its Calendar shows the same calendar, and the combined value stays a Gregorian ISO date-time (`spec:AST-111` FR3). `onEntryErrorChange` reports the date segment's typed rejections as `component:DateInput` FR20 states, with `outOfRange` for a date before the date of `min` or after the date of `max`; with it, a caller `error` status with a message shows and announces in place of the segment's own messages (AR5). While a native date control shows, it takes no typed text, so kept typed text and its rejection wait for the typed field and the segment reports `null`. | `spec:AST-111` FR3, FR9–FR13; current source; calendar typed-entry tests                                |
| FR12 | With a calendar other than `gregory` or `iso8601`, every presentation that would show native controls — `adaptive-native`, the default, deprecated `touch` and `always`, and an explicit `native` — shows the Astryx popovers on a fine pointer and the bottom sheet on a coarse pointer, for the date and the time alike, because the native date control is Gregorian (`spec:AST-111` FR15). An explicit `native` also warns once in development. The bottom sheet's Date panel follows `component:DateInput` FR21: calendar months in six-row panes, the month wheel of the selected calendar year with leap months, the common counterpart on a year change, and year labels with their era; its date segment writes the date as `date_long` in the calendar (`spec:AST-111` FR16). The combined value stays a Gregorian ISO date-time (`spec:AST-111` FR3).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | `spec:AST-111` FR3, FR15, FR16; current source; calendar presentation and touch calendar tests          |
| FR13 | While disabled or busy, the date segment keeps or drops typed text as `component:DateInput` FR12 states, judging it on the next Enter or blur once editable.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `spec:AST-085` FR2; current source and tests                                                            |
| FR14 | Under a coarse primary pointer, the date sheet's month and year wheels MUST move a chosen date as `component:DateInput` FR23 does, keeping its time. Its minute wheel loops as `component:TimeInput` FR7 states: passing the seam keeps the hour.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `component:DateInput` FR23; UIDatePicker on the iOS 26.2 simulator                                      |
| FR15 | Both segments follow one `entryErrorBehavior` (`spec:AST-117` FR1, FR2). The date segment reveals its rejections, and reports them through `onEntryErrorChange`, as `component:DateInput` FR24 states. Under `'complete'` (`spec:AST-117` FR3), the time segment reveals its rejections when FR16 states. Under `'blur-or-enter'`, neither segment marks or announces a rejection while the person types; Enter or blur in a segment reveals its current rejection, its signals together and announced once, and keeps the entry as FR16 states (`spec:AST-117` FR4, FR5).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | `spec:AST-117` FR1–FR6; source and tests                                                                |
| FR16 | Both segments follow `spec:AST-118`. The date segment reveals and keeps its rejections as `component:DateInput` FR25 states. The time segment reveals and keeps its rejections as `component:TimeInput` FR14 states, against the bounds of its committed date, and a caller `error` status with a message shows in place of its message while a `warning` or `success` one never does, as `component:TimeInput` FR15 states (`spec:AST-118` FR1–FR7). Enter in the time segment commits its typed text and is not prevented beyond that, so a form submits; while its preset-time list is open, Enter picks the typed or highlighted time and does not submit (`spec:AST-118` FR9). When both segments hold a rejection, the field's status shows the date segment's message, which comes first; the time segment's rejection sets `aria-invalid` on its input and is announced once through the field's alert (`spec:AST-118` FR5).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | `spec:AST-118` FR1–FR7; proposal                                                                        |

### Allowed variation

- **AV1 — Surface.** The caller may force Astryx, native, or bottom-sheet surfaces,
  or choose an adaptive presentation within the current system-spec matrix.
- **AV2 — Date and time formatting.** Locale, hour format, seconds, week start,
  month count, and preset cadence may vary through their documented inputs.
- **AV3 — Optional field support.** Clear, loading, status, disabled reason,
  description, and label visibility may be omitted without changing value ownership.

### Representative states

| State                       | Required invariant                                                                                                                                                                                          | Allowed variation                          |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Empty                       | Both segments and every active picker expose no committed selection.                                                                                                                                        | Placeholder and selected surface.          |
| Date-time value             | Date segment, time segment, and active picker reflect the same committed value.                                                                                                                             | Locale, hour format, and time precision.   |
| Cleared after picker change | Closed field is empty and reopening the picker reveals no selected date or retained committed time.                                                                                                         | Picker focus date may remain navigational. |
| Busy                        | Proposed value remains visible; both editable segments expose busy. With explicit `isLoading`, mutation paths are unavailable on every surface; with a pending `changeAction`, only on the popover surface. | Explicit loading or pending action source. |
| Focusable disabled          | Both segments stay focusable with `aria-disabled` while every value-changing path stays blocked.                                                                                                            | Disabled-reason text.                      |
| Calendar                    | Every surface shows the resolved calendar, and native controls give way to the popovers or bottom sheet outside `gregory` and `iso8601`; the value stays Gregorian ISO.                                     | Calendar, locale, digits                   |

### Transformation and precedence order

- **ORD1 — Picker selection.** Resolve `presentation` before deprecated
  `nativePicker`; with a calendar other than `gregory` or `iso8601`, use
  `adaptive-bottom-sheet` in place of `native` and `adaptive-native` (FR12);
  apply pointer adaptation, then apply only the per-segment native fallbacks
  permitted by `spec:AST-043`.
- **ORD2 — Value mutation.** Validate the proposed segment value, combine it with
  its committed counterpart, call `onChange`, present the optimistic combined
  value, then run `changeAction` in a transition.

### Performance and resources

- **PR1 — Preset options.** The time listbox mounts option nodes only while open;
  omitted preset cadence leaves no listbox nodes or combobox semantics.

Current measurements belong in the audit record; this subsection owns only
durable constraints and their verification target.

## Accessibility contract

- **AR1 — Field naming.** The date segment is named by the field label; the time
  segment uses `timeLabel` or a localized label-derived fallback. Description,
  status, and disabled-reason text remain referenced from both segments.
- **AR2 — Picker semantics.** The Astryx date segment is a combobox controlling a
  dialog; the optional preset-time field is a combobox controlling one listbox.
  Omitted preset cadence leaves the time field without combobox semantics.
- **AR3 — Keyboard and focus.** Documented keyboard activation, date-popover
  dismissal, preset-time navigation, focus containment, and focus restoration
  remain operable on their active surfaces.
- **AR4 — Required, invalid, busy, and disabled.** Both editable segments expose
  applicable required, invalid, busy, and disabled states; a focusable disabled
  reason never re-enables mutation. A segment's invalid state follows FR15.
- **AR5 — Typed-date rejections and the calendar.** Unreadable text, a date the
  calendar does not have, and an out-of-range date each announce a different
  catalog message from the date segment, and each also shows it as the field's
  error status (FR16), in place of a caller `status` while the rejected text
  stays (`spec:AST-111` AR3). With `onEntryErrorChange`, a caller `error`
  status with a message shows and announces in place of the field's message,
  and a `warning` or `success` status never replaces a rejection, as
  `component:DateInput` AR3 states. The field status announces itself, and the
  date segment's alert carries only the rejection message that no status
  announces, so each message is announced once; a rejection that starts under
  an unchanged caller error message is announced once by that alert, as
  `component:DateInput` AR3 states.
  The pointer date segment's description names the calendar only when its
  resolved calendar differs from the provider's resolved calendar, else
  `gregory`, with `gregory` and `iso8601` as one calendar, both compared after the Gregorian fallback for a runtime without
  `Temporal`. With a calendar other than `gregory` or `iso8601` and no caller
  `placeholder`, the empty focused segment shows an example date in the
  calendar's numeric pattern; a caller `placeholder` shows in every state and
  replaces the hint. The example date is today when the field accepts it, else
  the nearest date it accepts (`spec:AST-111` AR2).

## Design relationships

| Anatomy or state     | Design requirement                                                 | Representation authority                        | Hierarchy role | Component contract |
| -------------------- | ------------------------------------------------------------------ | ----------------------------------------------- | -------------- | ------------------ |
| Segment row          | Groups the two bordered segments and wraps them as one layout row. | Current source and public docs                  | Prominent      | FR1, FR5           |
| Date segment         | Presents date text and access to the active date picker.           | Current source and public docs                  | Prominent      | FR1–FR3, AR1–AR3   |
| Time segment         | Presents time text and access to the active time surface.          | Current source and public docs                  | Prominent      | FR1–FR3, AR1–AR3   |
| Picker surfaces      | Collect date and time without becoming competing values.           | `spec:AST-043` and composed component contracts | Supporting     | FR1–FR3            |
| Busy/disabled/status | Uses shared input-family representations.                          | `family:input-fields`                           | Supporting     | FR4, AR4           |

The component implements design requirements without copying their rationale.
An unsettled representation remains a human decision; principles do not let an
agent invent the answer.

### Theming anatomy

<!-- anatomy-theming:v1 -->

```json
{
  "Label": {
    "delegatesTo": {"owner": "component:Field", "target": "field-label"}
  },
  "Segment row": {"target": "date-time-input"},
  "Date input": {"target": "date-time-input-date-segment"},
  "Calendar icon": {"target": "date-time-input-toggle-icon"},
  "Date picker": {
    "none": {
      "reason": "reachability-gap: Active picker paint is owned by Calendar, Popover, BottomSheet, or the browser-native control, so no single DateTimeInput target reaches every presentation."
    }
  },
  "Time input": {"target": "date-time-input-time-segment"},
  "Clock icon": {"target": "date-time-input-clock-icon"},
  "Time options popover": {"target": "date-time-input-time-listbox"},
  "Time option": {"target": "date-time-input-time-option"},
  "Clear button": {
    "delegatesTo": {"owner": "component:Field", "target": "input-clear-button"}
  },
  "Status message": {
    "delegatesTo": {"owner": "component:FieldStatus", "target": "field-status"}
  }
}
```

The calendar-toggle target reflects expanded or collapsed state. The time-options
listbox owns option rows through the `date-time-input-time-option` target; the
leading clock glyph uses `date-time-input-clock-icon`.

## Family and system relationships

- `family:input-fields` owns shared field sizing, end-control geometry, loading,
  optimistic change actions, status placement, disabled reasons, and iOS text-entry
  focus-zoom behavior.
- `family:overlay-dismissal` owns the Popover and BottomSheet dismissal stack.
- `architecture:component-theming-surface` owns target admission, state
  reflection, and anatomy mapping.
- `spec:AST-043` owns picker-presentation values, defaults, precedence,
  compatibility mapping, forced surfaces, and native fallback rules.
- `spec:AST-111` owns calendar selection, Gregorian ISO values, the `Temporal`
  boundary, typed entry, and presentations in a calendar; FR11, FR12, and AR5
  project its FR3, FR9–FR13, FR15, FR16, AR2, and AR3 through
  `component:DateInput` FR20 and FR21.
- `spec:AST-117` owns entry error behavior; FR15 projects its FR1–FR6, the date
  segment through `component:DateInput` FR24.
- `spec:AST-118` owns rejected-entry feedback; FR16 projects its FR1–FR7, the
  date segment through `component:DateInput` FR25.

### `spec:AST-013` FR12 exception — calendars that need `Temporal`

- **Capability:** typed date entry, committed date text, and the bottom sheet's
  Date panel in calendars other than the Gregorian, Buddhist, Minguo, and
  Japanese calendars, which need the runtime's `Temporal`.
- **Reduction:** where `Temporal` is missing, as in Safari on macOS and iOS, the
  date segment reads, writes, and shows Gregorian dates, its presentations
  resolve as they do for `gregory`, and it warns once in development, naming a
  polyfill (`spec:AST-111` FR5). An application that loads a `Temporal` polyfill
  gets the full calendar. When a server and a browser use implementations of the
  Chinese or Dangi calendar that disagree on a month start, React renders the
  differing text again on the client (`spec:AST-111` FR19).
- **Preserved obligations:** `spec:AST-013` FR7 and FR8, and FR9 outside that
  case of the Chinese and Dangi calendars. The Gregorian date and time segments
  keep every interaction, label, and announcement, and Buddhist, Minguo, and
  Japanese entry works without `Temporal`.
- **Evidence:** real Chromium and Firefox typing in calendar fields with native
  `Temporal`, with `Temporal` removed and a polyfill loaded, and with
  `Temporal` removed and no polyfill, through the shared DateInput field; the
  shared bottom sheet in real Chromium, Firefox, and WebKit in the same three
  modes.
- **Owner:** `nynexman4464`.
- **Review condition:** Safari ships `Temporal`.

## Verification map

| Contract            | Verification                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Representative states                                                                                                                     | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Audit section                     |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| FR1–FR2             | `DateTimeInput.test.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | empty, calendar selection, typed date/time, clear                                                                                         | A stale Calendar selection, partial output, or invalid mutation makes a public-state test fail.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | `audit:DateTimeInput/behavior`    |
| FR3, FR6            | `Presentation.test.tsx`, `NativePickerSegments.test.tsx`, `DateTimeInputTouch.test.tsx` (including "labels the date sheet columns in %s with the Calendar header names" for `en-US`, `pt-PT`, and `id-ID`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | forced, adaptive, legacy, native fallback, constrained commit                                                                             | A substituted surface, precedence drift, or invalid commit makes a presentation test fail.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | `audit:DateTimeInput/surfaces`    |
| FR4, FR9, AR4       | `DateTimeInput.test.tsx`, `DateTimeInputTouch.test.tsx`; `DateTimeInput.fr10.test.tsx` caller handlers while disabled, on each surface; `BusyOwnerAnnouncement.test.tsx` DateTimeInput case                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | pending, loading, disabled reason                                                                                                         | Mutation during busy/disabled state, a caller handler other than focus and blur running while disabled, or stale optimistic output makes a state test fail.                                                                                                                                                                                                                                                                                                                                                                                                                                         | `audit:DateTimeInput/state`       |
| FR5                 | `DateTimeInput.test.tsx`; `DateTimeFieldsTextGrowth.a11y.chromium.spec.ts` (height per size at the default text size, and growth that holds the text line at 200%)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | intrinsic row, narrow-container wrap classes                                                                                              | Removing the intrinsic basis or wrap styles makes the class-level layout assertions fail; rendered geometry remains review evidence. A field off its size at the default text size, or one that cuts its line at 200%, fails.                                                                                                                                                                                                                                                                                                                                                                       | `audit:DateTimeInput/layout`      |
| FR7, AR1–AR3        | `DateTimeInput.test.tsx`, `DateTimeInputTouch.test.tsx`; `DateTimeInput.test.tsx` "keeps the time list open on a press in the time input, closes it on a press elsewhere" and "opens on the first pointer click when React owns the document root"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | popovers, time options, keyboard/focus                                                                                                    | Wrong role, name, state, keyboard behavior, or focus behavior makes a focused interaction test fail. A provider-locale test asserts the closed time text follows the locale's hour cycle and day period; the shared formatter's tests cover parsing.                                                                                                                                                                                                                                                                                                                                                | `audit:DateTimeInput/interaction` |
| FR8                 | `DateTimeInput.fr10.test.tsx`; `DateTimeInput.test.tsx` "posts the committed date from a hidden input while Enter keeps unreadable text, and lets the next Enter submit"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | each surface; caller id, describedby, onClick, onKeyDown                                                                                  | A base prop off the date input, a dropped caller description, or styling on the wrong part fails.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `audit:DateTimeInput/api`         |
| FR10                | `DateTimeInput.test.tsx` "Enter in the date segment submits the form when nothing is typed, and commits typed text without submitting" "Enter on a disabled field does not submit the form" and "Enter on a busy field does not submit the form"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Nothing typed; typed text; disabled; busy (`isLoading`)                                                                                   | An Enter that is prevented with nothing typed, or that submits before typed text commits, fails.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | —                                 |
| FR11, AR5           | `DateTimeInput.calendar.test.tsx` ("reports one Persian date typed in Persian digits, only when complete", "writes the committed date in the calendar", "rejects a date the calendar does not have and names the calendar", "shows an out-of-range error with the bounds in the calendar", "names the calendar and shows the hint when focused and empty", "shows a caller placeholder instead of the format hint", "names no calendar when the field uses the provider calendar", "names the Gregorian calendar inside a Persian provider", "commits Gregorian text that only parseDateInput reads on blur", "keeps text that no known form reads as a date", "commits a day-first date that does not exist month-first, on blur only", "fires once for a day-first Gregorian date typed one key at a time"); the parser and round-trip suites under `component:DateInput` FR20; `DateTimeInput.test.tsx` `onEntryErrorChange` cases ("reports the date segment rejection kinds, with the date for a date out of range", "reports the end of a rejection that a new max or disabling causes, and no repeat", "with the callback, shows and announces the app error once, in place of the field message", "with the callback, a warning status never replaces a rejection", "without the callback, the rejection replaces an error status as it always has", "never reports from the native pickers or the bottom sheet, and keeps the prop off the DOM", "announces an unchanged app error once through the date alert when a rejection starts", "reports null when a %s presentation takes over during a rejection" for `native` and `bottom-sheet`) | Persian digits, Hebrew leap year, Japanese era bound, Gregorian day-first typing, a caller `status` with and without `onEntryErrorChange` | A typed date reported before it is complete, an adjusted date, a shared rejection message, a hint that replaces a caller placeholder, a calendar description that is missing or that repeats the provider's calendar, a non-ISO value, an `onEntryErrorChange` report that is missing or repeats an unchanged rejection, or a field message shown or announced in place of a winning app error fails. Evidence gap: no real-browser run drives the DateTimeInput date segment in a calendar other than Gregorian; `DateInputRejectedEntry.interaction.browser.spec.ts` drives its rejected entries. | `audit:DateTimeInput/behavior`    |
| FR12                | `DateInput.calendarPresentation.test.tsx` DateTimeInput cases (every presentation and deprecated `nativePicker` value in Gregorian and Persian on fine and coarse pointers; "warns once when an explicit native cannot show the calendar"; "writes the sheet date segment in %s %s with its era" for `en` and `fa-IR` Persian and `th-TH` Buddhist); `DateInputTouch.calendar.test.tsx` "shows Persian months and the date in the calendar"; `DateInput.noTemporal.test.tsx` "shows a Persian DateTimeInput as Gregorian native controls"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Persian on fine and coarse pointers, explicit `native`, no `Temporal`                                                                     | A native date or time control for a non-Gregorian calendar, a missing warning for an explicit `native`, or a Date panel in another calendar, fails                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `audit:DateTimeInput/surfaces`    |
| FR13                | `DateTimeInput.test.tsx` "typed text while the field is disabled or busy" cases                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Loading, disabled, and saves; unfinished, valid, reported, rejected, new `value`                                                          | A commit, `onChange`, reset, or rejection while disabled or busy, a rejection that does not return once editable, typed text that outlives a new `value`, or reported text that outlives the lock fails.                                                                                                                                                                                                                                                                                                                                                                                            | `audit:DateTimeInput/state`       |
| FR14                | `DateTimeInputTouch.test.tsx` "under a finger: moves the chosen date with the month wheel, keeping the day and the time", "under a finger: a date the month wheel moves runs changeAction after onChange, shows at once, and is busy until it settles (family:input-fields FR6)", "under a finger: opening the month/year wheels on a date outside the range changes nothing", "under a finger: keeps a date a custom constraint refuses, while the calendar moves"; "keeps the hour and the date as the minute wheel passes its seam at 11:59 PM"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | A month turn with a time; a pending Action; opened out of range; a refused date                                                           | A wheel that drops the time, leaves the date behind, changes the value on opening, or chooses a refused date fails.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | `audit:DateTimeInput/surfaces`    |
| FR15                | `DateTimeInput.test.tsx` "DateTimeInput entryErrorBehavior" cases ("under blur-or-enter, shows no sign of a complete time before the minimum while typing, and every sign together, announced once, at %s", "with entryErrorBehavior %s, shows a complete time before the minimum and a nonexistent date while typing", "under blur-or-enter, holds a nonexistent date and its onEntryErrorChange report until %s, and reports null at once when it clears", "under blur-or-enter, holds a native time before the minimum until %s, keeps it through a still-wrong edit, and clears it at once"); `FormLayout.test.tsx` "holds the time rejections of TimeInput and DateTimeInput under a blur-or-enter default"; `DateInputRejectedEntry.interaction.browser.spec.ts` date segment "under blur-or-enter" cases                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Rejected dates and times; each value; Enter and blur                                                                                      | A signal before commit under `'blur-or-enter'`, a lone signal, an unannounced revert, or a change under `'complete'` fails.                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `audit:DateTimeInput/behavior`    |
| FR16                | `DateTimeInput.test.tsx` "DateTimeInput date segment rejected entries" cases ("shows unreadable date text at blur, in place of a caller status, and announces it once", "shows the date message when both segments hold a rejection", "keeps a refused native date shown after blur restores the committed date, until an accepted date", "with onEntryErrorChange, shows a caller error message in place of a refused native date", "keeps unreadable date text and its message when the caller restores its value at the %s that keeps it") and "keeps unreadable date text on blur without committing it"; `NativePickerSegments.test.tsx` "refuses a custom date constraint and announces the rejection" and "keeps a rejected date shown after the picker closes, and the same date adds none"; `DateInputRejectedEntry.interaction.browser.spec.ts` date segment cases in Chromium, Firefox, and WebKit (typed only); `DateTimeInput.test.tsx` "time segment rejected entries" cases (completion, Enter in a form with the preset-time list open and shut, both segments, caller status, a caller that restores its value at Enter or blur, disabled, `name`, native time)                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Unfinished, unreadable, out-of-range entries; Enter in a form, list open or shut                                                          | A mark while unfinished, a complete rejection that waits, a reverted entry, a lone signal, or a closed time field that blocks a form's submission fails.                                                                                                                                                                                                                                                                                                                                                                                                                                            | `audit:DateTimeInput/behavior`    |
| Theming anatomy map | `scripts/check-knowledge.mjs`, `themingTargets.test.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | root, segments, icons, listbox, options                                                                                                   | Missing, undocumented, or wrongly placed targets fail knowledge or target checks.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `audit:DateTimeInput/theming`     |

## Current-state impact

- **Typed-time prefix commits (FR7).** The typed time field commits a parsed
  prefix, so a typed time can commit a different time, against
  `architecture:internationalization` INV8.
- **Busy paint (FR9).** A busy field that is not disabled takes the disabled
  half-opacity paint, against `spec:AST-085` FR6.

## Decision log

No component-local decision. Cross-component picker decisions live in
`spec:AST-043`.

## Open questions

- **OQ1 — A caller value that is not a date-time.** A `value` whose date does
  not exist (`2026-02-30T14:30`, `2026-13-01T10:00`) shows as no value, the
  same as `undefined`, in every presentation, and the field does not throw;
  such a `min` or `max` string is no bound. A string whose date part is not
  `YYYY-MM-DD`, such as a five-digit year, reads the same way. A `value` whose
  date exists and whose time does not parse (`2026-01-01T25:00`) shows its
  date and no time. Open:
  whether Astryx also exports a validating constructor for
  `ISODateTimeString`, or this reading is the whole answer.

## Content boundary

This file does not duplicate consumer prop tables or examples, current audit
results, implementation steps, Calendar/Field/layer contracts, or the
picker-presentation system specification.
