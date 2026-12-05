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
    SegmentedControlItem,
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
    "packages/core/src/SelectableCardGroup/**"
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
like the others, and its input takes the place of its label, so typing in it
picks it. Any other interactive content in a card keeps its own keys and
clicks.

## Non-goals

- Requiring an answer, and whether words alone are a valid answer. The
  product decides when its form is complete.
- Number keys, a key that submits, and number badges. A product layers them
  on through the group's base handlers.
- Multiple-choice groups. A second press already removes a value there.
- Context a person adds to their pick, such as a note card after the group.
  The product composes it, and when the text member makes way for it (DEC-3).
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
  take `isClearable`. Only `type="singleClearable"` or `isClearable` lets
  `onChange` receive `null`: a click, a tap, or Space on the checked member's
  radio or card surface calls `onChange(null)` once. Otherwise, activating the
  checked member changes nothing. RadioList and SegmentedControl take `null`
  as `value` only with `isClearable`; SelectableCardGroup's `value` is already
  `string | null` in every single choice (`component:SelectableCardGroup`).
  A click, a tap, or a key inside a member's `labelField` input or its
  `children` controls is never a clear (FR13). A clearable multiple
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
  records the departure, and nothing else about the pattern changes. A clear
  by key leaves focus on the cleared member. A clear by pointer leaves focus
  wherever a pointer pick of the same member, pressed at the same spot, leaves
  it; the clear itself moves focus nowhere. The radios of a group with nothing picked, whether
  before any pick or after a clear, are one Tab stop, placed by each
  component's rule for a group with no value (`component:RadioList` FR4,
  `component:SegmentedControl` FR2, the first member of a SelectableCardGroup
  under `component:SelectableCardGroup` AR1), and the arrow keys move among them (WAI-ARIA radio
  group pattern): Tab with nothing picked lands on the radios once, and the
  next Tab leaves them, and Shift+Tab after a clear leaves them in one press.
  Controls in a card's `children` (FR13) and a picked member's `labelField`
  input (FR8) keep their own Tab stops, in DOM order.
- **FR4 — `null` means none.** `null` is the cleared value in every group that
  clears, including ToggleButtonGroup's single mode
  (`component:ToggleButtonGroup` FR4). RadioList also reads `''` as none.
- **FR5 — A clear is heard.** Where a supported screen reader announces
  nothing on its own when the focused radio unchecks, the group announces the
  cleared option politely through the shared announcer (`spec:AST-086`). Where
  the screen reader announces the change itself, the group adds nothing. Which
  platforms need the announcement is verified for each platform.
- **FR6 — The group says that a second press clears.** A clearable group's
  accessible description includes a catalog sentence saying that pressing the
  chosen option again clears it. It comes after both any description the
  builder gives and the group's own description, in the order each
  component's record sets for those two, and before a status message and a
  disabled reason (`component:RadioList` FR1, `component:SegmentedControl`
  FR8, `component:SelectableCardGroup` FR1). A disabled group, which cannot clear, carries no sentence. That
  sentence is the only hint the group adds.

### "Something else": a member whose input is its label

- **FR7 — `labelField` puts an input in the label's place.** A SelectableCard
  or RadioListItem takes `labelField`, whose type admits a `component:TextInput`
  or a `component:TextArea`. Inside a `labelField`, that TextInput or TextArea ignores `status` and `statusVariant`: it paints no status and sets no `aria-invalid`, and a development build warns once, in Core's `Component: message` form, naming the ignored prop. A status for the choice shows on the
  group: RadioList's `status` (`component:RadioList` FR1); SelectableCardGroup
  takes no `status`, so an app shows the choice's validation beside the group in
  its own Field. On a RadioListItem, the input takes the place of the
  visible label element. On a SelectableCard, whose `label` otherwise renders
  nothing visible (it names the hidden input only), the input renders in a
  Label field part at the card's start, after the Indicator and before
  `children`. The `label` (a string) names the input and is its
  placeholder. In FR8–FR12, the member is the RadioListItem or SelectableCard
  that takes `labelField`, and its control is the member's own radio or
  checkbox: a RadioListItem's radio, a SelectableCard's radio in a single
  choice, or a checkbox for a standalone SelectableCard or a member of a
  `type="multiple"` group. The control carries the name (`label`) and the
  checked state; a radio also carries its position among the group's radios
  ("4 of 4"), so inside a group the member stays one member. The input renders
  beside the control, never inside it, because the children of both roles are
  presentational, and it is not counted as a member. The input draws as a borderless line in the label's
  place; the card owns that style, and it takes no prop for it. On a
  SelectableCard, `children` holds content under the label, inputs included
  (FR13); a RadioListItem takes no `children`.
