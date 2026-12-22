---
schema_version: 3
template_version: 7
kind: component
id: component:Badge
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-10-24
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, theming, accessibility]
verified_by:
  [
    packages/core/src/Badge/Badge.test.tsx,
    packages/core/src/serverSafeComponents.test.ts,
    packages/core/src/theme/themingTargets.test.ts,
    packages/core/src/theme/extensibleAxes.test.ts,
    apps/storybook/stories/Badge.stories.tsx,
    packages/core/src/Badge/__tests__/BadgeInLayouts.a11y.chromium.spec.ts,
  ]
modules: []
families: []
design_specs: []
architecture:
  [
    architecture:component-theming-surface,
    architecture:public-component-api,
    architecture:theme-tokens/INV11,
  ]
contributing: []
system_specs: []
---

# Badge component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                 |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Public contract         | A read-only, one-line label with a required `label`, an optional leading `icon`, and a theme-extensible `variant` (default `neutral`).                                                                                   |
| Behavior                | The badge never wraps and is as wide as its label; a label wider than the available space is cut with an ellipsis inside the badge, and shows its full text in a tooltip while cut, unless it is inside another control. |
| End-user impact         | Readers see a compact status or category label that stays inside its container; assistive technology reads the full label text.                                                                                          |
| Builder impact          | A badge that is not inside another control loses its root `title` and, while cut, gets a tab stop and a full-label tooltip; Badge becomes a client component; no API change.                                             |
| Compatibility/readiness | No API or prop default change. FR3 is a layout correction. Outside another control, FR4 replaces the root `title` with a full-label tooltip and a focus stop while the label is cut. One gap is in Current-state impact. |
| Review checks           | Reject a badge that wraps or escapes its container, a `title` outside another control, a tooltip or tab stop on a label that fits, a role or live region of its own, or a variant not reflected on `badge`.              |
| Governing rules         | `architecture:public-component-api/INV5,INV6,INV8`; `architecture:component-theming-surface/INV2,INV6,INV14`.                                                                                                            |

This table is a review projection; the body below is authoritative.

## Intent

Badge marks one status or category with a short, non-interactive label. It owns
the label's one-line geometry, its overflow treatment, and the closed set of
built-in tones that a theme can extend.

## Compatibility and migration

- Released default preserved: `no`. A badge that is not inside another control
  no longer carries a root `title`, and while its label is cut it is one tab
  stop and shows its full label in a tooltip (FR4); a badge inside another
  control keeps its `title` (FR4 limit); and Badge is a client component that
  measures its label (FR8)
- Compatibility class: no public prop or default change. The DOM and styling
  output change: a plain-text label with no right-to-left letter gets
  `dir="ltr"`, and the label isolates its text (`unicode-bidi: isolate`). FR3
  is a visible, non-breaking layout correction: a lone badge in a grid cell or
  on a stack's cross axis keeps its content width instead of stretching to the
  cell or the stack
- Controlled/uncontrolled behavior: not applicable; Badge holds no state
- Migration decision: none

Consumer migration instructions belong in consumer docs and release notes.

## Current-state impact

- **Clipped label tail is pointer-only (FR4, AR4).** Keyboard and touch users
  cannot reveal the clipped tail of a long label; only a pointer hover on the
  native `title` shows it. At 200% text on a 390 px wide page, a badge reads
  "Owned by the data infras…" and Tab never reaches it. Assistive technology
  still receives the full text from the DOM.

## Ownership boundary

**Owns**

- The badge root, its optional leading Icon slot, and the Label container.
- One-line geometry, inline padding, radius, typography, and the ellipsis
  overflow treatment.
- The built-in `variant` tones and the reflection of `variant` on the `badge`
  theming target.
- Measuring whether the label is cut, and the full-label tooltip and focus
  stop while it is (FR4), or the root `title` inside another control (FR4
  limit).

**Does not own / non-goals**

- Which status or category a product shows, its wording, and whether a badge is
  appropriate — owned by the product callsite and consumer guidance in
  `Badge.doc.mjs`.
