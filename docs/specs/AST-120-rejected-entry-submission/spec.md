---
schema_version: 4
template_version: 2
kind: system-spec
id: spec:AST-120
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
phase: proposed
owners: [nynexman4464]
affects_architecture: []
affects_families: [family:input-fields]
affects_contributing: []
affects_consumer_docs: [DateInput, DateTimeInput, TimeInput, NumberInput]
---

# Rejected entry submission and message precedence system spec

<!-- path-applicability:v1 -->

```json
{
  "paths": [
    "packages/core/src/DateInput/useTypedDate.ts",
    "packages/core/src/Field/useEntryErrorReport.ts",
    "packages/core/src/Field/useRejectedEntryValidity.ts",
    "packages/core/src/DateInput/DateInput.tsx",
    "packages/core/src/DateInput/NativeDateField.tsx",
    "packages/core/src/DateTimeInput/**",
    "packages/core/src/TimeInput/**",
    "packages/core/src/NumberInput/**"
  ]
}
```

<!-- Describe the system, not the project: present tense, what it does. No proposals, history, pull requests, research, or project status (what is built so far, what goes first) in the record. A requirement gap reads `<FR or INV id> gap: <observable mismatch>`; one line such as `Status: in progress` may say the record is still in progress. See docs/contributing/spec-writing.md and report its rubric results in the pull request. -->

## Intent

When an input that checks its own entries holds an entry it rejects, its form
does not submit through the browser. After a person's own submission, the
browser shows no bubble beside the field's message, and when no other control of
the form is invalid and no form handler cancels the event, focus moves to the
field. A caller `error` status with a message is the message each of these
inputs shows for a rejection, so an app words its errors one way across all
four.

## Members

The rule applies to the four members of `family:input-fields` that reject typed
or reported entries themselves: `DateInput`, `DateTimeInput`, `TimeInput`, and
`NumberInput`. `FileInput` drops the picked files it rejects and keeps no
rejected entry, so it is outside this record, as are members that reject
nothing themselves, such as `TextInput`, `Selector`, and `DateRangeInput`.

## Non-goals

- When a rejection appears, what a commit keeps, and what a form posts when it
  submits. `spec:AST-118` and `spec:AST-117` own them.
- Caller validation. A caller `error` status is not a rejection and does not
  stop a submission; an app decides whether its own errors stop its submit.
- The browser's own constraints, such as `required` and `pattern`, on members
  and on other controls, which keep their meaning.
- Where focus goes when a control that is not a member is invalid; the browser
  handles that control.
- Rejection wording. Each member's record and `spec:AST-111` AR3 own the
  messages; `spec:AST-086` owns their delivery.
- Equivalent internal implementations remain valid when they satisfy this
  contract.
- Internal modules, files, function names, algorithms, data structures, storage
  layouts, manifests, journals, locks, transaction protocols, and CI job/workflow
  topology belong in architecture or implementation unless callers or
  interoperating systems intentionally depend on that exact mechanism as a public
  protocol. In that case, state who depends on it and why an equivalent
  implementation would not satisfy the contract.

## Public contract

No prop, type, or export changes. Constraint validation is the public surface:
a form's `checkValidity()`, `reportValidity()`, and `requestSubmit()`, a
control's `validity` and `validationMessage`, its `invalid` event, and the
`:invalid` and `:user-invalid` selectors read a member's rejected entry.

```tsx
<form onSubmit={save}>
  <DateInput label="Start" name="start" value={start} onChange={setStart} />
  <button type="submit">Save</button>
</form>
// While Start keeps `02/31/2026` with its message, Save does not call `save`,
// and focus moves to Start.

<form noValidate onSubmit={saveDraft}>…</form>
// Submits; the form posts what spec:AST-118 FR4 states.
```

```tsx
<DateInput
  label="Start"
  value={start}
  onChange={setStart}
  status={startError ? {type: 'error', message: startError} : undefined}
/>
// A caller error message shows in place of the field's own message, with or
// without onEntryErrorChange.
```

