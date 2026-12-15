---
schema_version: 2
template_version: 1
kind: theme
id: theme:neutral
authority: current
approved_by: rubyycheung
approved_at: 2026-10-17
review_triggers:
  [tokens, palette-values, component-mappings, contrast, artifacts]
verified_by:
  [
    scripts/check-badge-contrast.test.mjs,
    scripts/check-segmented-control-label-contrast.test.mjs,
    packages/core/src/SegmentedControl/__tests__/SegmentedControlLabelContrast.a11y.chromium.spec.ts,
    packages/themes/neutral/src/neutralTheme.test.ts,
  ]
package: '@astryxdesign/theme-neutral'
source_theme: packages/themes/neutral/src/neutralTheme.ts
references:
  [
    architecture:theme-authoring-contract,
    architecture:theme-tokens,
    architecture:theme-compilation,
    architecture:component-theming-surface,
    spec:AST-006,
    spec:AST-012,
    spec:AST-082,
    design:mobile-typography,
  ]
---

# Neutral theme specification

This record is the current approved palette and Neutral token-mapping record.
It does not decide cross-theme local-token, palette-generation, compiler, or
artifact APIs; current `spec:AST-006` owns the accepted local-token contract.
DEC-2 ratifies the exact palette shipped by this change, and DEC-4 ratifies the
reviewed Neutral token mappings shipped with it. Proposed local-token roles and
additional component mappings remain separate work and must not be treated as
an approved public contract.

## Intent and audience

Neutral serves builders who want a quiet grayscale foundation with restrained
surfaces and distinguishable semantic and categorical color. It should remain
product-neutral while status and interaction states stay recognizable in both
color modes. In native apps on iOS and Android, outside the navigation header
and the tab bar, controls that read the element sizes take UIKit's control
heights on both platforms, and the text roles below the display roles take each
platform's own text sizes. Every other value stays Neutral's.

## Inheritance and base

Neutral starts from Astryx core defaults and overrides selected typography,
motion, radius, shadow, semantic color, syntax, icon, and component values. It
does not currently extend another published package theme.

## Portable token overrides

The exact shipped values remain in `source_theme`. Neutral owns its grayscale
canvas/surface hierarchy, near-black/near-white content roles, status and
categorical selections, neutral boundaries, and syntax choices. Cross-theme token
vocabulary remains owned by `architecture:theme-tokens`.

### Native apps on iOS and Android

Neutral is one theme on every platform. Its adaptation rules set its values in
native apps on iPhone and iPad (iOS) and on Android phones and tablets through
the `platform` condition of `spec:AST-012` FR2. Colours, typefaces, weights,
radii, the spacing scale, shadows, and motion keep the values they have
everywhere else.

- **FR1 — Neutral's adaptation rules.** Neutral's `adaptations.rules` are these
  three rules, in this order. Rule 1 is its touch type scale, which
  `design:mobile-typography` DR3 activates below `lg`. Rules 2 and 3 set the
  same element sizes on both platforms: md matches UIKit's regular control, and
  lg is one step above it at the 44-point touch target. They set each text role below
  the display roles to the platform's default text style, named beside each
  value, and set display 1, 2, and 3 to rule 1's touch values, so the display
  roles keep those values on every native width.

