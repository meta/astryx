---
schema_version: 1
template_version: 1
kind: family
id: family:input-fields
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-09-20
owners: [cixzhang, imdreamrunner]
review_triggers: [behavior, layout, theming, accessibility]
verified_by:
  [
    packages/core/src/Field/Field.test.tsx,
    packages/core/src/InputGroup/InputGroup.test.tsx,
    packages/core/src/TextInput/TextInput.test.tsx,
    packages/core/src/Selector/Selector.test.tsx,
    packages/core/src/Typeahead/Typeahead.test.tsx,
    packages/core/src/Tokenizer/Tokenizer.test.tsx,
    packages/core/src/Typeahead/BaseTypeahead.test.tsx,
    packages/core/src/MultiSelector/MultiSelector.test.tsx,
    packages/core/src/Field/__tests__/SearchKeyboard.interaction.browser.spec.ts,
    packages/core/src/inputFontFloor.test.ts,
    packages/core/src/__tests__/StatusFieldFocus.a11y.chromium.spec.ts,
    packages/core/src/Field/useEntryErrorReport.test.tsx,
    packages/core/src/Field/useValueReplacesEntry.test.tsx,
  ]
members:
  [
    component:TextInput,
    component:TextArea,
    component:NumberInput,
    component:DateInput,
    component:DateRangeInput,
    component:DateTimeInput,
    component:TimeInput,
    component:FileInput,
    component:Selector,
    component:MultiSelector,
    component:ComplexSelector,
    component:Typeahead,
    component:Tokenizer,
  ]
architecture:
  [
    architecture:component-theming-surface,
    architecture:interaction-modality,
    architecture:public-component-api,
  ]
contributing: []
deciding_specs:
  [
    spec:AST-001/DEC-1,
    spec:AST-001/DEC-2,
    spec:AST-002/DEC-1,
    spec:AST-099/DEC-5,
    spec:AST-117/DEC-1,
    spec:AST-117/DEC-2,
  ]
---

# Input field family contract

<!-- path-applicability:v1 -->

```json
{
  "paths": [
    "packages/core/src/Chat/ChatComposer.tsx",
    "packages/core/src/PowerSearch/PowerSearch.tsx",
    "packages/richtext/src/RichTextEditor.tsx"
  ]
}
```

## Intent

A person should encounter one coherent input system: state display, behavior,
appearance, and size use consistent treatment and API contracts across members.
Each component still owns the interaction model specific to the value it edits.

This record separates normative family requirements from shipped facts. The
frontmatter `verified_by` list names representative evidence anchors rather than
every member suite. The membership list and adoption table are exhaustive for
the current family; changes to any member still require its focused evidence.

## Membership rule

A component belongs when its primary public purpose is collecting or editing a
form value through a labeled field surface with a content lane. Members use
`Field` semantics or own an equivalent field shell and can participate in
`FormLayout`.

- **Members:** TextInput, TextArea, NumberInput, DateInput, DateRangeInput,
  DateTimeInput, TimeInput, FileInput, Selector, MultiSelector,
  ComplexSelector, Typeahead, and Tokenizer.
- **Collaborators:** Field and FieldStatus provide shared field chrome;
  FormLayout arranges fields; InputGroup groups members that explicitly adopt its
  capability contract; InputClearButton, Spinner, Tooltip, and BaseTypeahead provide
  shared affordance or interaction behavior. These collaborators are not members.
- **Excluded:** CheckboxInput, RadioList, Switch, and Slider use labeled-control
  models without this content/end-lane geometry. PowerSearch and ChatComposer
  are higher-level compositions that consume member behavior rather than define
  another field primitive. BaseTypeahead is a combobox engine without a field
  surface. RichTextEditor stays outside this family until a family adoption is
  recorded.

FR10 and DEC-7 also bind CheckboxList, RadioList, and Slider. They stay
outside this family's geometry rules, but they compose Field, and every
component that composes Field targets base props and styling the same way.
FR16 also binds PowerSearch's control box and RichTextEditor's.

Membership follows public responsibility, not use of `inputWrapperStyles` or
another implementation helper.

## Shared owner

- This family owns the consistent cross-component treatment and API contract for
  input state display, behavior, appearance, and size. Sizing and end-control
  geometry are invariants within that broader purpose, not the purpose itself.
- `Field` owns the standalone label, description, status placement, and explicit
  `width` seam, and is the member's `container*` styling target under FR10 when
  it renders a box. A member omits its nested Field when a supported InputGroup
  owns the group label and supporting text.
- `FormLayout` owns outer arrangement, spacing, direction, form-level
  optionality, and the form-level entry error behavior default (FR14). It does
  not redefine a member's internal control geometry.
- `InputGroup` owns the row height (it grows with a set text size under
  `spec:AST-102` FR4), connected outer surface, edge alignment,
  and group-level focus presentation for admitted children. Admission follows the
  capability contract in FR3, not a permanent component allowlist; input-family
  membership alone does not imply support.
- Each admitted member owns the grouped adaptation that satisfies FR3. Ungrouped
  presentation and behavior remain component-owned and unchanged by admission.
  End controls may be ordinary flex items or a component-local lane; this family
  does not require one shared wrapper, measurement hook, target, custom property,
  or new public prop.
- Shared primitives retain their own visual and accessibility ownership. In
  particular, InputClearButton, Spinner, Tooltip, FieldStatus, and Icon do not
  become member-specific APIs when composed into a field.
- The internal hook `useEntryErrorReport`
  (`packages/core/src/Field/useEntryErrorReport.ts`) owns the shared part of
  FR15 for DateInput, DateTimeInput, NumberInput, and TimeInput: the status
  a shown rejection takes over a caller `status`, the alert that announces a
  message no shown status announces, and the `onEntryErrorChange` report
  (`spec:AST-118` FR5, FR7, FR8). Each member passes its rejection, its
  message, and whether a caller `error` status wins without the callback; when
  an entry is rejected and what its message says stay with the member. The
  same file's `useGroupRejectionMessage` hands a grouped member's own message
  to its InputGroup, whose status shows it (`component:InputGroup` FR7), and
  keeps the member's alert silent once a status has announced the rejection
  (`spec:AST-118` FR5).