## Requirements

### Terms

- A **rejected entry** is an entry whose rejection a member reveals
  (`spec:AST-118` FR2–FR5) while the entry stays in the control: typed text, or
  a value a native control holds. A native control whose value blur restored
  holds no rejected entry, though its message stays (`spec:AST-118` FR4, FR6).
- A **native submission** is a form submission that runs constraint
  validation: a submit button, implicit submission by Enter, or
  `requestSubmit()`, on a form without `noValidate`, from a submitter without
  `formNoValidate`.
- A **person's submission** starts with a person's press on a submit button of
  the form, or with Enter in one of its fields where that Enter starts a
  submission. It covers the browser's own validation of that native
  submission, which runs after the listeners of the press or key. Script starts
  every other validation: a `requestSubmit()`, `reportValidity()`, or
  `checkValidity()` call, in a listener of that press or key as in another
  task. A `requestSubmit()` call in a click handler, of a submit button or of
  a button that is not one, is such a call.
- **Constraint validation**, `validationMessage`, and the `invalid` event are
  as the HTML standard defines them.
- A **member's control** is the control the person edits: its typed input or
  its native control. A hidden input never takes part in constraint validation.

### Behavior

- **FR1 — A rejected entry fails constraint validation.** While a member holds a
  rejected entry, its control fails constraint validation: `validity.valid` is
  false, `validity.customError` is true, and `validationMessage` is the
  rejection's message, or the caller's `error` message where FR5 puts it in
  place of the field's. That holds inside an InputGroup too, where the field
  shows no message (`spec:AST-118` FR5). The control carries no custom error the
  moment the member holds no rejected entry. A member holds no rejected entry
  while it reveals no rejection: while an entry is unfinished or waits for
  commit and no rejection shows, or while the member is disabled or busy
  (`spec:AST-118` FR1–FR3, FR10). An edit that keeps a shown rejection keeps the
  custom error, and the edit that clears the rejection clears it (`spec:AST-118`
  FR6). Each segment of `DateTimeInput` is judged on its own entry.
- **FR2 — A rejected entry stops a native submission.** A native submission
  judges each member's entry that is not committed as a commit would, and a
  member that rejects its entry commits it, which reveals the rejection
  (`spec:AST-118` FR3). When a member of the form then holds a rejected entry,
  the submission does not run: `onSubmit` does not run, and the form posts
  nothing. A press on a submit button that moves focus to the button commits the
  entry at blur, and Enter in a member's field commits it (`spec:AST-118` FR9),
  both before the browser validates, so a submission that stops there fires no
  `submit` event; where a member holds that Enter back, no submission starts
  (`component:DateInput` FR16, `component:DateTimeInput` FR10). When the browser
  validates before a commit, as for `requestSubmit()` while focus stays in the
  field, or for a press that moves no focus, the member judges its entry at the
  `submit` event. When it rejects the entry, it commits it and stops the event:
  the form posts nothing, and the form's own listeners do not receive the event,
  except a capture-phase listener that the app added to the form before the
  member mounted; a capture-phase listener above the form still receives it. The
  browser fires no `invalid` event for a submission that stops there, so no
  bubble shows and no focus moves. `reportValidity()` and `checkValidity()`
  commit nothing and judge each member on the rejected entry it holds (FR1). FR2
  limit: Astryx cannot judge an entry that waits for commit where the browser
  validates with no earlier event. `reportValidity()` and `checkValidity()`
  therefore count that member valid while focus stays in its field, and a
  submission that another invalid control stops fires no `submit` event, so the
  entry stays uncommitted. A native date or time control that holds a value
  outside `min` or `max` fails the browser's own range check before the member
  reveals a rejection; the browser handles that failure, with its own message.
