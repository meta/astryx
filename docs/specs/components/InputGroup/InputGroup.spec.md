---
schema_version: 3
template_version: 7
kind: component
id: component:InputGroup
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-10-27
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, theming, accessibility]
verified_by:
  [
    packages/core/src/InputGroup/InputGroup.test.tsx,
    packages/core/src/InputGroup/InputGroup.memberRejection.test.tsx,
    packages/core/src/InputGroup/__tests__/InputGroupAudit.a11y.chromium.spec.ts,
  ]
modules: []
families: [family:input-fields]
design_specs: [design:reduced-motion]
architecture:
  [
    architecture:component-size-cascade,
    architecture:component-theming-surface,
    architecture:public-component-api,
  ]
contributing: []
system_specs: [spec:AST-038, spec:AST-085, spec:AST-102, spec:AST-118]
---

# InputGroup component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | None changes. InputGroup takes `label`, `isLabelHidden`, `description`, `isOptional`, `isRequired`, `isDisabled`, `size`, `status`, `labelTooltip`, and input and addon children.                                                                                                                                                                                                                                                                                                         |
| Behavior                | One Field-labelled `role="group"` row at the shared element height that joins admitted inputs, InputGroupText addons, and Button addons into one connected shape, and gives each grouped input the group's name and description. Its status shows a grouped member's own rejection (FR7).                                                                                                                                                                                                 |
| End-user impact         | People see a prefix, input, and suffix as one field, and screen-reader users hear the group label with each input's own label. A disabled group disables its inputs and Button addons together. A person reads, below the row, why a grouped input refused an entry, unless the group's own `error` message shows in its place (ORD3) or the member's own `error` status takes the rejection (AR4).                                                                                       |
| Builder impact          | None.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Compatibility/readiness | Records shipped behavior, FR7, and FR8, accessibility behavior fixes that ship in a patch (`spec:AST-017` FR53), where FR8 adds `aria-invalid` to each grouped input without a status of its own under an `error` `status` passed to the group, except a Tokenizer in its bottom-sheet presentation; no API change and no changed prop value. Button addons scale under reduced motion, and the row accepts root styling against FR10's scope; all are listed under Current-state impact. |
| Review checks           | Reject a grouped input that loses the group label or description, inner corners that round, a disabled group whose compatible children stay operable, an internal input button reshaped as an addon, or a grouped rejection with no message below the row outside the two cases that ORD3 and AR4 state.                                                                                                                                                                                  |
| Governing rules         | `family:input-fields` FR3, AV3; `architecture:component-size-cascade` INV3–INV8; `spec:AST-085` FR7; `spec:AST-038` FR7, FR8; `spec:AST-102` FR4; `spec:AST-118` FR5–FR7, FR10; `design:reduced-motion` DR1.                                                                                                                                                                                                                                                                              |

This table is a review projection; the body below is authoritative.

## Intent

InputGroup joins an input with prefix and suffix addons into one connected
row, as `family:input-fields` assigns: it owns the row height, the connected
outer shape, edge alignment, and the group's label and supporting text.
Consumer usage lives in `InputGroup.doc.mjs`.

## Compatibility and migration

- Released default preserved: `yes`; `size="md"`, label visible, not disabled
- Compatibility class: records shipped behavior; no public prop, default, or
  export change. FR7 and FR8 are accessibility behavior fixes that ship in a
  patch (`spec:AST-017` FR53), as `spec:AST-118` Compatibility states for FR7
- Controlled/uncontrolled behavior: not applicable
- Migration decision: none

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The group Field (label, description, optional or required marker, label
  tooltip, detached status message) and the `role="group"` row.
- Showing a grouped member's own rejection as the group's status (FR7), under
  the rule that `spec:AST-118` owns.
- The row height and the size it provides to descendants up to the next layer boundary.
- The group context that tells admitted children they are grouped, whether the
  group shows an error, and which label and description ids to compose.
- Connected geometry for direct Button addons.
- The `input-group` target.

**Does not own / non-goals**

- Each grouped input's own adaptation (hidden inner label, no nested Field,
  grouped corners, status icon handling) — owned by that input under
  `family:input-fields` FR3.
- The text addon — owned by `component:InputGroupText` (this lane).
- Which inputs are admitted — decided per component under
  `family:input-fields` FR3; membership alone does not admit one.
- Disabling caller-owned controls that do not read the group — not provided.

## Public concepts

