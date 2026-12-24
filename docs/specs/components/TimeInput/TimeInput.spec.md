---
schema_version: 3
template_version: 7
kind: component
id: component:TimeInput
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-10-27
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, theming, accessibility]
verified_by:
  [
    packages/core/src/TimeInput/TimeInput.test.tsx,
    packages/core/src/TimeInput/NativeTimeInput.test.tsx,
    packages/core/src/TimeInput/Presentation.test.tsx,
    packages/core/src/TimeInput/TimeInput.fr10.test.tsx,
    packages/core/src/InputGroup/InputGroup.test.tsx,
    packages/core/src/TimeInput/__tests__/TimeInputAudit.a11y.chromium.spec.ts,
  ]
modules: []
families: [family:input-fields]
design_specs: [design:reduced-motion]
architecture:
  [
    architecture:component-size-cascade,
    architecture:component-theming-surface,
    architecture:interaction-modality,
    architecture:internationalization,
    architecture:public-component-api,
  ]
contributing: []
system_specs:
  [
    spec:AST-043,
    spec:AST-085,
    spec:AST-086,
    spec:AST-102,
    spec:AST-117,
    spec:AST-118,
    spec:AST-085/FR1,
    spec:AST-085/FR2,
    spec:AST-086/FR8,
    spec:AST-043/FR1,
    spec:AST-043/FR3,
    spec:AST-043/FR2,
  ]
---

# TimeInput component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | The Hour format default is the provider locale's hour cycle, not a fixed `12h`; `entryErrorBehavior` (FR13, `spec:AST-117`) and the optional `onEntryErrorChange` with its `TimeInputEntryError` type are additive. TimeInput takes an ISO time `value`, `onChange`, `changeAction`, `isLoading`, `min`, `max`, `hasSeconds`, `hourFormat`, `entryErrorBehavior`, `onEntryErrorChange`, `increment`, `hasClear`, `presentation` (and deprecated `nativePicker`), Field props, size, status, and the input-family part props.                                                 |
| Behavior                | `presentation` picks the surface: a typed field, the browser time picker, or bottom-sheet wheels, each committing ISO times inside the range through `onChange` and an optional `changeAction`.                                                                                                                                                                                                                                                                                                                                                                              |
| End-user impact         | Desktop users type times in many forms and step with arrows; touch users get the OS picker by default. Keyboard and screen-reader users can reach a disabled field and hear stepped times; a rejected entry shows a message and is announced, never while unfinished.                                                                                                                                                                                                                                                                                                        |
| Builder impact          | A caller that relied on the `12h` default under a 24-hour locale passes `hourFormat="12h"` to keep twelve-hour text. A per-user 12/24-hour preference goes on the provider locale as a `-u-hc-` extension (`en-US-u-hc-h23`) rather than on each field.                                                                                                                                                                                                                                                                                                                      |
| Compatibility/readiness | The `hourFormat` default is the provider locale's hour cycle, which is `12h` for `en`/`en-US` and with no provider; every other released default, API, and DOM shape holds. The clear and Save buttons scale under reduced motion, the grouped sheet field is unnamed by its own label, a focused clear button drops focus when disabled, the sheet surface is pointer-only, the sheet and native surfaces drop focus on clear, the sheet's hour, minute, and second wheels use ASCII digits, and typed parsing commits prefixes; all are listed under Current-state impact. |
| Review checks           | Reject a surface other than the one `presentation` names, a commit outside `min`/`max`, an Action skipped by clear, a disabled field that leaves the tab order or changes value, `nativePicker` winning over `presentation`, or a rejection revealed before commit under `'blur-or-enter'`.                                                                                                                                                                                                                                                                                  |
| Governing rules         | `spec:AST-043` FR1–FR4; `family:input-fields` FR3–FR6, FR8–FR11; `spec:AST-085` FR1, FR2, FR4, FR6; `spec:AST-086` FR3, FR4, FR8; `architecture:internationalization` INV1a, INV8; `design:reduced-motion` DR1; `architecture:interaction-modality` INV4.                                                                                                                                                                                                                                                                                                                    |

This table is a review projection; the body below is authoritative.

## Intent

TimeInput collects one time of day as an ISO string. It owns time parsing,
range checks, arrow-key stepping, the choice among typed, native, and sheet
surfaces under `spec:AST-043`, and its adaptation to Field and InputGroup
under `family:input-fields`. Consumer usage lives in `TimeInput.doc.mjs`.

## Compatibility and migration

- Released default preserved: `no` for `hourFormat`, which follows the
  provider locale's hour cycle (`12h` for `en` and `en-US`, the released
  default with no provider); `yes` for `presentation="adaptive-native"`,
  `increment={1}`, no seconds, no clear, `size="md"`, `statusVariant="attached"`
- Compatibility class: default change for non-English-US locales; no public
  prop, type, export, or DOM change other than the additive
  `entryErrorBehavior`, whose default, `'complete'`, is the shipped behavior
  (FR13, `spec:AST-117`), and the optional `onEntryErrorChange`; an unfinished
  draft shows no rejection, a rejected draft stays on blur, Enter is a commit
  that still submits a form, and a rejection shows a message (FR14, FR15): an
  accessibility behavior fix that ships in a patch (`spec:AST-017` FR53,
  `spec:AST-118`)