```ts
rules: [
  // 1. Touch type scale below `lg` (design:mobile-typography DR3).
  {
    when: {width: {below: 'lg'}},
    value: {typography: {scale: {base: 16, ratio: 1.1736}}},
  },
  // 2. iOS: UIKit control heights and Apple's text styles (pt).
  {
    when: {platform: 'ios'},
    value: {
      tokens: {
        '--size-element-sm': '28px', // UIButton small
        '--size-element-md': '36px', // UIButton medium, UITextField
        '--size-element-lg': '44px', // 44 pt touch target
        '--text-heading-1-size': '1.75rem', // Title 1, 28 / 34
        '--text-heading-1-leading': '1.2143',
        '--text-heading-2-size': '1.375rem', // Title 2, 22 / 28
        '--text-heading-2-leading': '1.2727',
        '--text-heading-3-size': '1.25rem', // Title 3, 20 / 25
        '--text-heading-3-leading': '1.25',
        '--text-heading-4-size': '1.0625rem', // Headline, 17 / 22
        '--text-heading-4-leading': '1.2941',
        '--text-heading-5-size': '0.9375rem', // Subheadline, 15 / 20
        '--text-heading-5-leading': '1.3333',
        '--text-heading-6-size': '0.8125rem', // Footnote, 13 / 18
        '--text-heading-6-leading': '1.3846',
        '--text-large-size': '1.25rem', // Title 3, 20 / 25
        '--text-large-leading': '1.25',
        '--text-body-size': '1.0625rem', // Body, 17 / 22
        '--text-body-leading': '1.2941',
        '--text-label-size': '1.0625rem', // Body, 17 / 22
        '--text-label-leading': '1.2941',
        '--text-supporting-size': '0.9375rem', // Subheadline, 15 / 20
        '--text-supporting-leading': '1.3333',
        '--text-code-size': '1rem', // Callout, 16 / 21
        '--text-code-leading': '1.3125',
        '--text-display-1-size': '2.625rem', // touch scale, 42 / 52
        '--text-display-1-leading': '1.2381',
        '--text-display-2-size': '2.25rem', // touch scale, 36 / 44
        '--text-display-2-leading': '1.2222',
        '--text-display-3-size': '1.875rem', // touch scale, 30 / 44
        '--text-display-3-leading': '1.4667',
      },
    },
  },
  // 3. Android: UIKit control heights and Material 3's type roles (dp, sp).
  {
    when: {platform: 'android'},
    value: {
      tokens: {
        '--size-element-sm': '28px', // as iOS
        '--size-element-md': '36px', // as iOS
        '--size-element-lg': '44px', // as iOS
        '--text-heading-1-size': '1.75rem', // Headline medium, 28 / 36
        '--text-heading-1-leading': '1.2857',
        '--text-heading-2-size': '1.5rem', // Headline small, 24 / 32
        '--text-heading-2-leading': '1.3333',
        '--text-heading-3-size': '1.375rem', // Title large, 22 / 28
        '--text-heading-3-leading': '1.2727',
        '--text-heading-4-size': '1rem', // Title medium, 16 / 24
        '--text-heading-4-leading': '1.5',
        '--text-heading-5-size': '0.875rem', // Title small, 14 / 20
        '--text-heading-5-leading': '1.4286',
        '--text-heading-6-size': '0.75rem', // Label medium, 12 / 16
        '--text-heading-6-leading': '1.3333',
        '--text-large-size': '1.375rem', // Title large, 22 / 28
        '--text-large-leading': '1.2727',
        '--text-body-size': '1rem', // Body large, 16 / 24
        '--text-body-leading': '1.5',
        '--text-label-size': '0.875rem', // Label large, 14 / 20
        '--text-label-leading': '1.4286',
        '--text-supporting-size': '0.875rem', // Body medium, 14 / 20
        '--text-supporting-leading': '1.4286',
        '--text-code-size': '1rem', // Body large, 16 / 24
        '--text-code-leading': '1.5',
        '--text-display-1-size': '2.625rem', // touch scale, 42 / 52
        '--text-display-1-leading': '1.2381',
        '--text-display-2-size': '2.25rem', // touch scale, 36 / 44
        '--text-display-2-leading': '1.2222',
        '--text-display-3-size': '1.875rem', // touch scale, 30 / 44
        '--text-display-3-leading': '1.4667',
      },
    },
  },
];
```

- **FR2 — Controls follow the element sizes.** Every control that takes its
  height from the element sizes follows rules 2 and 3, among them Button,
  IconButton, the text fields and the pickers' fields, Selector,
  SegmentedControl, Token, Tab, and Pagination. Controls drawn at fixed sizes
  of their own keep them, such as Switch, Slider, CheckboxInput, Radio, and
  Badge, and so do cards and list rows. Touch targets meet the platform minimum
  through each control's hit area (`spec:AST-082` FR11).
- **FR3 — Text grows with the person's text size.** Dynamic Type on iOS and
  the font scale on Android scale every text role, the FR1 values included, and
  each control grows with its text (`spec:AST-082` FR11).
- **FR4 — The bars keep Neutral's shared values.** On iOS and Android at every
  width, phones, iPads, and tablets included, rules 2 and 3 do not apply inside
  the navigation header, the tab bar, or the tab bar's bottom accessory. The
  element sizes there are Neutral's root values, 28 / 32 / 36, and the text
  roles take the touch values: heading 1 to 6 at 26 / 36, 22 / 32, 19 / 28, 16
  / 24, 14 / 20, and 12 / 20; large 19 / 28; body, label, and code 16 / 24;
  supporting 14 / 20; display 1 to 3 at 42 / 52, 36 / 44, and 30 / 44.