- **FR8 — The arrows reach the member, and Tab reaches its input.** An arrow
  key onto a radio member focuses its radio and picks it, as for any member. A
  checkbox card is reached by Tab, as any checkbox is. The `labelField` input
  is reachable by Tab only while its member is picked (a radio) or checked (a
  checkbox), and by a pointer press at any time. A printable character other
  than Space on the member's control moves focus into the input, and the
  character is entered there. Space and Enter keep their meaning on the
  control: on a radio, Space picks the member, or clears it when it is checked
  in a clearable group (FR1); on a checkbox, Space toggles it; Enter does what
  the member's own record says.
- **FR9 — Focusing the input picks the member.** Focusing the `labelField`
  input or typing in it picks its member: a radio member, a RadioListItem or a
  card, is selected, replacing any other pick, and a checkbox card, standalone
  or a member of a `type="multiple"` group, is checked; neither ever unpicks
  it. A disabled member, or one in a disabled group, has a disabled input (`spec:AST-085`
  FR1, FR2): it stays focusable, refuses text, and focusing it picks
  nothing.
- **FR10 — Caret keys stay in the input.** In the `labelField` input, ← and →,
  Home and End, and ↑ and ↓ between lines move the caret. ↑ with the caret at
  the very start returns focus to the member's control and changes nothing.
  Tab moves on in DOM order, to a card's `children` controls, a later member's
  controls, or past the group or the standalone card, and Shift+Tab returns to
  the member's control.
- **FR11 — The member's control reads what was typed.** The member's radio or
  checkbox is described by its input's text, so moving onto a radio member
  reads "Something else, radio button, checked, 4 of 4, Use Pulsar", and onto a
  checkbox card "Something else, checkbox, checked, Use Pulsar".
- **FR12 — Both submit.** A picked or checked, enabled member's value submits
  under the group's form name (`component:RadioList` FR2's `htmlName`,
  `component:SelectableCard` FR1). An enabled member's input submits its text
  under the input's own `name` whether or not its member is picked, because the
  input is not disabled while its member is unpicked; the group's value says
  which member is chosen. A standalone card's checkbox carries no form name and
  submits nothing, while its input's text still submits. A disabled member, or
  one in a disabled group, submits neither its value nor its input's text
  (`spec:AST-085` FR3).

### Content inside a card

- **FR13 — Interactive content inside a card keeps its own input.** Any
  interactive descendant of a SelectableCard other than the card's own hidden
  input (`component:SelectableCard` FR1), meaning anything Core's shared
  nested-control list `INTERACTIVE_SELECTORS` matches, keeps its own keys and
  clicks: a click, Space, or Enter on it goes to it and changes no selection,
  and inside a group a key in it neither moves nor picks. The shared list
  includes editable content (`[contenteditable]`, except
  `contenteditable="false"`). `labelField` is the one exception: focusing it
  picks the card (FR9), and a click, a tap, or a key inside it otherwise goes
  to the input and never toggles or clears the card. An unpicked card's `children` controls stay in the Tab
  order: the guard covers keys and clicks, not reachability.

### Platform support

- Supported feature/engine floor: the repository's supported engines; no new
  CSS or DOM feature. The members' radios stay native inputs where they are
  today.
- Unsupported behavior: none. Where a screen reader announces neither the clear
  nor the description, FR5 and FR6 still hold through the shared announcer and
  the description.
- Browser evidence: real keyboard and pointer input in Chromium and WebKit for
  FR1–FR3, FR7–FR10 and FR13; accessibility-tree receipts for FR3, FR7 and FR11;
  screen-reader receipts for FR5 within `spec:AST-009`'s evidence
  boundary.

## Current-state impact

- `component:RadioList`, `component:SegmentedControl` and SelectableCardGroup
  never clear a single choice. RadioList and SegmentedControl gain
  `isClearable`, and SelectableCardGroup's `type` gains `'singleClearable'`
  (FR1–FR6; `component:SelectableCardGroup` FR3 records it).
  `component:SegmentedControlItem` FR2 records that a segment's click from a
  pointer or Space clears in a clearable control, and Enter or a drag that
  lifts on the selected segment (`component:SegmentedControl` FR13) does not.