- Controlled/uncontrolled behavior: controlled; `value` is an ISO time or
  `undefined`, and the field shows an optimistic value only while a
  `changeAction` is pending
- Migration decision: `nativePicker` stays as the deprecated mapping in
  `spec:AST-043` FR3

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- Surface selection and its fallbacks.
- The typed field: parsing, draft, commit, invalid-entry announcement, and
  arrow-key stepping with its announcement.
- The internal hook `useTypedTime`
  (`packages/core/src/TimeInput/useTypedTime.ts`). It owns the typed draft, its point of completion, its commit at Enter and
  blur, the kept draft and the form value it posts, and the rejection of the
  native time control (FR11, FR14). DateTimeInput's time segment uses it,
  because `component:DateTimeInput` FR16 gives the segment FR14's rules, as it
  uses the native time control. The family hook `useEntryErrorReport` owns
  only the status, alert, and report of a rejection, and `useTypedDate` reads
  dates, so neither holds the time rules.
- The native time control's integration and the bottom-sheet time wheels.
- The change and Action pipeline, busy state, and clear.
- Disabled and disabled-reason behavior; the `time-input` target; its grouped
  adaptation.
- Marking its frame on each surface (pointer, touch sheet and native) for the touch press check. TimeInput writes the private
  attribute `data-astryx-field-frame` only through its owner module,
  `packages/core/src/privateAttributes/fieldFrame.stylex.ts`
  (`architecture:public-component-api` INV23). The press check reads the mark
  and measures the frame as the entry's visible box (`spec:AST-094` FR42).

**Does not own / non-goals**

- Label, description, status message placement, label tooltip, and `width` —
  owned by Field under `family:input-fields` (shared owner section).
- The browser time picker's own interface — owned by the platform.
- BottomSheet hosting — owned by `component:BottomSheet`; the sheet wheels'
  rest, motion, scroll input, and look — owned by `component:DateInput` (FR13–FR15,
  DEC-1, DEC-2).
- Combined date and time — owned by DateTimeInput.
- Read-only — not provided.

## Public concepts

| Concept              | Closed values or states                                                                       | Meaning                              | Availability by variant/orientation/state                                                                                              | Default                                                                     | Owner                 | Stability  | Invalid-value behavior                                                                                                                       |
| -------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | --------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Presentation         | `text-input`, `popover`, `bottom-sheet`, `native`, `adaptive-bottom-sheet`, `adaptive-native` | Which surface selects the time.      | Always.                                                                                                                                | `adaptive-native`                                                           | `spec:AST-043`        | Stable     | TypeScript rejects other values.                                                                                                             |
| Native picker        | `touch`, `always`, `never` (deprecated)                                                       | Released surface selector.           | Ignored when `presentation` is set.                                                                                                    | unset                                                                       | `spec:AST-043`        | Deprecated | A development warning names the replacement.                                                                                                 |
| Hour format          | `12h`, `24h`                                                                                  | Display and wheel hour format.       | Typed, native (resting text), and sheet surfaces.                                                                                      | The provider locale's hour cycle, including a `-u-hc-` extension on its tag | `component:TimeInput` | Stable     | TypeScript rejects other values.                                                                                                             |
| Seconds              | off, on                                                                                       | Whether values carry seconds.        | Typed and sheet surfaces; keeps adaptive and legacy native off. A forced native surface ignores it and commits hours and minutes only. | off                                                                         | `component:TimeInput` | Stable     | Not applicable.                                                                                                                              |
| Increment            | whole minutes                                                                                 | Arrow-key step.                      | Typed surface; not 1 keeps adaptive and legacy native off.                                                                             | `1`                                                                         | `component:TimeInput` | Stable     | A fractional increment steps by nothing: an arrow key re-commits and announces `value`, or commits the current time when the field is empty. |
| Range                | `min`, `max` ISO times                                                                        | Inclusive allowed times.             | Every surface.                                                                                                                         | unbounded                                                                   | `component:TimeInput` | Stable     | Out-of-range entries do not commit.                                                                                                          |
| entry error behavior | `complete`, `blur-or-enter`                                                                   | When its own rejections show.        | Typed and native surfaces.                                                                                                             | the nearest FormLayout's default, else `complete`                           | `spec:AST-117`        | Stable     | TypeScript rejects other values.                                                                                                             |
| Entry error          | `TimeInputEntryError`                                                                         | The revealed rejection, for the app. | Typed field, through `onEntryErrorChange`.                                                                                             | `null`                                                                      | `spec:AST-118`        | Proposed   | Kinds: `unreadable`, `outOfRange`.                                                                                                           |
| Busy                 | idle, busy                                                                                    | The value is loading or being saved. | `isLoading`, or while a `changeAction` is pending.                                                                                     | idle                                                                        | `family:input-fields` | Stable     | Not applicable.                                                                                                                              |

### Contract block

This record's contract, in the vocabulary of `architecture:component-contracts`. `pnpm check:contracts` validates it.