- The supplied icon's artwork, size, and accessibility exposure — owned by the
  supplied node (`component:Icon` when an Icon is passed).
- Tag-like and dot-only status presentations — owned by
  `component:Token` and `component:StatusDot`.
- Contrast of the color tokens each tone uses — owned by the active theme.

## Public concepts

| Concept          | Closed values or states                                                                                                                                          | Meaning                                               | Availability by variant/orientation/state | Default   | Owner             | Stability | Invalid-value behavior                                                                                                             |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ----------------------------------------- | --------- | ----------------- | --------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Tone (`variant`) | Semantic: `neutral`, `info`, `success`, `warning`, `error`; color: `blue`, `cyan`, `green`, `orange`, `pink`, `purple`, `red`, `teal`, `yellow`; theme additions | Selects the badge fill and text color.                | All badges                                | `neutral` | `component:Badge` | Stable    | A theme-added value is reflected on `badge` and receives no component fill or color (FR6); TypeScript rejects unregistered values. |
| Label            | string, number, or rich node                                                                                                                                     | The visible badge content.                            | Always rendered; required                 | Required  | `component:Badge` | Stable    | An empty string renders an empty label, which is never cut.                                                                        |
| Icon             | present; absent                                                                                                                                                  | Optional caller-supplied node shown before the label. | All badges                                | absent    | `component:Badge` | Stable    | Absent renders no icon and no placeholder.                                                                                         |

