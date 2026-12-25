---
schema_version: 1
template_version: 3
kind: architecture
id: architecture:component-contracts
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
owners: [cixzhang]
applies_to:
  [
    docs/schemas/contract/,
    scripts/check-contracts.mjs,
    scripts/lib/json-schema-subset.mjs,
  ]
verified_by: [scripts/check-contracts.test.mjs]
deciding_specs: [spec:AST-082/FR3]
---

# Component contracts architecture

<!-- Describe the system, not the project: present tense, what it does. No proposals, history, pull requests, research, or project status (what is built so far, what goes first) in the record. A requirement gap reads `<FR or INV id> gap: <observable mismatch>`; one line such as `Status: in progress` may say the record is still in progress. See docs/contributing/spec-writing.md and report its rubric results in the pull request. -->

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                  |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Governing contract      | `spec:AST-082` FR3: a component has a core contract and a contract per platform.                                                                                                                                                                          |
| System behavior         | Each contract is a block of data in the record that governs it, in one vocabulary: components, modules, shared prop sets and platforms. One schema validates every block, and one check resolves every reference a block makes (INV1–INV8).               |
| End-user impact         | None directly. A contract that contradicts itself (a state no part exposes, a binding to a port a module lacks) is refused before it reaches a platform.                                                                                                  |
| Builder impact          | A contract author edits the block beside the rows it implements. The schema gives an editor completion and errors; `pnpm check:contracts` reports every unresolved reference with the record and line.                                                    |
| Compatibility/readiness | Records and tooling only; no published package changes.                                                                                                                                                                                                   |
| Review checks           | Reject a block outside the record that governs it, a platform name or platform prop in a component block, a stated outcome state that a part already reflects, a prop list that is not keyed by name, and a reference `check:contracts` does not resolve. |
| Governing rules         | `spec:AST-082/FR3`.                                                                                                                                                                                                                                       |

This table is a review projection; the body below is authoritative.

## Purpose

`spec:AST-082` FR3 gives every component a core contract and a contract per
platform. This record owns the language those contracts are written in, where
each one lives, and the rules that keep a contract consistent with itself and
with the records it names. It does not own how a platform receives a contract
or what is generated from one.

## System model

A contract is a YAML block in a fenced `astryx` code block inside a knowledge
record. Each block has one kind, named by its first key:

| Kind        | Lives in                                                              | Says                                                                                                            |
| ----------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `component` | The component's spec record, or the module record named for it (INV1) | Its outcome, parts, props, the contexts it reads and provides, the modules it uses, and its constraints         |
| `module`    | The record that owns its behavior (INV1)                              | The ports a component binds, its parts, and the host events it takes                                            |
| `shared`    | The record that owns the shared props (a family contract)             | A named set of props that several components take as one, such as the field props                               |
| `platform`  | The platform's record                                                 | The capabilities the platform announces, the props it adds on top of the core contract, and how it spells types |

`docs/schemas/contract/v1.json` is the schema for all six kinds: these four and the `pairing` and `axes` blocks below.

### The component vocabulary

- **`cites`** lists the record's rows the block implements.
- **`outcome`** is the accessibility result: `role`, `name` (`visible-label`,
  `label-prop`, `own` with the catalog key in `own_name`, or `unnamed`),
  `described_by`, `announces`, `actions`, `reachable`, and `sequential`, the
  form the component takes when nothing is targeted (`choices`, `confirm`,
  `adjust`).
- **`parts`** is keyed by part name, in drawing order. A part may carry its
  theme `target`, a `role` or a `role_by` (a role per value of a source), the
  prop that fills it (`filled_by`), `marks` (`labels`, `describes`), a
  provider it describes or labels, its element per condition, data attributes,
  and the states it `reflects`, each with the condition that sets it.
- **`props`** is keyed by prop name. Each has a `type`, a `doc`, and may be
  `required` or have a `default`. `class: web` marks a prop that only the web
  takes. `_use` names a shared prop set.
- **`reads`** and **`provides`** name host contexts; a read context may list
  the names its fields are read under, which rules then read like props.
- **`uses`** is keyed by module name: the `part` it runs on, a `bind` from
  each port to a source, and `event_parts` where a host event lands on another
  part.
- **`offers`** lists, per role slot, the candidates a device's pairing picks
  from.
- **`constraints`** is keyed by id. Each has the row it serves (`rule`), a
  `strength` (`floor`, never waived; `design`, waived only with a named
  reason; `advisory`, reported, never failing), what it `requires`, the
  `satisfiers` that meet it under a condition, and the `remedies` for when it
  is hit, each with its cost.

### Conditions and sources

A condition is one of `always`, `set`, `unset`, `is` (a source and a value),
or `all`, `any` and `not` over other conditions. A source is `prop.<name>`
(with a field path, such as `prop.status.type`), `module.<name>.<field>`, or
`const:<value>`. The same grammar serves part states, elements, satisfiers and
module bindings.

### Timers, pairing, and axes

A component or module block may list `timers`: each timer's wait (`after`:
milliseconds, `prop.<name>` for a duration a prop or port carries,
`token:<name>` for a theme token, or `until:prop.<name>` for a deadline the
host computes) and the event it fires (`fires`). One `pairing` block, in the
system spec that owns resolution, lists the role slots (`union` or `pick`) and
every candidate a component may offer, with the device conditions it needs; a
component's `offers` name slots and candidates from it. One `axes` block, beside it, lists the axes each role decides, the values
each axis has and the device conditions each needs, the rules that require,
forbid, or prefer values, and each candidate's region of that space; a
component's `axes` list the role uses it resolves, each with the values it
allows. Conditions over device
facets add `min: [source, n]` and `below: [source, n]` for bounds.