- The internal hook `useValueReplacesEntry`
  (`packages/core/src/Field/useValueReplacesEntry.ts`) decides, for the same
  members, when a new `value` replaces a kept entry: a `value` that arrives in
  the same update as an Enter or blur that keeps rejected text does not
  (`spec:AST-118` FR4, FR6, DEC-14). Each member passes its `value` and a
  signal that changes at each such commit.
- The internal hook `useEntryErrorBehavior`
  (`packages/core/src/Field/useEntryErrorBehavior.ts`) resolves FR14 for
  DateInput, DateTimeInput, and TimeInput: the field's own
  `entryErrorBehavior`, else the nearest FormLayout's
  `defaultEntryErrorBehavior`, else `'complete'` (`spec:AST-117` FR2). Each
  member decides which of its rejections the resolved value holds until
  commit. NumberInput reveals every rejection at commit under both values, so
  it resolves nothing.
- FieldStatus owns its direct `attached` and `detached` message-box
  presentations. Field owns composition with an input: it consumes `tooltip`
  before rendering FieldStatus and applies the member's supported placement
  contract.

## Canonical concepts

| Concept              | Values or states                                               | Default semantics                                                                                                                                         | Stability                                            |
| -------------------- | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| field shell          | standalone Field or supported InputGroup path                  | One label/status owner surrounds the control                                                                                                              | shipped pattern                                      |
| field size           | `sm`, `md`, `lg` where supported                               | Same-size single-line controls align without one state changing the row                                                                                   | approved family rule                                 |
| inline size          | intrinsic, explicit `Field.width`, or containing layout        | A member keeps its available inline size across value and busy-state changes                                                                              | approved rule; Selector exception below              |
| end controls         | absent, clear, busy, status, disclosure, or component content  | Every rendered control has non-overlapping space; absent controls leave no unexplained reserve                                                            | approved family rule                                 |
| grouped row          | standalone or admitted InputGroup child                        | InputGroup owns row height (grows with a set text size under `spec:AST-102` FR4), connected edges, and group focus; the child owns its grouped adaptation | approved capability contract; shipped adoption below |
| disabled reason      | absent or component-supported `disabledMessage`                | The reason remains keyboard- and assistive-technology-reachable while mutation stays blocked                                                              | approved family rule where exposed                   |
| input busy           | explicit `isLoading` or pending `changeAction` where exposed   | The field value is resolving or being saved                                                                                                               | approved by DEC-2 and AST-001                        |
| focus-zoom floor     | iOS or non-iOS text entry                                      | iOS text-entry controls floor rendered text at 16 CSS px to prevent focus zoom; other platforms retain theme sizing                                       | approved family rule                                 |
| source busy          | component-owned async search or option loading                 | Supporting data work is separate from input `isLoading`                                                                                                   | component/system-spec owned                          |
| Transition Action    | absent or component-supported `changeAction`                   | Callback first, optimistic value next, Action in a transition, one busy presentation                                                                      | approved family rule where exposed                   |
| status placement     | `attached`, `detached`, or `tooltip` at the input-family layer | Attached is the default where the member supports safe overlap; detached and tooltip remain available to every input                                      | approved family rule                                 |
| prop targets         | base props, `container*`, `control*`                           | Base props reach the primary semantic control; `container*` reaches Field; `control*` reaches the control box; no root styling input                      | approved by DEC-7                                    |
| entry error behavior | `complete` or `blur-or-enter` on members that reject entries   | A member reveals its own rejection as it ships, or holds every signal of it until commit; a field's own prop wins over the form's                         | approved by `spec:AST-117`                           |

## Cross-component invariants

- **FR1 — Inline size is stable across ordinary field states.** In the same
  containing layout, a member MUST NOT change its outer available inline size
  merely because placeholder content becomes a value, or because a busy,
  status, or clear control appears. Explicit `width`, parent layout, and
  responsive constraints still apply. Standalone Selector is the DEC-1
  exception and may follow its displayed content.
- **FR2 — Rendered end controls own non-overlapping space.** Text, tokens, the
  caret, and selected content MUST NOT paint or receive pointer input underneath
  a clear action, Spinner, status control, disclosure, or component-owned end
  content. A lane that is absent MUST NOT leave stale or unexplained space.
  This is an observable requirement, not a mandate for measurement or a shared
  lane primitive.
- **FR3 — InputGroup admission requires a complete grouped adaptation.** Any input
  member MAY participate when its owning component explicitly adopts grouped mode
  and proves all of the following: it resolves a compatible control height and size
  from the group; removes or suppresses competing outer Field, border, radius, and
  surface geometry; delegates the connected outer border, radius, and group-level
  focus presentation coherently; keeps content within the single-row group geometry
  through component-owned truncation, folding, clipping, or overflow; and preserves
  the input's accessible name and description, value semantics, keyboard behavior,
  focus behavior, and editing or selection model. Admission follows these
  capabilities rather than a permanent allowlist. Family membership or context
  consumption alone is insufficient.
- **FR4 — Disabled reasons remain reachable where supported.** When a member
  exposes `disabledMessage`, the inactive field remains focusable
  (`spec:AST-085`) and exposes the reason while editing, selection, and
  activation stay blocked.
  Components without that public concept are not required to add it.
- **FR5 — Input loading describes the value, not supporting data.** Where a
  member exposes `isLoading`, it means the field value is resolving or being
  saved. It MUST NOT make independently supplied options unavailable or change
  a data-source prop's contract. Initial option-source pending is the separate
  explicit state required by AST-001.