## Behavioral and layout contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Basis                                   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------- |
| FR1 | Badge renders one inline-flex `span` root, centered on both axes, with block size `--spacing-5` (at least that size once it grows with a set text size under `spec:AST-102` FR4; today's fixed size is a gap), no block padding, inline padding `--spacing-2`, `--radius-full` corners, inherited font family, `--text-supporting-size` and `--text-supporting-leading` type, and `--font-weight-medium` weight.                                                                           | Current source                          |
| FR2 | When `icon` is supplied it renders directly inside the root, before the Label container, separated by `--spacing-1`; the label always renders inside its own Label container.                                                                                                                                                                                                                                                                                                              | Current source and tests                |
| FR3 | The badge is one line and never wraps. The root is as wide as its content, so it does not stretch to fill a grid cell or the cross axis of a stack; it is capped at the inline size of its container and may shrink below its content size; a label that does not fit is clipped with a trailing ellipsis inside the Label container and does not escape the badge.                                                                                                                        | Current source and consumer docs        |
| FR4 | While a badge that is not inside another control (`component:Token` AR8) cuts its label, a Tooltip shows the full label on a hover, a completed tap and keyboard focus, and the badge is one focus stop with no role or click behavior (DEC-1 there). A fitting label shows no tooltip and takes no focus. Such a badge sets no `title`. Implementation gap: a string or number label sets the root `title` even when it fits, and nothing shows it to keyboard or touch.                  | Current source and tests                |
| FR5 | `variant` defaults to `neutral`. `neutral` paints `--color-neutral` with primary text, and inside a `primary` or `destructive` Button it paints that Button's fill pair inverted (`component:Button` FR2); `info`, `success`, `warning`, and `error` paint their strong status fills (`--color-<status>`) with their matching `--color-on-<status>` text and keep a `CanvasText` outline in forced colors; each color variant paints its tinted background with its matching colored text. | Current source and consumer docs        |
| FR6 | The `badge` target carries the resolved `variant` for every value, including a value a theme adds through `BadgeVariantMap`. A theme-added value receives no component fill or text color, so it renders the FR1 geometry over a transparent background in the inherited text color until a theme paints it.                                                                                                                                                                               | Current source and extensible-axis test |
| FR7 | `ref` reaches the root `span`. Supported DOM, ARIA, data, and event props reach the root; `xstyle`, `className`, and `style` merge in that order after the component styles.                                                                                                                                                                                                                                                                                                               | Current source and tests                |
| FR8 | Badge measures its label on the client to tell whether it is cut (FR4), so it is a client component. Its server render is the badge with no tooltip and no tab stop; the client adds them only while the label is cut.                                                                                                                                                                                                                                                                     | Current source and server-safety test   |

FR4 limit: a badge inside another control, such as a `primary` or `destructive`
Button (FR5) or `component:ChatComposerDrawer`'s collapsed summary, gets no focus
stop or tooltip of its own, because a stop there would sit inside that control.
It keeps the root `title` from a string or number label, so a pointer hover still
reads the full label; keyboard and touch users cannot reach it there.

FR8 gap: Badge measures nothing and renders as a server component, so its
server-safety evidence and FR8's "Current source" basis describe that render.

### Allowed variation

- **AV1 — Theme paint.** A theme may change any visual property of `badge`,
  including per-`variant` fill, text color, height, and radius, without changing
  anatomy, the one-line rule, or the FR4 full-label rule.
- **AV2 — Label content.** Label length and content may vary; clipping position
  depends on the available inline size.

### Representative states

| State               | Required invariant                                                        | Allowed variation                |
| ------------------- | ------------------------------------------------------------------------- | -------------------------------- |
| Default             | Neutral tone, one line; a label that fits has no tooltip or tab stop.     | Label text.                      |
| With icon           | Icon renders before the Label container on the inline-start side.         | Icon artwork and size.           |
| Count               | A number label renders as text.                                           | Tone.                            |
| Long label, narrow  | Stays in its container; the label ends in an ellipsis and FR4 applies.    | Clip position.                   |
| Rich label          | The node renders inside the Label container; FR4 applies when cut.        | Node content.                    |
| Theme-added variant | `data-variant` names the added value; no component fill or color applies. | Theme paint for the added value. |

### Transformation and precedence order

- **ORD1 — Root attributes.** Component class and `data-variant` → component
  styles → `xstyle` → `className` → `style` → the FR4 tab stop while cut, or the
  derived `title` inside another control → remaining caller props.
- **ORD2 — Content order.** Icon, then Label container, in logical inline
  order.

### Performance and resources

- **PR1 — Measured only for the cut.** Badge tells whether its label is cut
  through Core's shared size observer (`utils/sharedResizeObserver`), and
  registers the tooltip's listeners and show delay only while it is (FR4).

## Accessibility contract

- **AR1 — Static text.** Badge adds no role or live region of its own, and one
  tab stop only while its label is cut and it is not inside another control
  (FR4). It exposes its label as ordinary
  text in reading order, so a changed label is not announced. A caller `role` or `tabIndex` passes through (FR7).
- **AR2 — Meaning in text.** Badge renders `label` as text, and tone color
  supplements that text. An empty label renders a color-only badge with nothing
  in the accessibility tree; supplying a meaningful label is the callsite's
  responsibility.
- **AR3 — Icon exposure is delegated.** Badge adds no name, role, or
  `aria-hidden` to the supplied icon; its exposure is the supplied node's own
  (an Icon without a label is decorative under `component:Icon`).
- **AR4 — Full text stays in the DOM.** Clipping is visual only: the complete
  label remains in the accessibility tree, and the FR4 tooltip shows it to
  pointer, touch and keyboard users while the label is cut. A badge inside
  another control keeps its `title` instead, which a pointer hover reads (FR4
  limit).

## Design relationships

| Anatomy or state | Design requirement                                             | Representation authority | Hierarchy role | Component contract |
| ---------------- | -------------------------------------------------------------- | ------------------------ | -------------- | ------------------ |
| Badge root       | A compact one-line pill whose tone signals status or category. | Current source           | Supporting     | FR1, FR3, FR5, FR6 |
| Icon             | An optional leading glyph that helps identify the badge type.  | Current source and docs  | Supporting     | FR2, AR3           |
| Label            | The text or number that carries the badge's meaning.           | Current source and docs  | Prominent      | FR3, FR4, AR2, AR4 |

Theming: the root is the single `badge` target and reflects `variant`. The Label
container and the Icon slot add no targets: the label inherits `badge`, and a
supplied icon keeps its own styling and inherits the badge text color.

## Family and system relationships

- `architecture:public-component-api` owns ref, passthrough, and styling-input
  rules; FR7 applies them to the root `span`.
- `architecture:component-theming-surface` owns target qualification, state
  reflection, and extensible-axis rules; FR6 records Badge's extensible
  `variant` axis and its unthemed fallback.

## Verification map

| Contract                      | Verification                                                                                  | Representative states                                                                                              | Mutation or failure expectation                                                                                                                                                                                            | Audit section          |
| ----------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| FR2, FR7                      | `Badge.test.tsx`                                                                              | Icon, ref, passthrough                                                                                             | Dropping the icon, the ref, or a passthrough prop fails DOM assertions. Gap: the icon-before-label order is untested.                                                                                                      | `audit:Badge/behavior` |
| AR1–AR3                       | Source review                                                                                 | Default, with icon                                                                                                 | Gap: no automated check fails if Badge adds its own role, live region or icon semantics, or a tab stop on a fitting label or inside another control.                                                                       | `audit:Badge/a11y`     |
| FR5                           | `Badge.test.tsx` `data-variant` assertions; `Badge.stories.tsx` variant fixtures in a browser | `success` and `purple` reflection; every tone rendered                                                             | A lost `data-variant` for those tones fails. Gap: no automated check covers the `neutral` default's reflection or any tone's paint; a paint change is visible only in the rendered fixtures.                               | `audit:Badge/theming`  |
| FR4, AR4                      | `Badge.test.tsx` full-label suite                                                             | String, number, rich, and empty labels                                                                             | A clipped label with no full-text tooltip, or a tooltip on a fitting label, fails. Gap: the suite asserts today's `title`, and no check asserts that a clipped label stays whole in the accessibility tree.                | `audit:Badge/a11y`     |
| FR1, FR3                      | `Badge.stories.tsx` long-label fixture in a browser                                           | Long labels in tight space                                                                                         | A label that wraps or escapes the badge is visible in the rendered fixture.                                                                                                                                                | `audit:Badge/layout`   |
| FR3                           | `BadgeInLayouts.a11y.chromium.spec.ts` over the `Core/Badge` In layouts story                 | A badge alone in a Grid cell and in a VStack; a badge in a crowded HStack                                          | A badge as wide as the cell or the stack, a cut label in the grid or the stack, or a badge that escapes the row or shows its whole label in the crowded row, fails.                                                        | `audit:Badge/layout`   |
| FR6                           | `extensibleAxes.test.ts`, `themingTargets.test.ts`                                            | `BadgeVariantMap`, `badge` target                                                                                  | Removing `variant` from the target reflection or the doc's `visualProps` fails the structural checks. Gap: no test renders a theme-added value, so the unthemed fallback is verified by source review only.                | `audit:Badge/theming`  |
| FR8, PR1                      | `serverSafeComponents.test.ts`                                                                | Import graph                                                                                                       | A record that claims a static render while its component reaches a client-only surface fails; Badge's PR1 claims none, so Badge is outside that set. Gap: no check proves Badge's server render.                           | `audit:Badge/behavior` |
| `design:bidirectionality` DR2 | `MixedDirectionText.a11y.chromium.spec.ts`                                                    | `https://`, `.com`, `+3`, `@alice`, `iPhone جديد` and `example.com موقع` under RTL and LTR (Mixed Direction story) | A label whose weak or neutral characters reorder under RTL (`//:https`, `com.`, `3+`, `alice@`), or right-to-left text with a leading Latin word that lays out left to right, fails on each character's rendered position. | `audit:Badge/layout`   |

## Decision log

FR4 follows `component:Token` DEC-1; Badge records no decision of its own.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables/examples, current audit
results, implementation steps, or family/system rules. It links to their owners.
