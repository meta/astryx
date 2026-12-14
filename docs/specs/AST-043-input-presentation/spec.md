---
schema_version: 4
template_version: 1
kind: system-spec
id: spec:AST-043
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-09-24
phase: accepted
owners: [imdreamrunner]
affects_architecture: [architecture:public-component-api]
affects_families: [family:input-fields]
affects_contributing: []
affects_consumer_docs: []
---

# Date and time input presentation system spec

## Intent

`DateInput`, `DateTimeInput`, and `TimeInput` choose the surface that collects
the value with `presentation`, the prop that `ContextMenu`, `DropdownMenu`,
`MoreMenu`, `Selector`, and `MultiSelector` use for the same question
(`'popover' | 'bottom-sheet' | 'adaptive'`). Its values name every surface:
Astryx on a fine pointer, the Astryx bottom sheet, the browser/OS picker, and —
for `TimeInput` — a plain text field with no picker. `presentation` is the only
prop that selects their surface.
`DateRangeInput` takes three of these values with its own default,
`adaptive-bottom-sheet`, so a coarse pointer gets its bottom sheet
(`component:DateRangeInput` FR7, DEC-2). No
existing record owns this cross-component vocabulary (searched: component
contracts, `architecture:public-component-api`, `family:input-fields`,
`nativePicker` / `presentation` / `AdaptivePresentation` in code and records).

## Non-goals

- Any surface's appearance, anatomy, or interaction — unchanged and owned by
  each component, except the new surfaces DEC-3 approves and DateRangeInput's
  sheet (`component:DateRangeInput` DEC-2). Eligibility/fallback
  behavior changes only as FR2 states (for `native`).
- Renaming menu/selector `presentation` or their `adaptive` (OQ1).

## Requirements

- **FR1 — Prop, values, and surfaces.** `DateInput`, `DateTimeInput`, and
  `TimeInput` MUST accept optional `presentation`, default
  `'adaptive-native'`:

  | Value                   | Fine pointer   | Coarse pointer |
  | ----------------------- | -------------- | -------------- |
  | `text-input`            | Text field     | Text field     |
  | `popover`               | Astryx desktop | Astryx desktop |
  | `bottom-sheet`          | Astryx sheet   | Astryx sheet   |
  | `native`                | Native         | Native         |
  | `adaptive-bottom-sheet` | Astryx desktop | Astryx sheet   |
  | `adaptive-native`       | Astryx desktop | Native (FR2)   |

  | Surface        | `DateInput`                    | `DateTimeInput`                   | `TimeInput`                                                                       |
  | -------------- | ------------------------------ | --------------------------------- | --------------------------------------------------------------------------------- |
  | Text field     | — (not accepted)               | — (not accepted)                  | Typed field                                                                       |
  | Astryx desktop | Typed field + calendar popover | Typed fields + date/time popovers | — (fine resolves via Text field; `popover` is not a distinct `TimeInput` surface) |
  | Astryx sheet   | BottomSheet calendar           | BottomSheet date/time wheels      | BottomSheet time wheels (DEC-3)                                                   |
  | Native         | Browser/OS date picker         | Browser/OS date + time pickers    | Browser/OS time picker                                                            |

  `text-input` is `TimeInput`-only (maintainer-confirmed: imdreamrunner, 2026-09-25) — it is `TimeInput`'s typed-field-only surface; a picker-less date field has no need and would silently drop the calendar affordance: `DateInput` and `DateTimeInput`
  MUST NOT accept it — their exported `presentation` types exclude it, so it
  is a compile-time error, with no runtime surface defined for it. Their five
  values are `popover | bottom-sheet | native | adaptive-bottom-sheet |
adaptive-native`; only `TimeInput` accepts all six.

  `DateRangeInput` takes the same prop with three of these values,
  `popover | bottom-sheet | adaptive-bottom-sheet`, default
  `adaptive-bottom-sheet`: its Astryx desktop surface is the range Calendar
  popover and its Astryx sheet the BottomSheet range calendar. No native
  control picks a range, so it takes no `native` or `adaptive-native` value
  (`component:DateRangeInput` FR7).

  Coarse uses the inputs' existing pointer test, no width condition. Forced
  values (`popover` on coarse, `bottom-sheet` where not reached today, and
  `text-input` on `TimeInput`) MUST render the named surface, never silently
  substitute another. In a calendar other than `gregory` or `iso8601`,
  `DateInput` and `DateTimeInput` resolve `native` and `adaptive-native` to
  Astryx desktop on a fine pointer and Astryx sheet on a coarse pointer (FR2,
  `spec:AST-111` FR15).

