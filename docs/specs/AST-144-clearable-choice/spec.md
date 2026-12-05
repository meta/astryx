---
schema_version: 4
template_version: 2
kind: system-spec
id: spec:AST-144
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
phase: proposed
owners: [cixzhang]
affects_architecture: []
affects_families: [family:action-groups, family:buttons, family:input-fields]
affects_contributing: []
affects_consumer_docs:
  [
    RadioList,
    RadioListItem,
    SelectableCard,
    SelectableCardGroup,
    SegmentedControl,
    ToggleButtonGroup,
  ]
---

# A single choice that can be cleared, with an answer in the person's own words system spec

<!-- path-applicability:v1 -->

```json
{
  "paths": [
    "packages/core/src/RadioList/**",
    "packages/core/src/SelectableCard/**",
    "packages/core/src/SegmentedControl/**",
    "packages/core/src/ToggleButton/**",
    "packages/lab/src/SelectableCardGroup/**"
  ]
}
```

<!-- Describe the system, not the project: present tense, what it does. No proposals, history, pull requests, research, or project status (what is built so far, what goes first) in the record. A requirement gap reads `<FR or INV id> gap: <observable mismatch>`; one line such as `Status: in progress` may say the record is still in progress. See docs/contributing/spec-writing.md and report its rubric results in the pull request. -->

## Intent

A person picks one answer from a list of choices and can take the pick back.
A second press on the chosen option clears it, so a wrong pick never holds
the list. The list stays a radio group the whole time: a screen-reader user
hears one choice among n ("Kafka, radio button, 2 of 4"), a keyboard user
moves with the arrow keys, and the builder writes no ARIA.

A list may end with an answer in the person's own words. "Something else" is
one more member card: it is picked, counted, and reached with the arrow keys
like the others, and typing in it picks it. Once a listed option is picked,
the words become a note on that pick, outside the group, and are announced as
one ("Elaborate on Kafka").

## Non-goals

- Requiring an answer, and whether words alone are a valid answer. The
  product decides when its form is complete.
- Number keys, a key that submits, and number badges. A product layers them
  on through the group's base handlers.
- Multiple-choice groups. A second press already removes a value there.
- Equivalent internal implementations remain valid when they satisfy this
  contract.
- Internal modules, files, function names, algorithms, data structures, storage
  layouts, manifests, journals, locks, transaction protocols, and CI job/workflow
  topology belong in architecture or implementation unless callers or
  interoperating systems intentionally depend on that exact mechanism as a public
  protocol. In that case, state who depends on it and why an equivalent
  implementation would not satisfy the contract.

## Requirements

### Clearing a pick

- **FR1 — A clearable single choice clears on a second press.**
  SelectableCardGroup takes `type="singleClearable"` on its `type` axis
  (`'single' | 'singleClearable' | 'multiple'`). RadioList and
  SegmentedControl, which hold only a single choice and have no `type` axis,
  take `isClearable`. Only `type="singleClearable"` or `isClearable`
  makes `value` `string | null` and lets `onChange` receive `null`: a click, a
  tap, or Space on the checked member calls `onChange(null)` once. Otherwise,
  activating the checked member changes nothing. A clearable multiple
  choice cannot be written, because `type="multiple"` already removes a value
  on its second press.
- **FR2 — Only the checked member's own activation clears.** Arrow keys, Home,
  End, Enter, focus moving, and a SegmentedControl drag that lifts on the
  selected segment never clear. A pointer click on a checked native radio
  fires a click and no change, and clears through that click. A browser sends
  no click for Space on an already-checked native radio, so Space clears
  through the checked member's own key handling.
- **FR3 — A cleared group stays a radio group.** After a clear, the group keeps
  `role="radiogroup"`, its name and description, and every member keeps
  `role="radio"` and its position. A person unchecking a radio departs from
  both native radios and the WAI-ARIA radio group pattern; this requirement
  records the departure, and nothing else about the pattern changes. Focus
  stays on the cleared member. The group's Tab stop follows each component's
  rule for a group with no value (`component:RadioList` FR4,
  `component:SegmentedControl` FR2, the first enabled member of a
  SelectableCardGroup), and the group stays one Tab stop: Shift+Tab after a
  clear leaves the group in one press.
- **FR4 — `null` means none.** `null` is the cleared value in every group that
  clears, including ToggleButtonGroup's single mode
  (`component:ToggleButtonGroup` FR4). RadioList also reads `''` as none.
- **FR5 — A clear is heard.** Where a supported screen reader announces
  nothing on its own when the focused radio unchecks, the group announces the
  cleared option politely through the shared announcer (`spec:AST-086`). Where
  the screen reader announces the change itself, the group adds nothing. Which
  platforms need the announcement is verified for each platform.
- **FR6 — The group says that a second press clears.** A clearable group's
  accessible description ends with a catalog sentence saying that pressing the
  chosen option again clears it, joined after any description the builder
  gives. That description is the only hint the group adds.

