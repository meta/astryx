---
schema_version: 3
template_version: 4
kind: component
id: component:FileInput
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-09-14
owners: [cixzhang, imdreamrunner]
review_triggers: [theming]
verified_by:
  [
    packages/core/src/FileInput/FileInput.test.tsx,
    packages/core/src/theme/themingTargets.test.ts,
    scripts/check-knowledge.mjs,
  ]
modules: []
families: [family:input-fields]
design_specs: []
architecture: [architecture:component-theming-surface]
contributing: []
system_specs: []
---

# FileInput component contract

## Intent

FileInput presents a labelled file-selection field in compact input or dropzone
form. This contract records its current consumer anatomy and approves separate theme
ownership for the upload affordance that FileInput paints through Icon.

## Compatibility and migration

- Released default preserved: `no`; in dropzone mode an unset
  `statusVariant` resolves to `detached` (FR6, DEC-2), and so does an explicit
  `attached` (FR6, DEC-3)
- Compatibility class: additive public theming target; one `[breaking]`
  change (`CLN-0035`): with `mode="dropzone"`, `statusVariant` does not take
  `attached` in TypeScript, and a dropzone given `attached` renders `detached`
  (FR6)
- Controlled/uncontrolled behavior: unchanged; FileInput remains controlled
- Migration decision: `component:FileInput/DEC-1`; a dropzone that passes
  `statusVariant="attached"` drops it or passes `detached` (DEC-3)
- Dropzone status placement (FR6): a dropzone defaults to `detached`, and its
  `statusVariant` takes `detached` or `tooltip` (DEC-2, DEC-3)

Consumer migration instructions belong in consumer docs and release notes.

## Ownership boundary

**Owns**

- The visible file-selection surface and its input/dropzone mode.
- Whether, where, and at what default size the upload affordance appears.
- Reflecting FileInput's mode on its locally owned theme targets.

**Does not own / non-goals**

- The upload artwork or Icon's base color, size, and accessibility semantics —
  owned by `component:Icon`.
- Label, description, clear-control, and validation-message presentation — owned
  by `component:Field` and `component:FieldStatus`.
- Loading-indicator presentation — owned by `component:Spinner`.
- A new prop, variant, icon slot, or custom property.

## Public concepts

No consumer prop changes. The `file-input-icon` target gives themes a
same-element seam for the Upload icon and reflects the existing `mode` axis. The
existing `file-input` target remains on the visible selection surface and keeps
its `mode` and `status` axes.

## Behavioral and layout contract

| ID  | Candidate invariant                                                                                                                                                                                                                                                                                                                                                                                           | Basis                                                        | Review state                    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------- |
| FR1 | The visible selection surface carries `file-input` and reflects the existing `mode` and resolved status.                                                                                                                                                                                                                                                                                                      | Current source, public docs, and focused tests               | Verified current behavior       |
| FR2 | When not loading, input mode renders an upload affordance at the small Icon size. Dropzone mode renders it at the medium Icon size only while no file is selected.                                                                                                                                                                                                                                            | Current source and focused tests                             | Verified current behavior       |
| FR3 | Icon owns the rendered glyph's base size, color, and accessibility semantics; FileInput owns the affordance's mode-dependent placement and default size.                                                                                                                                                                                                                                                      | Current composition and component boundaries                 | Verified current composition    |
| FR4 | The rendered upload affordance MUST carry `file-input-icon` with the existing `mode` reflected, so a theme can restyle the glyph box without structural selectors or changing every Icon that uses the same artwork.                                                                                                                                                                                          | Owner-approved target contract                               | Approved additive contract      |
| FR5 | Adding the target MUST NOT change the default artwork, computed layout, interaction, file-selection behavior, accessible name, or decorative Icon semantics.                                                                                                                                                                                                                                                  | Compatibility policy and focused regression tests            | Required compatibility behavior |
| FR6 | Dropzone mode does not offer `attached` status placement: its tall, custom surface cannot meet the attached conditions of `family:input-fields` FR8, so under AV6 it offers `detached` and `tooltip`. Dropzone defaults to `detached`. With `mode="dropzone"`, TypeScript rejects `statusVariant="attached"`, and a dropzone given `attached` renders `detached`. Input mode keeps `attached` as its default. | DEC-2 (the dropzone default) and DEC-3 (explicit `attached`) | Approved (DEC-2, DEC-3)         |

### Allowed variation