- **FR6 — Transition Actions preserve immediate feedback.** Where a member
  exposes `changeAction`, every documented value-change path runs `onChange`
  first, presents the proposed controlled value optimistically, runs
  `changeAction` in a React transition, and contributes to the same busy
  presentation until the controlled value accepts or replaces it.
- **FR7 — Component-owned source work keeps family geometry and accessibility.**
  Typeahead and Tokenizer own asynchronous search state through BaseTypeahead,
  not through the family `isLoading` meaning. Their visible source-busy feedback
  still MUST be named, expose busy semantics on the combobox — or, in a
  presentation without a combobox, such as Tokenizer's sheet
  (`component:Tokenizer` DEC-3), on the result list the search updates — and
  satisfy FR1, FR2, and FR3 where grouped.
- **FR8 — Status placement follows member capability.** Every input MUST offer
  `detached` and `tooltip`. A member supports `attached` only when its direct
  control is opaque, bordered, fixed-height (a height set by its resolved size,
  which grows with a set text size under `spec:AST-102` FR4), and its owning root reliably
  reflects the resolved size used for overlap. Where supported, `attached` is
  the default. Wrapped, custom, tall, or translucent surfaces normally use
  `detached` or a component-owned placement. Direct FieldStatus continues to
  support only `attached` and `detached`; Field consumes `tooltip` before
  rendering it.
- **FR8a — Only the editor draws a status field's focus.** In a field with
  status (error, warning or success), the field draws its focus paint only
  while its editor has focus: the input, text area or trigger that holds the
  value. The status border stays, the inset focus ring shows, and in forced
  colors the border turns Highlight. A clear, calendar, stepper, status or
  other button inside the field shows only its own focus indicator. This holds
  for every member that applies the shared status focus styles, in every
  presentation, and every theme keeps this focus paint (DEC-11). A field
  outside Core that applies the exported status styles and marks no editor
  keeps the paint for any focus inside it.
- **FR9 — The focus-zoom floor is iOS-specific.** A text-entry control that uses
  the family focus-zoom guard MUST resolve its editable text to at least 16 CSS
  px on the supported iOS touch path. Android, desktop touch, and other non-iOS
  coarse-pointer environments MUST keep the active theme's type scale rather
  than inheriting the iOS floor. The platform-detection mechanism remains an
  implementation detail, but it MUST preserve those observable outcomes.
- **FR10 — Base props reach the control; styling reaches named parts only.**
  This is the input family's exception to base styling: where
  `architecture:public-component-api` and `spec:AST-071` give a component a root
  `xstyle`, `className`, and `style`, a Field-composed component has none. In
  every component that composes Field:
  1. `ref`, `id`, `data-*` (including `data-testid`), `aria-*`, `hidden`,
     `inert`, `dir`, and DOM event handlers MUST reach the primary semantic
     control: the native input, textarea, or combobox/trigger element that
     carries the field's accessible name and value. For a group input
     (RadioList, CheckboxList) the primary semantic control is the group element
     (`role="radiogroup"` or `role="group"`); per-option props stay on the option
     API.
  2. The component's props type MUST NOT accept root `xstyle`, `className`, or
     `style`; passing one is a type error, and a value an untyped caller passes at
     runtime is not applied.
  3. `containerXstyle`, `containerClassName`, and `containerStyle` MUST reach the
     Field box when one renders. Where none renders (inside InputGroup, in
     horizontal-label FormLayout, where Field lays out its children directly in
     the form's columns, and inside a choice member's `labelField`
     (`spec:AST-144` FR7)), they have no effect and a development build warns.
     FR10 limit: Astryx renders no Field box there, so `container*` styles
     nothing.
  4. `controlXstyle`, `controlClassName`, and `controlStyle` MUST reach the
     visual control box: the element that paints the field border and
     background and contains its icons and end controls. They never target the
     native input. Each set is one `spec:AST-071` part set.
  5. Styling never reroutes: no layout moves `container*` to the control box or
     `control*` to Field.
  6. Where the caller renders the control (`renderTrigger`, `spec:AST-055`),
     neither the Field box nor the control box renders: `container*` and
     `control*` have no effect and a development build warns.

  Component-owned value callbacks (`onChange(value)`) are typed out of base
  props and keep their value signature. Retargeting a base prop changes the
  element a consumer DOM handler reaches, not its order or cancellation behavior:
  a component keeps the order and cancellation it released and states any order
  that differs from component-first composition in its docs and JSDoc. A handler
  a component forwards for the first time composes component-first through the
  shared composition helper. No component and no layout may vary the prop
  targets.

- **FR11 — The clear control's tooltip names the action, not the field.**
  Every member's clear control MUST show the localized generic tooltip "Clear"
  on hover and keyboard focus, whatever the field's label or the scope of the
  clear. Its accessible name stays contextual and member-owned, such as "Clear
  Search" or "Clear all Countries", and contains the visible word.
- **FR12 — A search input asks for a Search key and no autocorrection.** The
  search input of Typeahead, Tokenizer, and the Selector and MultiSelector
  search row MUST carry `enterkeyhint="search"` and `autocorrect="off"`, so a
  touch keyboard shows its Search key and leaves names and identifiers as typed.
  They are keyboard hints only: Enter does what each member's own contract
  says, whatever the key shows, and desktop browsers ignore both. They are
  member-owned defaults with no caller prop on these members;
  `component:TextInput` FR16 admits the keyboard props only on TextInput and
  TextArea, where a caller sets `enterKeyHint="search"` for a search field.