- **FR3 — After a person's submission, focus moves to the first rejected field,
  with no bubble.** A member handles its control's `invalid` event only when
  the browser validates a person's submission. When script starts the
  validation, the member leaves the event to the browser: `reportValidity()`,
  and a `requestSubmit()` that the browser's validation stops, move focus to
  the first invalid control and show the browser's bubble there, with the text
  FR1 states for a member's rejected entry, and `checkValidity()` moves no
  focus and announces nothing. When the browser's validation of a person's
  submission finds a member's rejected entry:
  1. The browser shows no validation bubble for that member's control. A
     standalone field already shows the message; inside an InputGroup the member
     shows none, and its alert carries the message (`spec:AST-118` FR5).
  2. When every invalid control of the form holds a member's rejected entry,
     focus moves to the first of them in tree order, unless focus is already
     there. Focus that moves to a standalone field reads the field's message as
     its description (`spec:AST-118` FR5), so the field makes no new
     announcement. Inside an InputGroup, or when focus does not move, a
     submission whose commit announces no rejection for that field has the
     field's alert announce the message FR1 states: the caller's `error` message
     where FR5 shows it, with or without `onEntryErrorChange`, and otherwise the
     rejection's message. A submission that Enter starts again in a field that
     shows its rejection therefore announces the message again.
  3. When any other control of the form is invalid, no member moves focus or
     announces again: the browser moves focus to the first such control and
     shows its bubble there, also when a member's control comes before it.
  4. When a handler on the form cancels a member's `invalid` event first, as
     React's `onInvalid` on the form does, that member moves no focus and
     announces nothing again, so an app can report a stopped submission itself.
  5. A member moves focus or announces again at most once for each press or key,
     also when an app's script validates in the same task.
- **FR4 — `noValidate`, `formNoValidate`, and `form.submit()` still submit.** A
  form with `noValidate`, a submitter with `formNoValidate`, and `form.submit()`
  skip constraint validation, so a member's rejected entry does not stop them,
  and the form posts what `spec:AST-118` FR4 states. The member's control still
  fails constraint validation (FR1), so an app can read each field's validity in
  its own submit code.
- **FR5 — A caller `error` status with a message wins on every member.** On
  every member, with or without `onEntryErrorChange`, a caller `error` status
  with a message shows in place of the field's message while a rejection stands;
  a `warning` or `success` status, or an `error` status without a message, never
  replaces it (`spec:AST-118` FR7). While the caller's message shows,
  `aria-invalid` stays set. Without the callback, the rejection's own message is
  announced once, so the person still hears what was rejected: by the field's
  status when that status shows it before the caller's message, else by the
  field's alert. With the callback, the caller's message is the one announced
  (`spec:AST-118` FR7). When a caller `error` status with a message ends while
  the rejection stands, the field's status shows the rejection's message again
  and announces that change. After a stopped submission, FR3 states which
  message the alert announces.

### Accessibility contract

- **AR1 — A stopped submission says why.** Where FR3 has a member report a
  person's stopped submission, the person hears the first rejected field's
  message: as the field's description when focus moves to a standalone field,
  else through the field's alert, or from the commit that revealed the rejection
  (`spec:AST-118` FR5). A standalone field also shows that message, so a person
  who presses Save learns what to fix (WCAG 2.2 3.3.1). Where another control is
  invalid, the browser reports that control; where the app cancels the event,
  the app reports.
- **AR2 — No false alarms.** A member's control carries a custom error only
  while the member reveals a rejection (FR1). The custom error therefore never
  makes `:invalid`, `:user-invalid`, or an invalid state that a browser exposes
  to assistive technologies mark an entry whose rejection does not show, or a
  disabled or busy member (`spec:AST-118` AR1).
- **AR3 — The browser adds no second message.** In a person's submission, the
  browser shows no bubble beside a member's rejected entry, so a person reads
  and hears only what the field gives: its message, or the caller's when FR5
  shows it, and the announcements FR3 and FR5 state. When the browser shows its
  bubble for a member's rejected entry, as for a validation that script starts,
  the bubble's text is the message FR1 states.

