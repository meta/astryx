---
schema_version: 3
template_version: 7
kind: component
id: component:ProgressBar
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-10-31
owners: [cixzhang]
review_triggers: [public-api, behavior, theming, accessibility]
verified_by:
  [
    packages/core/src/ProgressBar/ProgressBar.test.tsx,
    packages/core/src/ProgressBar/__tests__/ProgressBar.a11y.test.tsx,
    packages/core/src/ProgressBar/__tests__/ProgressBar.a11y.chromium.spec.ts,
    packages/core/src/ProgressBar/__tests__/ProgressBarMotion.a11y.chromium.spec.ts,
    packages/core/src/ProgressBar/__tests__/ProgressBarTouch.a11y.chromium.spec.ts,
    packages/core/src/theme/themingTargets.test.ts,
    packages/themes/neutral/src/neutralTheme.test.ts,
    packages/themes/butter/src/butterTheme.test.ts,
    packages/themes/stone/src/stoneTheme.test.ts,
    .github/visual-baseline/manifest.json,
    scripts/check-knowledge.mjs,
  ]
modules: []
families: []
design_specs: [design:reduced-motion]
architecture:
  [
    architecture:public-component-api,
    architecture:component-theming-surface,
    architecture:theme-authoring-contract,
    architecture:theme-tokens,
    architecture:internationalization,
  ]
contributing: []
system_specs:
  [
    spec:AST-002/DEC-1,
    spec:AST-002/DEC-2,
    spec:AST-009,
    spec:AST-094,
    spec:AST-108,
  ]
---

# ProgressBar component contract

<!-- path-applicability:v1 -->

```json
{
  "paths": ["packages/core/src/motion/uikit/progressBar.ts"]
}
```

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                             |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `label`, `value`, `max`, `isLabelHidden`, `hasValueLabel`, `formatValueLabel`, `variant`, `isIndeterminate`, `marks`, `isDisabled`, root `BaseProps`, and a root `ref`.                                                                                                                              |
| Behavior                | A labelled `progressbar` whose fill shows the clamped value against a muted track, moving on the theme's duration and easing under every pointer, or slides while indeterminate and pulses in place under reduced motion, with optional value text and labelled target marks.                        |
| End-user impact         | People see how far an operation has gone, and assistive technology reads the name and value; marks reveal their labels on hover or focus.                                                                                                                                                            |
| Builder impact          | A builder's `data-variant` replaces the reflected variant today, so theme rules for the bar's real variant stop matching (FR8 gap); otherwise none.                                                                                                                                                  |
| Compatibility/readiness | No API or default changes. Implementation gaps are listed under Current-state impact.                                                                                                                                                                                                                |
| Review checks           | Reject a determinate bar whose correctness depends on nearby text, a value outside `[0, max]`, a leaked `NaN`, value semantics while indeterminate, or a target off its part.                                                                                                                        |
| Governing rules         | `component:ProgressBar/DEC-1`, `DEC-2`, `DEC-3`; `spec:AST-002`; `spec:AST-094` FR4, FR13; `design:reduced-motion` DR1; `architecture:component-theming-surface`; `architecture:theme-tokens` INV11; `architecture:internationalization` INV1a, INV8; `architecture:public-component-api` INV5–INV8. |

This table is a review projection; the body below is authoritative.

## Intent

ProgressBar communicates the progress of an operation. A determinate bar is a
sufficient standalone visual: people can distinguish completed from remaining
progress without depending on visible text rendered elsewhere. External text
may supplement the bar, but it is not a prerequisite for the bar to be correct.

Consumer syntax and examples belong in `ProgressBar.doc.mjs`.

## Compatibility and migration

- Released default preserved: `yes` — determinate, `value` 0, `max` 100,
  `accent`, visible label, no value text, no marks.
- Compatibility class: records shipped behavior plus motion and color changes
  with no API, default, or value change: the indeterminate fill under reduced
  motion (FR6), a determinate fill that moves on the theme's eased duration
  under every pointer (FR4), and fill colors that reach 3:1 against the track
  with a dimmed disabled bar (FR4, DEC-3);
  the four canonical `progress-bar*` targets are the only target classes.