- **FR13 — A member that brings up the keyboard stays above it.** When the
  on-screen keyboard opens, a member's focused text-entry field stays visible
  above it when the member renders in the page's scrolling content, in a Core
  host such as a sheet, or in an app's fixed bar docked to the viewport's bottom
  edge with no `translate` of its own; a member in such a bar rides the keyboard
  with it, as `spec:AST-099` FR9 defines. A member inside any other fixed
  container, one floating above the bottom edge, one that sets its own
  `translate`, or a full-viewport one, is not moved; the app positions it. This
  covers TextInput, TextArea, NumberInput, the typed fields of DateInput,
  DateTimeInput, and TimeInput, the inputs of Typeahead and Tokenizer, and the
  search row of Selector and MultiSelector. It is internal behavior with no prop
  or other public API, as `spec:AST-099` FR9 requires; that record owns the
  observable rule and the full list of covered fields, including those of
  PowerSearch, CommandPalette, and ChatComposer. A member whose field brings up
  no keyboard, such as DateRangeInput, FileInput, ComplexSelector, or a touch
  picker field with no input mode, is outside it.

- **FR14 — Members that reject entries share one entry error behavior.**
  DateInput, DateTimeInput, TimeInput, and NumberInput take
  `entryErrorBehavior`: `'complete'`, the default, keeps each member's shipped
  timing, and `'blur-or-enter'` holds every signal of a rejection until Enter or blur.
  FormLayout's `defaultEntryErrorBehavior` sets it for a form, and a field's own
  prop wins. `spec:AST-117` owns the rule. Members that reject nothing
  themselves, such as TextInput, Selector, and DateRangeInput, take no
  entry error behavior.
- **FR15 — Rejected entries are never flagged early or dropped silently.**
  DateInput, DateTimeInput, TimeInput, and NumberInput reveal a value rejection
  once the entry is complete and a text rejection at commit, show every
  rejection as a visible message with the invalid state and one announcement, in
  a standalone field as the field's error status and inside an InputGroup as the
  group's status (`component:InputGroup` FR7), and keep rejected typed text at
  commit. Inside an InputGroup, `spec:AST-118` AR2 states the one repeat of that
  announcement, and the `spec:AST-118` AR3 gap that is outside the fix names the
  one rejection that shows no message; a native control restores its committed
  value at blur and keeps the rejection's message. What a form posts does not
  change (`spec:AST-118` FR4). A `warning` or `success` caller status, or an
  `error` status without a message, never hides a rejection's message. A caller
  `error` status with a message shows in place of it on NumberInput and
  TimeInput, and on DateInput only with `onEntryErrorChange`, and an
  InputGroup's `error` status with a message shows in place of a grouped
  member's message; NumberInput and TimeInput report each rejection through
  `onEntryErrorChange`. A typed number is complete only at commit, so
  NumberInput reveals its rejections at Enter or blur and nothing while the
  person types. `spec:AST-118` owns the rule, including when each kind of entry
  is complete. FileInput's rejections are of picked files, which it drops from
  its value, and stay outside this rule.

- **FR16 — Every input box carries the `field-box` theme target.** The family
  owns `field-box`, a public theme target that styles the box of every input
  with one rule.
  1. In each member other than DateTimeInput, the visual control box of FR10
     MUST carry `field-box` beside the member's own target, standalone and
     inside InputGroup, in every presentation, and in FileInput's input and
     dropzone modes. PowerSearch's control box carries it in both
     presentations, and RichTextEditor's box carries it. DateTimeInput paints
     two boxes, so its date and time segments each carry it, beside the
     segment's own target, and the row around them does not.
  2. A control that paints no input box MUST NOT carry it: a Selector,
     MultiSelector, or ComplexSelector with the `secondary` or `ghost` variant,
     a trigger the caller renders, and a member inside a choice's `labelField`.
     The InputGroup row, InputGroupText, FieldLabel, search rows inside a menu
     or popover, and ChatComposer do not carry it.
  3. `field-box` MUST reflect the field's `size` and, while one is shown, its
     status type as `status`. Other props and states stay on the component's own
     target.
  4. On each box, `field-box` guarantees `backgroundColor`, `borderColor`,
     `borderStyle`, `borderWidth`, `borderRadius`, and `boxShadow`. While the
     box draws its focus paint (its focus border and inset ring, under FR8a in a
     field with status), that paint MUST stay over these properties.
  5. A theme styles one input apart from the rest through that input's own
     target. `architecture:theme-compilation` INV24 states which rule wins.

## Allowed component variation

- **AV1 — Native versus composed control.** Text fields may use native inputs;
  selection controls may use button/listbox or dialog composition.
- **AV2 — End-control mechanism and meaning.** A member may use in-flow flex
  items or a component-local out-of-flow lane and may render clear, busy,
  status, disclosure, stepper, or documented custom content. The mechanism does
  not weaken FR1 or FR2.
- **AV3 — Block-axis growth and grouped adaptation.** TextArea and Tokenizer may
  grow in the block axis for multiline or multi-token content while ungrouped.
  InputGroup admission does not change those standalone defaults. In grouped mode,
  an admitted component owns a presentation that satisfies FR3. Tokenizer is
  admitted on that basis and, when the caller does not choose another supported
  overflow mode, MUST default to a component-owned overflow treatment that preserves
  the group's single-line appearance. This grouped default does not require a new
  public prop or theme target.
- **AV4 — Action callback shape.** Text-editing members may pass their change
  event to `changeAction`; structured-value members may pass only the proposed
  value. Component docs own the exact callback type.
- **AV5 — Supported concepts vary.** A member need not add `size`, `isLoading`,
  `changeAction`, `disabledMessage`, clear, or InputGroup support merely to join
  the family. When it exposes one of those concepts, the matching family rule
  applies.
- **AV6 — Attached-status support.** A member that cannot satisfy FR8 keeps
  attached unavailable rather than approximating the overlap. It still offers
  detached and tooltip through the family status contract.
- **AV7 — Platform detection.** Implementations may use any supported capability
  test that identifies the iOS touch path without applying the floor to non-iOS
  coarse pointers. This contract does not require a particular CSS query,
  browser string, or shared helper.

## Representative matrix