```astryx
component: TimeInput
cites: [FR9, FR10, AR1, AR3, AV1, FR11, PR1, FR2, ORD2, FR13]
outcome:
  role: text-box
  name: visible-label
  announces: [status]
  reachable: when-enabled
  sequential: choices
  states: [disabled, required, invalid, busy]
parts:
  root: {}
  clock icon: {}
  time control: {}
  clear button: {}
  status icon: {}
  spinner: {}
props:
  label:
    type: string
    required: true
    doc: Label text for the input (required for accessibility).
  isDisabled:
    type: boolean
    default: false
    doc: Disables the input and suppresses interactions.
  value:
    type: named(ISOTimeString:string)
    doc: Controlled time value in ISO format (HH:MM or HH:MM:SS).
  onChange:
    type: callback(named(ISOTimeString:string))
    doc: Callback fired when the time changes.
  changeAction:
    type: callback(named(ISOTimeString:string) awaitable)
    class: web
    doc: Async action fired after onChange.
  isLoading:
    type: boolean
    default: false
    doc: Puts the input into a loading state, displaying a spinner.
  min:
    type: named(ISOTimeString:string)
    doc: Minimum selectable time in ISO format.
  max:
    type: named(ISOTimeString:string)
    doc: Maximum selectable time in ISO format.
  hasSeconds:
    type: boolean
    default: false
    doc: Includes seconds in the time display and parsing.
  hasClear:
    type: boolean
    default: false
    doc: Shows a clear button when a value is set and the input is not disabled.
  hourFormat:
    type: named(TimeInputHourFormat:enum[12h,24h])
    default: the locale's hour cycle
    doc: Controls the display format.
  increment:
    type: number
    default: 1
    doc: Number of minutes to add or subtract when the user presses the up or down arrow key.
  presentation:
    type: named(TimeInputPresentation:named(InputPresentation:enum[text-input,popover,bottom-sheet,native,adaptive-bottom-sheet,adaptive-native]))
    default: adaptive-native
    doc: Which surface selects the time.
  nativePicker:
    type: named(TimeInputNativePicker:enum[touch,always,never])
    default: touch
    doc: 'Deprecated: use presentation (''touch'' = ''adaptive-native'', ''always'' = ''native'', ''never'' = ''text-input'').'
  placeholder:
    type: string
    default: Select a time
    doc: Placeholder text shown when no time is selected.
  size:
    type: enum[sm,md,lg]
    default: md
    doc: Controls the height of the input element.
  onEntryErrorChange:
    type: callback(named(TimeInputEntryError:record{kind:enum[unreadable,outOfRange],text:string,value?:named(ISOTimeString:string)}))
    class: web
    doc: Called each time the field's rejection of typed text changes, and with null when the rejection ends.
  entryErrorBehavior:
    type: named(EntryErrorBehavior:enum[complete,blur-or-enter])
    default: the nearest FormLayout's defaultEntryErrorBehavior, else 'complete'
    doc: 'When the field shows its own entry error: a typed time it rejects, as onEntryErrorChange reports it, or a native edit outside min or max.'
  statusVariant:
    type: open-enum[tooltip,attached,detached]
    default: attached
    doc: How the status message is placed relative to the input.
  labelTooltip:
    type: string
    doc: Tooltip text rendered as an info icon at the end of the label row.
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
uses:
  async-action:
    part: time control
    bind: {}
  entry-error-mode:
    part: root
    bind: {}
  time-reveal:
    part: time control
    bind: {}
  reason-tip:
    part: root
    bind: {isDisabled: prop.isDisabled, reason: prop.disabledMessage}
```

### Time reveal module block

The behavior this component composes, in the vocabulary of `architecture:component-contracts`: the ports its contract binds and the host events the module takes. Only this component uses it.

```astryx
module: time-reveal
ports: {}
```

## Behavioral and layout contract