- Controlled/uncontrolled behavior: not applicable; `value` is caller-owned.
- Migration decision: none

Consumer migration instructions belong in consumer docs and release notes.

## Current-state impact

- **Caller `data-variant` replaces the reflected variant (FR8).** Caller props
  spread after the root's theme attributes, so a caller `data-variant`
  replaces the reflected value and theme rules for the real variant stop
  matching, where `architecture:public-component-api` INV5 keeps
  component-owned behavior from being overwritten.
- **Theme-added variant has no baseline fill (FR4).** The variant map is
  exported for themes to extend, but an added variant matches no built-in fill
  or on-fill mark color, so the fill paints nothing until a theme styles it, where
  `architecture:component-theming-surface` INV14 asks for a safe baseline.
- **Touch fill keeps a minimum (FR4).** Under a coarse primary pointer a nonzero
  value draws at least 16 px of fill and a zero value draws none, where FR4 draws
  the true value the same under every pointer.
- **Touch fill still plays the measured timing (FR4).** Under a coarse
  primary pointer a value change still moves the fill linearly for
  `progress.fillTrackMs` times the share of the track moved, where
  `spec:AST-094` FR45 has it move on `--duration-medium` and the theme's
  easing under every pointer.
- **Indeterminate slide follows any right-to-left ancestor (FR6).** The
  indeterminate slide and the centering of marks mirror under any
  right-to-left ancestor rather than the bar's own direction, so in a
  left-to-right region of a right-to-left page they run against the label,
  where `architecture:internationalization` INV11 resolves mirroring from the
  rendered region.

## Ownership boundary

**Owns**

- A sufficient standalone visual distinction between completed and remaining
  progress for every determinate presentation the component provides.
- The container, label row, track (the `progressbar` element), fill, and marks,
  and their `progress-bar`, `progress-bar-track`, `progress-bar-fill`, and
  `progress-bar-mark` targets.
- Value clamping, value text, indeterminate motion, and mark placement.

**Does not own / non-goals**

- External visible labels, values, or descriptions — owned by the product
  callsite and supplementary to the bar.
- A separate public target for the built-in label or value text; none exists.
- Theme token definitions — owned by `architecture:theme-tokens`.
- The mark tooltip's behavior — owned by `component:Tooltip`.

## Public concepts

| Concept          | Closed values or states                                                                                 | Meaning                                                             | Availability by variant/orientation/state | Default                 | Owner                   | Stability                  | Invalid-value behavior                                           |
| ---------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | ----------------------------------------- | ----------------------- | ----------------------- | -------------------------- | ---------------------------------------------------------------- |
| Progress mode    | determinate; indeterminate                                                                              | Whether completed progress is known.                                | All variants                              | determinate             | `component:ProgressBar` | Stable                     | —                                                                |
| Value and range  | finite `value` within `0`–`max`                                                                         | Completed amount.                                                   | Determinate                               | 0 of 100                | caller                  | Stable                     | Clamped to `[0, max]`; a non-finite value or `max` counts as 0.  |
| Label            | string, visible or visually hidden                                                                      | The bar's accessible name.                                          | Always                                    | visible                 | caller                  | Stable                     | —                                                                |
| Value text       | hidden; shown; custom formatter                                                                         | Optional visible value beside the label, also the `aria-valuetext`. | Determinate                               | hidden; rounded percent | `component:ProgressBar` | Stable                     | Ignored when indeterminate.                                      |
| Variant          | `accent`, `success`, `warning`, `error`, `neutral`; theme-added values through the exported variant map | Fill color.                                                         | Always                                    | `accent`                | `component:ProgressBar` | Stable                     | An added value paints no fill until a theme styles it (FR4 gap). |
| Disabled         | `true`, `false`                                                                                         | Dimmed fill, muted label and track marks.                           | Always                                    | `false`                 | `component:ProgressBar` | Stable                     | —                                                                |
| Marks            | `{value, label}` list                                                                                   | Labelled ticks on the track.                                        | Determinate                               | none                    | caller                  | Stable                     | Non-finite values are dropped; others clamp to the track.        |
| Visual treatment | a fill at 3:1 against the track, enabled; a dimmed fill, disabled                                       | How the graphic distinguishes completed from remaining progress.    | Determinate                               | —                       | `component:ProgressBar` | Decided by DEC-1 and DEC-3 | No incomplete public mode.                                       |

