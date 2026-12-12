---
schema_version: 1
template_version: 1
kind: architecture
id: architecture:theme-tokens
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-08-30
owners: [cixzhang, imdreamrunner]
applies_to:
  [
    packages/core/src/theme/tokens.stylex.ts,
    packages/core/src/theme/tokens.ts,
    packages/core/src/theme/statusRoleDefaults.ts,
    packages/core/src/theme/localTokens.ts,
    packages/core/src/theme/domainTokens/,
    packages/core/src/theme/syntax/,
    packages/cli/assets/theme.template.ts,
  ]
verified_by:
  [
    packages/core/src/theme/tokens.test.ts,
    packages/core/src/theme/contrast.test.ts,
    packages/core/src/theme/defineTheme.test.ts,
    scripts/check-theme-template.test.mjs,
    scripts/generate-token-docs.mjs,
    packages/core/src/theme/syntax/tokens.test.ts,
    packages/core/src/theme/__tests__/ThemeNestedSyntaxValues.a11y.chromium.spec.ts,
  ]
deciding_specs: [spec:AST-006/DEC-1, spec:AST-006/DEC-5]
---

# Theme token architecture

<!-- review-applicability:v1 -->

```json
{
  "scope": "global",
  "triggers": {
    "tokens": [
      "INV1",
      "INV3",
      "INV4",
      "INV6",
      "INV8",
      "INV9",
      "INV10",
      "INV11",
      "INV12"
    ]
  }
}
```

This record defines the semantic token vocabulary that components, themes,
documentation, and non-CSS consumers share.

## Purpose

A theme author and a component author should refer to the same stable semantic
names. Changing a default theme, resolving a token in JavaScript, or generating
consumer documentation must not create a second token vocabulary.

## System model

Core tokens are declared as paired exports in `tokens.stylex.ts`:

- `*Defaults` objects hold default CSS values.
- `*Vars` objects are created from those defaults with `stylex.defineVars` and
  are what component styles consume.
- `defineTheme` combines the core defaults into the complete theme token type.
- `tokenVar`, `tokenVars`, `resolveThemeToken`, and `resolveThemeTokens` expose
  the same vocabulary to canvas, SVG, charts, tests, build tools, and other
  non-StyleX consumers.

Syntax-highlighting and data-visualization tokens are domain layers. They remain
separately importable so applications that do not use those domains do not need
their implementation modules, while `domainTokenDefaults` makes their names
available to theme validation and resolution. Built-in syntax tokens resolve
in each region whose Theme sets Core color tokens (`architecture:theme-application`,
`component:Theme` FR1); an explicit SyntaxTheme, outer or inner, still applies.
Gap: in a build that lowers `light-dark()`, CSS that reads one of the six
mode-dependent data tokens (`--color-data-neutral` and `--color-data-gray-1` to
`--color-data-gray-5`) inside a nested Theme gets the page's color mode, because
only the page root declares them. Charts resolve data colors in script from the
nearest Theme and its mode, so they are not affected.

The CLI theme template and generated token documentation are projections of
this vocabulary. They do not define additional tokens.

Theme-family-local tokens are a separate enrolled map. They may reuse the
existing token value shape, but they do not enter `TokenName`, defaults,
`tokenVar`, `tokenVars`, `resolveThemeToken`, `resolveThemeTokens`, generated
portable documentation, or Core component source. A name cannot be present in
both portable `tokens` and `localTokens` because CSS and non-CSS resolution would
then have contradictory winners.

## Boundaries and invariants

- **INV1 — `defineVars` declarations are canonical.** A core token name and its
  default originate in `tokens.stylex.ts`; projections do not introduce names.
- **INV2 — Defaults and typed variables move together.** Each core token family
  has one `*Defaults` object and matching `*Vars` export.
- **INV3 — Token names describe semantic roles.** Components consume purpose-led
  names such as text, surface, spacing, and motion roles rather than embedding a
  theme's raw palette choices.
- **INV4 — Mode-relative defaults remain one token.** A semantic role that varies
  by color mode uses a supported `light-dark()` or tuple value instead of
  creating unrelated light and dark token names.
- **INV5 — Domain layers are explicit.** Syntax and data tokens are available to
  theme authoring and resolution without being folded into the core component
  token module.
- **INV6 — Non-CSS consumers resolve the same graph.** JavaScript helpers follow
  token references and supported color expressions instead of maintaining a
  second set of resolved values.