| Member and state                                                    | Shared invariant                                                                                                                                         | Deliberate variation                                                                                          |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| TextInput / empty, valued, or input-busy                            | Stable inline size; in-flow end controls do not overlap text                                                                                             | Native input and optional clear/status controls                                                               |
| Selector / placeholder or selected                                  | End controls and grouped row remain bounded                                                                                                              | Standalone inline size may follow displayed content under DEC-1                                               |
| Typeahead / empty, selected, or source-busy                         | Stable inline size and one non-overlapping end area, standalone and grouped                                                                              | Editable input becomes a selected Token; source busy is BaseTypeahead-owned                                   |
| Tokenizer / standalone tokens, source-busy, and endContent          | Stable inline size and clear content/end-control separation                                                                                              | Standalone tokens may wrap and grow the field in the block axis                                               |
| Tokenizer / admitted InputGroup mode                                | Group height, connected surface, semantics, and keyboard behavior remain coherent                                                                        | Grouped default uses a single-line overflow treatment; caller-selected supported overflow may vary within FR3 |
| ComplexSelector / placeholder, selected, or input-busy              | Stable field surface and non-overlapping Spinner/disclosure                                                                                              | Caller owns rich popup content; no shipped InputGroup support                                                 |
| Admitted member / InputGroup                                        | Compatible size/height, one outer surface/focus owner, one-row geometry, and preserved semantics                                                         | Component owns its internal grouped truncation, folding, clipping, or overflow                                |
| Member with `disabledMessage`                                       | Reason is reachable; mutation remains blocked                                                                                                            | Component owns the focus target and Tooltip composition                                                       |
| Member / validation status                                          | Detached and tooltip are available; attached is default only when supported                                                                              | Component owns whether its control safely satisfies attached eligibility                                      |
| Floored text entry / iOS touch                                      | Editable text resolves to at least 16 CSS px and focus does not trigger browser zoom                                                                     | Theme size may already satisfy the floor                                                                      |
| Floored text entry / non-iOS coarse pointer                         | The active theme's type scale remains in force                                                                                                           | Platform and input hardware may vary                                                                          |
| Field-composed component / standalone, horizontal-label, InputGroup | Base props on the primary semantic control; `container*` on the Field box where one renders; `control*` on the control box; root styling is a type error | `container*` has no effect where no Field box renders                                                         |

## Adoption and exceptions

### Current shipped facts

| Component       | Current adoption                                                                                                                       | Recorded exception                                                                                                                                 |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| TextInput       | Field, FormLayout, InputGroup, size, width, `isLoading`, `changeAction`, clear, status, and disabled reason                            | none                                                                                                                                               |
| TextArea        | Field, FormLayout, size, width, `isLoading`, `changeAction`, status, and disabled reason; block-axis growth                            | not InputGroup-compatible                                                                                                                          |
| NumberInput     | Field, FormLayout, InputGroup, size, width, `isLoading`, `changeAction`, clear, status, and disabled reason                            | none                                                                                                                                               |
| DateInput       | Field, FormLayout, InputGroup, size, width, `isLoading`, `changeAction`, clear, status, and disabled reason                            | none                                                                                                                                               |
| DateRangeInput  | Field, FormLayout, size, width, `isLoading`, `changeAction`, clear, status, and disabled reason                                        | not InputGroup-compatible                                                                                                                          |
| DateTimeInput   | Field, FormLayout, size, width, `isLoading`, `changeAction`, clear, status, and disabled reason                                        | not InputGroup-compatible                                                                                                                          |
| TimeInput       | Field, FormLayout, InputGroup, size, width, `isLoading`, `changeAction`, clear, status, and disabled reason                            | grouped sheet surface lacks the hidden label, description, and status, and a grouped tooltip status describes nothing (`component:TimeInput` FR10) |
| FileInput       | Field, FormLayout, width, size, `isLoading`, `changeAction`, clear, status, and disabled reason                                        | `size` sets the input-mode row height and is reflected in both modes; dropzone geometry is component-owned                                         |
| Selector        | Field, FormLayout, InputGroup, size, width, `isLoading`, `changeAction`, clear, status, and disabled reason                            | DEC-1 permits standalone content-sized width                                                                                                       |
| MultiSelector   | Field, FormLayout, InputGroup, size, width, `isLoading`, `changeAction`, clear, status, and disabled reason                            | trigger-display modes remain component-owned                                                                                                       |
| ComplexSelector | Field, FormLayout, size, width, `isLoading`, `changeAction`, and status                                                                | no InputGroup or disabled-reason API                                                                                                               |
| Typeahead       | Field, FormLayout, InputGroup, size, width, clear, status, disabled reason, and BaseTypeahead source loading                           | no family `isLoading` or `changeAction`; search lifecycle is component-owned                                                                       |
| Tokenizer       | Field, FormLayout, InputGroup, size, width, clear, status, disabled reason, BaseTypeahead source loading, and multi-token block growth | no family `isLoading` or `changeAction`                                                                                                            |

The current text-entry controls that already carry a 16px anti-zoom floor apply it
only on iOS. This includes input-family members and the existing shared or
higher-level text-entry collaborators covered by the family-wide source guard;
DEC-6 does not require unrelated components to add a new floor.

### Implementation gaps

- **Typeahead state geometry:** current main removes the intrinsic-width input
  from layout when a selected Token is shown, so a content-sized parent can
  collapse the field onto the value. Its clear control is separately positioned,
  and current source-busy feedback is an in-flow static clock without
  `aria-busy`; selected, source-busy, and grouped combinations do not have the
  focused geometry coverage required by FR1–FR3 and FR7. Any implementation keeps its
  DOM/CSS mechanism component-owned and must be reviewed against this contract at
  its exact head.
- **Tokenizer state geometry and grouped admission:** current main positions
  `endContent` and clear controls out of flow without reserving their rendered
  width, so narrow input content can pass underneath them. Token count can also
  change intrinsic inline size. Tokenizer is InputGroup-compatible:
  `component:Tokenizer` FR30 records its grouped mode under FR3, with a
  single-line overflow treatment and ungrouped behavior unchanged.