## Behavioral and layout contract

| ID  | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Basis                                                                                           |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| FR1 | Every determinate presentation ProgressBar provides is a sufficient standalone visual for distinguishing completed from remaining progress; external visible text may supplement it but is never required, and supplementary text or graphics never substitute for that distinction. ProgressBar does not make visual correctness depend on caller-declared external content it cannot verify or associate.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `component:ProgressBar/DEC-1`; `spec:AST-002`                                                   |
| FR2 | New public API that adjusts the visual distinction is considered only after the component has a correct base behavior and a stable caller-owned distinction still remains.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `component:ProgressBar/DEC-1`; `spec:AST-002`                                                   |
| FR3 | The root holds a label row and a track. The label names the track (`role="progressbar"`) through `aria-labelledby`; `isLabelHidden` hides it visually only. When determinate, the track exposes `aria-valuenow` (the clamped value), `aria-valuemin` 0, `aria-valuemax` (`max`), and `aria-valuetext` from `formatValueLabel`, which defaults to the rounded percentage; `hasValueLabel` shows the same text beside the label. A zero or non-finite `max` gives 0% and never renders `NaN`. The default text is the rounded percentage as the provider locale writes it (`45%` in English, `%45` in Turkish), through the shared number formatter (`architecture:internationalization` INV8).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Current source and tests                                                                        |
| FR4 | The track is 8px high, fully rounded, in `--color-background-muted`, and clips the fill. The determinate fill spans the track and slides along it so its leading edge sits at the clamped percentage, mirrored by the bar's own writing direction, moving from where it is drawn over `--duration-medium` with the theme's easing when the value changes, under every pointer, a finger included (`spec:AST-094` FR45). The fill is drawn the same under every pointer (DEC-4; `architecture:public-component-api` INV32). Implementation gap: under a coarse primary pointer the fill draws at least 16px above zero and hides a zero fill, where a fine pointer draws the true length. `progress.fillTrackMs` (1000ms, UIKit's progress view for a whole-track change) and its linear curve, `progress.curves.fill`, stay in the generated motion role table as UIKit's measured reference, and no motion plays them (`spec:AST-094` FR4, DEC-5). Implementation gap: under a coarse primary pointer the fill still moves linearly for `progress.fillTrackMs` times the share of the track the value moved. Under reduced motion a new value lands at once on every pointer (`design:reduced-motion` DR1). The fill paints `--color-accent`, `--color-text-success`, `--color-text-warning`, or `--color-text-error`, or `--color-text-secondary` for `neutral` and disabled bars, and each enabled fill reaches 3:1 against the track (AR1). A disabled bar is exempt from that floor, as an inactive component is, and reads as quieter than a `neutral` one: its track and fill draw at half opacity, as a disabled Slider or Switch track does, while a mark keeps full opacity so its focus ring keeps its contrast, and in forced colors its fill outline is `GrayText`; a theme-added variant has a safe theme-independent fill (`architecture:component-theming-surface` INV14). Implementation gap: a theme-added variant paints no fill and no on-fill mark color until a theme styles it (Current-state impact). In forced colors the fill is sized to the value instead of sliding, and an enabled fill keeps a 1px `CanvasText` outline so its shape stays visible (`architecture:theme-tokens` INV11). | Current source and tests; UIKit measurement (iOS 26.2 simulator); `component:ProgressBar/DEC-2` |
| FR5 | `isDisabled` mutes the fill, label, value text, and marks on the track and adds no ARIA state.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Current source and tests                                                                        |
| FR6 | `isIndeterminate` removes every value attribute and the value text. Without reduced motion, on every pointer, a 40% fill slides across the clipped track, eased, 1.5s a pass, mirrored by the bar's own rendered direction (`architecture:internationalization` INV11). Under reduced motion, on every pointer, the fill spans the whole track as one solid bar, with no segment and no travel, and only its opacity pulses: from 1 down to 0.84 and back, each way taking the `progress.reducedMotionPulseMs` role (2000ms) on the `timing.curves.move` curve; the track is unchanged. The pulse is a busy loop, so tempo does not scale it (`spec:AST-094` FR4, `spec:AST-108` FR4). It applies `design:reduced-motion` DR1's no-travel rule, replacing the travel with an opacity change, to a loop that record leaves to its component. At the 0.84 floor the fill keeps at least 3:1 against the track in both themes for every enabled tone (AR4). Implementation gap: the slide, and the centering of marks, mirror under any right-to-left ancestor rather than the bar's own direction, so in a left-to-right region of a right-to-left page they run against the label (Current-state impact).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Current source and tests; `component:ProgressBar/DEC-2`                                         |
| FR7 | Each finite mark renders, outside the `progressbar` element so its label stays exposed, a tick at its clamped position whose tooltip shows its label on hover and focus; marks inside the filled part take the fill's contrasting color, and marks do not render while indeterminate. A focusable mark exposes its label as its accessible name (WCAG 2.2 SC 4.1.2). Each mark is an image named by its label.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Current source and tests                                                                        |
| FR8 | The root carries `progress-bar` reflecting `variant`, the track `progress-bar-track`, the fill `progress-bar-fill` reflecting the resolved fill variant, and each mark `progress-bar-mark` reflecting the resolved fill variant and placement; the label and value text carry no target. Reflected state stays component-owned (`architecture:public-component-api` INV5). Implementation gap: a caller `data-variant` replaces the root's reflected variant (Current-state impact).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Current source and tests                                                                        |
| FR9 | `ref` and `data-testid` reach the root; supported DOM, data, ARIA, and event props reach the root, while the reflected theme attributes stay component-owned (FR8); `xstyle`, `className`, and `style` compose after component styles.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Current source and tests; `architecture:public-component-api` INV5–INV8                         |

### Allowed variation

- **AV1 — Exact visual treatment.** Shape, token choice, and other rendering
  details may vary if every resulting presentation satisfies FR1.
- **AV2 — Themes.** Themes may express their visual language through the
  targets while preserving the standalone distinction.

### Representative states

| State                | Required invariant                                                                                                     | Allowed variation |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------- | ----------------- |
| Determinate, partial | Completed and remaining progress are distinguishable from the graphic alone; value attributes present.                 | Variant.          |
| With value text      | The graphic still satisfies FR1; the text supplements it.                                                              | Formatter.        |
| Label hidden         | The bar keeps its accessible name.                                                                                     | —                 |
| Indeterminate        | No value attributes; sliding fill; under reduced motion a full-width fill pulses its opacity in place, with no travel. | Variant.          |
| With marks           | Ticks outside the `progressbar`, each an image named by its label; its tooltip shows the label.                        | Mark labels.      |

### Transformation and precedence order

- **ORD1 — Value.** Non-finite → 0; clamp to `[0, max]`; a non-positive `max`
  gives 0%.
- **ORD2 — Presentation.** Resolve determinate or indeterminate first; external
  content never weakens the determinate visual requirement.

### Performance and resources

- **PR1 — No external-content inspection.** ProgressBar adds no DOM
  observation, measurement, or relationship discovery to decide whether nearby
  text makes a weaker bar acceptable. Mark tooltips load lazily.

## Accessibility contract

- **AR1 — Standalone non-text distinction.** A determinate bar satisfies the
  applicable non-text contrast requirement without relying on external visible
  text. A disabled bar is an inactive component, which that requirement
  exempts; it stays visibly distinct from a live `neutral` bar (FR4).
- **AR2 — Programmatic semantics.** The track is a named `progressbar` with
  value semantics while determinate and none while indeterminate, independent
  of the visible treatment.
- **AR3 — Supplementary text is not inferred.** ProgressBar does not claim that
  external text is present, visible, equivalent, or associated.
- **AR4 — The reduced-motion pulse keeps the bar visible.** The indeterminate
  pulse never draws the fill below 0.84 opacity, the lowest opacity at which
  every enabled tone still reaches 3:1 against the track, in the light and dark
  default themes (lowest: accent in dark, 3.01:1 on the surface background).

## Design relationships

| Anatomy or state         | Design requirement                                      | Representation authority | Hierarchy role | Component contract |
| ------------------------ | ------------------------------------------------------- | ------------------------ | -------------- | ------------------ |
| Progress bar             | Arranges the label row and track.                       | Current source and docs  | Supporting     | FR3, FR8           |
| Label and value text     | Name the operation and optionally supplement its value. | Current source and docs  | Supporting     | FR3                |
| Fill and remaining track | Provide a sufficient standalone distinction.            | DEC-1; DEC-3             | Prominent      | FR1, FR4           |
| Mark                     | An optional labelled target on the track.               | Current source and docs  | Supporting     | FR7                |

### Theming anatomy

<!-- anatomy-theming:v1 -->

```json
{
  "Progress bar": {"target": "progress-bar"},
  "Label": {
    "none": {
      "reason": "unsettled: No current public ProgressBar target reaches this part; future target ownership is undecided."
    }
  },
  "Value text": {
    "none": {
      "reason": "unsettled: No current public ProgressBar target reaches this part; future target ownership is undecided."
    }
  },
  "Track": {"target": "progress-bar-track"},
  "Fill": {"target": "progress-bar-fill"},
  "Mark": {"target": "progress-bar-mark"}
}
```

The `Label` and `Value text` dispositions are current facts, not decisions that
those parts stay untargeted.

## Family and system relationships

- `architecture:public-component-api` and `spec:AST-002/DEC-1` govern whether a
  caller-owned distinction justifies a public prop; FR2 applies them.
- `architecture:component-theming-surface` and
  `architecture:theme-authoring-contract` govern targets and theme overrides.
- `architecture:theme-tokens` governs the token vocabulary and forced-colors
  boundaries; FR4 applies INV11.
- `architecture:internationalization` governs Astryx-owned text and the
  locale's number format; FR3 applies INV8.
- `component:Tooltip` owns the mark tooltip.

## Verification map

| Contract            | Verification                                                                                                                                                                                                     | Representative states                                                                                                                                                                                                                | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Audit section                |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------- |
| FR1, AR1, AR3       | Stable visual baselines `core-progressbar--default` (neutral) and `core-progressbar--with-target-mark` (probe)                                                                                                   | Default; probe theme with a mark                                                                                                                                                                                                     | A changed fill or track comes back changed for review.                                                                                                                                                                                                                                                                                                                                                                                                                                                 | `audit:ProgressBar/visual`   |
| FR4, AR1, DEC-3     | `ProgressBar.test.tsx` fill-color, mark-color, disabled and forced-colors cases; the contrast case of `ProgressBarMotion.a11y.chromium.spec.ts`; the progress cases of the Neutral, Butter and Stone theme tests | Every variant and disabled; light and dark default themes in Chromium; the Neutral, Butter and Stone progress mappings                                                                                                               | A fill on the wrong role, a mark on a disabled bar below full opacity, a disabled bar at full opacity, an enabled default-theme tone below 3:1 against the track, a theme neutral or disabled fill, Butter status fill or Stone accent or status fill below 3:1 on its track, or a theme secondary text role off the checked stop fails. Gap: no in-repo contrast check covers the Chocolate, Gothic, Matcha and Y2K themes, or the accent and status fills of Theme Neutral and Butter's accent fill. | `audit:ProgressBar/visual`   |
| FR2                 | Public type and consumer-doc review                                                                                                                                                                              | Current props                                                                                                                                                                                                                        | Gap: no automated check; a new visual-distinction prop is a review finding.                                                                                                                                                                                                                                                                                                                                                                                                                            | `audit:ProgressBar/api`      |
| FR3, ORD1, AR2      | `ProgressBar.test.tsx` label, value text, formatter, clamp, zero and NaN tests; `ProgressBar.a11y.test.tsx` and `ProgressBar.a11y.chromium.spec.ts` states; the `tr` value-text test                             | Determinate; formatted; complete; label hidden                                                                                                                                                                                       | A missing name, a value outside `[0, max]`, a leaked `NaN`, or wrong `aria-valuetext` fails, including at the accessibility tree.                                                                                                                                                                                                                                                                                                                                                                      | `audit:ProgressBar/a11y`     |
| FR4                 | `ProgressBar.test.tsx` track-clip, transform, variant, and forced-colors tests; `ProgressBarMotion.a11y.chromium.spec.ts`                                                                                        | Every variant; value changes; RTL region; reduced motion; forced colors                                                                                                                                                              | A track that does not clip, a fill sized by width outside forced colors, a lost forced-colors outline, a leading edge off the value or unmirrored in an RTL region, a value change that does not land at once under reduced motion, or per-frame layout while moving fails. Gap: the "fixed 8px track height" test only checks that the bar renders, so the track height has no check; no test covers a theme-added variant.                                                                           | `audit:ProgressBar/visual`   |
| FR5                 | `ProgressBar.test.tsx` disabled, disabled-mark, fill-color and disabled-treatment tests                                                                                                                          | Disabled                                                                                                                                                                                                                             | A missing label or an undimmed track mark fails. Gap: the muted label and value text colors have no direct check.                                                                                                                                                                                                                                                                                                                                                                                      | `audit:ProgressBar/visual`   |
| FR6                 | `ProgressBar.test.tsx` indeterminate suite                                                                                                                                                                       | Every variant; RTL                                                                                                                                                                                                                   | Value attributes or value text while indeterminate, a lost label, an unclipped track, or an unmirrored slide fails. No test covers the slide in a left-to-right region inside a right-to-left page. Gap: the RTL test asserts the right-to-left ancestor selector, so it pins the FR6 gap.                                                                                                                                                                                                             | `audit:ProgressBar/behavior` |
| FR4 touch timing    | `ProgressBarTouch.a11y.chromium.spec.ts`; the `ProgressBar.test.tsx` touch suite                                                                                                                                 | Coarse vs fine pointer; 10% to 90%; a new value mid-move; 1% on a narrow track; zero; reduced motion; these touch cases pin FR4's gap (the coarse 16 px minimum and hidden zero fill) until the fill is the same under every pointer | A move under any pointer that leaves the theme's eased duration or starts from the old value instead of the drawn position; or a fill that is not the same length under a fine and a coarse pointer fails.                                                                                                                                                                                                                                                                                             | `audit:ProgressBar/behavior` |
| FR6 reduced motion  | The reduced-motion pulse cases of `ProgressBarMotion.a11y.chromium.spec.ts`; the `ProgressBar.test.tsx` pulse suite                                                                                              | Every variant; coarse and fine pointer                                                                                                                                                                                               | A segment, any transform or travel, a fill narrower than the track, an animated property other than the fill's opacity, an opacity below 0.84, a period other than `progress.reducedMotionPulseMs` each way, or a changed track fails.                                                                                                                                                                                                                                                                 | `audit:ProgressBar/behavior` |
| AR4                 | The pulse-floor contrast case of `ProgressBarMotion.a11y.chromium.spec.ts`                                                                                                                                       | Every variant; light and dark default themes; body and surface backgrounds                                                                                                                                                           | An enabled tone below 3:1 at full opacity, or one that falls below 3:1 at the floor, fails.                                                                                                                                                                                                                                                                                                                                                                                                            | `audit:ProgressBar/a11y`     |
| FR7                 | `ProgressBar.test.tsx` target-mark suite; `ProgressBar.a11y.chromium.spec.ts` mark-name tests                                                                                                                    | None; one; many; clamped; non-finite; on fill; indeterminate; disabled; tooltip                                                                                                                                                      | A missing, misplaced, or clipped mark, a mark inside the `progressbar`, a mark that is not an image named by its label, a lost tooltip, or a wrong on-fill color fails.                                                                                                                                                                                                                                                                                                                                | `audit:ProgressBar/a11y`     |
| FR8                 | `ProgressBar.test.tsx` target-name and mark-target tests; `themingTargets.test.ts`                                                                                                                               | Four canonical targets                                                                                                                                                                                                               | A missing or renamed target fails. Gap: no test covers a caller `data-variant`. `themingTargets.test.ts` catches only a renamed or undocumented target; no check fails if a part stops carrying its target.                                                                                                                                                                                                                                                                                            | `audit:ProgressBar/theming`  |
| FR9                 | `ProgressBar.test.tsx` ref and `data-testid` tests                                                                                                                                                               | Ref; test id                                                                                                                                                                                                                         | A ref that is not a `div` or a lost test id fails. Gap: the ref test checks only that the ref is a `div`, not that it is the root, and no test covers DOM props, `className`, `style`, or the `xstyle` merge order.                                                                                                                                                                                                                                                                                    | `audit:ProgressBar/api`      |
| PR1                 | Source review                                                                                                                                                                                                    | Every state                                                                                                                                                                                                                          | Gap: no automated check fails if ProgressBar starts inspecting nearby content.                                                                                                                                                                                                                                                                                                                                                                                                                         | `audit:ProgressBar/behavior` |
| Theming anatomy map | `scripts/check-knowledge.mjs`                                                                                                                                                                                    | Canonical anatomy and four targets                                                                                                                                                                                                   | Missing, extra, or stale mappings fail repository validation.                                                                                                                                                                                                                                                                                                                                                                                                                                          | `audit:ProgressBar/theming`  |

## Decision log

### DEC-1 — ProgressBar owns a sufficient standalone visual

**Reference:** `component:ProgressBar/DEC-1`  
**Decider:** `cixzhang`, `2026-08-30`

ProgressBar must provide a sufficient standalone visual. Visible text inside or
outside the component may improve understanding, but the bar remains responsible
for communicating completed versus remaining progress without it.

Public API must not make that correctness depend on external content the
component cannot carry, associate, or verify. Solve the component behavior first.
Consider new API only when a stable caller-owned distinction still remains after
the base behavior is correct.

Rejected: weakening the bar based on a caller claim about nearby content. That
would move component correctness into an external condition the component cannot
verify.

### DEC-2 — Touch fill timing and a reduced-motion pulse

**Reference:** `component:ProgressBar/DEC-2`
**Decider:** `cixzhang`, `2026-11-01`

Under a finger a determinate fill moves the way UIKit's progress view does,
because touch presentations default to measured native timing
(`spec:AST-094` DEC-1); a mouse keeps the theme's motion. `spec:AST-094`
DEC-26 supersedes this touch fill timing: a value change is not a gesture, so
the fill moves on the theme's duration and easing under every pointer. The indeterminate
bar keeps its 40% eased slide on every pointer. Under reduced motion a
travelling segment still moves, so the bar stops travelling and pulses slowly
in place on every pointer, at a floor that keeps it visible; the slow 2000ms
pulse is an owner value, departing from iOS Safari's measured 1s pulse between
0.30 and 0.60 opacity.

Rejected: iOS Safari's quarter-track sweep for the indeterminate bar under a finger.

### DEC-3 — Each enabled fill reaches 3:1 against its track

**Reference:** `component:ProgressBar/DEC-3`
**Decider:** `nynexman4464`, `2026-11-17`

The fill is the only graphic that shows how far along work is, so every
enabled fill reaches 3:1 against the track in every bundled theme and mode.
Each fill takes a role a theme sets to read on its surfaces: the accent role,
the status text roles, or the secondary text role for `neutral`. A disabled bar
is an inactive component, exempt from that floor; it takes the `neutral` fill
and dims its track and fill to half opacity, as a disabled Slider or Switch track
does, so it reads quieter than a live bar. A theme may map a fill to another color that reaches the
same floor on its own track.

Rejected: the bright status roles and the disabled text role, which fall to
about 1:1 on a track in some themes.

### DEC-4 — The fill is drawn the same under every pointer

**Reference:** `component:ProgressBar/DEC-4`
**Decider:** `cixzhang`, `2026-12-04 09:57 PT` and `10:06 PT`

A ProgressBar is not pressed, so a coarse pointer does not change what its
fill shows; the fill is drawn the same under every pointer, as
`architecture:public-component-api` INV32 has every static visual. The owner
said: "progressbar seems like it should nto be an exception tot his rule". No
minimum length applies on any device; on that, the owner said: "yeah go with
the recommended".

Rejected: a coarse-pointer minimum fill and hidden zero fill; a minimum fill on
every device.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables or examples, current audit
results, implementation steps, exact visual values, or system theming rules. It
links to their owners.