### Types

A prop type is a word or a constructor: `text` (words a person reads),
`string`, `boolean`, `number`, `integer`, `content`, `icon`, `destination`,
`length`, `checked`, `host-data` (an opaque, keyed item the host owns),
`enum[a,b]`, `open-enum[a,b]` (a set a theme or module may extend),
`number-set[1,1.5]`, `list[T]`, `record{name:T,label?:T}`, `union[A,B]`,
`tuple[A,B]`, `callback(T awaitable preventable)`, `function(A->R)`,
`named(Name:T)` for an Astryx named type, and `runtime(text)` for a
platform-only type, which only a platform record uses.

## Boundaries and invariants

- **INV1 — A contract lives in the record that governs it.** A component's block is in its spec record, or in the
  module record named for it. A module's block is in the record that owns its
  behavior: the component record of the one component that uses it, the
  family, architecture, or system spec that owns a shared behavior, or its own
  module record, which names it as the record's id does. A shared prop set is
  in a family record, and a platform's block in the platform's record. A
  component block names the record's own component, and cites only rows that
  record defines.
- **INV2 — One schema validates every block.** `docs/schemas/contract/v1.json`
  validates each block; a block that fails it is refused.
- **INV3 — Every reference resolves.** A rule reads only a prop the component
  has, a shared prop it takes, or a context field it reads. A module runs on a
  part the component has, binds only ports the module declares, and lands
  events only on the component's parts. A cited row exists in the record. A
  shared prop set exists. A platform prop needs a capability its platform
  lists.
- **INV4 — Props and parts are keyed by name.** A prop or part written twice is an error, never a replacement.
- **INV5 — Outcome states are derived.** The
  states a component exposes are the states its parts reflect.
  `outcome.states` lists only a state no part reflects; a state written in both
  places is an error.
- **INV6a — Shared base props are in every core contract.** `id` and
  `isHidden` are the same on every platform (`spec:AST-082` FR7); no block
  restates them, and a platform record describes only how it maps them.
- **INV6 — A platform only adds.** A platform prop never shadows a prop of the
  core contract of a component it applies to (`spec:AST-082` FR3). A platform
  prop that lists `components` applies only to those components; one without
  applies to every component on that platform.
- **INV7 — A component block names no platform.** What one platform adds lives
  in that platform's record, gated on a capability it announces. A component
  block marks a web-only prop with `class: web` and nothing else.
- **INV7a — React Native's core contracts decide what is web-only.** A prop
  React Native declares in a component's core contract is portable
  (`spec:AST-112/FR10`), except a render function or a callback whose argument
  is not portable, which stays web-only (`spec:AST-082/FR4`). A prop React
  Native leaves out is web-only when it is a web input: an element choice, an
  HTML attribute or id reference, a styling input such as a CSS length or CSS
  text layout, a callback whose argument is not portable (such as a DOM
  event), a render function or a value that carries one, or a web runtime
  object such as a file or a speech-recognition state. Any other prop stays
  portable, and React Native's shortfall is a gap of that platform
  (`spec:AST-112/FR10`).
- **INV8 — A name is declared once.** Each component, module, shared set and
  platform has one block.

## Change coupling

A change to the schema, the vocabulary above, or `scripts/check-contracts.mjs`
updates this record in the same change. A new key in the vocabulary is a new
schema version, and the records that use the old shape move with it.

## Owning code

- `docs/schemas/contract/v1.json` — the schema for the six block kinds.
- `scripts/check-contracts.mjs` — finds every block under `docs/`, validates it
  against the schema, and resolves its references (`pnpm check:contracts`).
- `scripts/lib/json-schema-subset.mjs` — the schema keywords the check needs,
  with no dependency.

## Deciding specs

- `spec:AST-082/FR3` — a component has a core contract and a contract per
  platform.

## Verification

| Invariant | Evidence                                                                                                      | Failure signal                                                                                                                                                                                                                                        |
| --------- | ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| INV1      | `check-contracts.test.mjs`: a block for another component, and each kind of block in the wrong kind of record | A block names a component its record does not govern, or sits in a record of another kind                                                                                                                                                             |
| INV2      | `check-contracts.test.mjs`: a misspelled type, with its path                                                  | A block that fails the schema passes                                                                                                                                                                                                                  |
| INV3      | `check-contracts.test.mjs`: each kind of unresolved reference                                                 | A rule, binding, cited row or shared set that does not resolve passes                                                                                                                                                                                 |
| INV4      | `check-contracts.test.mjs`: a prop written twice                                                              | The second declaration silently replaces the first                                                                                                                                                                                                    |
| INV5      | `check-contracts.test.mjs`: a state written in both places                                                    | `outcome.states` repeats a reflected state and passes                                                                                                                                                                                                 |
| INV6      | `check-contracts.test.mjs`: a platform prop named like a core prop                                            | A platform prop shadows a core prop                                                                                                                                                                                                                   |
| INV6a     | `check-contracts.test.mjs`: a block that reads `prop.id` and `prop.isHidden`                                  | A block that reads a shared base prop is refused                                                                                                                                                                                                      |
| INV7      | `check-contracts.test.mjs`: a platform key in a component block                                               | A component block names a platform and passes                                                                                                                                                                                                         |
| INV7a     | Review of each `class: web` mark against the React Native core contract of its component                      | A prop React Native declares is marked `class: web` though it is neither a render function nor a callback whose argument is not portable; a prop it leaves out that is a web input is portable; or one that is not a web input is marked `class: web` |
| INV8      | `check-contracts.test.mjs`: a shared set declared twice                                                       | Two blocks declare one component, module, set or platform                                                                                                                                                                                             |