- **Selector source-state semantics:** Selector and MultiSelector keep provided
  options available while input `isLoading` is true, but current empty/no-result
  presentation still treats that flag as option-source pending and neither
  component has the explicit source-pending API required by AST-001.
- **Transition Action coverage:** the current FileInput clear affordance
  calls `onChange` without `changeAction`, and FileInput does not
  explicitly hold the proposed controlled files as an optimistic value while
  its Action is pending. Other exposed clear paths inspected on current main
  route through their ordinary Action pipeline. These are conformance gaps
  under FR6, not alternate family semantics.
- **Status placement conformance:** current Field defaults attached for arbitrary
  children without proving the control satisfies FR8. TextArea, Tokenizer, and
  FileInput's dropzone are representative tall, wrapped, or custom surfaces that
  cannot inherit attached solely from the shared default. Some member docs also
  omit tooltip or the whole status-placement projection even though Field
  consumes the family sentinel. Follow-up work must make attached capability and
  the three input-level choices accurate in each member's API and docs.
- **Attached FieldStatus overlap:** attached placement is limited to eligible
  members whose direct control and owning root reliably expose resolved size.
  Eligible members preserve attached placement; unsupported wrapped, custom, tall,
  and translucent surfaces retain component-owned placement, normally detached.
  Overlap derived from a descendant `data-size` does not by itself establish
  eligibility or root-size ownership.
- **On-screen keyboard (FR13):** TextInput, TextArea, and NumberInput meet FR13
  through `spec:AST-099` FR9, apart from the missing scroll range (its Gap 11),
  a modal BottomSheet shorter than `tall` (its Gap 19), and Back in Firefox for
  Android (its Gap 21). For the other members, `spec:AST-099` lists each gap.
- **Rejected entries (FR15):** Inside an InputGroup, a rejection whose message
  the member's own `error` status with a message replaces (`spec:AST-118` FR7)
  shows no visible message. `spec:AST-118` lists each gap.
- **Shared box target (FR16):** FR16 gap: no input box carries `field-box`.
- **Verification coverage:** current unit tests prove composition, semantics, and
  individual state behavior, but do not yet provide the complete real-browser
  inline-size/end-overlap matrix below. This current record names those
  implementation gaps rather than claiming they are already fixed.

The verification map names representative evidence, not every member suite.
The exhaustive coverage obligation follows the membership and adoption tables.

## Verification map