- **AV1 — Theme paint.** A theme may change standard visual
  properties such as the upload glyph's size or color through
  `file-input-icon`; FileInput still owns whether and where the affordance renders.
- **AV2 — Artwork.** Icon registry and future icon-slot decisions may change the
  artwork without changing this CSS target's ownership of the painted glyph box.

### Representative states

| State                    | Required invariant                                                       | Allowed variation                       |
| ------------------------ | ------------------------------------------------------------------------ | --------------------------------------- |
| Input, empty or selected | Small upload affordance renders on the input surface when not loading.   | Files, placeholder, status, theme paint |
| Dropzone, empty          | Medium upload affordance renders above the placeholder when not loading. | Drag state, placeholder, theme paint    |
| Dropzone, selected       | File names replace the upload affordance.                                | File names and status                   |
| Loading                  | Spinner replaces the upload affordance.                                  | Mode and loading presentation           |

### Transformation and precedence order

- **ORD1 — Content selection.** Resolve loading and selected-file state, choose
  input or dropzone content, then render the mode-sized upload affordance only in
  the states recorded by FR2.
- **ORD2 — Theme composition.** Icon applies its base size and color, then the
  same-element FileInput target participates in the existing theme layer and
  standard Icon styling merge order.

### Performance and resources

- **PR1 — No new work.** The additive target performs no measurement, listener,
  observer, state update, or additional render pass.

## Accessibility contract

The upload affordance remains decorative. The existing focusable file-selection
trigger, label, description, required/invalid state, disabled explanation, and
selection announcements remain unchanged.

## Design relationships

| Anatomy or state | Design requirement                                                                  | Representation authority                 | Hierarchy role | Component contract |
| ---------------- | ----------------------------------------------------------------------------------- | ---------------------------------------- | -------------- | ------------------ |
| Drop zone        | Presents the visible file-selection surface in input or dropzone form.              | Current source and public docs           | Prominent      | FR1                |
| Upload icon      | Hints at the upload action and changes default size with the selected mode.         | Current source and owner-approved target | Supporting     | FR2, FR3, FR4      |
| Shared feedback  | Uses Field, FieldStatus, and Spinner for labels, validation, and loading treatment. | Current shared composition               | Supporting     | FR5                |

### Theming anatomy

<!-- anatomy-theming:v1 -->

```json
{
  "Label": {
    "delegatesTo": {"owner": "component:Field", "target": "field-label"}
  },
  "Description": {
    "none": {
      "reason": "unsettled: No current public target reaches the stable Description; future exposure still needs an owner decision"
    }
  },
  "Drop zone": {"target": "file-input"},
  "Upload icon": {"target": "file-input-icon"},
  "Placeholder": {"inherits": "file-input"},
  "File name display": {"inherits": "file-input"},
  "Clear button": {
    "delegatesTo": {
      "owner": "component:Field",
      "target": "input-clear-button"
    }
  },
  "Spinner": {
    "delegatesTo": {"owner": "component:Spinner", "target": "spinner"}
  },
  "Status message": {
    "delegatesTo": {
      "owner": "component:FieldStatus",
      "target": "field-status"
    }
  }
}
```

The `file-input-icon` disposition records the approved target state. Icon still
owns the general `icon` target and base glyph semantics; FileInput's narrower
target owns only this stable upload position and its existing mode distinction.

## Family and system relationships

- `family:input-fields` owns shared labelled-field and validation behavior.
- `architecture:component-theming-surface` owns target qualification, anatomy
  mapping, and the requirement that public targets sit on stable painted parts.
- Field, FieldStatus, Icon, and Spinner retain their existing public target
  contracts when composed by FileInput.

## Verification map