- **INV7 — Projections cannot drift silently.** Theme-template inventory and
  generated token docs change with the canonical family or fail validation.
- **INV8 — Theme-local names stay non-portable.** Enrolled local declarations
  remain outside the canonical vocabulary, typed helpers, generated portable
  documentation, and Core component dependencies.
- **INV9 — Spacing tokens are rem.** The core `--spacing-*` defaults are `rem`
  values (`--spacing-N` is `N × 0.25rem`; `--spacing-4` is `1rem`, 16px at the
  default root), so gaps, padding, and margins built from them follow the
  reader's root font size the way the type scale does. One rule covers every
  surface: a spacing step is `rem` unless a theme documents that step as a
  `px` exception. A theme that overrides steps writes `rem`; a generator of
  spacing steps (the CLI theme templates, which copy a first-party theme
  verbatim, and the docsite playground theme editor's ramp) emits `rem`, and
  reproduces a theme's documented `px` exception only because the theme
  declares it. Values an author writes in a custom theme are honoured as
  written, never converted. Non-CSS consumers (`useTheme().token()`,
  `resolveThemeToken()`, `tokenDefaults`) return the token's value with its
  unit; code that needs pixels resolves the value against the root font size
  instead of parsing a number.
- **INV10 — Astryx's colour token names follow one grammar.** The grammar
  governs only the colour tokens Astryx defines: the Core `colorDefaults`, the
  domain-layer defaults, and the tokens Astryx's first-party themes set from
  that vocabulary. It does not govern names Astryx does not define, such as a
  product's or application's own CSS variables, a theme author's extensions or
  local tokens (INV8), or another design system's tokens. Every colour token
  Astryx defines takes one of five shapes:
  1. `--color-<property>-<role>`: a colour for one paint property. The property
     is `text`, `icon`, `background`, or `border`. The role is an emphasis
     (`primary`, `secondary`, `disabled`, `emphasized`), an intent
     (`--color-text-accent`), a surface (`surface`, `body`, `card`, `popover`,
     `muted`, `inverted`), a hue (`--color-text-green`), or `control`, the
     edge of a form control (`--color-border-control`, INV13).
  2. `--color-<intent>`: the intent's own colour. The intents are `accent`,
     `neutral`, `info`, `success`, `warning`, and `error`.
  3. A shape-1 or shape-2 name with one variant suffix: `-muted` (the pale
     form), `-emphasized` (the strong form), `-hover` or `-pressed` (an
     interaction state), or `-inverted` (for an inverted surface).
  4. `--color-on-<fill>`: content placed on a fill, where `<fill>` is a shape-2
     or shape-3 intent name, `dark`, or `light`. `--color-on-<intent>` is
     content on the intent's own colour; a `-muted` fill pairs with its own
     `--color-on-<intent>-muted`.
  5. `--color-<domain>-…` for a domain layer under INV5: `--color-data-*` and
     `--color-syntax-*`.

  The role-less utility names `--color-border`, `--color-overlay` (with its
  `-hover` and `-pressed` states), `--color-shadow`, `--color-skeleton`,
  `--color-track`, and `--color-tint-hover` keep their names. A new name adds
  no group segment (such as `status`), no other property word (such as
  `foreground`), and no property suffix (such as `-text`). Tailwind keys are a
  projection outside this grammar: a key may alias a token under a shorter or
  utility-specific name, such as `text-status-<status>` for
  `--color-text-<status>`, and it never adds a CSS variable. An app that
  already uses Tailwind takes these keys under a prefix (INV17).

- **INV11 — Semantic status roles are surface-specific.** Each status (`info`,
  `success`, `warning`, `error`) has these roles on three surfaces, named under INV10:
  - `--color-<status>` is the strong status fill. Content on it uses
    `--color-on-<status>`, at 4.5:1 or more; that content may be light or dark.
  - `--color-<status>-muted` is the pale status fill. Content on it uses
    `--color-on-<status>-muted`, at 4.5:1 or more where the fill sits on the
    default surface.
  - `--color-text-<status>` is status text on the default page and card
    surfaces, at 4.5:1 or more against them. `--color-icon-<status>` and
    `--color-border-<status>` are status icons and status borders on those
    surfaces. Each defaults to `--color-text-<status>`; an Astryx theme that
    sets its own keeps it at 3:1 or more against the same surfaces. A strong
    fill is not status text: on the page, components use the text role.

  Info is a status like the others and is independent of the accent: no Info
  role defaults to an accent token. `--color-info`, `--color-info-muted`, and
  their content roles are new names; the v0.0.8 upgrade transform still
  rewrites pre-v0.0.8 uses of `--color-info` and `--color-info-muted` to the
  purple hue tokens that replaced them, which affects only projects upgrading
  from before v0.0.8.

  Every status fill and status text colour is chromatic: no Core default,
  first-party theme, or value derived under `architecture:theme-compilation`
  INV17 paints one in a neutral grey, near-black, or near-white. The contrast
  floors and the chromatic rule bind Core's defaults, Astryx's first-party
  themes, and derived values in light and dark mode; a value a third-party
  theme sets is that theme's own. Components select the role from the surface
  instead of using one colour for every job. When a theme does not set a
  content or text role, theme generation derives it
  (`architecture:theme-compilation` INV17). The generated token documentation
  describes each status role in one line: the surface it serves and the token
  it pairs with.

  In forced-colors mode the browser's system colours replace every status role:
  status text, icons, and content on a fill render in `CanvasText`, and fills
  render in `Canvas`. Status therefore never depends on colour there. Each
  status keeps its non-colour cue (a label, an icon, or text), and a strong or
  pale status fill keeps a visible `CanvasText` border so its shape survives.

  Tailwind projects each status by paint property: text-like utilities
  (`text-`, `decoration-`, `placeholder-`, `caret-<status>`) read the status text
  role, line-like utilities (`border-`, `divide-`, `outline-`, `ring-<status>`)
  read the status border role, and fill-like utilities (`bg-`, `accent-`,
  `fill-`, `stroke-<status>`, shadow colours, and gradients) are the strong
  fill. Tailwind also projects `bg-<status>-muted`, `text-on-<status>`,
  `text-on-<status>-muted`, and `text-status-<status>`, kept as an alias of the
  status text role; like every Tailwind key, these alias the tokens and add no
  CSS variable.

- **INV12 — The stock accent pair meets 4.5:1.** `--color-on-accent` on
  `--color-accent` meets 4.5:1 in light and dark mode in Core's defaults.
- **INV13 — The control-edge fallback stays contrasting.**
  `--color-border-control` provides the fallback edge for field shells and
  checkbox or radio boxes. Core's defaults, first-party CLI theme templates,
  and colour-scale generation keep this token at 3:1 or more against their
  surface, page-body, and card backgrounds in light and dark mode.
  Component-specific resting treatments may differ from the fallback.
  `design:non-text-contrast` owns whether a rendered boundary is necessary,
  any independent-cue exemption, and the required presentation evidence.
  The token role does not make every control boundary necessary. Other borders
  keep their lighter roles (`--color-border` or `--color-border-emphasized`)
  (DEC-2).
- **INV14 — Secondary text reads on the stock palette tints.** In Core's
  defaults and in every theme built from a colour scale, `--color-text-secondary`
  meets 4.5:1 on each default `--color-background-<hue>` tint, painted over
  the default surface and over the page body, in light and dark mode. A value
  a hand-written theme sets is that theme's own. Core's light default,
  `#445564`, has the hue and chroma of `--color-icon-secondary` (`#4E606F`)
  and is the smallest drop in CIE L* that meets 4.5:1 on every default tint.
  The lowest pair is `--color-background-gray` over the page body (4.52:1).
- **INV17 — An existing Tailwind app takes Astryx's utilities under a
  prefix.** `@astryxdesign/core/tailwind-theme-prefixed.css` projects the same
  tokens as `tailwind-theme.css`, with `@theme reference inline`. Every key
  carries an `astryx` segment after its Tailwind namespace
  (`--color-astryx-surface`, `--radius-astryx-lg`, `--shadow-astryx-md`,
  `--text-astryx-xs`, `--font-astryx-sans`, `--spacing-astryx-4`), so no key is
  one that Tailwind or the app's own theme declares. The app's `rounded-md`,
  `shadow-sm`, `text-xs`, `bg-card`, and `p-4` keep their values beside
  `rounded-astryx-lg` and `bg-astryx-surface`. Like every Tailwind key, its
  keys alias Astryx's tokens and add no CSS variable (INV10).
  `tailwind-theme.css` keeps its unprefixed keys for a new app, where they are
  the feature (DEC-7).

  Gap: Core ships no `tailwind-theme-prefixed.css`. An existing app that wants
  system-backed utilities imports the unprefixed bridge, which re-points the
  names a Tailwind and shadcn app already uses, such as `rounded-md`,
  `text-xs`, `bg-card`, and `border-border`.

- **INV18 — A fill and the content on it change together.** Astryx's colour
  tokens come in pairs: a fill and the content colour drawn on it, such as
  `--color-accent` with `--color-on-accent`, and each status fill with its
  `--color-on-<status>` (INV11, INV12). A theme sets or derives both
  (`architecture:theme-compilation` INV17). A value that re-declares one token
  of a pair on a theme root leaves its partner chosen for the theme's value,
  and the pair can fall below its contrast floor.

This record does not own:

- the `defineTheme` input shape, generated scales, or precedence;
- local-token names, meanings, enrollment, ownership, lineage, and emission;
- mounting, nesting, color-mode selection, or runtime theme observation;
- turning a normalized theme into scoped CSS and build files;
- component-specific targets, visual states, or private derived variables.

Those concerns belong to separate theming architecture records so a token change
does not silently change authoring, runtime, compiler, or component contracts.

## Change coupling

- Adding, removing, or renaming a core `*Defaults` family updates its `*Vars`
  export, the combined `TokenName`/defaults surface, the CLI template inventory,
  generated token docs, and drift tests together.
- Adding or changing a domain token updates that domain's defaults and exported
  name type; the aggregate domain map remains the validation bridge.
- Renaming or removing a released token is a compatibility decision, not a
  mechanical cleanup. Consumers may use its CSS custom-property name directly.
- Changing a default value is a visual behavior change and requires real-browser
  evidence for representative light/dark, status, and high-contrast surfaces.
- Changes to JavaScript resolution preserve CSS cascade semantics for supported
  references and color expressions; unsupported expressions remain intact
  rather than being guessed.
- Adding a portable colour token chooses its name under INV10; a role the
  grammar cannot name changes INV10 first.
- Adding a theme-local name does not update portable defaults, name types,
  helpers, or generated token docs. Authoring validation rejects a duplicate
  across `tokens` and `localTokens` before the compiler or helpers can disagree.

## Owning code

- `packages/core/src/theme/tokens.stylex.ts` owns core token names, defaults, and
  StyleX variables.
- `packages/core/src/theme/domainTokens/` and
  `packages/core/src/theme/syntax/tokens.ts` own domain vocabularies. The
  syntax vocabulary is nineteen slots: thirteen token colours, the code
  background, the three diff row paints, and the two diff marker colours.
  `--color-syntax-added` and `--color-syntax-removed` default to
  `--color-success-muted` and `--color-error-muted` at 25% strength
  (`color-mix` with transparent); `--color-syntax-diff-header` defaults to
  `--color-background-muted` in the default syntax theme and, in a defined
  syntax theme that leaves it unset, to `transparent` (the header row sits on
  that theme's own syntax background with its `punctuation` text); `--color-syntax-added-marker` and
  `--color-syntax-removed-marker` (the line number and the glyph of a
  changed row) default to `--color-text-green` and `--color-text-red` in the
  default syntax theme, and in a defined syntax theme that leaves them unset
  they take that theme's `--color-syntax-punctuation`. The added and removed
  row paints keep their defaults in every theme that does not set them.
- `packages/core/src/theme/defineTheme.ts` aggregates token types/defaults for
  validation and authoring; it does not become a second token source.
- `packages/core/src/theme/tokens.ts` owns server-safe references and resolution.
- `packages/core/src/theme/localTokens.ts` enforces the boundary between the
  portable and enrolled local maps; it does not add local names to this
  vocabulary.
- `packages/cli/assets/theme.template.ts` and generated token docs are checked
  projections for theme authors and consumers.

## Deciding specs

AST-006 decisions 1 and 5 establish that theme-local names are additive,
theme-family contracts rather than portable Astryx tokens. The existing portable
vocabulary and helper architecture remain unchanged.

### DEC-1 — Spacing follows the root font size

**Decider:** `cixzhang`, `2026-10-12`

Spacing tokens are `rem`. A reader who raises the browser's root font size gets
proportionally larger gaps and padding, so text does not tighten inside boxes
that stay in pixels; at the default 16px root each step is `4px × step`.
`defineTheme` has no spacing base unit: it takes spacing only as per-step token
overrides (`architecture:theme-authoring-contract` owns that input). Two
surfaces generate spacing steps and both emit `rem` under INV9's one rule: the
CLI's theme templates, which copy a first-party theme's steps verbatim, and the
docsite playground's theme editor, which derives a ramp from a base step and
exports it as `defineTheme` source. The visual gate's probe theme pins
`--spacing-4` in `px` on purpose, to prove a token value flows through; it is a
test fixture, not a generator, and keeps its pin. Theme authors keep control: a
theme may pin a step in `px` as its documented exception, and author-written
values are never rewritten. Costs accepted with the decision: fixed-width table columns lose
room to larger padding at very large roots; a theme whose pinned `px` steps are
its documented exception does not follow the root for those steps; and code
that parses a spacing token as a pixel number reads the wrong value, which no
codemod can find.

Rejected: keeping spacing in `px` while type is `rem` (text grows into fixed
boxes); converting author-written `px` in custom themes (a theme's own
decision).

### DEC-2 — Form controls get their own border role

**Decider:** `cixzhang`, `2026-11-13`

> "New control-border role" — Owner decision, 2026-11-13 (Cindy)

A field shell and a checkbox or radio box use their own border role,
`--color-border-control`. Core's defaults, every first-party CLI theme template,
and colour-scale generation keep this fallback token at 3:1 or more against
their surface, page-body, and card backgrounds in both modes. A component's
rendered resting edge may differ from the fallback; its necessity and any
independent-cue exemption follow `design:non-text-contrast`. The token role
does not declare that an edge is always necessary. Cards, dividers and other
surfaces keep their lighter roles (`--color-border` or
`--color-border-emphasized`).

Rejected: raising `--color-border-emphasized` to 3:1, because about twenty other
surfaces would darken with it.
Rejected: pointing fields at `--color-border-gray`, because it ties fields to
badge theming and does not reliably provide the contrasting control-edge
fallback.

### DEC-7 — An existing app takes Astryx's Tailwind keys under a prefix

**Decider:** `<owner>`, `<date>`

A team that adds Astryx to an app that already uses Tailwind keeps the
utilities it wrote and gains Astryx's next to them (INV17). The bridge's
unprefixed keys are Tailwind's and shadcn's own names, so in an existing app
they restyle every utility that uses them. The prefixed entry projects every
token under an `astryx` segment, so no key can meet a name the app or Tailwind
owns, now or after either adds one. Astryx's runtime token names stay as they
are (INV10), and `astryx doctor` reports an app property that shares one
(`architecture:cli-surface` INV47).

Rejected: scoping Astryx's theme variables to the provider's subtree and no
longer syncing them to `<html>`, which leaves the collision in place: Core's
token defaults sit on `:root` in `astryx-base` with no sync at all, portaled
layers read their tokens from `<html>`, and a nearer theme root wins over any
layer for an inherited property. An entry that maps only the names Tailwind and
shadcn do not define, which drops the radius, shadow, type, and surface keys an
app most wants and meets the next name either adds. Renaming Astryx's runtime
tokens under a namespace, a breaking change to every theme and override for the
names one app shares (`architecture:public-component-api` INV21a).

## Verification

| Invariant                    | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Failure signal                                                                                                                                                                                                                                                                 |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| INV1, INV2, INV7             | `scripts/check-theme-template.test.mjs` and token-doc generation check                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | A token family exists without a matching author-facing inventory or generated documentation                                                                                                                                                                                    |
| INV5                         | Domain-token exports and theme-generation tests                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Domain names disappear from validation or require importing unused domain implementation                                                                                                                                                                                       |
| INV6                         | `packages/core/src/theme/tokens.test.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | JavaScript resolution disagrees with defaults, mode selection, references, or supported color expressions                                                                                                                                                                      |
| INV8                         | `defineTheme.test.ts`, template checks, and token-doc generation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | A local name enters portable helpers/docs or can conflict with a portable declaration                                                                                                                                                                                          |
| INV9                         | `tokens.test.ts` (core defaults), `SpacingRootFontSize.a11y.chromium.spec.ts` (real-Chromium root font size), each overriding theme's `*Theme.spacing.test.ts`, `check-cli-theme-bundle.test.mjs` (bundled copies byte-equal to the packages), `theme-concentricity.test.ts` (playground ramp read in rem)                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | A spacing step in `px` that no theme documents as its exception: a core default, a theme override, a bundled copy, or a generated ramp step                                                                                                                                    |
| INV10                        | `tokens.test.ts` name check over Astryx's own `colorDefaults` and `domainTokenDefaults` only                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | A colour token Astryx defines fits none of the five shapes                                                                                                                                                                                                                     |
| INV11                        | `scripts/check-muted-status-contrast.test.mjs` (resolves global and Banner pale-surface role pairs), `scripts/check-badge-contrast.test.mjs` (resolves Core Badge defaults plus theme overrides), `scripts/check-status-text-contrast.test.mjs` (resolves `--color-on-<status>` on each strong fill, and `--color-text-<status>`, `--color-icon-<status>`, and `--color-border-<status>` against the surface and card tokens and checks that each status fill and text colour is chromatic in every first-party theme), `neutralTheme.test.ts` (pins reviewed role values and pairings), `tailwind-theme.test.ts` (pins the status utilities, including the released base ones), forced-colors assertions in the Badge, StatusDot, and Banner tests, and theme alias-generation tests | A status role is missing, mispaired, grey, routed to the wrong public utility, or falls below its contrast threshold in light or dark mode, a status fill loses its border in forced-colors mode, or a released status fill or utility changes value without a recorded reason |
| INV12                        | `packages/core/src/theme/contrast.test.ts` "the stock accent pair meets 4.5:1 in the light/dark theme" (current values: light `#0064E0`, dark `#0171E3`, label `#FFFFFF`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | The stock `--color-on-accent` on `--color-accent` falls below 4.5:1 in light or dark mode                                                                                                                                                                                      |
| INV13                        | `packages/core/src/theme/contrast.test.ts` resolves the fallback `--color-border-control` token in Core, every first-party CLI template, and colour-scale generation against the surface, page body, and card in both modes; theme-specific rendered treatments are assessed separately under `design:non-text-contrast`                                                                                                                                                                                                                                                                                                                                                                                                                                                              | The fallback token falls below 3:1 against a tested stock surface, body, or card in either mode, or colour-scale generation supplies no fallback token; a rendered treatment is not declared conformant from this token test alone                                             |
| INV14                        | `packages/core/src/theme/contrast.test.ts` resolves `--color-text-secondary` on each default palette tint over the surface and the page body for Core's defaults; `expandColorScale.test.ts` does the same over the generated surface and body for each representative colour-scale config                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `--color-text-secondary` falls below 4.5:1 on a default palette tint over the surface or the page body in either mode                                                                                                                                                          |
| INV17                        | A fixture app (Vite, Tailwind v4, a shadcn-style `@theme` that declares `--color-accent` and `--color-border`) built with the prefixed entry and with neither entry: computed styles on its own chrome match across the two builds in light and dark mode, and `rounded-astryx-lg`, `bg-astryx-surface`, and `p-astryx-4` resolve to their tokens. A key-set test checks the prefixed entry against `tailwind-theme.css` (the same tokens, every key prefixed) and against Tailwind v4's default theme names (no overlap)                                                                                                                                                                                                                                                             | An app utility changes when the prefixed entry is added; a prefixed key resolves to no token; a key the bridge projects is missing from the prefixed entry; or a prefixed key is a Tailwind default                                                                            |
| INV18                        | The same fixture with `--color-accent` alone re-declared on `[data-astryx-theme]`: the primary Button's label measures below 4.5:1 on its fill in light mode; the `doctor` token-collisions warning names the token's partner (`architecture:cli-surface` INV47)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Re-declaring one token of a pair keeps the pair at its floor, or a `doctor` fix suggests re-declaring one token on a theme root                                                                                                                                                |
| Syntax token regions         | `syntax/tokens.test.ts` (selector and every token), `Theme.test.tsx` "marks only a wrapper whose theme sets Core color tokens, for the syntax token rule", and `ThemeNestedSyntaxValues.a11y.chromium.spec.ts` with the CodeTheme "Nested Themes" story, as shipped and lowered                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Code in a nested Theme that sets Core color tokens shows the page's syntax colors, or a components-only nested theme, a SyntaxTheme inside a Theme, or a SyntaxTheme around one loses its syntax colors                                                                        |
| Released token compatibility | Type checking plus representative package/source builds                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | A released CSS variable or typed token name disappears without an explicit migration decision                                                                                                                                                                                  |
| Visual defaults              | Real Chromium examples in light, dark, status, and high-contrast contexts                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | A changed default produces unreadable or semantically inconsistent output                                                                                                                                                                                                      |