- **FR5 — The web keeps Neutral's web behaviour.** On the web, rules 2 and 3
  never match and emit no CSS (`spec:AST-012` FR2), so on every device
  Neutral's web values are its root values and rule 1.

FR1 gap: Neutral's source declares rule 1 only, with a coarse pointer added to
its condition (`{pointer: 'coarse', width: {below: 'lg'}}`), and `defineTheme`
accepts no `platform` field. The React Native library's generated Neutral theme
adds rules 2 and 3 itself, with element sizes 32 / 40 / 48 in its Android rule,
and the Swift Neutral theme carries Neutral's root values only.

FR2 gap: on Android, the React Native Button draws md at 40 whatever the
element size.

FR4 gap: in the Swift library, a Button in a navigation bar or toolbar draws
Neutral's root label, 14 / 20.

## Theme-local role definitions

Neutral emits one theme-local role, kept as a compatibility contract for
Neutral extensions. It is deprecated: Neutral paints every status through the
portable `--color-*` roles and does not read it, and it keeps its exact name,
meaning, and value:

| Exact name                                        | Neutral-only meaning | Value                    | Status     |
| ------------------------------------------------- | -------------------- | ------------------------ | ---------- |
| `--astryx-theme-neutral-color-status-fill-accent` | Filled accent status | `['#0074e2', '#6d9cfe']` | Deprecated |

Core components consume the portable `--color-*` semantic roles; no Core
implementation or Neutral mapping depends on this alias.

## Tonal palette definitions

Candidate source work contains complete light and dark ramps for neutral, red,
orange, yellow, green, teal, cyan, blue, purple, and pink. The committed request,
generated module, and receipt make the reviewed `astryx-oklch-v1` result
reproducible. Draft `spec:AST-018` separately owns the cross-theme authoring and
validation contract. Regeneration is an explicit reviewed palette change and
never occurs during a normal theme build. Mapping runtime tokens to these stops
is reviewed in a separate stacked change.

The approved dark-mode adjustment reduces realized chroma to 50% through stop
25 for chromatic families, with a 65% family override for yellow, and recovers
smoothly to the standard recipe at stop 60. It leaves the light ramps, neutral
ramps, and stops 60 through 100 unchanged. It does not use opacity or change
tone coordinates.

## Component and state mappings

Core components choose semantic roles by surface (`architecture:theme-tokens`
INV11): strong fills use `--color-<status>` with `--color-on-<status>`, pale
surfaces use `--color-<status>-muted` with `--color-on-<status>-muted`, and
status text, icons, and borders on the default surfaces use `--color-text-*`,
`--color-icon-*`, and `--color-border-*`. Neutral sets the portable status
fills directly: `--color-info` `['#0074e2', '#6d9cfe']`, `--color-success`
`['#198100', '#64af4c']`, `--color-warning` `'#ffce2f'`, and `--color-error`
`['#c9303a', '#ff705d']`, the colours its Badges have always shown. Accent
variants of ProgressBar, StatusDot, and Stepper indicators paint Neutral's
accent, and Banner and the pale destructive Button use the portable overlay
and neutral roles; Neutral adds no component override for any of them. Every new mapping needs exact-head theme review and
rendered light/dark evidence; shared color alone is not enough.

Neutral's selected fill, `--color-accent-muted`, is `neutral.light[85]` /
`neutral.dark[30]` (`#d4d4d4` / `#474747`). Text on it reads at 4.5:1 or more
in both modes. In dark mode Neutral lifts `--color-text-secondary` to
`neutral.dark[80]` on a selected `item` or `tree-list-item` (a checked
CheckboxListItem row reflects `selected` on its `item` target), on a
`citation` with `variant:number`, on a `file-input` with `mode:dropzone`,
whose drag-over fill has no state target, and on every `segmented-control-item`,
whose unselected label sits on the translucent track over the page surface, so
that text clears 4.5:1 at rest and under the hover overlay. Neutral's syntax `comment`, `operator` and
`punctuation` colours are `neutral.light[35]` / `neutral.dark[75]`, so they
read on a highlighted code line.

This work does not add component states. It intentionally excludes
`table-row-status`, which has no approved theming target, and SegmentedControl
geometry/shadow changes, which are reviewed independently.

## Compatibility and migration

This record documents the package output shipped by the current Neutral change.
Existing Neutral authoring and portable token names remain stable while the
reviewed mappings are emitted through the runtime theme and CLI template.
Neutral explicitly supplies `localTokens`; the exact names and meanings are
therefore part of its public compatibility contract.

