---
schema_version: 3
template_version: 7
kind: component
id: component:Thumbnail
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-10-26
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, theming, accessibility]
verified_by:
  [
    packages/core/src/Thumbnail/Thumbnail.test.tsx,
    packages/core/src/__tests__/ReducedMotionPress.a11y.chromium.spec.ts,
    packages/core/src/__tests__/FocusRingOwner.a11y.chromium.spec.ts,
    packages/core/src/theme/themingTargets.test.ts,
    packages/core/src/Thumbnail/__tests__/ThumbnailAudit.a11y.chromium.spec.ts,
    apps/storybook/stories/Thumbnail.stories.tsx,
    .github/visual-baseline/manifest.json,
  ]
modules: []
families: []
design_specs: []
architecture:
  [
    architecture:component-theming-surface,
    architecture:interaction-modality,
    architecture:internationalization,
    architecture:public-component-api,
  ]
contributing: []
system_specs:
  [
    spec:AST-009,
    spec:AST-085,
    spec:AST-086,
    spec:AST-085/FR1,
    spec:AST-085/FR2,
    spec:AST-086/FR8,
    spec:AST-085/FR4,
    spec:AST-085/FR6,
  ]
---

# Thumbnail component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                          |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | A 64px square image preview with `src`, `alt`, `htmlLoading`, `label`, `isLoading`, `isDisabled`, an optional `onClick` open action, and an optional `onRemove` action revealed per `showRemoveOn`.                                                               |
| Behavior                | The preview shows a skeleton, the image, an upload overlay, or a placeholder; it is a named group whose open and remove actions are separate buttons.                                                                                                             |
| End-user impact         | Screen-reader users hear the file and image in one group name and reach "Open …" and "Remove …" buttons; keyboard and touch users can always reach a hover-revealed remove button.                                                                                |
| Builder impact          | A theme's exit duration and easing set the touch press release (FR4), and a theme styles a disabled thumbnail through `data-disabled` (FR6); a caller may set `htmlLoading` to load the image lazily (FR8).                                                       |
| Compatibility/readiness | Additive: the optional `htmlLoading` prop (FR8); the `thumbnail` target reflects a `disabled` state (FR6); the touch press release changes (FR4, `spec:AST-094` FR5). Three implementation gaps are listed under Current-state impact.                            |
| Review checks           | Reject a hover-only remove button that leaves the tab order, a name on a roleless element, an image exposed without `alt`, or a busy spinner that announces itself.                                                                                               |
| Governing rules         | `spec:AST-085/FR1`; `spec:AST-086/FR8`; WCAG 2.2 2.5.8; `architecture:public-component-api/INV5,INV6,INV8`; `architecture:internationalization/INV1a`; `component:Thumbnail/FR4` (the touch press release); `spec:AST-094/FR5` (the press release's exit tokens). |

This table is a review projection; the body below is authoritative.

## Intent

Thumbnail previews one image attachment in a compact square, with optional
open and remove actions. It owns the preview's loading, error, and upload
states, its accessible group name, and the placement and reveal of its remove
action.

## Compatibility and migration

- Released default preserved: `no` for the touch press release: it fades on
  the theme's exit duration and easing, as FR4 and `spec:AST-094` FR5. A
  mouse press keeps the card's desktop press styling.
- Compatibility class: nonbreaking behavior change; adds the optional
  `htmlLoading` prop (FR8); no prop default changes; the `thumbnail` target
  reflects `data-disabled` while disabled (FR6)
- Controlled/uncontrolled behavior: not applicable; image-failure tracking is
  internal state
- Migration decision: none

Consumer migration instructions belong in consumer docs and release notes.

## Current-state impact

- **A tap on Remove opens the label tooltip (FR3).** Without `onClick`, or
  while loading, the label tooltip's trigger is the group, which performs no
  action, so a tap on the remove button removes the thumbnail and also opens
  the tooltip, where
  `architecture:interaction-modality` INV4 has a tap on an action perform only
  that action.
- **No keyboard path to the label without an action (FR3).** A Thumbnail with
  neither `onClick` nor `onRemove` has no focusable element, so its label
  tooltip has no keyboard path (WCAG 2.2 2.1.1). The label still reaches
  assistive technology through the group name.
- **Two focus indicators on Remove (FR4).** The image container outlines
  whenever it contains keyboard focus, and the remove button keeps its own
  focus ring, so focusing Remove draws two indicators, where
  `architecture:interaction-modality` INV3 allows one per focus move.

## Ownership boundary

**Owns**

- The root group, the square image container, and the Image, Placeholder,
  Skeleton, Upload overlay, and Remove button parts.
- The visual-state choice and image-failure retry.
- The group name, the open-button name, and the remove-button name.
- The remove button's placement, scrim, hit area, and hover reveal.
- The upload busy announcement.

**Does not own / non-goals**

- Lightbox or detail view opened by `onClick` — owned by the product callsite.
- Collections of attachments and upload transport — owned by composing
  components and the product callsite.
- Button, Skeleton, Spinner, Icon, and Tooltip internals — owned by those
  components; Thumbnail composes them.
- The hover-and-focus reveal mechanism — owned by the shared container-reveal
  utility.

## Public concepts

| Concept       | Closed values or states                                                   | Meaning                                                                                       | Availability by variant/orientation/state         | Default     | Owner                 | Stability | Invalid-value behavior           |
| ------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------- | ----------- | --------------------- | --------- | -------------------------------- |
| Visual state  | skeleton; image or placeholder under the upload scrim; image; placeholder | What the image container shows (FR2).                                                         | Resolved from `src`, `isLoading`, and load errors | placeholder | `component:Thumbnail` | Stable    | —                                |
| Open action   | present; absent                                                           | `onClick` adds an "Open …" button over the image; inert while loading or disabled (FR4).      | With `onClick`                                    | absent      | `component:Thumbnail` | Stable    | —                                |
| Remove action | present; absent                                                           | `onRemove` adds a "Remove …" button in the top inline-end corner; inert while disabled (FR5). | With `onRemove`                                   | absent      | `component:Thumbnail` | Stable    | —                                |
| Remove reveal | `hover`, `always`                                                         | Whether the remove button is shown at rest.                                                   | Only with `onRemove`                              | `hover`     | `component:Thumbnail` | Stable    | TypeScript rejects other values. |
| Disabled      | enabled; disabled                                                         | Dims the thumbnail; its actions stay focusable and announced as disabled (FR6).               | All states                                        | enabled     | `component:Thumbnail` | Stable    | —                                |

### Contract block

This record's contract, in the vocabulary of `architecture:component-contracts`. `pnpm check:contracts` validates it.

```astryx
component: Thumbnail
cites: [FR1, FR2, FR3, AR1, AR2, AR3, AR6, FR5, FR7, ORD1, ORD2, PR1, ORD3]
outcome:
  role: group
  name: label-prop
  reachable: never
  sequential: read-then-actions
  states: [disabled]
parts:
  root: {}
  image: {}
  placeholder: {}
  remove button: {}
  upload overlay: {}
  skeleton: {}
props:
  src: {type: string, doc: Image source URL.}
  alt: {type: string, doc: Alt text for the image.}
  label: {type: string, doc: Accessible label (e.g.}
  onRemove:
    type: callback( preventable)
    doc: Callback for the overlaid remove button.
  onClick: {type: callback( preventable), doc: Click handler.}
  isLoading:
    type: boolean
    default: false
    doc: Shows skeleton (no src) or upload overlay (with src).
  isDisabled: {type: boolean, default: false, doc: Whether the thumbnail is disabled.}
  showRemoveOn:
    type: enum[always,hover]
    default: hover
    doc: When the remove button is visible.
uses:
  remove-press:
    part: remove button
    bind: {disabled: prop.isDisabled}
```

## Behavioral and layout contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Basis                    |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| FR1 | The root is a 64px-wide, non-shrinking, isolated inline-flex column carrying the `thumbnail` target. It holds a square image container with `--radius-element` corners, clipped overflow, and a `--color-neutral` background.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Current source and tests |
| FR2 | `isLoading` without `src` shows a Skeleton; `isLoading` with `src` shows the image, or the placeholder glyph if that `src` failed, under an overlay-colored upload scrim holding a small on-media Spinner; `src` without loading shows the image, cover-fitted, with a 1px inset border; no `src`, or a `src` that failed to load, shows a secondary-colored image placeholder glyph. A failure is tracked per `src`, so a changed `src` is tried again.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Current source and tests |
| FR3 | The root is `role="group"` named "{label} — {alt}" when both exist, else `label`, else `alt`, else the translated "Thumbnail"; a caller `aria-label` or `aria-labelledby` reaches the root after it and names the group instead. A joined name is one catalog message (`architecture:internationalization` INV1a). A defined `label` also wraps the thumbnail in a Tooltip showing it, which sets the label as the group's accessible description unless the label is the group's whole name (no `alt`), as `component:Tooltip` AR1 says; `label` is never rendered inline. A tooltip can be revealed from the keyboard (WCAG 2.2 2.1.1): keyboard focus on the open or remove button opens it, and it never takes focus. A tap on an action whose name holds the label performs only that action (`architecture:interaction-modality` INV4): with `onClick` and not loading, no tap opens the tooltip; without `onClick`, or while loading, when Open performs no action (FR4), a tap on the image opens it, as INV4's hint-only rule says; a disabled thumbnail takes no taps (FR6). Implementation gap: without `onClick`, or while loading, a tap on the remove button also opens the tooltip (Current-state impact). Implementation gap: a Thumbnail with neither `onClick` nor `onRemove` has no focusable element, so its label tooltip has no keyboard path (Current-state impact). In development, a `src` with no `alt`, `label`, `aria-label`, or `aria-labelledby` logs a warning. | Current source and tests |
| FR4 | With `onClick`, a full-size `button type="button"` named "Open {name}" wraps the image content and calls `onClick`; hover and pressed overlays show for mouse and touch. A touch press shows at once. Under the touch presentation, its release fades on the theme's exit motion tokens (`--duration-exit`, `--ease-exit`), per `spec:AST-094` FR5; a mouse press keeps the card's desktop press styling. The press is recipe 2 of `architecture:press-feedback`: a press from a mouse, a pen, or a finger where the primary pointer is coarse that starts on the Remove button paints only that button, never the image container (INV7). While loading or disabled, Open stays mounted and inert, so a focused Open keeps focus (`spec:AST-085` FR1, FR4, FR6). Each focus move shows one indicator (`architecture:interaction-modality` INV3): the image container draws the shared focus-visible outline for the open button, which draws no ring of its own. Implementation gap: the remove button keeps its own focus ring inside the container outline, so focusing it draws two indicators (Current-state impact).                                                                                                                                                                                                                                                                                                                                                                     | Current source and tests |
| FR5 | With `onRemove`, a small icon-only secondary Button named "Remove {name}" sits `--spacing-1` from the top and inline-end edges above the image, painted with the overlay scrim and on-dark icon; a click stops propagation before `onRemove`, so it never opens the thumbnail. With `showRemoveOn="hover"` the button is visually hidden at rest by opacity, stays in the tab order and accessibility tree, and is revealed on container hover, on focus within, and always under a coarse primary pointer (`spec:AST-094` FR13). While disabled, Remove stays mounted and inert, so a focused Remove keeps focus (`spec:AST-085` FR1, FR4).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Current source and tests |
| FR6 | `isDisabled` dims the root to half opacity with pointer events off. Its actions stay mounted, focusable, and announced as disabled (`spec:AST-085` FR1, FR4, FR5), and the disabled state is reflected on the owning target (`architecture:component-theming-surface` INV6) as `data-disabled`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Current source and tests |
| FR7 | `ref` reaches the root. Supported DOM, ARIA, data, and event props reach the root; `data-testid` reaches the root; `xstyle`, `className`, and `style` merge in that order after component styles. A caller `aria-label` or `aria-labelledby` names the group (FR3). The group role is component-owned semantics (`architecture:public-component-api` INV5). A caller `role` does not replace it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Current source and tests |
| FR8 | `htmlLoading` (`'eager'` or `'lazy'`) reaches the image's native `loading` attribute and never the root. Left out, the image has no `loading` attribute, so the browser's default applies.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Owner review             |

### Allowed variation

- **AV1 — Theme paint.** A theme may restyle `thumbnail` without changing its
  states, names, or action placement.
- **AV2 — Image content.** Image dimensions vary; the image always covers the
  square.

### Representative states

| State                | Required invariant                                                                                                                                    | Allowed variation |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| Image, named         | Group named from `label` and `alt`; image exposed with its `alt`.                                                                                     | —                 |
| Image without alt    | Image `alt=""`, `role="presentation"`, `aria-hidden`.                                                                                                 | —                 |
| Placeholder or error | Placeholder glyph; a new `src` retries.                                                                                                               | —                 |
| Loading, no src      | Skeleton; an Open action stays mounted and inert.                                                                                                     | —                 |
| Uploading            | The image, or the placeholder if it failed, under the scrim with a hidden Spinner; busy start announced once; an Open action stays mounted and inert. | —                 |
| Openable             | "Open {name}" button; focus outline on the container; the button draws no ring of its own.                                                            | —                 |
| Removable, hover     | "Remove {name}" in the tab order, revealed on hover, focus, and a coarse primary pointer.                                                             | —                 |
| Disabled             | Half opacity; Open and Remove stay mounted, focusable, and inert.                                                                                     | —                 |

### Transformation and precedence order

- **ORD1 — Visual state.** Loading without `src` → loading with `src` (the
  image, or the placeholder if it failed, under the upload scrim) → image →
  placeholder (no `src` or load error).
- **ORD2 — Name.** "{label} — {alt}" → `label` → `alt` → "Thumbnail"; a caller
  `aria-label` replaces it on the group.
- **ORD3 — Remove click.** Stop propagation → `onRemove`.

### Performance and resources

- **PR1 — CSS reveal and shared press.** The hover reveal is CSS-only. Every
  Thumbnail installs the shared document-level press controller on mount, and
  only an interactive one carries its press marker; the uploading state
  announces through the shared busy-announcement channel. Thumbnail adds no
  listener, observer, or timer of its own.

## Accessibility contract

- **AR1 — Group name.** The root is a named group, never a roleless element
  with a name, so the open and remove buttons inside it stay reachable.
  A caller `role` does not replace the group role (FR7).
- **AR2 — Image alternative.** An image with `alt` is exposed with it; without
  `alt` it is explicitly decorative.
- **AR3 — Busy state.** The upload Spinner is hidden from assistive technology;
  Thumbnail announces "Loading" once per busy start through the shared channel,
  as `spec:AST-086` FR8 requires of a busy owner.
- **AR4 — Remove target.** The remove target is at least 24 by 24 CSS pixels
  for every pointer (WCAG 2.2 2.5.8). The button is 20 by 20, with an invisible
  24 by 24 hit area centred on it for every pointer.
- **AR5 — Disabled and loading.** A disabled thumbnail's actions stay mounted,
  focusable, and announced as disabled, and a loading thumbnail's Open stays
  mounted and inert, so focus never moves when either state starts
  (`spec:AST-085` FR1, FR4, FR5, FR6).
- **AR6 — Reachable remove.** A hover-revealed remove button is never removed
  from the tab order and appears on keyboard focus and under a coarse primary
  pointer.

## Design relationships

| Anatomy or state | Design requirement                                                 | Representation authority | Hierarchy role | Component contract |
| ---------------- | ------------------------------------------------------------------ | ------------------------ | -------------- | ------------------ |
| Image            | The preview image as a cover-fitted square.                        | Current source and docs  | Prominent      | FR1, FR2, AR2      |
| Placeholder      | An image silhouette when there is no image.                        | Current source and docs  | Supporting     | FR2                |
| Remove button    | An overlaid close control on a fixed scrim legible over any image. | Current source and docs  | Supporting     | FR5, AR4, AR6      |
| Upload overlay   | A scrim with a spinner while an image uploads.                     | Current source and docs  | Supporting     | FR2, AR3           |
| Skeleton         | A pulsing placeholder while loading without an image.              | Current source and docs  | Supporting     | FR2                |

Theming: the root is the single `thumbnail` target; the parts add no targets.
The consumer anatomy names no root part, so no anatomy-theming block is
declared.

## Family and system relationships

- `spec:AST-085` owns focusable disabled controls; AR5 records how Thumbnail applies it.
- `spec:AST-086` owns busy announcements; AR3 records Thumbnail's conformance.
- `architecture:internationalization` owns the catalog behind the fallback
  name and the open and remove names.
- `architecture:public-component-api` owns ref, passthrough, and styling-input
  rules; FR7 applies them to the root.

## Verification map

| Contract            | Verification                                                                                                                                                                                                            | Representative states                                                                   | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Audit section              |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| FR1                 | `Thumbnail.stories.tsx` in a browser                                                                                                                                                                                    | Every state                                                                             | Gap: no test asserts the root width, layout, or the image container's shape, clipping, or paint; they are visible only in the rendered fixture.                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `audit:Thumbnail/layout`   |
| FR2, ORD1           | `Thumbnail.test.tsx` state, error, and retry tests                                                                                                                                                                      | Image, placeholder, skeleton, uploading, failed, changed `src`                          | A wrong element for any state, a failed image left showing, or a changed `src` not retried fails. Gap: a failed `src` while uploading, the scrim and placeholder paint and the Spinner's size and shade have no automated check; the cover fit and inset border appear only in the static-image visual baseline.                                                                                                                                                                                                                                                                                                  | `audit:Thumbnail/behavior` |
| FR3, ORD2, AR1, AR2 | `Thumbnail.test.tsx` naming, role, image, warning, and tooltip tests                                                                                                                                                    | Label, label with alt, alt, neither, a caller `aria-label`, `aria-labelledby` or `role` | A missing label or joined name, a wrong alt-only or default "Thumbnail" name, a caller name that does not win, a missing `group` role or one a caller `role` replaces, an exposed decorative image, a lost `alt`, a missing or repeated warning, or the label rendered inline fails. The label-tooltip tests fail if keyboard focus on Open or Remove opens no tooltip or moves focus, if a tap on Open, or on Remove beside Open, opens it, or if a tap on the image of a thumbnail without Open, or on a loading Open, does not. Gap: a tap on Remove without `onClick`, or while loading, is the recorded gap. | `audit:Thumbnail/a11y`     |
| FR4                 | `Thumbnail.test.tsx` naming, click, loading, disabled, and touch-press tests; `ThumbnailAudit.a11y.chromium.spec.ts` focus cases; `nestedControlPress.test.tsx` Thumbnail cases (a finger, a pen and a mouse on Remove) | Openable, loading, disabled; keyboard focus on Open and on Remove                       | A wrong "Open …" name, a lost callback, or a missing touch-press overlay fails. The loading and disabled tests fail if Open unmounts, calls `onClick`, or loses focus or its disabled state. `FocusRingOwner.a11y.chromium.spec.ts` fails if focusing Open shows other than exactly one ring, at 1280 and 390 px. The audit browser check fails if keyboard focus on Open shows no container ring or a ring on Open, or if focus on Remove shows no Remove ring. Gap: the full-size button and the hover overlay have no automated check; the second indicator on Remove is the recorded gap.                     | `audit:Thumbnail/behavior` |
| FR5, ORD3, AR6      | `Thumbnail.test.tsx` remove and `showRemoveOn` suites; `ThumbnailAudit.a11y.chromium.spec.ts`                                                                                                                           | Hover, always, default reveal; LTR and RTL; touch                                       | A lost `onRemove`, a remove click that also calls `onClick`, a hover-revealed button missing from the DOM, or the same reveal treatment for both values fails. A wrong "Remove …" name also fails. The audit browser check fails if Remove leaves the top inline-end corner in either direction, or if a hover-revealed Remove does not show on hover or under a touch pointer, or shows at rest on a fine pointer. Gap: the button's paint has no automated check.                                                                                                                                               | `audit:Thumbnail/a11y`     |
| FR6, AR5            | `Thumbnail.test.tsx` disabled and disabled-reflection tests                                                                                                                                                             | Disabled with actions                                                                   | The tests fail if a disabled Open or Remove unmounts, loses focus, drops `aria-disabled`, or calls its callback, or if the root lacks `data-disabled` while disabled or keeps it when enabled. Gap: the half opacity and pointer-events rule have no automated check.                                                                                                                                                                                                                                                                                                                                             | `audit:Thumbnail/a11y`     |
| FR7                 | `Thumbnail.test.tsx` ref and test-id tests                                                                                                                                                                              | Root                                                                                    | A lost ref or `data-testid` fails. Gap: no test covers DOM passthrough, attribute order, or the styling-input merge.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `audit:Thumbnail/api`      |
| FR8                 | `Thumbnail.test.tsx` htmlLoading tests                                                                                                                                                                                  | Lazy, left out                                                                          | An image without `loading="lazy"`, a root that carries it, or a `loading` attribute when the prop is left out fails.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `audit:Thumbnail/api`      |
| AR3                 | `Thumbnail.test.tsx` uploading test; source review against `spec:AST-086` FR8                                                                                                                                           | Uploading                                                                               | An exposed upload Spinner fails. Gap: no automated check fails if the busy state is announced twice.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `audit:Thumbnail/a11y`     |
| AR4                 | `ThumbnailAudit.a11y.chromium.spec.ts` press-area check at fine and coarse pointers                                                                                                                                     | Removable, in every story that shows Remove                                             | The check fails if a shown Remove takes presses across less than 24 by 24 CSS pixels.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `audit:Thumbnail/a11y`     |
| PR1                 | Source review                                                                                                                                                                                                           | Removable, openable, uploading                                                          | Gap: no automated check fails if Thumbnail adds its own listener, observer, or timer.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `audit:Thumbnail/behavior` |
| AR1, AR2            | Accessibility-tree evidence (`spec:AST-009` FR3)                                                                                                                                                                        | Named group, open and remove buttons, image with and without `alt`                      | Gap: no accessibility-tree check proves the group name, button names, or image exposure; the unit tests query the DOM.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `audit:Thumbnail/a11y`     |

## Decision log

None recorded.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables/examples, current audit
results, implementation steps, or family/system rules. It links to their owners.
