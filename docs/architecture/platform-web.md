---
schema_version: 1
template_version: 3
kind: architecture
id: architecture:platform-web
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
owners: [cixzhang]
applies_to: [packages/core/src/]
verified_by: [scripts/check-contracts.test.mjs]
deciding_specs: [spec:AST-082/FR3]
---

# Web platform architecture

<!-- Describe the system, not the project: present tense, what it does. No proposals, history, pull requests, research, or project status (what is built so far, what goes first) in the record. A requirement gap reads `<FR or INV id> gap: <observable mismatch>`; one line such as `Status: in progress` may say the record is still in progress. See docs/contributing/spec-writing.md and report its rubric results in the pull request. -->

Status: in progress.

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                 |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Governing contract      | `spec:AST-082` FR3: a component has a core contract and a contract per platform.                                                                                                         |
| System behavior         | The web platform's contract: the capabilities React on the web announces, the props it adds to every core contract, each gated on one of them, and how it spells the vocabulary's types. |
| End-user impact         | None directly.                                                                                                                                                                           |
| Builder impact          | A web prop is written once, here, with the capability that allows it, instead of once per component.                                                                                     |
| Compatibility/readiness | Records only. INV2 gap: no component record holds a block, so each component's web props live only in Core's source.                                                                     |
| Review checks           | Reject a web prop with no capability, a capability with no stated meaning, and a web prop that shadows a core prop.                                                                      |
| Governing rules         | `spec:AST-082/FR3`; `architecture:component-contracts`.                                                                                                                                  |

This table is a review projection; the body below is authoritative.

## Purpose

The web platform's contract per `spec:AST-082` FR3. It owns what React on the
web offers beyond the core contract and why; the vocabulary it is written in
is `architecture:component-contracts`.

## System model

The block below is the platform's contract. `capabilities` are what the
platform announces: host features (the DOM's forms, attributes, element
references) and system pieces (a control the platform itself provides). A
system piece lists the conformance rows it meets or misses; a piece that
misses a floor row is never chosen, and the component draws its own. The web
has no system pieces, so every component draws its own.

`props` are what the web adds to the core contract, each gated on one
capability. A prop with `components` applies only to those components; one
without applies to every component. Web-only props of one component stay in
that component's block, marked `class: web`. `types` is how the web spells each type
of the vocabulary.