Implementation requires the parent AST-006 implementation to ship first,
followed by complete rendered evidence and exact-head approval for every
proposed value and mapping. When Neutral ships a definition, its exact name and
approved semantic meaning become a public compatibility contract of the Neutral
family. A local-token name, enrolled theme name, or semantic meaning change must
preserve descendants and consumers through an explicit reviewed migration or
alias. Compiled CSS does not broaden a role beyond its approved contexts.

An app that extends Neutral sets its own element size or text role with a
later rule of the same condition; a root value in the extending theme applies
before Neutral's rules (`spec:AST-012` FR7).

## Accessibility and contrast evidence

A current cross-theme design record for contrast methodology does not yet exist,
so this draft does not select or restate a methodology. The future record is an
unresolved dependency and therefore is not listed in frontmatter.

Current Neutral-specific receipts include the Badge contrast check and pairings
documented beside Neutral source. The candidate accent fill uses `#0074e2` in
light mode and `#6d9cfe` in dark mode, but those values are not an accessibility
claim by themselves. Adoption requires the actual Badge informational foreground
and background pairing to meet its threshold in rendered light and dark states;
every later mapping needs receipts for its foreground, graphical-object,
interaction, and disabled states. No palette stop is accessible by itself, and
color cannot replace another signal required by the component contract. This
record will own those pairings, exceptions, measurements, and known gaps after
the shared methodology is current; it will not copy the methodology or shared
measurement-tool implementation.

## Build and artifact contract

The package manifest and build tests define Neutral's runtime, CSS, declaration,
and export outputs. The complete palette remains in a theme-owned source file
for authoring and audits, while the generated selected-stop references used by
`defineTheme` are included in the runtime and CLI template artifacts. The
complete authoring palette is not bundled into generated CSS or generic
theme-build artifacts.

The selected-stop module is a deterministic derived artifact. A checked-in,
explicit maintenance command MUST discover every palette family, mode, and stop
referenced by Neutral's theme source, resolve each one from the committed full
palette, and regenerate the selected-stop module without changing token mappings.
A non-writing check MUST compare the complete generated module with the committed
file and fail on missing, extra, stale, or invalid references. Theme verification
MUST fail when the committed module differs from this deterministic projection.
Normal theme builds MUST NOT regenerate or adopt palette values.

The selected-stop module MUST contain exactly the palette stops referenced by
Neutral's theme source. Removing an unreferenced private entry preserves every
referenced value, the complete authoring palette, all token mappings, rendered
output, and public APIs.

## Verification map

| Theme contract            | Evidence                                                                                                                                                                                                               | Representative states                                                                                                        | Failure signal                                                                                                                                                                                                      |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Current value inventory   | Neutral source and theme tests                                                                                                                                                                                         | light/dark token families                                                                                                    | Source and record disagree about a theme-owned meaning.                                                                                                                                                             |
| Local role contract       | Planned AST-006 implementation and Neutral fixtures                                                                                                                                                                    | exact declaration/use/output name; public meaning; rename                                                                    | The shipped name or meaning changes without reviewed compatibility handling, or leaks into portable/Core APIs.                                                                                                      |
| Component mappings        | Theme-spec review and rendered evidence                                                                                                                                                                                | Badge info; each future mapping; light/dark; interaction state                                                               | A mapping does not genuinely mean filled accent status or lands without contextual evidence.                                                                                                                        |
| Contrast                  | Badge check plus rendered component matrix                                                                                                                                                                             | light/dark and interactive states                                                                                            | A required pairing falls below its threshold.                                                                                                                                                                       |
| Selected runtime refs     | Deterministic regeneration plus exhaustive parity                                                                                                                                                                      | every referenced family, mode, and stop                                                                                      | A generated reference is missing, extra, invalid, or differs from the committed full palette.                                                                                                                       |
| Existing package contract | Theme build, package, and resolution tests                                                                                                                                                                             | runtime, CSS, declarations, public exports                                                                                   | This record implies an artifact that the package does not ship.                                                                                                                                                     |
| FR1 rules                 | Neutral theme tests of the rule list; native library tests of resolved values per platform; iOS Simulator and Android emulator measurements of control heights and of each text role beside the platform's text styles | each rule; iOS and Android; light and dark; a phone width and a wide iPad; the display roles                                 | The rules differ from the FR1 list or its order, a resolved value differs from its rule, or a display role leaves the touch values on a native width, or Android's element sizes differ from iOS's.                 |
| FR2 controls              | Native library control tests                                                                                                                                                                                           | Button, IconButton, TextInput, Selector, SegmentedControl; Switch, Slider, CheckboxInput, Badge, a list row; iOS and Android | A control that reads an element size does not follow it, or a fixed-size control or a list row changes height, or a control that takes its height from the element sizes differs in height between iOS and Android. |
| FR3 text size             | Runs at large Dynamic Type sizes and large Android font scales                                                                                                                                                         | body text; Button and TextInput labels; the largest standard text size                                                       | Text ignores the setting, or a control holds its height and clips its label.                                                                                                                                        |
| FR4 bars                  | Native library tests of the drawn tree of every header and tab bar example                                                                                                                                             | iOS and Android; a phone width and a wide iPad; light and dark; a minimized tab bar; a bottom accessory with a button        | An element size in a bar differs from Neutral's root value, or a text role differs from the FR4 touch values, at any width.                                                                                         |
| FR5 web                   | Neutral theme CSS output and theme tests                                                                                                                                                                               | a desktop browser and a phone browser                                                                                        | Rule 2 or 3 emits CSS, or a web element size or text role changes.                                                                                                                                                  |
| App values                | Theme extension tests on iOS and Android                                                                                                                                                                               | a theme that extends Neutral with a later `platform: 'ios'` rule setting md to 32                                            | Neutral's rule wins over the later rule.                                                                                                                                                                            |