- **FR2 — Fallback split for native.** Explicit `presentation="native"` MUST
  always show the native surface, with no eligibility fallbacks — a state the
  native control cannot express (seconds, non-default step/increment, preset
  time options, no usable native control) is the caller's explicit choice.
  The one exception is the calendar: with a calendar other than `gregory` or
  `iso8601`, explicit `native` uses the Astryx surface and warns in development
  (`spec:AST-111` FR15).
  `presentation="adaptive-native"` — including the default — MUST keep the
  released fallbacks: in those same states it falls back to the component's
  Astryx surface (per-segment for `DateTimeInput`: date may go native while
  time falls back). Only an explicit `presentation="native"` opts into
  no-fallback.

- **FR3 — `nativePicker` upgrade mapping.** `astryx upgrade` MUST rewrite a
  static `nativePicker` value on these inputs to the `presentation` value that
  names the same surface:

  | `nativePicker` | `DateInput` / `DateTimeInput` | `TimeInput`       |
  | -------------- | ----------------------------- | ----------------- |
  | `touch`        | `adaptive-native`             | `adaptive-native` |
  | `always`       | `native`                      | `native`          |
  | `never`        | `adaptive-bottom-sheet`       | `text-input`      |

  Explicit `native` has no eligibility fallback (FR2), so a rewritten `always`
  shows the native control even with `hasSeconds`, a non-default step or increment, preset time
  options, or no usable native control. A value the rewrite cannot read stays
  as written, and TypeScript reports it as an unknown prop.

- **FR4 — One surface prop.** `presentation` MUST be the only prop that
  selects the surface. The three inputs MUST NOT read `nativePicker`, and their
  exported types MUST NOT declare it or a `*NativePicker` type (DEC-4). Where an
  element sets both props, `astryx upgrade` MUST remove `nativePicker` and keep
  `presentation` (CLN-0032).

- **FR5 — Docs and types agree.** Each component's consumer docs (en + zh),
  exported types, and Storybook controls MUST show FR1 values/default (six
  values on `TimeInput`, five on `DateInput`/`DateTimeInput`).
  `DateRangeInput`'s consumer docs, exported types, and Storybook controls
  MUST show its three values and its default.

### Platform support