- FR3 gap: in Chromium, a re-render while focus is in a group with nothing
  picked makes the next Tab stop on the next member (a radio `name` rewrite
  breaks the browser's same-group skip); the group should manage `tabIndex`
  while nothing is checked.
- `component:SelectableCard` and `component:RadioListItem` gain `labelField`
  (FR7–FR12); SelectableCard gains a Label field part for it, and
  `component:RadioList` FR4 and `component:RadioListItem` FR3 and FR4 name a
  checked option's input as the one Tab stop it adds and how its radio is
  named. `component:TextInput` FR1 and AR1 and `component:TextArea` FR1 and
  AR1 record the input's shape inside `labelField`: no Field box or label
  element, named by the member's `label`, drawn as a borderless line. FR7 gap:
  `component:TextInput` and `component:TextArea` require their own `label`, so
  their types ask for it inside `labelField` too, where the member, a
  RadioListItem or a card, already supplies it from its own `label`.
- SelectableCard's guard for nested content covers keys as well as clicks and
  reads the shared `INTERACTIVE_SELECTORS` list (FR13), which includes editable
  content. This record does not change that list or any other reader of it.
- `component:ToggleButtonGroup` single mode already clears (FR4 there) and
  takes no `isClearable`; it is the toggle form of this rule.
- `family:action-groups` and `family:buttons` link this record for
  ToggleButtonGroup, whose single mode already clears, and `family:input-fields`
  links it for TextInput and TextArea, which fill `labelField`. RadioList,
  SegmentedControl and SelectableCardGroup are outside those families'
  membership and link this record from their own records.
- The consumer docs for each component above describe `isClearable` or
  `type="singleClearable"`, `labelField`, and content in `children`.

## Verification

| Contract    | Verification                                                                                                                                                                                                                           | Representative states                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1–FR4     | The shared radio-group accessibility suite with clear states for RadioList, SegmentedControl and SelectableCardGroup; per-component click, Space, Enter, arrow and drag cases; real keyboard in Chromium and WebKit with trusted input | checked then cleared; cleared then an arrow; Tab with nothing picked, which lands on the radios once, then a second Tab, which leaves the radios for the next control in DOM order; a forced re-render while focused, then Tab, which leaves the radios; Shift+Tab after a clear; Space on the checked member, including a `labelField` member, which clears and types nothing; Enter on the checked member; a drag that lifts on the selected segment; a disabled group                                                                                                                                                                                                                            | An arrow, Enter, focus move or drag that clears; a click or Space on the checked member that does not; radios with nothing picked that are more than one Tab stop; a cleared group that loses its role, name, positions or the radios' single Tab stop; a click or key in a `labelField` input that clears; a report other than `null`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| FR3 (focus) | Real pointer input in Chromium and WebKit; jsdom focus cases                                                                                                                                                                           | a pointer clear on a RadioList row's radio and on its label, and on a SelectableCard surface, with focus on the member, on another member, outside the group, and on nothing; the same clicks as picks                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | A pointer clear that leaves focus somewhere a pointer pick of the same member would not                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| FR5         | Real NVDA, JAWS, VoiceOver (macOS and iOS) and TalkBack receipts within `spec:AST-009`'s evidence boundary; shared-announcer tests                                                                                                     | a clear by Space; a clear by click; each supported pairing of screen reader and browser                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | A supported pairing that says nothing on a clear without the group's announcement, or a pairing that announces the clear twice                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| FR6         | jsdom description cases; Chromium accessibility-tree check                                                                                                                                                                             | a clearable group with and without a builder description, with a status message, and disabled with a reason; a group that is not clearable                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | A clearable group without the sentence, the sentence before the builder's description or after a status message or disabled reason, or the sentence on a disabled group or one that does not clear                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| FR7–FR12    | jsdom name, placeholder, description and position cases; Chromium accessibility-tree check; real keyboard in Chromium and WebKit with trusted input; form-submission cases                                                             | a RadioListItem option and a card member, unpicked; picked by an arrow, a click, Space, a pointer press in the input, or a typed letter on the radio; Space on the radio; a disabled member and a member of a disabled group; with and without text; a `TextArea` with several lines; a standalone card and a `type="multiple"` member with `labelField`, unchecked and checked, with Shift+Tab and ↑ from the input, the checkbox's description, and form submission, including a disabled member and a member of a disabled group with typed text, and an "Other" member picked, typed in, then left for another member; a `labelField` TextInput and TextArea given `status` and `statusVariant` | A `labelField` TextInput or TextArea given `status` or `statusVariant` that paints a status, sets `aria-invalid`, or gives no development warning naming the prop; a disabled member's value or typed text in the submitted form; an unpicked, enabled member's typed text missing from it; a Field box, label element, or border around a `labelField` input; a textbox inside the radio; a member missing from the count or an input counted; an input not named by `label`; an arrow that lands in the input; an input Tab stop while unpicked or unchecked; Shift+Tab or ↑ from the input that does not return to the member's radio or checkbox; a checkbox not described by the typed text; focus or typing that unchecks a checkbox card; focus or typing that does not pick, or a disabled member's input that picks or takes text; a Space on the radio that types instead of picking or clearing; ↑ at the caret's start that changes the pick; a caret key that leaves the input |
| FR7 (look)  | Real-browser stills in Chromium and WebKit of a member with `labelField`, at rest, focused and picked                                                                                                                                  | at rest; focused; picked; with text                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | A field border, background box or second outline drawn inside `labelField`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| FR13        | jsdom click and key cases; real keyboard and pointer in Chromium and WebKit with trusted input                                                                                                                                         | the card's own hidden input (which still selects); a button, a link, a `TextInput`, a checkbox and an editable region in a card's `children`; click, Space, Enter and arrow keys in each; a standalone card and a group member; `labelField` focus; a click, Space and a typed space inside a picked `labelField`; Tab through an unpicked card with `children` controls                                                                                                                                                                                                                                                                                                                            | A click, Space or Enter in a nested element that changes the selection; a key in it that moves or picks in the group; editable content whose click toggles the card; `labelField` focus that does not pick; a click or key inside `labelField` that toggles or clears; an unpicked card whose `children` controls drop out of the Tab order                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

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

### DEC-2 — "Something else" is a member card whose input takes the label's place

**Reference:** `spec:AST-144/DEC-2`
**Decider:** `cixzhang`, `2026-12-04` (16:01:59, 16:29:50, 16:58:50, 16:59:39, 17:05:09)

The owner said: "There's also stuff like, after selecting a radio item, the
"something else" free form option transforms into an "add context" input";
"I want the choice text variant to be another child and work the same as the
other cards"; "So in this case, we want the field to replace the label text in
the selectable card. Doable?"; "oh should it be like labelField? I dunno if
it's clear about which anatomy slot it takes up"; and "yeah maybe label,
labelField (inputs), children if you want input underneath, we do the guard
for any interactive element in children of the card". The answer in the
person's own words is one more member whose `labelField` takes the label's
slot, so it is picked, counted and arrowed to like the others. RadioListItem
takes `labelField` too, so an "Other: ____" option works the same as the other
options.

Rejected: a free-text slot that the group owns after its members; a new member
component, which would repeat SelectableCard's surface and membership
(`architecture:public-component-api` INV21); a `field` part beside the label,
which does not say which anatomy slot it takes.

### DEC-3 — Context for a pick is the product's composition

**Reference:** `spec:AST-144/DEC-3`
**Decider:** `cixzhang`, `2026-12-04` (16:29:50, 17:01:26, 17:08:19)

The owner said: "I think after selecitng, transforming it into the open choice
card is more like putting a card outside of the selectable card group"; "I
think this part can be another selectable card it would be a checkbox
outside"; and, of that card: ""Add context": its own checkbox card outside
the group. -- this doesn't need to be in the spec". A note on the chosen
option is built by the product from a standalone SelectableCard, whose
`children` and the guard (FR13) already cover it, so this record states no
rule for it.

### DEC-4 — A clearable single choice is a value of SelectableCardGroup's `type`, and a boolean elsewhere

**Reference:** `spec:AST-144/DEC-4`
**Decider:** `cixzhang`, `2026-12-04` (16:52:31; naming choice, option A)

The owner said: "can we do like singleTogglable or something similar?
Basically the isDeselectable is pointless for multiple types", and chose
"A: `type="singleClearable"`". SelectableCardGroup already chooses its
selection on `type`, so a single choice that can be cleared is the `type`
value `'singleClearable'`, and a clearable multiple choice cannot be written.
RadioList and SegmentedControl hold only a single choice and have no `type`
axis, so they take the boolean `isClearable`. It names an on/off fact about
the value, whether a pick can be cleared, rather than a choice of how the
control responds to an input, so `architecture:public-component-api` INV2's
`<thing>Behavior` naming does not apply.

Rejected: a boolean beside SelectableCardGroup's `type`, which a builder could
write with `type="multiple"`.

### DEC-5 — Interactive content inside a card keeps its own input

**Reference:** `spec:AST-144/DEC-5`
**Decider:** `cixzhang`, `2026-12-04` (17:03:21, 17:04:20, 17:05:09)

The owner said: "Hmm but we could also make any focusable element within the
card avoid this", "then if we want content underneath the option it just
becomes children", and "we do the guard for any interactive element in
children of the card". Every interactive element in a card's `children` keeps
its own keys and clicks through Core's one shared nested-control list, so a
card needs no slot per kind of content; `labelField` is the one element that
picks the card.

Rejected: a guard list of SelectableCard's own, which would drift from the one
every clickable container shares.

### DEC-6 — SelectableCardGroup's new features are recorded after its Core graduation

**Reference:** `spec:AST-144/DEC-6`
**Decider:** `cixzhang`, `2026-12-04` (17:54:06), approved after trying the
live prototype

The owner said: "Okay the selectable card group looks good lets make sure to
record the decision on the new features for it post core graduation".
SelectableCardGroup's `type="singleClearable"` is recorded on the group's Core
record, `component:SelectableCardGroup` FR3, and its members' `labelField`, the
guard for content inside a card and `renderIndicator` on
`component:SelectableCard`; this record points to both.

Rejected: recording the features on the Lab group before graduation, which
the owner's order put after it.

## Open questions

None.