## Decision log

The decisions below record settled input for the portions they name. DEC-2
approves the exact palette, and DEC-4 approves the reviewed token mappings
shipped by this release. Local-token roles and rendered-evidence questions
remain subject to the specific approval gates stated in their decisions.

### DEC-1 — Own one exact Neutral filled-accent-status role

**Reference:** `theme:neutral/DEC-1`
**System-boundary decider:** `cixzhang`, `2026-08-31`
**Final Neutral adoption decider:** `rubyycheung`, `2026-10-17`

Neutral owns theme-local definitions in this colocated theme spec.
`--astryx-theme-neutral-color-status-fill-accent` represents filled accent
status under the stable `name: 'neutral'`. Its exact name, meaning, and
`['#0074e2', '#6d9cfe']` value are a public Neutral-family
compatibility contract, despite not being portable across themes or consumed by
Core.

The token may be applied only where the mapped context genuinely means filled
accent status. It is deprecated: Neutral itself maps no component to it and
uses the portable status roles instead, and it stays defined for Neutral
extensions. A new component mapping requires rendered light/dark evidence for
its actual interaction states.

Rejected: treating the role as global, treating it as disposable private output,
or applying it merely because two contexts currently share a color.

### DEC-2 — Approve the Neutral palette as a decision anchor

**Reference:** `theme:neutral/DEC-2`

**Decider:** `rubyycheung`, `2026-09-02`

Neutral's exact palette values are approved as the stable starting point for
subsequent color and contrast decisions. The request, generated result, receipt,
and visual review must change together. Runtime token mappings are deliberately
excluded from this decision and reviewed in a separate stacked change. The
complete authoring palette is not added to the runtime theme object or generated
CSS.

Neutral is the repository reference implementation for palette-aware theme
templates. Templates may reuse its ownership, review, and alignment workflow;
they do not inherit Neutral's values, mappings, or stop layout as requirements.

Rejected: regenerating the palette during a normal build, silently changing
runtime token mappings as part of palette generation, or requiring complete
component-level contrast conformance before the palette can serve as the
baseline for measuring and improving those mappings.

### DEC-3 — Mute the dark chromatic edge without changing its tone scale

**Reference:** `theme:neutral/DEC-3`

**Decider:** `rubyycheung`, `2026-09-04`

Neutral's dark chromatic ramps use a 50% realized-chroma multiplier through
stop 25 and recover smoothly to the standard recipe at stop 60. Yellow uses a
65% multiplier to preserve its identity. The adjustment emits solid colors: it
adds no alpha, changes no light or neutral ramp, and preserves exact endpoint
and stop coordinates.

Rejected: reducing the entire palette's vibrancy, using translucent colors, or
changing semantic token mappings in the palette-value change.

### DEC-4 — Map Neutral roles through reviewed palette references

**Reference:** `theme:neutral/DEC-4`

**Decider:** `rubyycheung`, `2026-09-04`