- Floor: unchanged (`spec:AST-013`, each component); no value renders no
  picker (FR2's `adaptive-native` fallback guarantees an Astryx surface).
- Browser evidence: each FR1 value on fine/coarse browsers, plus FR2 fallback
  states, because jsdom reports neither pointer type nor native pickers.

## Current-state impact

- `packages/core/src/{DateInput,DateTimeInput,TimeInput}`: `presentation`
  is the only surface prop (FR1, FR2, FR4); docs/types (FR5); DEC-3 surfaces.
  Menu/selector components: unchanged.
- `packages/core/src/DateRangeInput`: `presentation` with its three values
  and the bottom sheet (FR1, `component:DateRangeInput` FR7); docs/types (FR5).
- `packages/cli/assets/codemods`: the `nativePicker` rewrite (FR3, FR4).

## Verification

| Contract | Verification                              | Representative states                                                                                                | Mutation or failure expectation                                                                                               |
| -------- | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| FR1      | Unit tests per input + real-browser check | Per-component values × fine/coarse, incl. forced + `TimeInput` sheet; `text-input` type-rejected outside `TimeInput` | Wrong/substituted surface fails                                                                                               |
| FR2      | Unit tests, native requested              | Seconds, step≠default, presets, no usable native: explicit `native` stays native; `adaptive-native` falls back       | Any eligibility fallback under explicit `native`, or none under `adaptive-native`, fails                                      |
| FR3      | Codemod tests                             | `touch`/`always`/`never` per component; a dynamic value; a conditional that mixes static and dynamic values          | Mapping drift (incl. `TimeInput:never→sheet`) or a rewritten dynamic value fails                                              |
| FR4      | Type tests per input; codemod tests       | `nativePicker` on each input; both props on one element                                                              | A `nativePicker` that an input reads or its type accepts, or a rewrite that keeps `nativePicker` beside `presentation`, fails |
| FR5      | Doc/type consistency tests                | The 3 date/time inputs, en + zh; DateRangeInput, en                                                                  | Documented-but-untyped value/default fails                                                                                    |

## Decision log

### DEC-1 — Unify on `presentation`; values name the surface

**Reference:** `spec:AST-043/DEC-1`
**Decider:** imdreamrunner, 2026-09-24

Builders already meet `presentation` on menus/selectors for this question.
Rejected: literal rename to `'touch'|'always'|'never'` (hides desktop vs
sheet vs text field), one `astryx` value (same loss), shared `'adaptive'`
(hides sheet vs native), two coexisting props with overlapping meaning.

### DEC-2 — Default `adaptive-native`; deprecate, don't remove

**Reference:** `spec:AST-043/DEC-2`
**Decider:** imdreamrunner, 2026-09-24
**Superseded in part by:** `spec:AST-043/DEC-4`, 2026-12-11 (0.8.0 removes
`nativePicker` and its exported types; the `adaptive-native` default and the
rejections stand)

`adaptive-native` is today's default renamed; `nativePicker` stays working
(FR3/FR4) — removal is the breaking event, not the rename. Rejected for these
three inputs: defaulting to `adaptive-bottom-sheet`, and `nativePicker` winning
over `presentation`. `DateRangeInput` has no native surface and defaults to
`adaptive-bottom-sheet` (`component:DateRangeInput` DEC-2).

### DEC-3 — Forced surfaces and `TimeInput` sheet approved

**Reference:** `spec:AST-043/DEC-3`
**Decider:** cixzhang, 2026-09-24

Forced `popover` on coarse, `bottom-sheet` on fine, and a new `TimeInput`
bottom sheet (the time half of `DateTimeInput`'s sheet) are approved new
surfaces. This closes the former open question on FR1's forced reach;
implementation may rely on FR1 as written.

### DEC-4 — 0.8.0 removes `nativePicker`

**Reference:** `spec:AST-043/DEC-4`
**Decider:** imdreamrunner, 2026-12-11

0.8.0 removes `nativePicker` from `DateInput`, `DateTimeInput`, and
`TimeInput`, together with the exported `DateInputNativePicker`,
`DateTimeInputNativePicker`, and `TimeInputNativePicker` types. `presentation`
is the only surface prop (FR4). `astryx upgrade` rewrites a static
`nativePicker` value by FR3's mapping (CLN-0032).

## Deprecation and cleanup records

### CLN-0032 — Remove `nativePicker`

| Field       | Value                                                                                                                                                                                                                                                                                                                                                           |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| id          | `CLN-0032`                                                                                                                                                                                                                                                                                                                                                      |
| lifecycle   | No `DEP-*` record: 0.6.4 deprecates `nativePicker` (DEC-2) and ships its `astryx upgrade` codemod; 0.8.0 removes it (DEC-4)                                                                                                                                                                                                                                     |
| authority   | DEC-4 and FR4. Owner: `imdreamrunner`                                                                                                                                                                                                                                                                                                                           |
| delta       | `DateInput`, `DateTimeInput`, and `TimeInput` drop `nativePicker`; the exported `DateInputNativePicker`, `DateTimeInputNativePicker`, and `TimeInputNativePicker` types; the mapping from `nativePicker` to `presentation`; the fallback mode that kept `always`'s Astryx fallbacks; and the development warning. `presentation` is the only surface prop (FR4) |
| replacement | `presentation`, by FR3's mapping                                                                                                                                                                                                                                                                                                                                |
| codemod     | 0.8.0's `astryx upgrade` runs the 0.6.4 rewrite (`migrate-native-picker-to-presentation`) again, so an app that upgrades from 0.6.4 or later gets it (FR3, FR4). A value it cannot read stays as written, and TypeScript reports it                                                                                                                             |
| rollback    | Restore the prop, the types, the mapping, the fallback mode, and the warning from the final-patch baseline                                                                                                                                                                                                                                                      |
| state       | `complete`                                                                                                                                                                                                                                                                                                                                                      |

## Open questions

- **OQ1 — Menu/selector rename** (`human-api`): later rename their `adaptive`
  to `adaptive-bottom-sheet` under this deprecation pattern? Out of scope.
