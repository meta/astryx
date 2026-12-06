---
schema_version: 3
template_version: 4
kind: module
id: module:ScrollableArea/scrollbarPresentation
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
owners: [cixzhang]
review_triggers: [behavior, theming, accessibility]
verified_by:
  [
    packages/core/src/ScrollableArea/ScrollableArea.test.tsx,
    packages/core/src/internal/scrollbarPresentation.stylex.test.tsx,
    packages/core/src/theme/contrast.test.ts,
    packages/lab/src/TableInfinity/__tests__/TableInfinityTouch.a11y.chromium.spec.ts,
  ]
parent_component: component:ScrollableArea
references: [architecture:theme-tokens, spec:AST-025]
---

# scrollbarPresentation module contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                              |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | None. `@astryxdesign/core/internal/scrollbarPresentation.stylex` is internal, like the other `internal/*.stylex` entries.                                                                                             |
| Behavior                | `native` colors a native scrollbar (`component:ScrollableArea` FR3). `drawnTrack` and `drawnThumb` present a scrollbar that a component draws for a viewport that clips its overflow and moves its content by script. |
| End-user impact         | A drawn thumb is visible at 3:1 against the page and surface in every theme. Under a coarse primary pointer a drawn bar takes no touches and shows its thumb only with keyboard focus, so a finger moves the content. |
| Builder impact          | None.                                                                                                                                                                                                                 |
| Compatibility/readiness | Internal; no public API, default, or DOM change. `native` is ScrollableArea's existing presentation.                                                                                                                  |
| Review checks           | Reject a second copy of the scrollbar presentation, a drawn thumb color under 3:1 in any theme, a drawn bar that takes touches under a coarse primary pointer, or a drawn bar removed from the accessibility tree.    |
| Governing rules         | `component:ScrollableArea` FR3; `architecture:theme-tokens` INV13; `spec:AST-025` FR15.                                                                                                                               |

This table is a review projection; the body below is authoritative.

## Intent

One module holds the scrollbar presentation, so a native scrollbar and a
scrollbar that a component draws take their colors and pointer rules from one
place. ScrollableArea's viewport takes `native`. A component whose viewport
clips its overflow and moves its content by script, such as Lab's
TableInfinity, draws its own track and thumb and takes `drawnTrack` and
`drawnThumb`.

## Compatibility and migration

- Released default preserved: yes
- Compatibility class: internal module; no public change
- Migration decision: none

## Ownership boundary

**Owns**

- The colors of a native scrollbar and of a drawn track and thumb, in every
  theme and in forced colors.
- The pointer rule of a drawn track and thumb under a coarse primary pointer.

**Does not own / non-goals**

- Native scrolling, scroll ownership, and when a viewport scrolls — owned by
  `spec:AST-025` and `module:ScrollableArea/useScrollableArea`.
- A drawn scrollbar's geometry, its keyboard keys, and how it moves the
  content — owned by the component that draws it.

## Public API and concepts

| Concept      | Closed values or states | Meaning                      | Default | Owner                                         | Stability |
| ------------ | ----------------------- | ---------------------------- | ------- | --------------------------------------------- | --------- |
| `native`     | one style               | A native scrollbar's colors. | —       | `module:ScrollableArea/scrollbarPresentation` | internal  |
| `drawnTrack` | one style               | A drawn scrollbar's track.   | —       | `module:ScrollableArea/scrollbarPresentation` | internal  |
| `drawnThumb` | one style               | A drawn scrollbar's thumb.   | —       | `module:ScrollableArea/scrollbarPresentation` | internal  |

## Behavioral contract

| ID  | Invariant                                                                                                                                                                                                                                                                        | Basis                                                           | Draft review state |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ------------------ |
| FR1 | `native` MUST present `component:ScrollableArea` FR3: with a fine pointer the thumb uses `--color-neutral` and the track is transparent, and a coarse primary pointer and forced colors restore the platform presentation.                                                       | `component:ScrollableArea` FR3                                  | settled            |
| FR2 | `drawnThumb` MUST use `--color-border-control`, which holds 3:1 against the page and surface in every theme, and `CanvasText` in forced colors. `drawnTrack` MUST be transparent. A drawn thumb is page content, unlike a native one, so it meets the non-text contrast minimum. | `architecture:theme-tokens` INV13; WCAG 2.2 1.4.11              | human decision     |
| FR3 | Under a coarse primary pointer, a drawn track MUST take no pointer input and a drawn thumb MUST show only while it has keyboard focus, so a finger moves the content.                                                                                                            | Touch evidence: a thin drawn thumb is not a usable touch target | human decision     |

### Performance and resources

- **PR1 — Static styles.** The module is static StyleX; it adds no script,
  listener, or observer.

## Accessibility contract

- **AR1 — The bar stays in the accessibility tree.** FR3 changes only what
  shows and what takes pointer input; a drawn scrollbar keeps its role, its
  value, and its keyboard access.

## Design relationships

| Anatomy or state | Design requirement                | Representation authority | Module contract |
| ---------------- | --------------------------------- | ------------------------ | --------------- |
| Drawn thumb      | `architecture:theme-tokens` INV13 | prescribed               | FR2             |

## Parent and system relationships

- `component:ScrollableArea` owns the viewport that takes `native`.
- `spec:AST-025` FR15 owns the native presentation rule; this record does not
  change it.

## Verification map

| Contract | Verification                                                                                                                         | Representative states                   | Mutation or failure expectation                                                          |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------- | ---------------------------------------------------------------------------------------- |
| FR1      | `ScrollableArea.test.tsx` coarse-pointer and forced-colors cases                                                                     | fine pointer, coarse pointer, forced    | A custom color under a coarse pointer fails the case.                                    |
| FR2      | `scrollbarPresentation.stylex.test.tsx` (the thumb paints `--color-border-control`); `theme/contrast.test.ts` (that token holds 3:1) | every first-party theme, light and dark | A thumb in another token fails the unit case; a token under 3:1 fails the contrast test. |
| FR3, AR1 | `scrollbarPresentation.stylex.test.tsx` coarse-pointer cases; `TableInfinityTouch.a11y.chromium.spec.ts` coarse-pointer case         | coarse pointer, thumb focused           | A track that takes touches, or a thumb that shows without focus, fails both.             |

## Decision log

- None.

## Open questions

- None.

## Content boundary

This record does not duplicate consumer signatures, a drawn scrollbar's
geometry or keys, or the scroll rules in `spec:AST-025`. It links to their
canonical owners.