| Contract            | Verification                                                                                                                                                                                                                               | Representative states                                                                                                                           | Mutation or failure expectation                                                                                                                                                                                                                                          | Audit section             |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------- |
| FR1, FR2            | `FileInput.test.tsx` rendering and target suites                                                                                                                                                                                           | Input/dropzone; empty/selected/loading                                                                                                          | Moving the root target or changing when/at what size the affordance renders breaks focused assertions.                                                                                                                                                                   | `audit:FileInput/theming` |
| FR3, FR4, FR5       | `FileInput.test.tsx`, `themingTargets.test.ts`, probe-theme check                                                                                                                                                                          | Both modes and same-element Icon target                                                                                                         | Missing the target, reflecting the wrong mode, or moving it off the glyph fails source/docs/probe coverage.                                                                                                                                                              | `audit:FileInput/theming` |
| FR6                 | `FileInput.test.tsx` "defaults a dropzone status to detached", "renders an explicit attached on a dropzone detached", and "types statusVariant by mode"; `FileInput.doc.mjs` `statusVariant` entry and the prop's JSDoc in `FileInput.tsx` | Dropzone unset, explicit `attached`, `detached`, and `tooltip`; a `mode` the type checker cannot read; input mode unset and explicit `attached` | A dropzone whose unset or `attached` placement is not detached, a `statusVariant="attached"` with `mode="dropzone"` that type-checks, an input-mode `attached` that does not, or a doc or JSDoc that offers `attached` on a dropzone or drops it from input mode, fails. | —                         |
| Theming anatomy map | `scripts/check-knowledge.mjs`                                                                                                                                                                                                              | Nine anatomy entries and two locally owned targets                                                                                              | Missing, extra, prefixed, stale, or unclaimed current mappings fail validation.                                                                                                                                                                                          | `audit:FileInput/anatomy` |

## Decision log

### DEC-1 — Upload icon is stable FileInput theme anatomy

**Reference:** `component:FileInput/DEC-1`
**Decider:** cixzhang, 2026-09-14

The upload icon is a stable, consumer-recognizable FileInput affordance whose
mode-dependent placement and default size belong to FileInput. It receives the
`file-input-icon` target on the same Icon element that paints the glyph, while
Icon retains its general target and base glyph semantics.

### DEC-2 — The dropzone default changes in a patch; the attached cleanup waits for the minor

**Reference:** `component:FileInput/DEC-2`
**Decider:** cixzhang, 2026-11-10
**Superseded in part by:** `component:FileInput/DEC-3`, 2026-12-15 (0.8.0
renders an explicit `attached` on a dropzone `detached`, and the type rejects
it; the patch default and the rejection stand)

A dropzone defaults to `detached`. An explicit
`attached` keeps its released rendering until the next minor release, which
resolves it to `detached`. The owner asked: "9259 can we have a non breaking
version that just updates thw default then saves the cleanup of the attached
version for the minor".

Rejected: one breaking change in the next minor for both the default and the
explicit `attached`.

### DEC-3 — 0.8.0 removes `attached` from the dropzone

**Reference:** `component:FileInput/DEC-3`
**Decider:** imdreamrunner, 2026-12-15

0.8.0 removes `attached` from a dropzone. With `mode="dropzone"`,
`statusVariant` takes `detached` or `tooltip`, and TypeScript rejects
`attached`. A dropzone that still gets `attached`, from JavaScript or from a
`mode` the type checker cannot read, renders `detached`. Input mode keeps
`attached` as its default, and the field family's `FieldStatusPlacement`
keeps `attached` (FR6, CLN-0035).

## Deprecation and cleanup records

### CLN-0035 — A dropzone no longer takes `statusVariant="attached"`

| Field       | Value                                                                                                                                                                                                                                                                                                                                                       |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| id          | `CLN-0035`                                                                                                                                                                                                                                                                                                                                                  |
| lifecycle   | No `DEP-*` record: 0.7.14 makes `detached` the dropzone default and keeps an explicit `attached` (DEC-2); 0.8.0 removes it (DEC-3)                                                                                                                                                                                                                          |
| authority   | FR6 and DEC-3. Owners: `cixzhang`, `imdreamrunner`                                                                                                                                                                                                                                                                                                          |
| delta       | `FileInputProps` takes the `mode` as a type parameter, and with `mode="dropzone"` its `statusVariant` is `FieldStatusPlacement` without `attached`. A dropzone resolves an unset or `attached` placement to `detached`, so the attached dropzone rendering is gone. Input mode, its `attached` default, and the shared `FieldStatusPlacement` do not change |
| replacement | No `statusVariant`, which gives `detached`, or `statusVariant="detached"`                                                                                                                                                                                                                                                                                   |
| codemod     | None. In 0.8.0 a dropzone renders `attached` as `detached` whether or not the attribute stays, so deleting it changes no output; it only clears the type error, which TypeScript reports at each static `statusVariant="attached"` beside `mode="dropzone"`. A rewrite cannot read a `mode` or `statusVariant` held in a variable                           |
| rollback    | Restore the plain `mode` and `statusVariant` types and the explicit `attached` pass-through from the final-patch baseline                                                                                                                                                                                                                                   |
| state       | `complete`                                                                                                                                                                                                                                                                                                                                                  |

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables, examples, implementation
steps, or shared-component contracts. It links to their owners.