### Compatibility

Both changes are breaking under `spec:AST-017` FR1, and each ships only in a
minor.

- Classification:
  - Each change is one `[breaking]` Changeset, admitted only while `main`
    declares a minor (`spec:AST-017` FR31). In a declared minor it needs no
    deprecation path; its Changeset names the change, the scenario, and the
    migration (`spec:AST-017` FR28).
  - Neither is a breaking correction under `spec:AST-017` FR32: no current
    authority proves the released behavior wrong, so each is a new contract
    decision for the direct owner (`spec:AST-017` FR33).
  - Neither is an accessibility behavior fix under `spec:AST-017` FR53:
    `spec:AST-118` already makes each member meet WCAG 2.2 1.4.1 and 3.3.1.
- Consumer scenarios that break:
  - An app's `onSubmit` that runs on a native submission while a member holds a
    rejected entry, to save a draft, show its own error summary, or post the
    form with `fetch`, no longer runs (FR2). A form's `checkValidity()` that an
    app reads returns false, its `reportValidity()` moves focus to the member's
    control and shows the browser's bubble there, and `:invalid` and
    `:user-invalid` rules start to match a member's control (FR1, FR3).
  - An app that passes `DateInput` or `DateTimeInput` a caller `error` status
    with a message, without `onEntryErrorChange`, shows its own message in place
    of the field's rejection message while the rejected text stays; the latest
    stable release shows the field's message there (FR5).
- Migration:
  - For a stopped submission: the person fixes the entry, which the field
    explains and, where FR3 moves focus, focuses; or the app sets `noValidate`
    on the form or `formNoValidate` on a submitter, or calls `form.submit()`,
    and reads each member's validity or `onEntryErrorChange` report in its own
    submit code (FR4).
  - For the message: the app passes `onEntryErrorChange` and words its `error`
    status for the rejection's `kind`, or clears its `error` status while a
    rejection stands so the field's message shows (FR5).
- Unchanged: props, types, exports, the committed value, `onChange`,
  `onEntryErrorChange` reports, and what a form posts when it submits
  (`spec:AST-118` FR4).

### Platform support

- Supported feature/engine floor: every supported browser and renderer.
  Constraint validation and the cancelable `invalid` event are part of each,
  and `requestSubmit()` is judged wherever the browser has it; nothing here is
  behind a capability check.
- Unsupported behavior: none.
- Browser evidence: real-browser checks in Chromium, Firefox, and WebKit that a
  submit button, Enter, and `requestSubmit()` stop while a member holds a
  rejected entry, an entry not yet committed included; that `reportValidity()`
  and `checkValidity()` judge only a rejected entry that a member holds; that
  after a person's submission focus moves to the first rejected field with no
  bubble, and that a submission that Enter starts again announces the message
  again; that a validation that script starts, and a form with another invalid
  control, keep the browser's handling; that `noValidate`, `formNoValidate`, and
  `form.submit()` submit; and that the accessibility tree's invalid state
  follows `aria-invalid` while a person types and while a member is disabled or
  busy.

## Current-state impact

- `family:input-fields` adds FR16, a projection of this record, and FR15 names
  every member for the caller `error` status.
- `component:NumberInput` FR18, `component:TimeInput` FR16,
  `component:DateInput` FR26, and `component:DateTimeInput` FR17 project
  FR1–FR4. `component:DateInput` FR25 and AR3 and `component:DateTimeInput` AR5
  project FR5. `spec:AST-118` FR4, FR5, FR6, FR7, FR9, and AR2 name this record
  where it changes them. `spec:AST-118` DEC-5 and DEC-8 are superseded in part
  by DEC-5 here, and `spec:AST-118` DEC-6 by DEC-1.