### "Something else": a member with its own field

- **FR7 — A text member is one member.** A SelectableCard or RadioListItem
  member may take a `field` part, filled with `component:TextInput` or
  `component:TextArea`. The member stays one member: its radio carries its
  name (the member's `label`), its position among the group's radios ("4 of
  4"), and its checked state. The field renders beside the radio inside the
  member's container, never inside the radio, because a radio's children are
  presentational, and it is not counted as a member.
- **FR8 — The arrows reach the member, and Tab reaches its field.** An arrow
  key onto the member focuses its radio and picks it, as for any member. The
  field is reachable by Tab only while its member is picked, and by a pointer
  press at any time. A printable key on the member's radio moves focus into
  the field, and the character is entered there.
- **FR9 — Typing picks the member.** Focusing the field or typing in it picks
  its member. In a single choice that replaces any other pick.
- **FR10 — Caret keys stay in the field.** In the field, ← and →, Home and End,
  and ↑ and ↓ between lines move the caret. ↑ with the caret at the very start
  returns focus to the member's radio and changes nothing. Tab leaves the
  group, and Shift+Tab returns to the member's radio.
- **FR11 — The radio reads what was typed.** The member's radio is described by
  its field's text, so moving onto the member reads "Something else, radio
  button, checked, 4 of 4, Use Pulsar".
- **FR12 — Both submit.** The member's value submits under the group's form
  name, and the field's text submits under the field's own `name`.

### A note on the pick

- **FR13 — A note on the pick sits outside the group.** A field that adds
  context to the chosen option is not a member. It renders after the group
  element, its accessible name names the pick through its own `label` (for
  example "Elaborate on Kafka", with `isLabelHidden` and a visible placeholder
  "Elaborate"), and typing in it never changes the selection. When a listed
  option is picked, the documented pattern swaps the text member (FR7) for the
  note, and the note carries the member's text; the group's count drops by one.
- **FR14 — The swap waits until the keyboard leaves the group.** Because the
  arrow keys pick (FR8), the text member is rendered while keyboard focus is
  inside the group, so ↓ through the listed options reaches "Something else"
  ("4 of 4") like any member. The swap to the note happens when focus leaves
  the group with a listed option picked, so Tab out of the group lands on the
  note, or at once on a pointer pick (a click or a tap) of a listed option.
  Keyboard focus entering the group again brings the member back with the
  note's text, and it swaps out again when focus leaves. Pointer re-entry
  after a pointer pick keeps the note. Clearing a listed pick (FR1) brings the
  member back and picks it when it holds text. Clearing the text member itself
  reports `null`, and its text stays in its field.

### Platform support

- Supported feature/engine floor: the repository's supported engines; no new
  CSS or DOM feature. The members' radios stay native inputs where they are
  today.
- Unsupported behavior: none. Where a screen reader announces neither the clear
  nor the description, FR5 and FR6 still hold through the shared announcer and
  the description.
- Browser evidence: real keyboard and pointer input in Chromium and WebKit for
  FR1–FR3, FR7–FR10 and FR14; accessibility-tree receipts for FR3, FR7, FR11 and
  FR13; screen-reader receipts for FR5 within `spec:AST-009`'s evidence
  boundary.

## Current-state impact

- `component:RadioList`, `component:SegmentedControl` and SelectableCardGroup
  never clear a single choice. RadioList and SegmentedControl gain
  `isClearable`, and SelectableCardGroup's `type` gains `'singleClearable'`
  (FR1–FR6).
- `component:SelectableCard` and `component:RadioListItem` gain the `field`
  part (FR7–FR12). SelectableCard's rule that nested interactive content never
  toggles the card keeps one exception: its own `field` picks its member.
- `component:ToggleButtonGroup` single mode already clears (FR4 there) and
  takes no `isClearable`; it is the toggle form of this rule.
- `family:action-groups`, `family:buttons` and `family:input-fields` link this
  record for their members that hold a single choice.
- The consumer docs for each component above describe `isClearable` or
  `type="singleClearable"`, the `field` part and the note pattern.

## Verification

| Contract  | Verification                                                                                                                                                                                                                           | Representative states                                                                                                                                                                                                                                                                                                                                           | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                                                                                                          |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1–FR4   | The shared radio-group accessibility suite with clear states for RadioList, SegmentedControl and SelectableCardGroup; per-component click, Space, Enter, arrow and drag cases; real keyboard in Chromium and WebKit with trusted input | checked then cleared; cleared then an arrow; Shift+Tab after a clear; Space on the checked member; Enter on the checked member; a drag that lifts on the selected segment; a disabled group                                                                                                                                                                     | An arrow, Enter, focus move or drag that clears; a click or Space on the checked member that does not; a cleared group that loses its role, name, positions or single Tab stop; a report other than `null`                                                                                                                                                                                                                               |
| FR5       | Real NVDA, JAWS, VoiceOver (macOS and iOS) and TalkBack receipts within `spec:AST-009`'s evidence boundary; shared-announcer tests                                                                                                     | a clear by Space; a clear by click; each supported pairing of screen reader and browser                                                                                                                                                                                                                                                                         | A supported pairing that says nothing on a clear without the group's announcement, or a pairing that announces the clear twice                                                                                                                                                                                                                                                                                                           |
| FR6       | jsdom description cases; Chromium accessibility-tree check                                                                                                                                                                             | a clearable group with and without a builder description; a group that is not clearable                                                                                                                                                                                                                                                                         | A clearable group without the sentence, the sentence before the builder's description, or the sentence on a group that does not clear                                                                                                                                                                                                                                                                                                    |
| FR7–FR12  | jsdom name, description and position cases; Chromium accessibility-tree check; real keyboard in Chromium and WebKit with trusted input; form-submission cases                                                                          | member unpicked; picked by an arrow, a click, Space, a pointer press in the field, or a typed key on the radio; with and without text; a `TextArea` with several lines                                                                                                                                                                                          | A textbox inside the radio; a member missing from the count or a field counted; an arrow that lands in the field; a field Tab stop while unpicked; typing that does not pick; ↑ at the caret's start that changes the pick; a caret key that leaves the field                                                                                                                                                                            |
| FR13–FR14 | Accessibility-tree check of the documented note pattern; jsdom cases; real keyboard and pointer in Chromium and WebKit with trusted input                                                                                              | ↓ through every member to "Something else"; Tab out of the group with a listed pick, landing on the note; Shift+Tab back into the group with a listed pick, where the member returns, then Tab out again; a click pick that swaps at once, then a pointer press back in the group that keeps the note; a listed pick cleared with text; the text member cleared | A note inside the radio group; a note whose name omits the pick; typing in the note that changes the selection; a swap while focus is inside the group that hides "Something else" from ↓; a Tab out that does not land on the note; a keyboard re-entry that leaves the member out, or a pointer re-entry after a pointer pick that brings it back; a clear that loses the text; a clear of the text member that does not report `null` |

## Decision log

### DEC-1 — A single choice can be cleared when the builder asks for it

**Reference:** `spec:AST-144/DEC-1`
**Decider:** `cixzhang`, `2026-12-04` (16:01:30)

The owner said: "You can check with artifacts session on the behavior, can we
come up with some reasonable pattern? If isDeselectable we may want it on any
radio list". A builder opts a radio list into clearing (DEC-4 names the prop).
A click on the checked member has to know whether to clear, and a group that
starts empty but must not clear looks the same as one that may. The list
keeps the radio role, so its position, its single Tab stop and its arrow keys
stay.

Rejected: `value: string | null` alone, because a group that is empty but must
not clear cannot be told apart; toggle buttons with `aria-pressed`, which lose
the position, the single Tab stop and the arrow keys.

### DEC-2 — "Something else" is a member card with its own field

**Reference:** `spec:AST-144/DEC-2`
**Decider:** `cixzhang`, `2026-12-04` (16:01:59, 16:29:50)

The owner said: "There's also stuff like, after selecting a radio item, the
"something else" free form option transforms into an "add context" input",
and: "I want the choice text variant to be another child and work the same as
the other cards". The answer in the person's own words is one more member,
built from the existing member components with a `field` part, so it is
picked, counted and arrowed to like the others.

Rejected: a free-text slot that the group owns after its members; a new member
component, which would repeat SelectableCard's surface and membership
(`architecture:public-component-api` INV21).

### DEC-3 — A note on the pick sits outside the group

**Reference:** `spec:AST-144/DEC-3`
**Decider:** `cixzhang`, `2026-12-04` (16:29:50)

The owner said: "I think after selecitng, transforming it into the open choice
card is more like putting a card outside of the selectable card group". Once a
listed option is picked, the words annotate that pick and are no longer a
choice, so they leave the group. The note names the pick in its own label,
which adds no prop and no caller ARIA.

Rejected: a description input on the field that the builder links to the
chosen member's id, which is relationship wiring the builder writes.

### DEC-4 — A clearable single choice is a value of SelectableCardGroup's `type`, and a boolean elsewhere

**Reference:** `spec:AST-144/DEC-4`
**Decider:** `cixzhang`, `2026-12-04` (16:52:31; naming choice, option A)

The owner said: "can we do like singleTogglable or something similar?
Basically the isDeselectable is pointless for multiple types", and chose
"A: `type="singleClearable"`". SelectableCardGroup already chooses its
selection on `type`, so a single choice that can be cleared is the `type`
value `'singleClearable'`, and a clearable multiple choice cannot be written.
RadioList and SegmentedControl hold only a single choice and have no `type`
axis, so they take the boolean `isClearable`.

Rejected: a boolean beside SelectableCardGroup's `type`, which a builder could
write with `type="multiple"`.

## Open questions

None.