| Concept  | Closed values or states                         | Meaning                                         | Availability by variant/orientation/state | Default                   | Owner                  | Stability | Invalid-value behavior           |
| -------- | ----------------------------------------------- | ----------------------------------------------- | ----------------------------------------- | ------------------------- | ---------------------- | --------- | -------------------------------- |
| Size     | `sm`, `md`, `lg`                                | Row height and default size for children.       | Always.                                   | Inherited size, else `md` | `family:input-fields`  | Stable    | TypeScript rejects other values. |
| Status   | `error`, `warning`, `success`, optional message | Group validation state.                         | Always; the message is detached.          | none                      | `component:InputGroup` | Stable    | TypeScript rejects other types.  |
| Disabled | off, on                                         | Disables the group and its compatible children. | Always.                                   | off                       | `component:InputGroup` | Stable    | Not applicable.                  |

## Behavioral and layout contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Basis                                                                                            |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| FR1 | InputGroup renders one Field in group-label mode with `label` (visible unless `isLabelHidden`), `description`, the optional or required marker, `labelTooltip`, and `status` as a detached message. Inside it, the row is one element with `role="group"`, `aria-labelledby` set to the label, and `aria-describedby` set to the description and status message ids that exist.                                                                                                                                                                                                                                                                                                                                                       | `family:input-fields` FR3; current tests                                                         |
| FR2 | Grouped inputs receive the label id and description ids through context. Each admitted input is named by the group label plus its own label and described by the group's description and status plus its own.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `family:input-fields` FR3; current tests                                                         |
| FR3 | The row is inline-flex, stretched, and transparent; its height is the shared element height for its size, as a minimum that grows with a set text size under `spec:AST-102` FR4. It provides its resolved size to descendants up to the next layer boundary (`spec:AST-038` FR7, FR8): explicit `size`, then the nearest outer provider, then `md`.                                                                                                                                                                                                                                                                                                                                                                                   | `family:input-fields` FR3; `architecture:component-size-cascade`; current source                 |
| FR4 | Direct Button addons join the shape: no inner corner rounding toward a neighbour, full row height, and their keyboard focus ring raised above the adjacent member. Buttons deeper inside a grouped input (clear, calendar, disclosure), and a Button addon wrapped in a Tooltip or HoverCard (not a direct child), keep their own shape. A following popover, template, or dialog element does not count as a neighbour. Addons are `component:Button`s outside a ButtonGroup, so their press scale MUST NOT apply under reduced motion (`design:reduced-motion` DR1). Implementation gap: it still applies under reduced motion.                                                                                                     | Current source; `design:reduced-motion` DR1                                                      |
| FR5 | The `role="group"` row inside the Field box carries `astryx-input-group` and reflects `data-size` and `data-status`. `ref`, `data-testid`, and other DOM props reach the row. InputGroup composes Field, so `family:input-fields` FR10 forbids root `xstyle`, `className`, and `style`. Implementation gap: they are accepted and reach the row.                                                                                                                                                                                                                                                                                                                                                                                      | `architecture:component-theming-surface`; `family:input-fields` FR10; current tests              |
| FR6 | The group is disabled when its own `isDisabled` or an enclosing InputGroup's is true. A disabled group sets `aria-disabled="true"` on the row, dims it to half opacity with the default cursor, passes the disabled state to the group Field, and disables every compatible child (TextInput, NumberInput, Selector, MultiSelector, DateInput, TimeInput, Typeahead, Tokenizer as an admitted member under `family:input-fields` FR3, and Button addons) and nested group up to the next layer boundary; each child then follows its own disabled contract. A child or nested group that disables itself stays disabled when the group is enabled. Caller-owned controls that do not read the group are unaffected.                   | `spec:AST-085` FR7; `spec:AST-038` FR7, FR8; current tests                                       |
| FR7 | While a grouped member's own rejection stands, FR1's status is an `error` status with that rejection's message, except where `spec:AST-118` FR7 shows a caller status in its place; the group's own `error` status with a message stays shown. The message shows below the row, the row reflects `data-status="error"`, the row and each grouped input are described by it (FR2), and the status announces it as `spec:AST-118` FR5 and AR2 state. ORD3 names the member that shows. A group shows no rejection from a nested group. When no member reveals a rejection, the status is the group's `status` again. `spec:AST-118` FR5 states when the group reads the members' order.                                                 | `spec:AST-118` FR5–FR7, FR10, DEC-15                                                             |
| FR8 | An `error` `status` passed to the group, not a member's rejection that FR7 shows in the group's status, makes each grouped input without a status of its own invalid: the input carries `aria-invalid="true"`, as the group's `role="group"` cannot. A grouped input with its own `status` ignores the group's status, except a grouped Tokenizer, which drops its own `status` inside a group (the group's is the one shown), so the group's error applies to it. A grouped Tokenizer in its bottom-sheet presentation, whose control is a button, carries no `aria-invalid`, because WAI-ARIA 1.2 does not support it on a button. Each grouped input reads the group's error state itself; the group adds no attribute of its own. | `component:TextInput` FR9; `component:Typeahead` AR1; WAI-ARIA 1.2 `aria-invalid`; current tests |

### Allowed variation

- **AV1 — Members.** Any admitted input, InputGroupText, Button, and
  Button-triggered controls may appear in any order.
- **AV2 — Status paint.** A theme may paint the group from `data-status`; core
  paints no group border for it.

### Representative states

| State                       | Required invariant                                                                                                                                                                                                    | Allowed variation |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| Prefix text + TextInput     | One row; outer corners only; input named by group and own label.                                                                                                                                                      | Size.             |
| Input + Button suffix       | Button full height, square toward the input.                                                                                                                                                                          | Variant.          |
| With description and status | Group and inputs described by both; message detached below.                                                                                                                                                           | —                 |
| Hidden label                | Label visually hidden; still names the group.                                                                                                                                                                         | —                 |
| Member rejection            | Its message shows below the row as an `error` status, unless the group's own `error` status with a message, or a member's own `error` status that `spec:AST-118` FR7 leaves the rejection to, takes its place (ORD3). | Group `status`.   |

### Transformation and precedence order

- **ORD1 — Size.** Explicit `size`, then outer provider, then `md`; a grouped
  input's own explicit `size` still wins for that input.
- **ORD2 — Description.** Group description, then group status message.
- **ORD3 — Status.** The group's `error` status with a message, then the
  message of the first rejected member in tree order that `spec:AST-118` FR7
  does not leave to that member's own `error` status, then the group's
  `status`.

### Performance and resources

- **PR1 — No measurement.** Geometry comes from CSS selectors; InputGroup adds
  no observer or listener.

## Accessibility contract

- **AR1 — Group name.** `role="group"` labelled by the visible or hidden
  label (FR1).
- **AR2 — Input names.** Each admitted input combines the group label with its
  own label, so its purpose stays specific (FR2).
- **AR3 — Focus.** A focused member is raised above its neighbours so its
  focus presentation is not covered.
- **AR4 — Error identification.** A grouped member's rejection is identified
  in text below the row, and that text describes the row and each grouped
  input (FR7; WCAG 2.2 3.3.1), except a rejection that `spec:AST-118` FR7
  leaves to the member's own `error` status (`spec:AST-118` AR3 gap).

## Design relationships

| Anatomy or state | Design requirement                             | Representation authority | Hierarchy role | Component contract |
| ---------------- | ---------------------------------------------- | ------------------------ | -------------- | ------------------ |
| Label            | Group label above the row, or hidden.          | Current source           | Prominent      | FR1                |
| Prefix addon     | Text or Button before the input, joined to it. | Current source           | Supporting     | FR4                |
| Input            | The admitted input, filling remaining width.   | Current source           | Prominent      | FR2                |
| Suffix addon     | Text or Button after the input, joined to it.  | Current source           | Supporting     | FR4                |

`design:reduced-motion` governs the Button addons' press scale (FR4); no other
design record governs InputGroup. The row carries `input-group`; the
consumer anatomy names no row part, so this record carries no anatomy-theming
map.

## Family and system relationships

- `family:input-fields` assigns InputGroup the row height, connected surface,
  edge alignment, and group focus; admission stays with each input.
- `component:InputGroupText` supplies the text addon.
- `component:Button` applies FR4's addon geometry from the group context.
- `architecture:component-size-cascade` owns size inheritance (FR3).
- `spec:AST-118` owns rejected-entry feedback; FR7 projects its FR5, FR6, FR7,
  and FR10 for grouped members.

## Verification map

| Contract               | Verification                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Representative states                                                                                                                       | Mutation or failure expectation                                                                                                                                                                                                                                     | Audit section                    |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| FR1, AR1               | `InputGroup.test.tsx` label, description, status, hidden-label, marker and label-tooltip cases; `InputGroupAudit.a11y.chromium.spec.ts` label, hidden-label, description and status cases                                                                                                                                                                                                                                                                                                        | Visible and hidden label; optional and required marker; label tooltip; description and status                                               | A missing group name or description, a missing marker or label tooltip, a hidden label that shows, or a status message missing from the description or not below the row fails.                                                                                     | `audit:InputGroup/accessibility` |
| FR2, AR2               | `InputGroup.test.tsx` grouped-input naming cases and the grouped DateInput semantics case                                                                                                                                                                                                                                                                                                                                                                                                        | TextInput, NumberInput, DateInput, Typeahead, Tokenizer, Selector, MultiSelector                                                            | A grouped input that loses the group or its own label fails.                                                                                                                                                                                                        | `audit:InputGroup/accessibility` |
| FR4                    | `InputGroupAudit.a11y.chromium.spec.ts` joined-corner and member-height checks                                                                                                                                                                                                                                                                                                                                                                                                                   | Button addon combinations; prefix and suffix; right-to-left                                                                                 | A member that rounds toward a neighbour, an outer corner that is square where it should round, or a member shorter than the row fails. Evidence gap: no test covers a wrapped addon or the reduced-motion press; `component:Button` verifies its own side.          | `audit:InputGroup/layout`        |
| FR5                    | `InputGroup.test.tsx` row-reflection and data-testid cases                                                                                                                                                                                                                                                                                                                                                                                                                                       | Root; `size` and `status`                                                                                                                   | A missing `astryx-input-group` target, `data-size` or `data-status`, a `ref` that does not reach the row, or a dropped test id fails. Evidence gap: no test asserts `className`, `style`, or `xstyle`.                                                              | `audit:InputGroup/theming`       |
| FR6                    | `InputGroup.test.tsx` disabled-propagation cases                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Every compatible input and Button addon; nested groups; re-enabled group with an explicitly disabled child                                  | A child that stays operable in a disabled group, a nested group that opts out, or a re-enabled explicitly disabled child fails.                                                                                                                                     | `audit:InputGroup/behavior`      |
| FR3, ORD1              | `InputGroup.test.tsx` size-precedence case; `InputGroupAudit.a11y.chromium.spec.ts` row-height check; `InputGroupTextGrowth.a11y.chromium.spec.ts` (row height per size at the default text size, and a row that grows at 200% with every member filling it)                                                                                                                                                                                                                                     | Explicit `size`, outer provider, and no `size` given; `sm`, `md`, `lg` rows                                                                 | A size that ignores the prop or the provider, an input that does not take the group's size, or rows that do not grow from `sm` to `lg` fails. A row off its size at the default text size, one that cuts its line at 200%, or a member shorter than the row, fails. | `audit:InputGroup/layout`        |
| FR6 (paint), ORD2, AR3 | `InputGroupAudit.a11y.chromium.spec.ts` disabled, description and focus cases; `InputGroup.test.tsx` description-order case                                                                                                                                                                                                                                                                                                                                                                      | Disabled group; description then status; keyboard focus on each of two adjacent members                                                     | A disabled row that is not half opacity with the arrow cursor, a status message before the description, or a focused member that is not above every unfocused member fails.                                                                                         | `audit:InputGroup/behavior`      |
| FR7, ORD3, AR4         | `InputGroup.memberRejection.test.tsx` "InputGroup member rejections" cases: each member, two rejected members and each announcement, each group `status`, a disabled, busy, or unmounted member, nested groups, the tooltip placement, and a move                                                                                                                                                                                                                                                | Each rejecting member; two rejected members; each group `status`; clearing; disabled; nested groups                                         | A missing message below the row, a wrong `data-status`, a row or grouped input the message does not describe, the wrong member's message, a status order against ORD3, or an announcement that `spec:AST-118` AR2 does not state fails.                             | `audit:InputGroup/accessibility` |
| FR8                    | `InputGroup.test.tsx` group-error cases and `Tokenizer.test.tsx` grouped-Tokenizer cases (including its own `success` status under an error group): every member type under an error group, the native and bottom-sheet DateInput and TimeInput, a grouped Typeahead and Tokenizer, a grouped Tokenizer's bottom-sheet trigger button, which carries none, a non-error group, a member's own status, and a sibling of a member whose rejection FR7 shows (`InputGroup.memberRejection.test.tsx`) | TextInput, NumberInput, Selector, MultiSelector, Typeahead, Tokenizer, DateInput (pointer, native, sheet), TimeInput (field, native, sheet) | A member left without `aria-invalid` under a group error, one marked invalid by a non-error group, a member whose own status is overridden, or a sibling marked invalid by another member's rejection fails.                                                        | `audit:InputGroup/behavior`      |
| PR1                    | Evidence gap: no test asserts the absence of observers                                                                                                                                                                                                                                                                                                                                                                                                                                           | —                                                                                                                                           | —                                                                                                                                                                                                                                                                   | `audit:InputGroup/behavior`      |

## Current-state impact

- **Addon press under reduced motion (FR4).** A Button addon scales to 0.98 on a
  press when the person prefers reduced motion, as `component:Button` FR15
  records, against `design:reduced-motion` DR1.
- **Root styling (FR5).** InputGroup accepts root `className`, `style`, and
  `xstyle` on its row, against the scope of `family:input-fields` FR10. FR10
  item 3 names InputGroup as the caller's styling surface, and the family
  coverage test `Field/fieldInputFamily.test.tsx` leaves InputGroup out of its
  field inputs, so this gap may close by clarifying FR10 rather than by
  changing code.

## Decision log

No component-local decision. InputGroup applies `family:input-fields`, and
`spec:AST-118` DEC-15 decides FR7.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables/examples, current audit
results, implementation steps, or family/system rules. It links to their owners.