- The `.doc.mjs` files of the four components describe a stopped submission,
  `noValidate`, `formNoValidate`, and `form.submit()`, and the caller `error`
  status on every member.

Requirement gaps:

- FR1 gap: a member writes its control's custom validity only when the message
  it holds changes. After an app's own `setCustomValidity()` call on that
  control, the control reports what the app set until the member's message
  next changes.
- FR2 gap: a member's control finds its form when it mounts, and again at a
  render where the caller's `ref` changes identity or `NumberInput`'s
  `isWheelEnabled` changes. A control that joins a form later, through a
  `form` attribute that changes or that names a form not in the page at that
  time, still fails constraint validation (FR1). Until it finds that form, and
  unless another member's control mounted in that form and is still in it, its
  entry is not judged at the `submit` event, and the browser handles its
  `invalid` event.
- FR2 gap: after a commit keeps rejected date text, an edit to text that only
  a commit reads as a date keeps the shown rejection and its custom error
  (FR1). A `requestSubmit()`, or a press that moves no focus, then stops with
  that message and commits nothing, where a press that moves focus commits
  the date at blur and submits.
- FR2 gap: a `form` attribute on a `DateTimeInput` reaches the date segment's
  input only. The time segment's input stays in the form around the field, or in
  none: a rejected time stops the form around the field, and does not stop the
  form that the attribute names.
- FR3 gap: a member does not tell a person's press or Enter from one that
  script dispatches, so it also handles the browser's validation that follows
  a script `click()` on a submit button. In the task of a person's press or
  Enter, it tells a validation that script starts from the browser's own only
  while a listener of that press or key runs, after a press or key whose
  default action an app prevented, and where the form or the pressed button
  skips validation. It handles any other validation that script starts in
  that task, as in a listener of a later event, as the browser's own.
- AR1 gap: inside an InputGroup, a stopped submission shows no visible message,
  because a grouped member shows none (`spec:AST-118` AR3 gap).

## Verification