| Contract | Verification                                                                                                                                                                                                                                                                                                             | Representative members and states                                                                                                 | Mutation or failure expectation                                                                                                                                                                                                                                                                                                            |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FR1      | Real-Chromium before/after inline-size measurements in block, flex-item, inline-block, grid auto-track, and explicit-width containers                                                                                                                                                                                    | TextInput baseline; Selector exception; Typeahead empty/selected/source-busy; Tokenizer zero/one/many tokens                      | Value or busy state changes the field's outer inline size outside a recorded exception                                                                                                                                                                                                                                                     |
| FR2      | Real-Chromium content-box/control-box overlap matrix at narrow supported widths and LTR/RTL                                                                                                                                                                                                                              | clear, Spinner, status, disclosure, Tokenizer `endContent`; alone and combined                                                    | Content, caret, or pointer hit area intersects a rendered end control, or stale reserve remains after it unmounts                                                                                                                                                                                                                          |
| FR3      | InputGroup unit tests plus rendered size/height, surface/focus-ownership, overflow, and interaction checks                                                                                                                                                                                                               | every admitted member; Tokenizer zero/one/many tokens, focused/unfocused, explicit/default overflow; mismatched child/group sizes | A child keeps competing outer geometry, expands or adds a row, loses connected focus/border ownership, or changes naming, keyboard, focus, editing, or selection semantics                                                                                                                                                                 |
| FR4      | Keyboard, pointer, and accessibility-tree tests                                                                                                                                                                                                                                                                          | each member that exposes `disabledMessage`                                                                                        | Reason becomes unreachable, or the disabled control mutates/activates                                                                                                                                                                                                                                                                      |
| FR5      | Selector and MultiSelector interaction and announcement tests from AST-001                                                                                                                                                                                                                                               | populated options while input-busy; explicit source-pending; completed empty                                                      | Input busy suppresses supplied options or substitutes for source state                                                                                                                                                                                                                                                                     |
| FR6      | Focused callback/order/optimistic/busy tests for every Action-capable mutation path                                                                                                                                                                                                                                      | typing, selection, calendar/preset, file selection, and clear where exposed                                                       | Callback/Action order changes, optimistic feedback disappears, or a clear path bypasses the Action contract                                                                                                                                                                                                                                |
| FR7      | Typeahead/Tokenizer source-busy tests and real-browser geometry checks                                                                                                                                                                                                                                                   | direct BaseTypeahead, standalone wrappers, grouped Typeahead, selected/tokenized values                                           | Busy feedback is unnamed/duplicated, `aria-busy` is absent, or source loading changes row/inline geometry                                                                                                                                                                                                                                  |
| FR8      | Representative member tests plus real-browser overlap/opacity/height checks                                                                                                                                                                                                                                              | eligible single-line direct controls; wrapped, custom, tall, and translucent controls; all three placements                       | Attached is missing where supported, appears where unsafe, or tooltip reaches direct FieldStatus                                                                                                                                                                                                                                           |
| FR8a     | `__tests__/StatusFieldFocus.a11y.chromium.spec.ts` (real Chromium, with and without forced colors; each inner control keeps its own indicator)                                                                                                                                                                           | every member and presentation with an error status, a status tooltip button and a clear button                                    | The field paints focus while a clear, calendar or status button has focus, or paints none while its editor has focus                                                                                                                                                                                                                       |
| FR9      | `inputFontFloor.test.ts`, focused computed-style checks, and real iOS Safari focus evidence                                                                                                                                                                                                                              | iOS touch, non-iOS coarse pointer, and desktop fine pointer                                                                       | iOS renders below 16 CSS px or focus zooms, or a non-iOS coarse pointer receives the iOS-only floor                                                                                                                                                                                                                                        |
| FR10     | A type test over every Field-composed component's props that fails if one accepts root `xstyle`, `className`, or `style`; per-component render tests for every base prop, `container*`, and `control*` prop and for the development warnings when no Field box renders or the caller renders the control                 | every Field-composed component standalone, in horizontal-label FormLayout, and inside InputGroup where admitted                   | A component type-checks with root styling, a base prop lands off the primary semantic control, `container*` lands off the Field box or on the control box, `control*` lands off the control box, or the no-Field-box warning is missing                                                                                                    |
| FR11     | `InputClearButton.test.tsx` tooltip and accessible-name assertions, plus real-Chromium hover captures                                                                                                                                                                                                                    | a long field label; a locale override; light and dark                                                                             | The tooltip repeats the field label, or the accessible name loses the field label                                                                                                                                                                                                                                                          |
| FR12     | `Typeahead.test.tsx`, `BaseTypeahead.test.tsx`, `Tokenizer.test.tsx`, `Selector.test.tsx`, and `MultiSelector.test.tsx` cases for both attributes, with Enter keeping its member-owned effect; `SearchKeyboard.interaction.browser.spec.ts` on a touch-emulated phone, where the search input a tap focuses carries both | Typeahead; Tokenizer; Selector and MultiSelector search row; a phone viewport with touch emulation                                | A missing attribute, or an Enter whose effect changes with the label, fails                                                                                                                                                                                                                                                                |
| FR13     | TBD (gap): the per-field keyboard focus tests and simulator evidence `spec:AST-099` FR9 names                                                                                                                                                                                                                            | each member FR13 covers, in the page, a sheet, a docked bar Core moves, a floating bar, and a bar with its own `translate`        | A focused field left under the keyboard in a scroller (including one inside a fixed container FR9 leaves to the app), a Core host, or a docked bar Core moves, or a public prop for the behavior; a field with no scroller between it and a floating, own-`translate`, or full-viewport host is the app's to position and is not a failure |
| FR14     | `DateInput.test.tsx`, `DateTimeInput.test.tsx`, `TimeInput.test.tsx`, and `NumberInput.rejectedEntry.test.tsx` entryErrorBehavior cases; `FormLayout.test.tsx` "FormLayout defaultEntryErrorBehavior" cases                                                                                                              | DateInput, DateTimeInput, TimeInput, and NumberInput under each value, standalone and in a FormLayout                             | A signal appears before commit under `'blur-or-enter'`, `'complete'` differs from the shipped behavior, or a form default outranks a field's own prop                                                                                                                                                                                      |
| FR15     | `NumberInput.rejectedEntry.test.tsx`; `TimeInput.test.tsx` and `NativeTimeInput.test.tsx` rejected-entry suites; the DateInput and DateTimeInput rejected-entry suites their records name; `InputGroup.memberRejection.test.tsx` for the grouped cases                                                                   | DateInput, DateTimeInput, TimeInput, and NumberInput, typed and native, standalone and grouped                                    | An unfinished entry is flagged, a commit drops rejected text, a rejection shows no message, or its signals part.                                                                                                                                                                                                                           |
| FR16     | A rendered test over every member, presentation, and exclusion for the target and its reflected `size` and `status`; real-Chromium computed styles for each guaranteed property; the FR8a checks repeated under a theme that sets a `field-box` border and shadow                                                        | every member standalone and grouped; both FileInput modes; each Selector-family variant; PowerSearch in both presentations        | An input box lacks the target, an excluded control has it, or a theme's border or shadow hides the focus paint                                                                                                                                                                                                                             |

## Decision links

- `spec:AST-144` — TextInput and TextArea fill a choice card's or option's
  `labelField`, an answer in the person's own words in the label's place;
  inside it, the member, a RadioListItem or a card, supplies the input's name
  from its own `label`.

### DEC-1 — Selector is the standalone inline-size exception

**Decider:** `cixzhang`, `2026-08-30`

Selector belongs to the input-field family, but a standalone Selector may size
with its displayed placeholder or selected value. This exception does not remove
constraints imposed by FormLayout, a supported InputGroup, or explicit product
layout.

### DEC-2 — Input loading describes value resolution or saving

**Decider:** `cixzhang`, `2026-08-30`

For members that expose `isLoading`, it describes the field value resolving or
being saved. It does not mean option or supporting data is loading. Data-source
props keep their normal contract while the value is busy.

`spec:AST-001/DEC-1` and `spec:AST-001/DEC-2` apply that distinction to Selector
and MultiSelector: provided options stay available, zero options is a no-choice
state, and initial option-source pending must be explicit.

### DEC-3 — Transition Actions are an input-family contract

**Decider:** `cixzhang`, `2026-08-30`

The optional `changeAction` API and its optimistic/pending behavior belong to the
input family. Component docs own each value and event type, but members do not
independently redefine callback ordering, optimistic feedback, or busy-state
semantics.

Public API admission remains owned by `spec:AST-002/DEC-1`; this family adds no
separate invalid-state or API-guardrail policy.

### DEC-4 — Attached status is conditional capability, not universal geometry

**Decider:** `cixzhang`, `2026-08-31`

Every input offers detached and tooltip status placement. A member offers
attached only when its direct control is opaque, bordered, fixed-height, and its
owning root reliably reflects the resolved size used for overlap. Attached is the
default whenever it is supported. Wrapped, custom, tall, or translucent surfaces
normally use detached or retain component-owned placement. A fixed height is
one set by the resolved size, which grows with a set text size under
`spec:AST-102` FR4.

Direct FieldStatus remains limited to attached and detached presentation. Tooltip
is an input-family composition that Field consumes before rendering FieldStatus.