Neutral's semantic, categorical, syntax, and color-bearing effect values use
named palette-stop references when an approved match exists; the status fills,
which keep explicit values, are recorded in DEC-6. Alpha
variants derive from the referenced stop rather than duplicating its hex value.

The mapping is role-aware rather than a blind nearest-color conversion. Very
dark foregrounds preserve their darker role, ordinary backgrounds do not become
true black automatically, and a reviewed token may use the closer value from
the companion ramp. Intentional values without an approved palette match remain
explicit theme-local values.

### DEC-5 — Generate the selected runtime references from their owned sources

**Reference:** `theme:neutral/DEC-5`

**Decider:** `rubyycheung`, `2026-09-30`

Neutral's selected-stop module is generated from two existing sources of truth:
the family, mode, and stop references used by Neutral's theme source, and the exact
values in the committed full palette. Regeneration copies only those selected
values into the runtime artifact. It neither chooses mappings nor regenerates the
full palette.

The generator has an explicit write mode for maintainers and a non-writing check
for verification. The check compares the entire expected artifact, so a missing,
extra, invalid, or stale selected reference fails before package output is
accepted. Normal theme builds never rewrite committed palette source.

Rejected: importing the complete palette at runtime, maintaining a second manual
selection manifest, or treating token-mapping assertions as proof that copied
hex values still match the approved palette.

### DEC-6 — Paint status through the portable roles, with no other local tokens

**Reference:** `theme:neutral/DEC-6`

**Decider:** `cixzhang`, `2026-10-25`

Neutral paints status, tinted surfaces, and the pale destructive Button through
the portable `--color-*` roles. It defines no local token for them other than
the deprecated `--astryx-theme-neutral-color-status-fill-accent` of DEC-1.

This is the `spec:AST-006` FR10 exception for nine local names that earlier
Neutral releases emitted: `--astryx-theme-neutral-color-status-fill-success`,
`-status-fill-warning`, `-status-fill-error`, `-status-muted-accent`,
`-on-tint-neutral`, `-on-tint-overlay-hover`, `-on-tint-overlay-pressed`,
`-destructive-overlay-hover`, and `-destructive-overlay-pressed`. None of them
was a Neutral-family contract: this record listed the first three and the
on-tint names as proposed roles that must not be treated as an approved public
contract, and never documented the others. They therefore carry no alias. Their
replacements are `--color-success`, `--color-warning`, and `--color-error` for
the status fills, `--color-info-muted` for the pale accent surface,
`--color-neutral` for on-tint content, and `--color-overlay-hover` and
`--color-overlay-pressed` for the overlays.

Neutral's `--color-success`, `--color-warning`, and `--color-error` are its
strong status fills under `architecture:theme-tokens` INV11, set to the
explicit colours its Badges have always shown, which no palette stop matches.
Their Neutral values therefore change from the darker colours earlier releases
used, which `--color-text-<status>` now carries for status text on the page.

Rejected: keeping the nine as deprecated aliases, which would preserve names
that were never promised and that Neutral no longer reads.

### DEC-7 — In native apps, Neutral's platform rules set its control sizes and text roles, outside the bars

**Reference:** `theme:neutral/DEC-7`

**Decider:** `imdreamrunner`, `2026-12-15`

Neutral's web sizes suit a mouse and a 14 px body, and on a phone they read
small beside the system's own controls. In native apps, two `platform` rules
set one control-height set on both platforms: md at UIKit's medium button and
text field, and lg one step above it at the 44-point touch target. They set
each text role below the display roles to the platform's default text style,
Apple's text styles on iOS and Material 3's type roles on Android. The display
roles keep the touch values on every native width, and the bars keep Neutral's
root element sizes and touch values, so large titles and app chrome keep one
size across phones and tablets. Neutral stays one theme, and the web keeps its
values.

Rejected: Material 3's control heights on Android, because a Neutral control
would then have a different height on each platform.

## Open questions

None.

## Content boundary

This record owns Neutral's intent, factual value inventory, approved local-token
name and meaning, proposed value, selected mappings, required pairings/states,
theme-specific exceptions, measured receipts, known gaps, compatibility, and
package facts. A future current design record owns the cross-theme contrast
methodology; shared measurement implementation belongs to
architecture/tooling. This record does not define cross-theme local-token or
palette APIs. `spec:AST-006` owns the cross-theme local-token API, namespace,
validation, lineage, and compiler invariants. Component/family records own
observable behavior, and consumer docs own supported syntax and examples.