| ID   | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Basis                                                                                                                                                                                                                                    |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1  | Surface by `presentation` and pointer: `text-input` and `popover` → typed field; `bottom-sheet` → sheet; `native` → native picker on every pointer with no fallback; `adaptive-bottom-sheet` → typed on a fine pointer, sheet on a coarse one; `adaptive-native` → typed on a fine pointer, native on a coarse one, falling back to the typed field when `hasSeconds` or `increment` is not 1. Deprecated `nativePicker` maps `touch` → `adaptive-native`, `always` → native with the same fallbacks, `never` → `text-input`; `presentation` wins when both are set.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | `spec:AST-043` FR1–FR4; current tests                                                                                                                                                                                                    |
| FR2  | Every surface reports changes as `onChange(isoTime \| undefined)` and then, when supplied, `changeAction` in a transition; while the Action is pending the field shows the proposed value; while `isLoading` or while the shown value differs from `value`, it sets `aria-busy`, shows a decorative Spinner, and announces the busy start once; once the Action settles the field shows `value`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `family:input-fields` FR5, FR6; `spec:AST-086` FR8; current source                                                                                                                                                                       |
| FR3  | Typed field: a native text input with a leading clock icon. Typing keeps a draft and commits as soon as the draft parses to an in-range time different from `value`. On blur an empty draft commits `undefined` (when a value exists), a valid draft commits if changed, and an invalid draft stays in the field and shows its rejection as FR14 states. Typed times MUST parse in the active locale, and a commit MUST reflect the whole typed time (`architecture:internationalization` INV8). The parser reads the locale's digits, hour-minute and minute-second separators, and day-period words on either side of the time, plus English day periods, `:`, and ASCII digits in every locale, so every time FR5 displays reads back as itself. Implementation gap: it commits as soon as a prefix parses: typing "2.30pm" under `en` commits 02:00 from "2" and keeps it on blur.                                                                                                                                                                                                                                                                                                                                                              | `spec:AST-086` FR3; current tests; `architecture:internationalization` INV8                                                                                                                                                              |
| FR4  | Typed field: ArrowUp and ArrowDown step by `increment` minutes from `value`, or from the current time when empty, commit only when the result is in range, and announce the new time politely (in FR5's display text for the field's hour format). Arrow keys that belong to an IME composition do nothing. The shown text MUST match the committed and announced time.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Current tests                                                                                                                                                                                                                            |
| FR5  | Typed field: the value shows as 12-hour or 24-hour text, with seconds when `hasSeconds`. The hour format is `hourFormat` when set, else the provider locale's hour cycle (`h11`/`h12` → 12-hour, `h23`/`h24` → 24-hour), so a `-u-hc-` extension on the provider tag carries an app's per-user preference. Every surface receives the same resolved hour format. While focused, enabled, and empty, the placeholder becomes the catalog format hint for that hour format; otherwise it is `placeholder` or the localized default. The placeholder follows a change of `isDisabled` while the field has focus. On every surface, time text MUST use the locale's digits, separator, and (for twelve-hour text) day-period words (`architecture:internationalization` INV1a, INV8): the typed, native resting, and sheet field text and the stepped announcement come from the shared time formatter. A locale whose twelve-hour reading writes 02:00 and 14:00 alike (no day period) gets English twelve-hour text. Implementation gap: the sheet's hour, minute, and second wheel options use ASCII digits; the sheet's AM/PM wheel uses the catalog's day-period words.                                                                            | `architecture:internationalization`; current tests                                                                                                                                                                                       |
| FR6  | Native surface: an `<input type="time">` the platform picks with, plus a clock button labelled with the localized open-picker phrase. Native edits outside `min`/`max` do not commit; they show their rejection as FR14 states. A pending Action keeps the picker enabled. Clearing does not refocus or reopen the picker.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | `spec:AST-043` FR2; current tests                                                                                                                                                                                                        |
| FR7  | Sheet surface: a read-only combobox (`aria-haspopup="dialog"`, `aria-expanded`) that opens a BottomSheet of hour, minute, optional second, and (12-hour) meridiem wheels when tapped. Wheel options outside the range are disabled; each wheel change clamps to the range and commits. Under a coarse primary pointer, in 12-hour time, the meridiem wheel MUST follow the hour wheel. Under a coarse primary pointer, the minute wheel loops: past 59 comes 00, and, as in UIDatePicker, passing the seam keeps the hour. Home, End and a click on a minute never pass the seam. On the non-looping hour column, 12 counts as next to 1. Moving between 12 and 1–6 keeps the half of the day; any other move flips it when it passes between 11 and 12, and the meridiem wheel turns onto the new half (`component:DateInput` FR14). Under a fine pointer each wheel changes only its own part of the time. `isLoading` makes the sheet field inert as well as busy. The wheels MUST be reachable by keyboard (`architecture:interaction-modality` INV4). Implementation gap: Enter, Space, ArrowDown, and Alt+ArrowDown do not open the sheet, and the clock button is out of the tab order, so keyboard users cannot set a time on this surface. | `spec:AST-043` DEC-3; current source and tests; `architecture:interaction-modality` INV4; UIDatePicker on the iOS 26.2 simulator, its minute wheel keeping the hour (`wheels.minuteSeamKeepsHour`); `component:DateInput` FR14 and DEC-3 |
| FR8  | With `hasClear`, a clear button shows while a value is shown and the field is editable. It commits `undefined` through FR2's pipeline, including `changeAction`. On the typed surface it then focuses the input (keyboard: at once; pointer: on the next frame without scrolling). Implementation gap: on the sheet surface, and on the native surface (which does not refocus so the picker does not reopen), it moves focus nowhere, so a keyboard clear leaves focus on the document body. The clear button, and the sheet's Save button, are `component:Button`s, so their press scale MUST NOT apply under reduced motion (`design:reduced-motion` DR1). Implementation gap: both still scale under reduced motion.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `family:input-fields` FR6, FR11; current tests                                                                                                                                                                                           |
| FR9  | TimeInput is disabled when its own `isDisabled` or an enclosing InputGroup's `isDisabled` is true; an enabled group never re-enables a field that disables itself (`spec:AST-085` FR7). Disabled, on every surface: `aria-disabled="true"` on the focusable control, a kept tab stop, no value change by typing, arrows, the picker, or the wheels, a dropped draft, no caller `onClick`, Enter cancelled, the clear button hidden, the control dimmed, and a keyboard focus ring. With `disabledMessage`, a reason tooltip opens on hover and keyboard focus and describes the control. Caller handlers other than `onFocus` and `onBlur` do not run while disabled, on every surface (`spec:AST-085` FR2). Implementation gap: when a focused clear button disappears because the field becomes disabled, focus falls to the document body; no destination is named (`spec:AST-085` FR4).                                                                                                                                                                                                                                                                                                                                                         | `spec:AST-085` FR1, FR2, FR6; `family:input-fields` FR4; current tests                                                                                                                                                                   |
| FR10 | Inside InputGroup there is no Field. On the typed and native surfaces, a visually hidden label, description, and status message inside the control name and describe it, the local status icon is suppressed, and a status message is announced through the shared channel (assertive for errors, polite otherwise) when it appears. The sheet surface MUST be named and described the same way. Implementation gap: the grouped sheet field renders no hidden label, description, or status node, so it is named only by the group label, its description and status ids resolve to nothing, and its own status message is not announced (the group's status still describes it). With every `statusVariant`, including `tooltip`, the hidden status message describes the grouped typed and native fields.                                                                                                                                                                                                                                                                                                                                                                                                                                        | `family:input-fields` FR3; `spec:AST-086`; current tests                                                                                                                                                                                 |
| FR11 | Base props reach the semantic control; a caller DOM handler runs after the component's own handler for the same event and cannot cancel built-in behavior. A caller `aria-labelledby` is appended to the field label. `container*` and `control*` reach the Field box and control box; root styling is not accepted. `name` reaches the typed input, so a form posts its text, a draft that Enter submits included; while blur keeps a rejected draft (FR3, FR14), a hidden input carries `name` with the committed time as the field shows it (FR5), and the typed input carries none, until the person edits the draft or a new `value` replaces it; a `value` passed in the same update as that Enter or blur keeps the draft (`spec:AST-118` FR4, DEC-14).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | `family:input-fields` FR10; `spec:AST-118` FR4; current tests                                                                                                                                                                            |
| FR12 | Size and text size (typed and native surfaces; the sheet field sets no font of its own), status presentation, and click-to-focus (typed surface) match `component:TextInput` FR9, FR11, and FR12, including its implementation gaps (an error status without text, and the color-only `detached` status without a message). The control box carries `astryx-time-input` with `data-size`, `data-status`, and `data-disabled`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `family:input-fields` FR8, FR9; current tests                                                                                                                                                                                            |
| FR13 | Its own rejections follow `entryErrorBehavior` (`spec:AST-117` FR1, FR2). Under `'complete'` (`spec:AST-117` FR3), the field reveals each rejection when FR14 states: a complete typed time outside `min`/`max` at once, other rejected drafts at Enter or blur, and a native edit outside `min`/`max` when reported. Under `'blur-or-enter'`, Enter and blur are its commit: the field marks and announces no rejection while the person types; Enter or blur reveals the draft's current rejection, its signals together and announced once, and keeps the draft as FR14 states; and a native value's rejection waits for the next Enter or blur (`spec:AST-117` FR4). A revealed rejection clears as soon as the draft is an in-range time or empty (`spec:AST-117` FR5).                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | `spec:AST-117` FR1–FR6; source and tests                                                                                                                                                                                                 |
| FR14 | Its own rejections follow `spec:AST-118`, and Enter and blur are its commit. A typed time is complete as `spec:AST-118` FR1 defines it, its day period included in 12-hour text; a complete typed time outside `min`/`max` shows its rejection at once, and a native value outside them when reported (`spec:AST-118` FR1, FR2). A draft that does not parse shows nothing while typed. Enter or blur keeps a rejected draft in the field; the native control restores the committed time at blur and keeps the rejection shown as `spec:AST-118` FR6 states (`spec:AST-118` FR3, FR4). Enter is not prevented, so a surrounding form submits (`spec:AST-118` FR9). Standalone, a rejection shows the invalid-time message as the error status unless FR15 shows a caller's, sets `aria-invalid`, colors the text secondary, and announces once; in an InputGroup it sets `aria-invalid`, and its message shows as the group's status as `component:InputGroup` FR7 states, unless FR15 puts a caller's `error` status in its place. It clears once the draft is an in-range time or empty (`spec:AST-118` FR5, FR6).                                                                                                                               | `spec:AST-118` FR1–FR6; proposal                                                                                                                                                                                                         |
| FR15 | A caller `error` status with a message always shows in place of the field's message; an `error` status without one, or a `warning` or `success` status, never replaces a rejection's message. While the caller's error shows, `aria-invalid` stays set, and the alert announces the rejection's message once, or with the callback the caller's (`spec:AST-118` FR7). `onEntryErrorChange` receives a `TimeInputEntryError` when the revealed rejection of the typed field changes, and `null` when it ends: `kind` is `unreadable` for text that is not a time or `outOfRange` for a time before `min` or after `max`; `text` is the typed text; `value` is the ISO time it names, for `outOfRange`. Typing, Enter, blur, a new `value`, `min`, or `max`, and disabling each report a change; an unchanged rejection never reports again; unmounting while one stands reports `null`; the native and sheet surfaces take no typed text and never report (`spec:AST-118` FR8).                                                                                                                                                                                                                                                                      | `spec:AST-118` FR7, FR8; proposal                                                                                                                                                                                                        |

### Allowed variation

- **AV1 — Native picker interface.** The platform decides how its picker looks
  and steps.
- **AV2 — Accepted typed forms.** The shared time parser decides which typed
  spellings parse. A parse MUST commit the time the person typed, never a
  different one (FR3 gap: prefix commits).

### Representative states

| State                        | Required invariant                                                                                                               | Allowed variation |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| Fine pointer, default        | Typed field with clock icon.                                                                                                     | Hour format.      |
| Coarse pointer, default      | Native time picker, unless seconds or a non-1 increment.                                                                         | Platform UI.      |
| Forced `native` with seconds | Native picker anyway.                                                                                                            | —                 |
| `bottom-sheet`               | Combobox opening wheels; out-of-range options disabled.                                                                          | —                 |
| Invalid typed draft          | Per FR14: error status; `aria-invalid`; one announcement, with the repeat `spec:AST-118` AR2 states inside an InputGroup; stays. | —                 |
| Disabled with reason         | Focusable; no change on any surface; reason tooltip.                                                                             | —                 |

### Transformation and precedence order

- **ORD1 — Surface.** `presentation`, else `nativePicker`'s mapping, else
  `adaptive-native`; then pointer; then the adaptive and legacy native
  fallbacks.
- **ORD2 — Change.** `onChange`, then the optimistic value and `changeAction`.
- **ORD3 — Sheet wheel.** Compose the time from the wheels, where passing the
  seam keeps the hour → clamp to range → commit if changed.

### Performance and resources

- **PR1 — Pointer query.** One coarse-pointer media query per instance decides
  the surface (the native surface's segment adds its own); the typed field adds
  no measurement.

## Accessibility contract

- **AR1 — Name and description.** Standalone, the control is named by the
  Field label (plus any caller `aria-labelledby`) and described by description,
  status message or status tooltip, disabled reason, and caller description.
  Inside InputGroup it is named and described per FR10, including its gap for
  the sheet surface.
- **AR2 — Announcements.** Rejected typed drafts and out-of-range native edits
  show a message, set `aria-invalid`, and announce assertively once, together,
  as FR14 states, never while a draft is unfinished, and at Enter or blur under
  `entryErrorBehavior="blur-or-enter"` (FR13); with a caller `error` status,
  that status shows and the rejection is announced once (FR15); inside an
  InputGroup the rejection sets `aria-invalid`, and its message shows as the
  group's status, as FR14 states, and the group's status can announce it once
  more, as `spec:AST-118` AR2 states;
  stepped times announce politely (FR4); grouped status messages on the typed
  and native surfaces announce through the channel (FR10; the sheet surface is
  a gap).
- **AR3 — Disabled.** FR9 satisfies `spec:AST-085` FR1 and FR6 on every
  surface.
- **AR4 — Sheet semantics.** The sheet field is a read-only combobox that
  reports its open state and opens a dialog. Implementation gap: it opens only
  by pointer (FR7).

## Design relationships

| Anatomy or state | Design requirement                                     | Representation authority | Hierarchy role | Component contract |
| ---------------- | ------------------------------------------------------ | ------------------------ | -------------- | ------------------ |
| Clock icon       | Leading icon; the native surface's open-picker button. | Current source           | Supporting     | FR3, FR6           |
| Time control     | Typed text, native time input, or sheet combobox.      | Current source and tests | Prominent      | FR1                |
| Wheels           | Hour, minute, second, meridiem wheels in the sheet.    | Current source           | Prominent      | FR7                |

`design:reduced-motion` governs the clear and Save buttons' press scale (FR8);
no other design record governs TimeInput. The control box carries `time-input`; the
consumer anatomy names no control-box part, so this record carries no
anatomy-theming map.

## Family and system relationships

- `spec:AST-043` owns the presentation values, fallbacks, deprecated mapping,
  and precedence; TimeInput implements them, including the sheet DEC-3
  approves.
- `family:input-fields` owns grouped admission, disabled reasons, busy,
  Transition Actions, status placement, prop targets, and the clear tooltip.
- `spec:AST-085` owns disabled focusability.
- `spec:AST-086` owns the persistent invalid-entry region and busy
  announcement.
- DateTimeInput shares the native time control, the wheel behavior, and
  `useTypedTime`.
- `spec:AST-117` owns entry error behavior; FR13 projects its FR1–FR6.
- `spec:AST-118` owns rejected-entry feedback; FR14 and FR15 project its
  FR1–FR9 and TimeInput's point of completion.

## Verification map

| Contract       | Verification                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Representative states                                                                                | Mutation or failure expectation                                                                                                                                                                                          | Audit section                   |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------- |
| FR1, ORD1      | `Presentation.test.tsx`; `NativeTimeInput.test.tsx` mode cases                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Each value × pointer; deprecated mapping; both props                                                 | A substituted surface, a lost fallback, or `nativePicker` winning fails.                                                                                                                                                 | `audit:TimeInput/behavior`      |
| FR1 (popover)  | `Presentation.test.tsx` "popover renders the typed field on both pointers"; `TimeInputAudit.a11y.chromium.spec.ts` (the default surface in Chromium under a fine pointer and a touch screen, and `bottom-sheet` under a touch screen)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `popover` under both pointers; the default and `bottom-sheet` surfaces in Chromium                   | A `popover` field other than the typed field fails. Evidence gap: no real-browser check of `text-input`, `popover`, `native` or `adaptive-bottom-sheet` per pointer, or of fine-pointer `bottom-sheet` (`spec:AST-043`). | `audit:TimeInput/behavior`      |
| FR3–FR5, AR2   | `TimeInput.test.tsx` typing, blur, invalid, stepping, IME, and format cases, including "shows the catalog format hint for the resolved hour format" (24-hour), "drops the format hint when a focused, empty field becomes disabled" (the 12-hour hint), "shows the format hint when a focused, disabled field becomes enabled", "steps from the current time when the field is empty", and "commits and announces nothing for a step that would leave the range"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | 12h, 24h, seconds; invalid and out of range                                                          | A commit of an invalid time, a missing alert, or a step during IME fails.                                                                                                                                                | `audit:TimeInput/behavior`      |
| FR6            | `NativeTimeInput.test.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Coarse default; range; pending Action; clear; clock button                                           | An out-of-range native commit, or a reopened picker after clear, fails.                                                                                                                                                  | `audit:TimeInput/behavior`      |
| FR7, ORD3, AR4 | `Presentation.test.tsx` sheet cases                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Forced and adaptive sheet; disabled                                                                  | A sheet field that is not inert while disabled fails. Evidence gap: no test opens the sheet by keyboard or asserts the clock button's tab order. No test disables an out-of-range wheel option or clamps a wheel change. | `audit:TimeInput/behavior`      |
| FR7            | `TimeWheels.test.tsx` "turns 11:59 AM into 11:00 AM for ArrowDown on the minutes: the hour and AM/PM stay", "turns 1:00 PM into 1:59 PM for ArrowUp on the minutes: the hour and PM stay", "turns 12:00 PM into 12:59 PM for ArrowUp on the minutes: the hour and PM stay", "turns 11:59 PM into 11:00 PM for ArrowDown on the minutes: the hour and PM stay", "turns 11:55 AM into 11:05 AM for PageDown on the minutes, ten rows on across the seam", "keeps 12:58 PM’s hour four minute rows on: 12:02 PM, as UIDatePicker does", "keeps the hour for Home and End on the minutes: 10:03 AM to 10:59 AM", "skips the minutes past a 1:30 PM maximum when ArrowUp passes the seam from 1:00 PM", "greys the minutes drawn above :00 at a 5 PM maximum: they are 5 PM’s own"; `TimeWheels.test.tsx` "turns AM to PM when the hour goes from 11 to 12, turning the AM/PM column", "turns PM back to AM from 12 to 11", "turns PM to AM from 11 PM to 12, midnight", "keeps the half of the day from 1 to 2", "keeps PM from 12 to 1", "keeps PM from 1 back to 12", "keeps PM from 1 forward to 9, a rest that does not pass between 11 and 12", "leaves the hour on its row when the AM/PM column turns"; `timeWheelRules.test.ts` hour-column and `columnsToTurn` cases; `TimeWheelsTouch.test.tsx` "turns AM to PM from 11 to 12 under %s finger" (TimeInput and DateTimeInput, an iPhone and an Android) and "keeps each column on its own under a mouse"; `TimeWheels.interaction.browser.spec.ts` "the AM/PM column follows the hour from 11 to 12 on a spring, from rest", "with a mouse each column turns on its own: 11 to 12 stays AM" | 12-hour time: 11 to 12 and back, 11 PM to 12, 1 to 2, 12 to 1 and back, 1 to 9; a finger and a mouse | An hour across 11 and 12 that keeps its half of the day, a move between 12 and 1–6 that flips it, a meridiem wheel that jumps instead of turning, or a mouse sheet whose hour moves the meridiem fails.                  | `audit:TimeInput/behavior`      |
| FR8            | `TimeInput.test.tsx` clear cases; `NativeTimeInput.test.tsx` clear case                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | With value; empty                                                                                    | A clear on an empty field, or no `undefined`, fails. Evidence gap: no test asserts the focus move after clear on either surface, `changeAction` on clear, or a clear or Save press under reduced motion.                 | `audit:TimeInput/behavior`      |
| FR9, AR3       | `TimeInput.test.tsx` disabled suites; `NativeTimeInput.test.tsx` and `Presentation.test.tsx` disabled cases; `TimeInput.fr10.test.tsx` caller handlers while disabled, on each surface; `InputGroup.test.tsx` disabled-propagation cases                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Each surface; with reason; draft in progress                                                         | A lost tab stop, a value change, or a caller handler other than `onFocus` and `onBlur` running while disabled on any surface fails.                                                                                      | `audit:TimeInput/accessibility` |
| FR10           | `TimeInput.test.tsx` InputGroup suite, including "describes the grouped field by its own status message under the tooltip status variant"; `NativeTimeInput.test.tsx` "describes the grouped native field by its own status message under the tooltip status variant"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Grouped with description and status; tooltip status variant                                          | A duplicate label, a visible status icon, a missed announcement, or a status message that does not describe the field fails. Evidence gap: no test groups the sheet surface.                                             | `audit:TimeInput/accessibility` |
| FR11           | `TimeInput.fr10.test.tsx`; `TimeInput.test.tsx` "posts the committed time from a hidden input while blur keeps a rejected draft, until an edit or a new value" and "carries the caller form attribute on the hidden input"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Each surface; handler composition                                                                    | A base prop off the control, or a caller handler that cancels built-ins, fails.                                                                                                                                          | `audit:TimeInput/api`           |
| FR12           | `TimeInput.test.tsx` status and theme-state cases, including "reflects size and status on the root target"; `DateTimeFieldsTextGrowth.a11y.chromium.spec.ts` (height per size at the default text size, and growth that holds the text line at 200%)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Status; size; disabled                                                                               | A missing state attribute fails. A field off its size at the default text size, or one that cuts its line at 200%, fails.                                                                                                | `audit:TimeInput/theming`       |
| FR13, AR2      | `TimeInput.test.tsx` "TimeInput rejected entries" entryErrorBehavior cases ("under blur-or-enter, shows and reports no sign of 1:30 PM before a 2 PM minimum while typing, and every sign together, announced once, at %s", "under blur-or-enter, shows unreadable text at Enter or blur, as under complete", "with entryErrorBehavior %s, shows 1:30 PM before a 2 PM minimum while typing", "under %s, shows a native edit before the minimum %s, and clears it at once", "shows a held native edit at once when the field switches to complete"); `FormLayout.test.tsx` "holds the time rejections of TimeInput and DateTimeInput under a blur-or-enter default"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `1`; `25:00`; a time past `max`; native edit; each value; Enter and blur                             | A signal before commit under `'blur-or-enter'`, a lone signal, an unannounced revert, or a change under `'complete'` fails.                                                                                              | `audit:TimeInput/behavior`      |
| FR14, AR2      | `TimeInput.test.tsx` "TimeInput rejected entries": "shows nothing for 1, 1:3, and 1:30 in a 12-hour field, and shows 1:30 PM before a 2 PM minimum at once", "shows 1:30 before a 2 PM minimum at once in a 24-hour field, 1:3 only at blur, and 13:30:0 only with both second digits", "shows a lone - and other unreadable text only at blur or Enter, keeps it, does not prevent Enter, and announces it once", "keeps a shown rejection through edits that leave the draft wrong, announces it once, and clears it when an edit fixes or empties the draft", "drops the draft and its rejection for a new value, and keeps typing through the echo of a typed commit", "drops a shown rejection with the draft when the field becomes disabled, and it does not return", "inside an InputGroup, a rejection paints no status on the field, and every description id resolves", "keeps a rejected draft and its message when the caller restores its value at that %s, and drops it for a later value"; `NativeTimeInput.test.tsx` "TimeInput native rejected entries" cases; `InputGroup.memberRejection.test.tsx` typed and native TimeInput cases; `timeFormat.test.ts` `isLocaleTimeComplete` cases                                                                                                                                                                                                                                                                                                                                                                                                                                       | `1`, `1:3`, `1:30`, `1:30 PM` in 12- and 24-hour fields; native edit; Enter and blur                 | A mark while unfinished, a complete out-of-range time that waits, a reverted draft, or a lone signal fails.                                                                                                              | `audit:TimeInput/behavior`      |
| FR15           | `TimeInput.test.tsx` "Enter commits and submits with a valid draft, no draft, or a rejected draft, which posts its typed text", the "with a caller status" cases ("never lets a caller %s status hide a rejection" for `warning`, `success`, and `error` without a message, and the `error` cases with and without the callback), and the "onEntryErrorChange" cases, including "reports nothing while isLoading, and the rejection once the field is idle" and "reports nothing while a changeAction is pending, and the rejection once it settles"; `NativeTimeInput.test.tsx` "never reports a native rejection through onEntryErrorChange, and keeps the prop and the name on the native input" and "never reports from the bottom sheet"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Each kind; no, `error`, `warning`, `success` status; callback or none; unmount; Enter in a form      | A missing or repeated report, a wrong `kind` or `value`, the wrong message over a caller status, a native or sheet report, or a prevented form submission fails.                                                         | `audit:TimeInput/behavior`      |
| FR2, ORD2      | `TimeInput.test.tsx` "shows the proposed time while the Action is pending, then the value"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Pending Action; settled Action                                                                       | A field that shows `value` while the Action is pending, or keeps the proposed time after it settles, fails.                                                                                                              | `audit:TimeInput/behavior`      |
| AR1, PR1       | Covered by the FR10 and FR11 rows for naming. Evidence gap: no test asserts the single coarse-pointer query that decides the surface                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | —                                                                                                    | —                                                                                                                                                                                                                        | `audit:TimeInput/behavior`      |

## Current-state impact

- **Sheet keyboard access (FR7, AR4).** The sheet surface opens only by tap or
  click, and its clock button is out of the tab order, so keyboard users cannot
  set a time there, against `architecture:interaction-modality` INV4.
- **Sheet and native clear focus (FR8).** Clearing on the sheet or native
  surface leaves keyboard focus on the document body.
- **Grouped sheet field (FR10).** Inside InputGroup the sheet field is named only
  by the group label, references missing description and status ids, and does
  not announce its own status message.
- **Clear button focus (FR9).** A focused clear button that disappears when the
  field becomes disabled drops focus to the page, against `spec:AST-085` FR4.
- **Button press under reduced motion (FR8).** The clear button and the sheet's
  Save button scale to 0.98 on a press when the person prefers reduced motion,
  as `component:Button` FR15 records, against `design:reduced-motion` DR1.
- **Busy rejections (FR13).** A busy TimeInput stays editable but reveals no
  rejection of its own until it is idle, against `spec:AST-117` FR6.
- **Typed parsing (FR3, AV2).** The typed field commits a parsed prefix, so a
  typed time can commit a different time, against
  `architecture:internationalization` INV8.
- **Wheel digits (FR5).** The sheet's hour, minute, and second wheels use ASCII
  digits in every locale, against `architecture:internationalization` INV1a
  and INV8.
- **Inherited TextInput gaps (FR12).** An error status without a message
  shown only by color and an icon (WCAG 2.2 3.3.1), and the color-only
  `detached` status without a message (WCAG 2.2 1.4.1) that
  `component:TextInput` records apply here.

## Decision log

No component-local decision. TimeInput applies `spec:AST-043`,
`family:input-fields`, and `spec:AST-085`.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables/examples, current audit
results, implementation steps, or family/system rules. It links to their owners.