Rejected: deriving universal attached overlap from any descendant `data-size`,
because descendant metadata does not prove the direct surface is opaque,
bordered, fixed-height, or the owner of that resolved size.

### DEC-5 — InputGroup admission is capability-based

**Decider:** `cixzhang`, `2026-09-09`

InputGroup compatibility is not a closed component allowlist. Any input-family
member may participate when its component contract and implementation explicitly
adopt grouped mode and satisfy FR3: compatible resolved size and control height, no
competing outer Field or surface geometry, coherent connected border/radius/focus
ownership, single-row group geometry, and unchanged input semantics and keyboard
behavior.

Tokenizer is admitted under this rule. Its ungrouped wrapping and overflow defaults
remain unchanged. In grouped mode, when no supported overflow mode is selected by
the caller, Tokenizer defaults to a component-owned treatment that preserves the
group's single-line appearance. The implementation may reuse its existing overflow
surface; this decision adds no public prop, callback, theme target, or generic
InputGroup branch.

Rejected: a permanent hard-coded allowlist, a Tokenizer-only exception, allowing
context consumption without a complete grouped adaptation, or forcing standalone
multiline/multi-token inputs into single-line presentation.

### DEC-6 — The 16px focus-zoom floor applies only on iOS

**Decider:** `cixzhang`, `2026-09-20`

Text-entry controls that carry the anti-zoom safeguard resolve editable text to at
least 16 CSS px on the supported iOS touch path. Other coarse-pointer platforms
keep the active theme's type scale because they do not share the iOS focus-zoom
behavior this safeguard addresses.

The contract owns the observable platform outcomes, not a particular feature
query or source pattern. Existing shared and higher-level text-entry surfaces may
reuse the family rule without becoming input-family members, and this decision
does not require unrelated controls to adopt a new floor.

Rejected: applying the 16px floor to every coarse pointer. Pointer precision does
not establish the iOS browser behavior and inflates text on Android and
input-capable touch laptops without preventing a corresponding zoom failure.

### DEC-7 — Field-composed components forbid root styling

**Decider:** `cixzhang`, `2026-10-11`

A caller passing a base prop to a field wants the control a person operates, so
`ref`, ids, test ids, ARIA, and handlers reach the primary semantic control. A
field has two styleable surfaces, the whole field and its visual control box,
and a root `xstyle` would have to pick one silently. So the family declares an
exception to base styling: no root styling input, only `container*` for Field
and `control*` for the control box, each one AST-071 part set. A product wrapper
that spreads props into an input then gets a type error at the callsite, rather
than a visual move a codemod cannot see. Each part keeps one target in every
member and layout; where its element does not render, the part has no effect
rather than moving to another element.

Rejected: keeping root `xstyle` and routing it to Field; spreads and wrappers would move styling silently.

### DEC-8 — Prop retargeting keeps each component's handler order

**Decider:** `cixzhang`, `2026-10-11`

When a consumer handler runs relative to the component's own, and whether it can
cancel built-in behavior, are released interaction behavior that
`architecture:public-component-api` INV9 keeps stable. Moving base props to the
semantic control changes which element a consumer handler reaches, not that
behavior, so a component keeps the order and cancellation it released and
documents any order that differs from component-first composition.
Component-first cancelling composition applies only to handlers a component
forwards for the first time.

Rejected: composing every retargeted handler component-first; a consumer that
cancels built-in behavior, or that observes events the component cancels, would
change behavior with no API change to signal it.

### DEC-9 — The clear tooltip names only the action

**Decider:** `cixzhang`, `2026-10-13`

The field's label already sits beside the clear glyph, so a sighted person
needs only the action. Repeating the label makes long or noun-phrase labels
read as awkward copy. A screen-reader user does not see the field around the
button, so the accessible name keeps the label.

Rejected: a tooltip that repeats the accessible name; it doubles the label on screen.

### DEC-10 — Search inputs label their Return key Search

**Decider:** `cixzhang`, `2026-11-01`

A member's search input already knows that Enter searches or commits a result,
so it labels the key itself (`architecture:public-component-api` INV4), as
NumberInput picks its number keyboard (`component:NumberInput` FR1). Search
terms are names and identifiers that autocorrect rewrites, so correction is off.

### DEC-11 — The editor owns a status field's focus, in the shared styles

**Decider:** `cixzhang`, `2026-12-21`

Focusing a button inside a status field lit the whole field as well, so one
focus move had two indicators (`architecture:interaction-modality` INV3). The
fix lives once, in the shared status focus styles every member applies,
keyed on the focus-owner attribute that marks each member's editor. It adds no
public theme variable and no prop, and every theme keeps its focus paint.
Rejected: wiring three members one by one with a theme variable for the
focused border, which left the other members with two indicators.

### DEC-12 — One family target styles every input box

**Decider:** `cixzhang`, `2026-12-27`

A theme treats inputs as one material: one fill, one edge, one depth. Naming
each member's target repeats that rule for every input and misses any member
the theme does not name. The family already defines the box (FR10), so it owns
one target there, and each member's own target stays for exceptions. A member's
own rule wins because it is the more exact statement. A shared state rule still
wins over a member's unconditional rule, so an error stays visible on a member
that a theme restyles.

`secondary` and `ghost` triggers are left out because they look like buttons,
and an input's fill and edge would be wrong on them.

RichTextEditor joins this target only. It draws the same box from the shared
styles, so a themed form would otherwise hold one input that does not match.

Rejected: making the private frame and focus attributes public; they mark click and focus owners, not painted boxes.
Rejected: a target on Field; Field also holds the label, description, and message.

## Open questions

None.

## Content boundary

This record owns only cross-component field behavior. Component props,
selection/search algorithms, visual target maps other than `field-box` (FR16),
implementation mechanisms,
current audit results, and product-specific compositions remain with their
component, architecture, design, audit, or callsite owners.