| Contract | Verification                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Representative states                                                                                                                                                                                                                                                                                                                                                                      | Failure signal                                                                                                                                                                                                                                                                                                                    |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1      | `Field/rejectedEntrySubmission.render-testing.tsx` through each member; `NativeTimeInput.test.tsx`: `in a native form`; `DateInput.submission.test.tsx`; `DateTimeInput.submission.test.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Each rejection kind; unfinished entry; an entry that waits for commit; an edit that keeps a shown rejection; a restored native control; disabled and busy; each `DateTimeInput` segment; in an InputGroup                                                                                                                                                                                  | No custom error while a rejected entry stays, a custom error without one, or a `validationMessage` other than the rejection's message or the caller's                                                                                                                                                                             |
| FR2      | `Field/rejectedEntrySubmission.render-testing.tsx` through each member; `Field/useRejectedEntryValidity.test.tsx`; `Field/__tests__/RejectedEntrySubmission.interaction.browser.spec.ts`; `DateInput.submission.test.tsx`; `DateTimeInput.submission.test.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Submit button, Enter, and `requestSubmit()`, each with an entry committed and not yet committed; a submit button that takes no focus; an Enter that a member holds back; another invalid control beside an entry not yet committed; a native control with an unrevealed value outside `max`; `reportValidity()` and `checkValidity()` with each; a valid draft; `NumberInput` past a bound | An `onSubmit` call or a posted form while a rejected entry stays, a submission that a member stops without one, or a `reportValidity()` that passes a rejected entry                                                                                                                                                              |
| FR3      | `Field/__tests__/RejectedEntrySubmission.interaction.browser.spec.ts`; `Field/rejectedEntrySubmission.render-testing.tsx` through each member; `DateTimeInput.submission.test.tsx`: `DateTimeInput segments in a native form`; TBD (gap): the bubble, which no test reads                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | A person's press and Enter, each script call, and a script call in the same task as a press; first, second, and only rejected field; Enter again in a rejected field, and in a form where Enter starts no submission; another invalid control before and after; a form handler that cancels `invalid`; a submission stopped at the `submit` event; standalone and in an InputGroup         | After a person's submission, focus that does not move to the first rejected field, a browser bubble on a rejected member, or a missing or doubled announcement; focus or a repeat that a member makes on a script call in another task, beside another invalid control, after the app cancelled the event, or twice for one press |
| FR4      | `Field/rejectedEntrySubmission.render-testing.tsx` through each member; `Field/__tests__/RejectedEntrySubmission.interaction.browser.spec.ts`; `TimeInput.test.tsx`: `in a form`; `DateInput.test.tsx` "posts the committed date from a hidden input while Enter or blur keeps unreadable text"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | `noValidate`; `formNoValidate`; `form.submit()`; each member with a rejected entry                                                                                                                                                                                                                                                                                                         | A stopped submission, or a posted value other than `spec:AST-118` FR4 states                                                                                                                                                                                                                                                      |
| FR5      | `useEntryErrorReport.test.tsx` "useEntryErrorReport caller error precedence" cases; `DateInput.test.tsx` ("without the callback, shows a caller error message in place of the field message, and the alert announces each rejection once", "without the callback, an error status without a message never replaces the field message", "without the callback, leaves the alert empty when a caller error message arrives after the status announced the rejection", "without the callback, the status announces the rejection again when a caller error message ends", "keeps a caller error message shown over kept unreadable text, and the alert announces the rejection", "with the callback, shows and announces the app error once, in place of the field message", "with the callback, a warning or success status never replaces a rejection", "with the callback, an error status without a message keeps the field message", and the "inside an InputGroup" cases); `NativeDateField.test.tsx` ("without onEntryErrorChange, shows a caller error message in place of a refused date, and the alert announces the refused date once", "without onEntryErrorChange, an error status without a message never replaces a refused date", "without onEntryErrorChange, leaves the alert empty when a caller error message arrives after the status announced the refused date", "with onEntryErrorChange, leaves the alert empty when the caller error message changes as a refused date shows", "with onEntryErrorChange, shows a caller error message in place of a refused date, and announces it once", "inside an InputGroup under a caller error message, %s is announced through the field alert"); `DateTimeInput.test.tsx` ("without the callback, shows a caller error message in place of the date message, and the date alert announces the rejection once", "without the callback, an error status without a message never replaces the date message", "without the callback, leaves the date alert empty when a caller error message arrives after the status announced the rejection", "with the callback, shows and announces the app error once, in place of the field message", "with the callback, a warning status never replaces a rejection", "without onEntryErrorChange, shows a caller error message in place of a refused native date, and the date alert announces the refused date", "without onEntryErrorChange, %s never replaces a refused native date", "with onEntryErrorChange, shows a caller error message in place of a refused native date", "shows a caller error with a message in place of the time message, and the time alert announces the rejection once", "never lets a caller %s status hide a time rejection"); `TimeInput.test.tsx` "with a caller status" cases; `NumberInput.rejectedEntry.test.tsx` "NumberInput rejected entry and a caller status" cases | No, `error` with and without a message, `warning`, `success` status; callback or none; typed and native date entry; standalone and in an InputGroup                                                                                                                                                                                                                                        | A field message shown over a caller `error` message, a caller `warning` or `success` over a rejection, or a missing announcement, or one that repeats with no stopped submission and no caller `error` status with a message that ended (`spec:AST-118` FR7)                                                                      |
| AR1–AR3  | TBD (gap): screen-reader evidence under `spec:AST-009`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Stopped submission in each member, standalone and grouped, with and without a caller `status`                                                                                                                                                                                                                                                                                              | A stopped submission that says nothing, a browser bubble on a rejected entry in a person's submission, or a bubble on a rejected entry whose text is not the message FR1 states                                                                                                                                                   |

## Decision log

### DEC-1 — A rejected entry stops a native submission