```astryx
platform: web
announces: web
doc: React on the web. The DOM supplies forms, attributes and element references; the platform provides no controls of its own.

capabilities:
  html-forms:
    doc: Native form controls that post, validate and group; radios in one group share a name.
  dom-attributes:
    doc: Any attribute on an element, data-* and aria-* included.
  element-refs:
    doc: A caller may hold a reference to the rendered element.
  style-escapes:
    doc: A caller may add styles (StyleX, a class, inline CSS).
  element-choice:
    doc: A caller may choose the element or router component that renders (as).
  dom-events:
    doc: A caller may handle the DOM's own events on an element, with the DOM event.

props:
  ref:
    type: runtime(Ref<HTMLElement>)
    needs: element-refs
    forwards: the rendered element
    doc: The caller's reference to the element.
  className:
    type: string
    needs: style-escapes
    forwards: class
    doc: A CSS class on the root.
  xstyle:
    type: runtime(StyleXStyles)
    needs: style-escapes
    forwards: stylex.props
    doc: StyleX styles on the root.
  style:
    type: runtime(CSSProperties)
    needs: style-escapes
    forwards: style
    doc: Inline CSS on the root.
  as:
    type: runtime(ElementType)
    needs: element-choice
    forwards: the rendered element or router component
    doc: The element or component to render.
  id:
    type: string
    needs: dom-attributes
    forwards: id
    doc: A DOM id.
  data-testid:
    type: string
    needs: dom-attributes
    forwards: data-testid
    doc: A test hook on the root element.
  htmlName:
    type: string
    needs: html-forms
    forwards: name
    components: [RadioList, CheckboxInput, Selector, TextInput, TextArea, NumberInput, DateInput, MultiSelector, Typeahead, Tokenizer, Switch]
    doc: The HTML form field name; radios in one group share it.
  form:
    type: string
    needs: html-forms
    forwards: form
    components: [Button, RadioList, CheckboxInput, Selector, TextInput, NumberInput, Switch]
    doc: The form this control belongs to.
  target:
    type: string
    needs: dom-attributes
    forwards: target
    components: [Link, Button, IconButton, Avatar, BreadcrumbItem]
    doc: The browsing context a link opens in.
  rel:
    type: string
    needs: dom-attributes
    forwards: rel
    components: [Link, Button, IconButton, Avatar, BreadcrumbItem]
    doc: The link relation.

  containerClassName:
    type: string
    needs: style-escapes
    forwards: class on the field box
    components: [TextArea, NumberInput, DateInput, DateRangeInput, DateTimeInput, TimeInput, Selector, Typeahead]
    doc: A CSS class on the field box.
  containerStyle:
    type: runtime(CSSProperties)
    needs: style-escapes
    forwards: style on the field box
    components: [TextArea, NumberInput, DateInput, DateRangeInput, DateTimeInput, TimeInput, Selector, Typeahead]
    doc: Inline CSS on the field box.
  containerXstyle:
    type: runtime(StyleXStyles)
    needs: style-escapes
    forwards: stylex.props on the field box
    components: [TextArea, NumberInput, DateInput, Selector, Typeahead]
    doc: StyleX styles on the field box.
  controlClassName:
    type: string
    needs: style-escapes
    forwards: class on the control
    components: [TextArea, NumberInput, DateInput, DateRangeInput, DateTimeInput, TimeInput, Selector, Typeahead]
    doc: A CSS class on the control.
  controlStyle:
    type: runtime(CSSProperties)
    needs: style-escapes
    forwards: style on the control
    components: [TextArea, NumberInput, DateInput, DateRangeInput, DateTimeInput, TimeInput, Selector, Typeahead]
    doc: Inline CSS on the control.
  controlXstyle:
    type: runtime(StyleXStyles)
    needs: style-escapes
    forwards: stylex.props on the control
    components: [TextArea, NumberInput, DateInput, Selector, Typeahead]
    doc: StyleX styles on the control.
  onFocus:
    type: runtime(FocusEventHandler)
    needs: dom-events
    forwards: focus on the control
    components: [TextArea, NumberInput, Selector]
    doc: Runs when the control takes focus, with the DOM event.
  onBlur:
    type: runtime(FocusEventHandler)
    needs: dom-events
    forwards: blur on the control
    components: [TextArea, NumberInput]
    doc: Runs when the control loses focus, with the DOM event.
  onKeyDown:
    type: runtime(KeyboardEventHandler)
    needs: dom-events
    forwards: keydown on the control
    components: [TextInput, NumberInput, Selector, Typeahead, Tokenizer]
    doc: Runs on a key press in the control, with the DOM event.
  onPaste:
    type: runtime(ClipboardEventHandler)
    needs: dom-events
    forwards: paste on the control
    components: [TextArea]
    doc: Runs on a paste into the control, with the DOM event.
  onClick:
    type: runtime(MouseEventHandler)
    needs: dom-events
    forwards: click on the trigger
    components: [Selector]
    doc: Runs on a click on the trigger, with the DOM event.
  autoComplete:
    type: string
    needs: html-forms
    forwards: autocomplete
    components: [NumberInput]
    doc: The browser's autofill hint for the control.
  handleRef:
    type: runtime(Ref<BaseTypeaheadHandle>)
    needs: element-refs
    forwards: the typeahead's imperative handle
    components: [Typeahead]
    doc: The caller's handle on the typeahead's input and menu.

types:
  text: string
  string: string
  boolean: boolean
  number: number
  integer: number
  content: ReactNode
  icon: ReactNode
  destination: string
  length: number | string
  checked: boolean | 'indeterminate'
  host-data: unknown
```

## Boundaries and invariants

- **INV1 — Every web prop names the capability that allows it.** A web prop
  with no capability, or one naming a capability the block does not list, is
  refused (`architecture:component-contracts` INV3).
- **INV2 — A web prop shared by several components is declared once.** It is
  declared here, with `components` when it applies to some of them, and no
  component block repeats it.
- **INV3 — The web only adds.** A web prop never shadows a core prop
  (`architecture:component-contracts` INV6).

## Change coupling

A web prop added to, or removed from, a component changes this block in the
same change, and the component's record no longer declares it.

## Owning code

- `packages/core/src/` — the web implementation of every component this
  platform's contract describes.

## Deciding specs

- `spec:AST-082/FR3` — a component has a core contract and a contract per
  platform.

## Verification

| Invariant | Evidence                                     | Failure signal                                        |
| --------- | -------------------------------------------- | ----------------------------------------------------- |
| INV1      | `pnpm check:contracts`                       | A web prop needs a capability the block does not list |
| INV2      | Review against the component records' blocks | A component block repeats a web prop declared here    |
| INV3      | `pnpm check:contracts`                       | A web prop shadows a core prop                        |
