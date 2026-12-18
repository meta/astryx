---
schema_version: 1
template_version: 3
kind: architecture
id: architecture:platform-react-native
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
owners: [cixzhang]
applies_to: [packages/react-native/src/]
verified_by: [scripts/check-contracts.test.mjs]
deciding_specs: [spec:AST-082/FR3, spec:AST-112/FR10]
---

# React Native platform architecture

<!-- Describe the system, not the project: present tense, what it does. No proposals, history, pull requests, research, or project status (what is built so far, what goes first) in the record. A requirement gap reads `<FR or INV id> gap: <observable mismatch>`; one line such as `Status: in progress` may say the record is still in progress. See docs/contributing/spec-writing.md and report its rubric results in the pull request. -->

Status: in progress.

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                      |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Governing contract      | `spec:AST-082` FR3: a component has a core contract and a contract per platform. `spec:AST-112` FR10: each React Native component implements a Core component, with Core's name and core contract.            |
| System behavior         | React Native's contract: the capabilities iOS and Android announce through React Native, the props the platform adds to a core contract, each gated on one of them, and how it spells the vocabulary's types. |
| End-user impact         | None directly. Where a capability is present (the system's own control, the back gesture), the component can use it and keep the core contract's meaning.                                                     |
| Builder impact          | A platform prop is written once, here, with the capability that allows it and its reason.                                                                                                                     |
| Compatibility/readiness | Records only. INV3 gap: props React Native adds to one component (`onPress`, `accessibilityLabel`, `surface`) live in that component's additions file, not in a block.                                        |
| Review checks           | Reject a platform prop with no capability or no reason, one that renames a web prop that exists, and one that shadows a core prop.                                                                            |
| Governing rules         | `spec:AST-082/FR3`; `spec:AST-112/FR10`; `architecture:component-contracts`.                                                                                                                                  |

This table is a review projection; the body below is authoritative.

## Purpose

React Native's contract per `spec:AST-082` FR3: what the platform offers
beyond the core contract, and why. The vocabulary is
`architecture:component-contracts`. How native modules bind to the platform
is a separate concern, recorded in `packages/react-native/contracts.json`.

## System model

`capabilities` are what React Native announces on iOS and Android: the
system's own controls, the system back gesture, and the handle an input field
forwards. `props` are what the platform adds to a core contract, each gated on
one capability and limited to the components it names. Each prop takes the
web's name where the web has one (`packages/react-native/AGENTS.md`); its
`doc` carries the platform reason. `types` is how the platform spells each
type of the vocabulary.

```astryx
platform: react-native
announces: react-native
doc: React Native on iOS and Android, through @astryxdesign/react-native.

capabilities:
  native-controls:
    kind: system-piece
    doc: The operating system's own control can draw a component (UIKit on iOS, Material 3 on Android), keeping the component's props and their meaning.
  system-back-gesture:
    doc: The system's back gesture competes with a drag that starts near the screen edge.
  input-handle:
    doc: An input field forwards a handle that focuses, blurs and reports focus on its control.

props:
  ref:
    type: runtime(Ref<InputHandle>)
    needs: input-handle
    forwards: the field's control
    components: [TextInput, TextArea, NumberInput, SearchInput, DateInput, DateRangeInput, DateTimeInput, TimeInput, Typeahead]
    doc: The caller's handle on the field; the only reference a component forwards.
  presentation:
    type: enum[default,native,adaptive-native]
    needs: native-controls
    forwards: which control draws the component
    components: [Button, TextInput, DateRangeInput]
    doc: "Which control draws the component: the Astryx one, the system's own, or the system's where the platform provides it. Core's DateInput has this prop; these components take its vocabulary."
  pickerStyle:
    type: enum[compact,inline,wheels]
    needs: native-controls
    forwards: the system date picker's style
    components: [DateInput, DateTimeInput, TimeInput]
    doc: How the system date picker draws on iOS; Android ignores it.
  backGesture:
    type: enum[always,atLeadingEdge,never]
    needs: system-back-gesture
    forwards: when a drag yields to the back gesture
    components: [Calendar, Carousel, Item, ResizeHandle, Slider, Toast]
    doc: When a drag that starts on the component yields to the system back gesture. A browser has no such gesture.

types:
  text: string
  string: string
  boolean: boolean
  number: number
  integer: number
  content: ReactNode
  icon: IconName
  destination: string
  length: number | `${number}%`
  checked: boolean | 'indeterminate'
  host-data: unknown
```

## Boundaries and invariants

- **INV1 — Every platform prop names its capability and its reason.** A prop
  with no capability, or one naming a capability the block does not list, is
  refused (`architecture:component-contracts` INV3); its `doc` says why the
  platform needs it.
- **INV2 — A platform prop takes the web's name where one exists.** A
  React Native name needs a platform reason checked against the current React
  Native release (`packages/react-native/AGENTS.md`).
- **INV3 — A prop the platform adds to several components is declared once,
  here.**
- **INV4 — The platform only adds.** A platform prop never shadows a core prop
  (`architecture:component-contracts` INV6).

## Change coupling

A prop React Native adds to, or removes from, a component changes this block
in the same change. A change to a native module's binding changes
`packages/react-native/contracts.json`, not this record.

## Owning code

- `packages/react-native/src/` — the React Native implementation of every
  component this platform's contract describes.
- `packages/react-native/contracts.json` — the native module bindings, a
  separate concern.

## Deciding specs

- `spec:AST-082/FR3` — a component has a core contract and a contract per
  platform.
- `spec:AST-112/FR10` — each React Native component implements a Core
  component, with Core's name and core contract.

## Verification

| Invariant | Evidence                                     | Failure signal                                             |
| --------- | -------------------------------------------- | ---------------------------------------------------------- |
| INV1      | `pnpm check:contracts`                       | A platform prop needs a capability the block does not list |
| INV2      | Review against the web component's props     | A platform prop renames a web prop that exists             |
| INV3      | Review against the component records' blocks | A component block repeats a platform prop declared here    |
| INV4      | `pnpm check:contracts`                       | A platform prop shadows a core prop                        |