**Reference:** `spec:AST-120/DEC-1`
**Decider:** `nynexman4464`, `2026-12-09`

A field that shows an error while its form submits tells the person one thing
and the server another: the form posts text the field rejects, or the value the
person tried to change (`spec:AST-118` DEC-13). Constraint validation is how
the platform stops a submission on an invalid control, and React Aria's form
components use it to stop a submission with errors and focus the first invalid
field (FR1, FR2).

Rejected: stopping the `submit` event without constraint validation, because
`checkValidity()`, `:invalid`, and `formNoValidate` would not see the rejection.

### DEC-2 — Constraint validation follows the revealed rejection

**Reference:** `spec:AST-120/DEC-2`
**Decider:** `nynexman4464`, `2026-12-09`

An unfinished entry is never flagged (`spec:AST-118` DEC-1), and constraint
validation drives `:invalid`, `:user-invalid`, and an invalid state that a
browser exposes to assistive technologies, so a member's control carries a
custom error only while the member reveals a rejection. A native submission
judges an entry that waits for commit first, at blur, at Enter, or at the
`submit` event, so its rejection still stops the submission. `reportValidity()`
and `checkValidity()` give a member no such moment, so they judge the rejected
entry it holds (FR1, FR2).

Rejected: validity that follows each keystroke while the message waits for
commit, because `:invalid` and the exposed invalid state then mark an
unfinished entry.

### DEC-3 — After a person's submission, the field's message stands alone

**Reference:** `spec:AST-120/DEC-3`
**Decider:** `nynexman4464`, `2026-12-10`

The field already shows its message and describes the control with it. The
browser's bubble would repeat it in a second place and style, so after a
person's submission a rejected member's control shows no bubble, and the member
moves focus itself. A member handles the `invalid` event only in a person's
submission, because `checkValidity()` fires the same event: a member that took
focus on every such event would pull focus from a person who types in another
field while an app checks its form. A member moves no focus beside another
invalid control, so focus moves once, to the control the browser reports. When
focus is already on the rejected field, as after Enter starts a submission
there again, no focus moves, so the field's alert repeats the message; the
stopped submission would otherwise say nothing (FR3).

Rejected: a prop that chooses between the browser's bubble and the field's own
handling, because a form handler that cancels the `invalid` event already lets
an app report a stopped submission itself.

### DEC-4 — `noValidate`, `formNoValidate`, and `form.submit()` are the way past the block

**Reference:** `spec:AST-120/DEC-4`
**Decider:** `nynexman4464`, `2026-11-12`

An app that validates in its own code sets `noValidate` on its form or
`formNoValidate` on a submitter, or calls `form.submit()`, and each skips
constraint validation by definition. There a member keeps posting what
`spec:AST-118` FR4 states, and its control still reports its validity for the
app to read (FR4). No member has its own way past the block.

Rejected: a prop that keeps one member out of constraint validation, because
`noValidate` already serves a form that validates in its own code.

### DEC-5 — A caller error status with a message wins on every member

**Reference:** `spec:AST-120/DEC-5`
**Decider:** `nynexman4464`, `2026-12-09`

The app owns its wording, and `onEntryErrorChange` gives it each rejection's
kind, so a caller `error` message is the message all four members show. Without
the callback the rejection's own message is still announced, by the field's
status or else by its alert, so the person hears what was rejected (FR5).

Rejected: the field's own message winning on every member, because an app could
then never word a `NumberInput` or `TimeInput` rejection.

### DEC-6 — Both changes are breaking and ship in a minor

**Reference:** `spec:AST-120/DEC-6`
**Decider:** `nynexman4464`, `2026-12-09`

Each change makes a valid released scenario change its code (`spec:AST-017`
FR1), and neither is needed for conformance (`spec:AST-017` FR53), so each ships
as one `[breaking]` Changeset in a declared minor (`spec:AST-017` FR28, FR31).

## Open questions

None.
